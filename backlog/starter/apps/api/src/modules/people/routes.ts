import { z } from 'zod';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { withTx } from '../../db.js';
import { emit } from '../../events/outbox.js';
import { applyEffectiveChange } from '../../lib/effective.js';
import { Problem } from '../../lib/problem.js';
import { requirePermission } from '../../auth.js';

const IsoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const PersonSummary = z.object({
  id: z.guid(),
  name: z.string(),
  workEmail: z.string().nullable(),
  positionId: z.guid().nullable(),
  managerId: z.guid().nullable(),
});

export const peopleRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get('/v1/people', {
    schema: {
      operationId: 'listPeople',
      tags: ['People'],
      summary: 'Personnes visibles par l\'appelant à une date (périmètre appliqué), pagination par curseur',
      querystring: z.object({
        asOf: IsoDate.optional(),
        q: z.string().optional().describe('Recherche sur le nom'),
        limit: z.coerce.number().int().min(1).max(200).default(50),
        cursor: z.string().optional().describe('Valeur nextCursor de la page précédente'),
      }),
      response: { 200: z.object({ data: z.array(PersonSummary), nextCursor: z.string().nullable() }) },
    },
    config: { agent: { tier: 'fast', mutating: false } },
    preHandler: requirePermission('people.read'),
  }, async (req) => {
    const asOf = req.query.asOf ?? new Date().toISOString().slice(0, 10);
    const { rows } = await withTx(req.ctx, (db) => db.query(
      `select p.id, p.given_name || ' ' || p.family_name as name, p.work_email as "workEmail",
              a.position_id as "positionId", vela.manager_of(e.id, $2) as "managerId"
       from vela.visible_people($1, 'people.read', $2) v
       join vela.person p on p.id = v.person_id
       left join vela.employment e on e.person_id = p.id and e.hire_date <= $2 and (e.end_date is null or e.end_date >= $2)
       left join vela.assignment_version a on a.employment_id = e.id and a.valid_from <= $2 and $2 < a.valid_to
       where ($3::text is null or (p.given_name || ' ' || p.family_name) ilike '%' || $3 || '%')
         and ($4::uuid is null or p.id > $4)
       order by p.id limit $5`,
      [req.ctx.personId, asOf, req.query.q ?? null, req.query.cursor ?? null, req.query.limit + 1]));
    const page = rows.slice(0, req.query.limit);
    return { data: page, nextCursor: rows.length > req.query.limit ? page[page.length - 1].id : null };
  });

  app.post('/v1/employments/:id/job-changes', {
    schema: {
      operationId: 'changeJob',
      tags: ['People'],
      summary: 'Mobilité ou promotion datée : nouvelle position à une date d\'effet, avec raison',
      params: z.object({ id: z.guid() }),
      querystring: z.object({ dryRun: z.coerce.boolean().default(false) }),
      body: z.object({
        effectiveDate: IsoDate,
        type: z.enum(['TRANSFER', 'PROMOTION']),
        reason: z.string(),
        positionId: z.guid(),
      }),
    },
    config: { agent: { tier: 'deep', mutating: true } },
    preHandler: requirePermission('people.job.write'),
  }, async (req) => {
    const b = req.body;
    return withTx(req.ctx, async (db) => {
      const { rows: [emp] } = await db.query(
        `select e.person_id from vela.employment e
         join vela.visible_people($2, 'people.job.write', $3) v on v.person_id = e.person_id
         where e.id = $1`, [req.params.id, req.ctx.personId, b.effectiveDate]);
      if (!emp) throw new Problem(404, 'not-found', 'Contrat introuvable dans votre périmètre');

      const { rows: [occupied] } = await db.query(
        `select 1 from vela.assignment_version where position_id = $1 and valid_from <= $2 and $2 < valid_to`,
        [b.positionId, b.effectiveDate]);
      if (occupied) throw new Problem(409, 'position-occupied', 'Cette position a déjà un titulaire à cette date',
        'Une position correspond à un siège. Libérez-la ou créez une nouvelle position.');
      if (req.query.dryRun) return { dryRun: true, personId: emp.person_id, ...b };

      const { rows: [ev] } = await db.query(
        `insert into vela.hr_event(person_id, employment_id, type, reason, effective_date, source, payload)
         values ($1,$2,$3,$4,$5,$6,$7) returning id`,
        [emp.person_id, req.params.id, b.type, b.reason, b.effectiveDate,
         req.ctx.actorType === 'assistant' ? 'assistant' : 'ui', JSON.stringify(b)]);
      await applyEffectiveChange(db, 'assignment_version', { column: 'employment_id', value: req.params.id },
        b.effectiveDate, { position_id: b.positionId, event_id: ev.id });
      await emit(db, 'employee.job_changed', 'employment', req.params.id,
        { personId: emp.person_id, eventId: ev.id, ...b }, b.effectiveDate);
      return { eventId: ev.id };
    });
  });
};
