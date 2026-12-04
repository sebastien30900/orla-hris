import type pg from 'pg';
import { createHmac } from 'node:crypto';

// Écrit l'événement dans la même transaction que la donnée (pattern outbox) :
// si la transaction échoue, l'événement n'existe pas ; si elle réussit, il sera publié.
export async function emit(db: pg.PoolClient, type: string, entity: string, entityId: string,
                           payload: unknown, effectiveDate?: string) {
  await db.query(
    `insert into vela.outbox_event(type, entity, entity_id, payload, effective_date) values ($1,$2,$3,$4,$5)`,
    [type, entity, entityId, JSON.stringify(payload), effectiveDate ?? null],
  );
}

// Signature compatible Standard Webhooks (https://www.standardwebhooks.com) :
// en-têtes webhook-id, webhook-timestamp, webhook-signature = "v1,<base64 HMAC-SHA256>".
export function signWebhook(secret: string, id: string, timestamp: number, body: string) {
  const sig = createHmac('sha256', Buffer.from(secret, 'base64'))
    .update(`${id}.${timestamp}.${body}`).digest('base64');
  return { 'webhook-id': id, 'webhook-timestamp': String(timestamp), 'webhook-signature': `v1,${sig}` };
}

// Worker : process séparé (ou job pg-boss) qui tourne en continu. Livraison au moins une fois,
// le client déduplique par webhook-id. Les échecs sont rejoués avec un délai exponentiel.
export async function dispatchOnce(db: pg.PoolClient, send: typeof fetch = fetch) {
  const { rows } = await db.query(
    `select e.*, s.id as sub_id, s.url, s.secret from vela.outbox_event e
     join vela.webhook_subscription s on s.tenant_id = e.tenant_id and s.active
      and exists (select 1 from unnest(s.event_types) p where e.type like replace(p, '*', '%'))
     where e.published_at is null order by e.id limit 100 for update of e skip locked`,
  );
  for (const r of rows) {
    const body = JSON.stringify({ type: r.type, data: r.payload, effectiveDate: r.effective_date });
    const headers = { 'content-type': 'application/json',
                      ...signWebhook(r.secret, r.event_id, Math.floor(Date.now() / 1000), body) };
    const res = await send(r.url, { method: 'POST', body, headers }).catch(() => null);
    await db.query(
      `insert into vela.webhook_delivery(tenant_id, subscription_id, event_id, attempt, status, response_code)
       values ($1,$2,$3,1,$4,$5)
       on conflict (subscription_id, event_id) do update set attempt = vela.webhook_delivery.attempt + 1,
         status = excluded.status, response_code = excluded.response_code,
         next_retry_at = now() + (interval '1 minute' * power(2, vela.webhook_delivery.attempt))`,
      [r.tenant_id, r.sub_id, r.event_id, res?.ok ? 'delivered' : 'failed', res?.status ?? null],
    );
  }
  if (rows.length) {
    await db.query(`update vela.outbox_event set published_at = now() where id = any($1)`, [rows.map((r) => r.id)]);
  }
  return rows.length;
}
