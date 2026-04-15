// Production-only drizzle config used by the CI migration step.
// Plain JS (no TypeScript) so it works inside the Docker production image
// which has no TypeScript compiler. Points directly to pre-generated SQL
// migrations — no schema compilation needed.
/** @type {import('drizzle-kit').Config} */
module.exports = {
  dialect: 'postgresql',
  out: './src/database/migrations',
  dbCredentials: {
    url: process.env.DATABASE_URL,
  },
};
