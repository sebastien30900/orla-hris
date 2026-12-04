import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { buildApp } from '../src/server.js';
import { pool } from '../src/db.js';
import { agentOps } from '../src/ai/agent.js';

// Same convention as the seed: sid('pos:ceo') = md5 of the key, formatted as a uuid.
const sid = (k: string) => createHash('md5').update(k).digest('hex')
  .replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
const as = (person: string) => ({ 'x-dev-tenant': sid('tenant:orfeo'), 'x-dev-person': sid(`person:${person}`) });

const app = await buildApp();
after(async () => { await app.close(); await pool.end(); });

test('org chart on Dec 4, 2026: future arrival and seat to be recruited', async () => {
  const res = await app.inject({ url: '/v1/org-chart?asOf=2026-12-04', headers: as('ines') });
  assert.equal(res.statusCode, 200, res.body);
  const nodes = res.json().nodes as any[];
  const pm2 = nodes.find((n) => n.positionId === sid('pos:pm-2'));
  assert.equal(pm2.isVacant, true);
  assert.equal(pm2.futureArrival.startDate, '2027-01-04');
  assert.ok(nodes.find((n) => n.positionId === sid('pos:pm-3')).toBeRecruited);
});

test('scope: Inès sees the Product line, not the CEO', async () => {
  const res = await app.inject({ url: '/v1/people?asOf=2026-12-04', headers: as('ines') });
  assert.equal(res.statusCode, 200, res.body);
  const data = res.json().data as any[];
  assert.deepEqual(data.map((p) => p.name).sort(), ['Hugo Martin', 'Marc Dubois']);
  assert.equal(data.find((p) => p.name === 'Hugo Martin').managerId, sid('person:marc'));
});

test('without a role, Hugo gets a 403 in problem+json format', async () => {
  const res = await app.inject({ url: '/v1/people', headers: as('hugo') });
  assert.equal(res.statusCode, 403);
  assert.match(res.headers['content-type'] as string, /problem\+json/);
});

test('effective-dated reorganization: dryRun, write, history and outbox event', async () => {
  const url = `/v1/positions/${sid('pos:pm-1')}/changes`;
  const payload = { effectiveDate: '2027-02-01', reason: 'REORG/MERGE', changes: { orgUnitId: sid('ou:people') } };
  const dry = await app.inject({ method: 'POST', url: `${url}?dryRun=true`, headers: as('ines'), payload });
  assert.equal(dry.statusCode, 200, dry.body);
  assert.deepEqual(dry.json().impactedPeople, [sid('person:hugo')]);

  const real = await app.inject({ method: 'POST', url, headers: as('ines'), payload });
  assert.equal(real.statusCode, 200, real.body);
  const hist = (await app.inject({ url: `/v1/positions/${sid('pos:pm-1')}/history`, headers: as('ines') })).json();
  assert.equal(hist.length, 2);
  assert.equal(hist[0].validTo, '2027-02-01');

  const ev = await pool.query(`select type from vela.outbox_event where entity_id = $1`, [sid('pos:pm-1')]);
  assert.deepEqual(ev.rows.map((r) => r.type), ['position.changed']);
});

test('position creation above the threshold: CEO approval announced', async () => {
  const res = await app.inject({ method: 'POST', url: '/v1/positions?dryRun=true', headers: as('ines'), payload: {
    code: 'POS-0099', effectiveDate: '2027-01-01', title: { en: 'VP Product' }, orgUnitId: sid('ou:product'),
    legalEntityId: sid('le:fr'), gradeId: sid('grade:G14'), parentPositionId: sid('pos:ceo') } });
  assert.equal(res.statusCode, 200, res.body);
  assert.deepEqual(res.json().preview.approvals, ['hr_director', 'ceo']);
});

test('OpenAPI contract published and assistant tools derived from the routes', async () => {
  const spec = (await app.inject({ url: '/openapi.json' })).json();
  assert.ok(spec.paths['/v1/org-chart'].get);
  assert.equal(agentOps.get('createPosition')?.mutating, true);
  assert.equal(agentOps.get('getOrgChart')?.mutating, false);
});
