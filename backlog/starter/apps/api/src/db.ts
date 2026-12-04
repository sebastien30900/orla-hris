import pg from 'pg';

// A single application connection (vela_app role, without BYPASSRLS).
// Each HTTP request opens a transaction and sets the tenant and actor context with SET LOCAL:
// PostgreSQL RLS guarantees isolation even if a developer forgets a filter.
export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 20 });

// Business dates stay YYYY-MM-DD strings (no time zone shift).
pg.types.setTypeParser(1082, (v) => v);

export interface RequestContext {
  tenantId: string;
  actorType: 'user' | 'api_client' | 'assistant' | 'system';
  actorId: string;            // person_id for a user, client_id for an API client
  personId?: string;          // user on whose behalf the action is taken (the assistant acts for them)
  requestId: string;
  conversationId?: string;
}

export async function withTx<T>(ctx: RequestContext, fn: (db: pg.PoolClient) => Promise<T>): Promise<T> {
  const db = await pool.connect();
  try {
    await db.query('begin');
    await db.query('set local role vela_app');
    await db.query(
      `select set_config('vela.tenant_id', $1, true), set_config('vela.actor_type', $2, true),
              set_config('vela.actor_id', $3, true), set_config('vela.on_behalf_of', $4, true),
              set_config('vela.request_id', $5, true), set_config('vela.ai_conversation_id', $6, true)`,
      [ctx.tenantId, ctx.actorType, ctx.actorId, ctx.personId ?? '', ctx.requestId, ctx.conversationId ?? ''],
    );
    const result = await fn(db);
    await db.query('commit');
    return result;
  } catch (e) {
    await db.query('rollback');
    throw e;
  } finally {
    db.release();
  }
}
