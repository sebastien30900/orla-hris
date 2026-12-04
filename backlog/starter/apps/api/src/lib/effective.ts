import type pg from 'pg';

// Écriture datée générique sur une table *_version.
// Règle : on modifie la tranche qui couvre la date d'effet ; les versions futures déjà planifiées
// ne sont pas écrasées (on les renvoie pour que l'UI ou l'IA signale le conflit).
const TABLES = ['position_version', 'assignment_version', 'org_unit_version', 'compensation_version'] as const;
type VersionTable = (typeof TABLES)[number];

export async function applyEffectiveChange(
  db: pg.PoolClient,
  table: VersionTable,
  key: { column: 'position_id' | 'employment_id' | 'org_unit_id'; value: string;
         component?: string },            // compensation_version : une ligne de temps par composant
  effectiveDate: string,
  patch: Record<string, unknown>,
) {
  if (!TABLES.includes(table)) throw new Error('table non autorisée');
  const t = `vela.${table}`;
  const comp = key.component ? ` and component = $3` : '';
  const keyParams = key.component ? [key.value, effectiveDate, key.component] : [key.value, effectiveDate];
  const { rows } = await db.query(
    `select * from ${t} where ${key.column} = $1 and valid_from <= $2 and $2 < valid_to${comp} for update`,
    keyParams,
  );
  const current = rows[0];
  if (!current) throw new Error(`aucune version de ${table} au ${effectiveDate}`);

  const toSql = (v: unknown) => (typeof v === 'object' && v !== null ? JSON.stringify(v) : v);
  const cols = Object.keys(patch);
  if (current.valid_from === effectiveDate) {
    // Correction de la tranche existante.
    const set = cols.map((c, i) => `${c} = $${i + 2}`).join(', ');
    await db.query(`update ${t} set ${set} where id = $1`, [current.id, ...Object.values(patch).map(toSql)]);
  } else {
    // Découpe : l'ancienne tranche s'arrête à la date d'effet, la nouvelle reprend ses valeurs et le patch.
    await db.query(`update ${t} set valid_to = $2 where id = $1`, [current.id, effectiveDate]);
    const next: Record<string, unknown> = { ...current, ...patch, valid_from: effectiveDate, valid_to: current.valid_to };
    delete next.id;
    const names = Object.keys(next);
    await db.query(
      `insert into ${t} (${names.join(', ')}) values (${names.map((_, i) => `$${i + 1}`).join(', ')})`,
      names.map((n) => toSql(next[n])),
    );
  }
  const future = await db.query(
    `select valid_from from ${t} where ${key.column} = $1 and valid_from > $2${comp} order by valid_from`,
    keyParams,
  );
  return { futureVersions: future.rows.map((r) => r.valid_from as string) };
}
