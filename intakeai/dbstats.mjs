import pg from 'pg';
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
const r = await pool.query(`
  SELECT relname AS table_name, n_live_tup AS rows
  FROM pg_stat_user_tables
  ORDER BY n_live_tup DESC
`);
console.log('\n=== Row counts ===');
for (const row of r.rows) {
  if (Number(row.rows) > 0) console.log(`  ${row.table_name.padEnd(40)} ${row.rows}`);
}
const size = await pool.query("SELECT pg_size_pretty(pg_database_size(current_database())) AS db_size");
console.log(`\nTotal DB size: ${size.rows[0].db_size}`);
const tableCount = await pool.query("SELECT count(*) FROM pg_stat_user_tables");
console.log(`Total tables: ${tableCount.rows[0].count}`);
await pool.end();
