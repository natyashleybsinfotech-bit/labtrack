import { getDb, saveDb, isMySqlActive, getMySqlPool } from './db.js';

function adaptSql(sql: string): string {
  if (!isMySqlActive()) return sql;

  return sql
    // strftime to DATE_FORMAT
    .replace(/strftime\s*\(\s*'%Y-%m'\s*,\s*([^)]+)\s*\)/gi, "DATE_FORMAT($1, '%Y-%m')")
    // datetime('now', '-X days')
    .replace(/datetime\s*\(\s*'now'\s*,\s*'-(\d+)\s*days?'\s*\)/gi, 'DATE_SUB(NOW(), INTERVAL $1 DAY)')
    // datetime('now', '+X days')
    .replace(/datetime\s*\(\s*'now'\s*,\s*'\+(\d+)\s*days?'\s*\)/gi, 'DATE_ADD(NOW(), INTERVAL $1 DAY)')
    // datetime('now', '-X hours')
    .replace(/datetime\s*\(\s*'now'\s*,\s*'-(\d+)\s*hours?'\s*\)/gi, 'DATE_SUB(NOW(), INTERVAL $1 HOUR)')
    // datetime('now')
    .replace(/datetime\s*\(\s*'now'\s*\)/gi, 'NOW()');
}

export async function queryAll<T = any>(sql: string, params: any[] = []): Promise<T[]> {
  if (isMySqlActive()) {
    const pool = getMySqlPool()!;
    const adapted = adaptSql(sql);
    const [rows] = await pool.query(adapted, params);
    return (rows as T[]) || [];
  }

  const db = await getDb();
  const stmt = db.prepare(sql);
  try {
    if (params.length > 0) {
      stmt.bind(params);
    }
    const results: T[] = [];
    while (stmt.step()) {
      results.push(stmt.getAsObject() as unknown as T);
    }
    return results;
  } finally {
    stmt.free();
  }
}

export async function queryOne<T = any>(sql: string, params: any[] = []): Promise<T | null> {
  const items = await queryAll<T>(sql, params);
  return items.length > 0 ? items[0] : null;
}

export async function run(sql: string, params: any[] = []): Promise<{ lastInsertRowid: number; changes: number }> {
  if (isMySqlActive()) {
    const pool = getMySqlPool()!;
    const adapted = adaptSql(sql);
    const [result] = (await pool.query(adapted, params)) as any;
    return {
      lastInsertRowid: Number(result?.insertId || 0),
      changes: Number(result?.affectedRows || 0)
    };
  }

  const db = await getDb();
  if (params.length > 0) {
    db.run(sql, params);
  } else {
    db.run(sql);
  }

  // Retrieve last insert id and affected rows
  const idResult = db.exec('SELECT last_insert_rowid() as id, changes() as changes;');
  let lastInsertRowid = 0;
  let changes = 0;
  if (idResult.length > 0 && idResult[0].values.length > 0) {
    lastInsertRowid = Number(idResult[0].values[0][0]) || 0;
    changes = Number(idResult[0].values[0][1]) || 0;
  }

  saveDb();
  return { lastInsertRowid, changes };
}

export async function executeSql(sql: string): Promise<void> {
  if (isMySqlActive()) {
    const pool = getMySqlPool()!;
    const adapted = adaptSql(sql);
    await pool.query(adapted);
    return;
  }

  const db = await getDb();
  db.run(sql);
  saveDb();
}
