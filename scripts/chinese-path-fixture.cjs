// Only for test-chinese-path-browser.py. One isolated in-memory SQL session per test server.
const { PGlite } = require("@electric-sql/pglite");
let db,
  init,
  tail = Promise.resolve();
async function connect() {
  const before = tail;
  let release;
  tail = new Promise((ok) => (release = ok));
  await before;
  db ??= new PGlite();
  init ??= db.exec(
    "create table study_subjects (id text, name text, sort_order int, created_at timestamptz); insert into study_subjects(id,name) values ('testchinese','语文'); create table study_units(id text, subject_id text);create table study_materials(unit_id text);",
  );
  await init;
  return {
    async query(sql, args) {
      return args ? db.query(sql, args) : (await db.exec(sql))[0];
    },
    release,
  };
}
globalThis.studyPlanPgPool = {
  connect,
  async query(sql, args) {
    const client = await connect();
    try {
      return await client.query(sql, args);
    } finally {
      client.release();
    }
  },
};
