// Oracle calibration answers' SQLite transport. Repository-only; the repairs
// copy it to backend/query.mjs and never into a lab seed.
//
// The seed's transport spawns python for every call and blocks the server
// while it runs; a burst of 50 reservations then queued past the oracle's
// 10 s client timeout on a loaded CI runner. Same contract in process: one
// BEGIN IMMEDIATE transaction per call, a row-count guard per statement, and
// a rollback on any failure. Both calibration servers (order/inventory and its
// lifecycle lane) use it, so neither can reintroduce the per-call spawn.
import { DatabaseSync } from 'node:sqlite';

const connections = new Map();
export function query(dbFile, statements) {
  let db = connections.get(dbFile);
  if (!db) { db = new DatabaseSync(dbFile, { timeout: 20000 }); connections.set(dbFile, db); }
  db.exec('BEGIN IMMEDIATE');
  try {
    const rows = statements.map(({ sql, params = [], changes, error }) => {
      const prepared = db.prepare(sql);
      if (/^\s*(SELECT|.*\bRETURNING\b)/is.test(sql)) return prepared.all(...params).map((row) => ({ ...row }));
      const result = prepared.run(...params);
      if (changes !== undefined && Number(result.changes) !== changes) throw new Error(error || 'CONFLICT');
      return [];
    });
    db.exec('COMMIT');
    return rows;
  } catch (failure) {
    db.exec('ROLLBACK');
    throw failure;
  }
}
