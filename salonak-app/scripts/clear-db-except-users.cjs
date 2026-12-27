const fs = require('fs');
const os = require('os');
const path = require('path');
const sqlite3 = require('../node_modules/sqlite3');

const dbPath = process.argv[2] || path.join(
  os.homedir(),
  'Library',
  'Application Support',
  'salonak-desktop',
  'barber_system.sqlite',
);

const quoteIdent = (name) => `"${String(name).replace(/"/g, '""')}"`;

const dbGet = (db, sql, params = []) =>
  new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => (err ? reject(err) : resolve(row)));
  });

const dbAll = (db, sql, params = []) =>
  new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => (err ? reject(err) : resolve(rows)));
  });

const dbRun = (db, sql, params = []) =>
  new Promise((resolve, reject) => {
    db.run(sql, params, function onRun(err) {
      if (err) reject(err);
      else resolve(this);
    });
  });

async function main() {
  if (!fs.existsSync(dbPath)) {
    throw new Error(`Database file not found: ${dbPath}`);
  }

  const backupPath = `${dbPath}.backup-${new Date().toISOString().replace(/[:.]/g, '-')}`;
  fs.copyFileSync(dbPath, backupPath);

  const db = new sqlite3.Database(dbPath);
  try {
    const tables = await dbAll(
      db,
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
    );
    const tableNames = tables.map((row) => row.name);

    if (!tableNames.includes('User')) {
      throw new Error(`Safety stop: User table was not found. Tables: ${tableNames.join(', ')}`);
    }

    const countsBefore = {};
    for (const table of tableNames) {
      const row = await dbGet(db, `SELECT COUNT(*) AS count FROM ${quoteIdent(table)}`);
      countsBefore[table] = row.count;
    }

    const tablesToClear = tableNames.filter((table) => table !== 'User');

    await dbRun(db, 'PRAGMA foreign_keys = OFF');
    await dbRun(db, 'BEGIN IMMEDIATE TRANSACTION');
    try {
      for (const table of tablesToClear) {
        await dbRun(db, `DELETE FROM ${quoteIdent(table)}`);
      }

      const hasSequence = tableNames.includes('sqlite_sequence')
        || await dbGet(db, "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'sqlite_sequence'");
      if (hasSequence) {
        for (const table of tablesToClear) {
          await dbRun(db, 'DELETE FROM sqlite_sequence WHERE name = ?', [table]);
        }
      }

      await dbRun(db, 'COMMIT');
    } catch (error) {
      await dbRun(db, 'ROLLBACK');
      throw error;
    } finally {
      await dbRun(db, 'PRAGMA foreign_keys = ON');
    }

    const countsAfter = {};
    for (const table of tableNames) {
      const row = await dbGet(db, `SELECT COUNT(*) AS count FROM ${quoteIdent(table)}`);
      countsAfter[table] = row.count;
    }

    console.log(JSON.stringify({
      dbPath,
      backupPath,
      keptTables: ['User'],
      clearedTables: tablesToClear,
      countsBefore,
      countsAfter,
    }, null, 2));
  } finally {
    db.close();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
