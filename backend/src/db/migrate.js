
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');
const env = require('../config/env');

async function migrate() {
  const client = new Client({
    connectionString: env.databaseUrl,
  });

  await client.connect();

  try {
    await client.query('BEGIN');

    const schemaPath = path.join(__dirname, 'schema.sql');
    const sql = fs.readFileSync(schemaPath, 'utf8');

    await client.query(sql);
    await client.query('COMMIT');

    console.log('Database schema migrated successfully.');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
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

module.exports = { migrate };
