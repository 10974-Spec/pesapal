import { Pool } from 'pg';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
export function createPool(databaseUrl: string): Pool { return new Pool({ connectionString: databaseUrl, max: 5 }); }
export async function runMigrations(pool: Pool): Promise<void> {
  const dir = path.dirname(fileURLToPath(import.meta.url));
  const sql = readFileSync(path.join(dir,'migrations','001_init.sql'),'utf8');
  await pool.query(sql);
}
