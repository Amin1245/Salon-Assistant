// Integration tests write to and wipe a database. Refuse anything that is not clearly a
// disposable test database, so a local `npm run test:integration` can never hit real data.
const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error("TEST_DATABASE_URL is required for integration tests");
const databaseName = new URL(url).pathname.replace(/^\//, "");
if (!/(^|_)(test|ci)($|_)/.test(databaseName)) {
  throw new Error(`Refusing to run integration tests against database "${databaseName}"`);
}
process.env.DATABASE_URL = url;
process.env.DIRECT_URL = url;
process.env.PLATFORM_ROOT_DOMAIN = "example.com";
process.env.SUPER_ADMIN_SESSION_SECRET = "integration-session-secret-".padEnd(40, "x");
process.env.AUDIT_HASH_SECRET = "integration-audit-secret-".padEnd(40, "z");
export {};
