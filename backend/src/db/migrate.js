const fs = require('fs');
const path = require('path');
const { Client } = require('pg');
const env = require('../config/env');

const isLocalDb =
  env.databaseUrl.includes('localhost') ||
  env.databaseUrl.includes('127.0.0.1');

const sslConfig =
  !isLocalDb && process.env.PGSSLMODE !== 'disable'
    ? { rejectUnauthorized: false }
    : false;

async function ensureDatabaseExists() {
  if (!isLocalDb) return;

  const url = new URL(env.databaseUrl);
  const targetDb = url.pathname.replace('/', '');
  url.pathname = '/postgres';

  const adminClient = new Client({
    connectionString: url.toString(),
    ssl: sslConfig,
  });
  await adminClient.connect();
  try {
    const res = await adminClient.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [targetDb]
    );
    if (res.rowCount === 0) {
      await adminClient.query(`CREATE DATABASE "${targetDb}"`);
      console.log(`Created database "${targetDb}"`);
    }
  } finally {
    await adminClient.end();
  }
}

async function migrate() {
  await ensureDatabaseExists();
  const client = new Client({
    connectionString: env.databaseUrl,
    ssl: sslConfig,
  });
  await client.connect();
  try {
    const schemaPath = path.join(__dirname, 'schema.sql');
    const sql = fs.readFileSync(schemaPath, 'utf8');
    await client.query(sql);
    console.log('Database schema migrated successfully.');
  } finally {
    await client.end();
  }
}

if (require.main === module) {
  migrate()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Migration failed:', err);
      process.exit(1);
    });
}

module.exports = { migrate, ensureDatabaseExists };
