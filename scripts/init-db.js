require('dotenv').config();
const fs = require('fs');
const path = require('path');
const pool = require('../src/db/pool');

(async () => {
  try {
    if (!process.env.DATABASE_URL || process.env.DATABASE_URL.includes('PEGA_AQUI')) {
      throw new Error('Configura DATABASE_URL en el archivo .env antes de ejecutar npm run db:init');
    }
    const schema = fs.readFileSync(path.join(__dirname, '../sql/schema.sql'), 'utf8');
    const firmaMigration = fs.readFileSync(path.join(__dirname, '../sql/migration-firma-bytea.sql'), 'utf8');
    const entregasMigration = fs.readFileSync(path.join(__dirname, '../sql/migration-entregas.sql'), 'utf8');
    await pool.query(schema);
    await pool.query(firmaMigration);
    await pool.query(entregasMigration);
    console.log('Base de datos inicializada correctamente.');
  } catch (err) {
    console.error('No se pudo inicializar la base de datos:', err.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
})();
