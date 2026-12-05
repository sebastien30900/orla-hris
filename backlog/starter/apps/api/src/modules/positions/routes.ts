import { z } from 'zod';
// z.guid() accepts any 8-4-4-4-12 identifier (uuid v4 and v7 included; z.uuid() rejects the seed identifiers).
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { withTx } from '../../db.js';
import { emit } from '../../events/outbox.js';
import { applyEffectiveChange } from '../../lib/effective.js';
import { Problem } from '../../lib/problem.js';
import { requirePermission } from '../../auth.js';

const IsoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe('ISO 8601 date (YYYY-MM-DD)');
const I18n = z.record(z.string(), z.string()).describe('Translated label, e.g. {"en": "...", "fr": "..."}');

const OrgChartNode = z.object({
  positionId: z.guid(),
  parentPositionId: z.guid().nullable(),
  title: I18n,
  isVacant: z.boolean(),
  toBeRecruited: z.boolean(),
  isLeadership: z.boolean(),
  incumbent: z.object({ personId: z.guid(), name: z.string() }).nullable(),
  futureArrival: z.object({ personId: z.guid(), startDate: IsoDate }).nullable(),
});

const PositionCreate = z.object({
  code: z.string().min(3),
  effectiveDate: IsoDate,
  title: I18n,
  orgUnitId: z.guid(),
  legalEntityId: z.guid(),
  gradeId: z.guid().optional(),
  jobProfileId: z.guid().optional(),
  parentPositionId: z.guid(),
  toBeRecruited: z.boolean().default(true),
});

const PositionChange = z.object({
  effectiveDate: IsoDate,
  reason: z.string().describe('Event reason, e.g. REORG/MERGE_DEPARTMENTS'),
  changes: z.object({
    title: I18n.optional(),
    orgUnitId: z.guid().optional(),
    parentPositionId: z.guid().optional(),
    gradeId: z.guid().optional(),
    costCenterId: z.guid().optional(),
  }).refine((c) => Object.keys(c).length > 0, 'at least one change'),
});

const DryRun = z.object({
  dryRun: z.coerce.boolean().default(false)
    .describe('true: computes the impact without writing anything. Used by the assistant for the confirmation card.'),
});

export const positionRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get('/v1/org-chart', {
    schema: {
      operationId: 'getOrgChart',
      tags: ['Positions'],
      summary: 'Org chart as of a date: positions, incumbents, vacant seats and future arrivals',
      querystring: z.object({ asOf: IsoDate.optional() }),
      response: { 200: z.object({ asOf: IsoDate, nodes: z.array(OrgChartNode) }) },
    },
    config: { agent: { tier: 'fast', mutating: false } },
    preHandler: requirePermission('positions.read'),
  }, async (req) => {
    const asOf = req.query.asOf ?? new Date().toISOString().slice(0, 10);
    const rows = await withTx(req.ctx, (db) => db.query('select * from orla.org_chart($1)', [asOf]));
    return {
      asOf,
      nodes: rows.rows.map((r) => ({
        positionId: r.position_id, parentPositionId: r.parent_position_id, title: r.title,
        isVacant: r.is_vacant, toBeRecruited: r.to_be_recruited, isLeadership: r.is_leadership,
        incumbent: r.incumbent_person_id ? { personId: r.incumbent_person_id, name: r.incumbent_name } : null,
        futureArrival: r.future_person_id ? { personId: r.future_person_id, startDate: r.future_start } : null,
      })),
    };
  });

  app.get('/v1/positions/:id/history', {
    schema: {
      operationId: 'getPositionHistory',
      tags: ['Positions'],
      summary: 'All effective-dated versions of a position',
      params: z.object({ id: z.guid() }),
    },
    config: { agent: { tier: 'fast', mutating: false } },
    preHandler: requirePermission('positions.read'),
  }, async (req) => withTx(req.ctx, async (db) =>
    (await db.query(
      `select valid_from as "validFrom", valid_to as "validTo", title, org_unit_id as "orgUnitId",
              parent_position_id as "parentPositionId", grade_id as "gradeId", status
       from orla.position_version where position_id = $1 order by valid_from`, [req.params.id])).rows));

  app.post('/v1/positions', {
    schema: {
      operationId: 'createPosition',
      tags: ['Positions'],
      summary: 'Create a position (one seat). Above the threshold grade, it goes to CHRO then CEO approval.',
      body: PositionCreate,
      querystring: DryRun,
      headers: z.object({ 'idempotency-key': z.string().optional() }),
    },
    config: { agent: { tier: 'deep', mutating: true } },
    preHandler: requirePermission('positions.write'),
  }, async (req, reply) => {
    const b = req.body;
    return withTx(req.ctx, async (db) => {
      const { rows: [g] } = await db.query(
        `select g.level >= coalesce((t.settings->>'ceoApprovalMinGradeLevel')::int, 999) as needs_ceo
         from orla.grade g, orla.tenant t where g.id = $1 and t.id = orla.current_tenant()`, [b.gradeId ?? null]);
      const needsCeo = Boolean(g?.needs_ceo);
      const preview = {
        status: needsCeo ? 'proposed' : 'active',
        approvals: needsCeo ? ['hr_director', 'ceo'] : ['hr_director'],
        message: needsCeo ? 'Grade above the threshold: CHRO then CEO approval.' : 'CHRO approval.',
      };
      if (req.query.dryRun) return { dryRun: true, preview };

      const { rows: [p] } = await db.query(
        `insert into orla.position(code) values ($1) returning id`, [b.code]);
      await db.query(
        `insert into orla.position_version(position_id, valid_from, title, org_unit_id, legal_entity_id, grade_id,
                                           job_profile_id, parent_position_id, to_be_recruited, status)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,'proposed')`,
        [p.id, b.effectiveDate, JSON.stringify(b.title), b.orgUnitId, b.legalEntityId, b.gradeId ?? null,
         b.jobProfileId ?? null, b.parentPositionId, b.toBeRecruited]);
      await emit(db, 'position.created', 'position', p.id, { positionId: p.id, ...b, ...preview }, b.effectiveDate);
      reply.code(201);
      return { id: p.id, ...preview };
    });
  });

  app.post('/v1/positions/:id/changes', {
    schema: {
      operationId: 'changePosition',
      tags: ['Positions'],
      summary: 'Effective-dated change to a position (reporting line, department, grade). Used for reorganizations.',
      params: z.object({ id: z.guid() }),
      body: PositionChange,
      querystring: DryRun,
    },
    config: { agent: { tier: 'deep', mutating: true } },
    preHandler: requirePermission('positions.write'),
  }, async (req) => {
    const { effectiveDate, changes, reason } = req.body;
    const patch: Record<string, unknown> = {};
    if (changes.title) patch.title = changes.title;
    if (changes.orgUnitId) patch.org_unit_id = changes.orgUnitId;
    if (changes.parentPositionId) patch.parent_position_id = changes.parentPositionId;
    if (changes.gradeId) patch.grade_id = changes.gradeId;
    if (changes.costCenterId) patch.cost_center_id = changes.costCenterId;

    return withTx(req.ctx, async (db) => {
      // Impact: who changes manager? (computed before writing, shown on the confirmation card)
      const { rows: impacted } = await db.query(
        `select e.person_id from orla.assignment_version a join orla.employment e on e.id = a.employment_id
         where a.position_id = $1 and a.valid_from <= $2 and $2 < a.valid_to`, [req.params.id, effectiveDate]);
      if (req.query.dryRun) return { dryRun: true, impactedPeople: impacted.map((r) => r.person_id), patch };

      const res = await applyEffectiveChange(db, 'position_version',
        { column: 'position_id', value: req.params.id }, effectiveDate, patch);
      if (res.futureVersions.length) {
        throw new Problem(409, 'future-versions', 'Future changes already exist on this position',
          'Orla offers to reapply or cancel them.', { futureVersions: res.futureVersions });
      }
      await emit(db, 'position.changed', 'position', req.params.id, { reason, changes }, effectiveDate);
      return { ok: true, impactedPeople: impacted.map((r) => r.person_id) };
    });
  });
};
