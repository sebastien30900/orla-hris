import pg from 'pg';

// Une seule connexion applicative (rôle vela_app, sans BYPASSRLS).
// Chaque requête HTTP ouvre une transaction et pose le contexte tenant et acteur en SET LOCAL :
// la RLS de PostgreSQL garantit l'isolation même si un dev oublie un filtre.
export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 20 });

// Les dates métier restent des chaînes YYYY-MM-DD (pas de décalage de fuseau).
pg.types.setTypeParser(1082, (v) => v);

export interface RequestContext {
  tenantId: string;
  actorType: 'user' | 'api_client' | 'assistant' | 'system';
  actorId: string;            // person_id pour un utilisateur, client_id pour une API
  personId?: string;          // utilisateur pour qui l'action est faite (l'assistant agit pour lui)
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
