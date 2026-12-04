import { execSync } from "node:child_process";
import { Client } from "pg";

// Creates a NEW Postgres database for this run (name chosen by vitest.config.mts) and applies
// the migrations. CREATE DATABASE fails if the name exists, so an existing database is never
// reused or reset. Teardown drops only the database this run created.
const NAME_PATTERN = /^shopizo_test_\d+_\d+$/;

async function admin(server: string, sql: string) {
  const client = new Client({ connectionString: `${server}/postgres`, connectionTimeoutMillis: 5_000 });
  try {
    await client.connect();
  } catch (err) {
    throw new Error(
      `Cannot reach the test Postgres server at ${server.replace(/:[^:@/]+@/, ":***@")}. ` +
        "Start it with `npm run db:up` (Docker). " +
        `(${(err as Error).message})`
    );
  }
  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
}

export default async function setup() {
  const server = process.env.SHOPIZO_TEST_DB_SERVER;
  const name = process.env.SHOPIZO_TEST_DB_NAME;
  if (!server || !name || !NAME_PATTERN.test(name)) {
    throw new Error("Test database name is not a generated shopizo_test_* name; refusing to run.");
  }

  await admin(server, `CREATE DATABASE "${name}"`);
  let created = true;

  try {
    execSync("npx prisma migrate deploy", {
      stdio: "pipe",
      env: { ...process.env, DATABASE_URL: `${server}/${name}?schema=public` },
    });
  } catch (err) {
    await teardown();
    throw new Error(`Applying migrations to the test database failed:\n${(err as { stderr?: Buffer }).stderr ?? err}`);
  }

  async function teardown() {
    if (!created) return;
    created = false;
    await admin(server!, `DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
  }

  return teardown;
}
