// Isolated. No network, PostgreSQL connection, production files or learner data.
// Optional --pglite=/path/to/pglite/dist/index.js executes the SQL in an in-memory PostgreSQL instance too.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import ts from "typescript";

const require = createRequire(import.meta.url);
const requests = [];
let testQuery;
let releases = 0;
let allowLocal = false;
let localReads = 0;
const connection = {
  async query(sql, params) {
    requests.push([sql, params]);
    return testQuery(sql, params);
  },
  connect: async () => connection,
  release: () => { releases++; },
};
const modules = new Map([
  ["server-only", {}],
  ["next/server", { NextResponse: Response }],
  ["@/lib/sentences", { getSentenceText: () => null }],
  ["@/lib/local-fallback", { localDataFallbackAllowed: () => allowLocal }],
  ["@/lib/local-english-backup", { getLocalReviewedWord: async () => {
    localReads++;
    return { id: "local" };
  } }],
  ["pg", { Pool: class { constructor() { throw Error("Live pools must never be opened"); } } }],
]);
function load(id) {
  if (modules.has(id)) return modules.get(id);
  if (!id.startsWith("@/")) return require(id);
  const path = "src/" + id.slice(2) + ".ts";
  const { outputText } = ts.transpileModule(readFileSync(path, "utf8"), { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true,
  } });
  const exports = {};
  new Function("exports", "require", "globalThis", outputText)(exports, load, { studyPlanPgPool: connection });
  modules.set(id, exports);
  return exports;
}
const { listSubjects } = load("@/server/study-catalogue");
const { readSubject, readVocabulary, readUnitContent } = load("@/server/study-content");
const subjectApi = load("@/app/api/subjects/[id]/route");
const importApi = load("@/app/api/words/import/route");
const materials = load("@/app/api/materials/route");
const materialApi = load("@/app/api/materials/[id]/route");
const units = load("@/app/api/units/route");
const unitContent = load("@/app/api/units/words/route");
const wordsApi = load("@/app/api/words/route");
const wordApi = load("@/app/api/words/[id]/route");
const reviewApi = load("@/app/api/words/review/route");
const unitApi = load("@/app/api/units/[id]/route");
const { parseImportRows, importWords } = load("@/server/word-import");
const subject = { id: "en", name: "英语" };
const detail = { metaOnly: false, summaryOnly: false, includeUnits: false, listeningSource: false };
const summary = { ...detail, summaryOnly: true };
const request = (body) => {
  const data = new FormData();
  for (const [name, value] of Object.entries(body)) data.set(name, value);
  return new Request("http://localhost/", { method: "POST", body: data });
};
const jsonRequest = (body) => new Request("http://localhost/", { method: "POST", body: JSON.stringify(body) });
const review = (word_id, quality) => reviewApi.POST(jsonRequest({ word_id, quality }));
for (const quality of [undefined, "2", -1, 0.5, 4]) {
  assert.equal((await review("w", quality)).status, 400);
}
const material = { name: " Audio ", unit_id: "1", file_path: "/api/files/study-uploads/a.mp3", file_type: "audio", file_size: 12 };
for (const body of [null, [], {}, { name: 43 }, { unit_id: " " }, { file_type: "unknown" }, { file_size: -1 },
  { file_size: 2 ** 31 }, { file_size: 2.3 }, { file_path: "javascript:invalid" }, { file_path: "//foo" }]) {
  const data = body === null || Array.isArray(body) || !Object.keys(body).length ? body : { ...material, ...body };
  assert.equal((await materials.POST(jsonRequest(data))).status, 400);
}
assert.equal((await wordsApi.POST(jsonRequest({ subject_id: "en", word: "hi", example: 1 }))).status, 400);
assert.equal((await units.POST(jsonRequest({ subject_id: "en", name: " " }))).status, 400);
assert.equal((await unitContent.POST(jsonRequest({ unit_ids: [" "] }))).status, 400);
const params = { params: Promise.resolve({ id: subject.id }) };
const candidate = [
  { word: " EARTH ", meaning: "地球" }, { word: "earth", meaning: "地球" },
  { word: "It's", meaning: "它是" }, { word: "it’s", meaning: "它是" },
];
const parsed = parseImportRows(JSON.stringify(candidate));
assert.deepEqual(parsed.words.map(item => item.word), ["EARTH", "It's"]);
assert.equal((await importApi.POST(request({ mode: "import", subject_id: "en", words: "invalid" }))).status, 400);
const preview = Array.from({ length: 505 }, (_, n) => "word" + n + " - 释义").join("\n");
const result = await importApi.POST(request({ file: new File([preview], "sample.txt") }));
assert.equal((await result.json()).preview.length, 505);
assert.equal(requests.length, 0);

testQuery = (sql) => {
  if (sql.includes("FROM study_subjects")) return { rows: [subject] };
  if (sql.includes("FROM study_units")) return { rows: [{ id: "a", name: "Test" }] };
  if (sql.includes("FROM study_materials")) return { rows: [{ unit_id: "a", name: "Listen", file_type: "audio" }] };
  return { rows: [
    { id: "w1", unit_id: "a", next_review: new Date(0), mastered: 1 },
    { id: "w2", unit_id: null, next_review: new Date("2099-01-01"), mastered: 0 },
  ] };
};
assert.deepEqual(await listSubjects(), [subject]);
assert.equal(requests.length, 1);
requests.length = 0;
const full = await readSubject("en", detail);
assert.equal(requests.length, 4);
assert.equal(full.dueCount, 1);
assert.equal(full.masteredCount, 1);
assert.equal(full.totalWords, 2);
assert.equal(full.units[0].word_count, 1);
assert.equal(full.units[0].sentenceText.english, "Listen");
requests.length = 0;
assert.equal((await readVocabulary("en")).dueCount, 1);
assert.equal(requests.length, 1);
requests.length = 0;
await readUnitContent(["a", "a", "b"]);
assert.equal(requests.length, 2);
assert.deepEqual(requests[0][1], [["a", "b"]]);
requests.length = 0;
testQuery = (sql) => {
  if (/^INSERT|INSERT INTO|DELETE|UPDATE "study_units"|COUNT\(/.test(sql)) throw Error("private-schema-detail");
  return { rows: [subject] };
};
const failed = await importApi.POST(request({ mode: "import", subject_id: "en", words: JSON.stringify(candidate) }));
assert.equal(failed.status, 500);
assert.doesNotMatch(await failed.text(), /private-schema-detail|imported/);
assert.equal(requests.at(-1)[0], "ROLLBACK");
assert.equal(releases, 1);
assert.equal((await unitApi.DELETE({}, params)).status, 500);
assert.equal((await materialApi.DELETE({}, params)).status, 500);
const failedWrite = await materials.POST(jsonRequest(material));
assert.equal(failedWrite.status, 500);
assert.doesNotMatch(await failedWrite.text(), /private-schema-detail/);
assert.match(requests.at(-3)[0], /FROM study_units .*FOR UPDATE/);
assert.match(requests.at(-2)[0], /INSERT INTO study_materials/);
assert.equal(requests.at(-1)[0], "ROLLBACK");
assert.equal(releases, 2);
assert.equal((await unitApi.PATCH(jsonRequest({ name: "Edit" }), params)).status, 500);
assert.equal((await subjectApi.GET({ nextUrl: new URL("http://localhost/?summary=1") }, params)).status, 500);
testQuery = () => ({ rows: [], rowCount: 0 });
assert.equal((await review("absent", 0)).status, 404);
assert.equal((await wordApi.PATCH(jsonRequest({ word: "test" }), params)).status, 404);
assert.equal((await unitApi.PATCH(jsonRequest({ name: "test" }), params)).status, 404);
assert.equal((await wordApi.DELETE({}, params)).status, 404);
assert.equal((await unitApi.DELETE({}, params)).status, 404);
testQuery = (sql) => {
  if (sql.includes("graded_wordbook_archive")) throw Error("private-schema-detail");
  return { rows: [] };
};
assert.equal((await review("word", 1)).status, 500);
assert.equal(localReads, 0);
allowLocal = true;
assert.deepEqual(await (await review("word", 2)).json(), { id: "local" });
assert.equal(localReads, 1);
for (const failure of ["UPDATE study_words", "COMMIT"]) {
  testQuery = (sql) => {
    if (sql.includes(failure)) throw Error("private-schema-detail");
    return { rows: [{ id: "current", interval: 1, repetitions: 1, ease_factor: 2.5 }] };
  };
  requests.length = 0;
  const failedReview = await review("archived", 3);
  assert.equal(failedReview.status, 500);
  assert.doesNotMatch(await failedReview.text(), /private-schema-detail/);
  assert.match(requests[1][0], /graded_wordbook_archive[\s\S]*FOR UPDATE/);
  assert.match(requests[2][0], /UPDATE study_words[\s\S]*RETURNING/);
  assert.deepEqual(requests[2][1].slice(0, 3), ["current", 6, 2]);
  assert.equal(requests.at(-1)[0], "ROLLBACK");
  assert.equal(localReads, 1);
}
allowLocal = false;
testQuery = (sql) => ({ rows: sql.includes("FROM study_subjects") ? [subject] : [] });
requests.length = 0;
assert.equal((await wordsApi.POST(jsonRequest({ subject_id: "en", unit_id: "alien", word: "x" }))).status, 404);
assert.match(requests[2][0], /FROM study_units .*subject_id .*FOR SHARE/);
assert.deepEqual(requests[2][1], ["alien", "en"]);
assert.ok(!requests.some(([sql]) => sql.includes("INSERT")));
console.log("Catalogue, atomic reviews, full preview, duplicate handling and error boundaries passed.");

const pgPath = process.argv.find(arg => arg.startsWith("--pglite="))?.slice("--pglite=".length);
if (pgPath) {
  const { PGlite } = await import(pathToFileURL(pgPath).href);
  const engine = new PGlite();
  try {
    const schema = readFileSync("scripts/seed-postgres.mjs", "utf8");
    await engine.exec(schema.slice(schema.indexOf("CREATE TABLE IF NOT EXISTS study_subjects"), schema.indexOf("CREATE TABLE IF NOT EXISTS math_question_sets")));
    await engine.exec(readFileSync("scripts/graded-wordbooks.sql", "utf8"));
    await engine.exec(`
      INSERT INTO study_subjects(id, name) VALUES ('en', '英语'), ('math', '数学');
      INSERT INTO study_units(id, subject_id, name, sort_order)
        SELECT n::text, 'en', 'Unit '||n, n FROM generate_series(1,205) n;
      INSERT INTO study_materials(id, unit_id, name, file_type, sort_order)
        SELECT n::text, '1', 'Audio '||n, 'audio', n FROM generate_series(1,1101) n;
      INSERT INTO study_words(id, subject_id, unit_id, word, sort_order, next_review, mastered)
        SELECT n::text, 'en', '1', 'word'||n, n, CASE WHEN n%2=0 THEN '2000-01-01'::date ELSE '2099-01-01'::date END, n%2
        FROM generate_series(1,2100) n;
      INSERT INTO study_words(id, subject_id, word, next_review) VALUES ('ungrouped','en','earth','2000-01-01');
      INSERT INTO graded_wordbook_archive(word_id, kept_word_id, subject_id, unit_id, source_word)
        SELECT 'retired', id, subject_id, unit_id, to_jsonb(w) FROM study_words w WHERE id='1';
    `);
    testQuery = async (sql, args) => {
      const res = await engine.query(sql, args);
      return { rows: res.rows, rowCount: res.affectedRows };
    };
    requests.length = 0;
    const [en, math] = await listSubjects();
    assert.deepEqual([en.unit_count, en.material_count, math.unit_count, math.material_count], [205, 1101, 165, 0]);
    assert.equal(requests.length, 1);
    for (const [options, calls] of [[summary, 1], [{ ...summary, includeUnits: true }, 2], [detail, 4]]) {
      requests.length = 0;
      const page = await readSubject("en", options);
      assert.equal(requests.length, calls);
      assert.equal(page.unassignedCount, 1);
      assert.deepEqual([page.totalWords, page.dueCount, page.masteredCount], [2101, 1051, 1050]);
      if (options.includeUnits || !options.summaryOnly) {
        assert.equal(page.units.length, 205);
        assert.equal(page.units[0].word_count, 2100);
        assert.equal(page.units[1].word_count, 0);
      }
    }
    const meta = await readSubject("en", { ...summary, metaOnly: true });
    assert.equal(meta.name, "英语");
    assert.ok(!Object.hasOwn(meta, "units"));
    assert.equal((await readSubject("math", summary)).totalWords, 0);
    assert.equal((await readSubject("unknown", summary)), null);
    assert.equal((await readSubject("en", { ...detail, listeningSource: true })).totalWords, 2102);
    const { words, dueCount } = await readVocabulary("en");
    assert.equal(dueCount, 1051);
    assert.deepEqual((await readVocabulary("en", true)).words.map(w => w.id), ["ungrouped"]);
    assert.deepEqual(words.find(w => w.id === "1").previous_word_ids, ["retired"]);
    const { wordsByUnit, materialsByUnit } = await readUnitContent(["1", "1"]);
    assert.equal(wordsByUnit["1"].length, 2100);
    assert.equal(materialsByUnit["1"].length, 1101);
    assert.deepEqual(await importWords("en", parsed), { imported: 1, total: 4 });
    assert.deepEqual(await importWords("en", parsed), { imported: 0, total: 4 });
    assert.equal(await importWords("absent", parsed), null);
    const alien = await wordsApi.POST(jsonRequest({ subject_id: "math", unit_id: "1", word: "foreign" }));
    assert.equal(alien.status, 404);
    assert.equal((await engine.query("SELECT id FROM study_words WHERE subject_id='math'")).rows.length, 0);
    const newUnit = await units.POST(jsonRequest({ subject_id: "en", name: " Mixed " }));
    assert.equal(newUnit.status, 201);
    const unit = await newUnit.json();
    assert.deepEqual([unit.name, unit.sort_order], ["Mixed", 206]);
    const renamed = await unitApi.PATCH(jsonRequest({ name: " Final " }), { params: Promise.resolve({ id: unit.id }) });
    assert.equal((await renamed.json()).name, "Final");
    assert.match(requests.at(-1)[0], /UPDATE .* RETURNING/);
    const newWord = await wordsApi.POST(jsonRequest({ subject_id: "en", unit_id: unit.id, word: " Apple " }));
    assert.equal(newWord.status, 201);
    const word = await newWord.json();
    assert.deepEqual([word.word, word.sort_order], ["Apple", 2102]);
    assert.equal((await materials.POST(jsonRequest({ ...material, unit_id: "absent" }))).status, 404);
    for (const [unit_id, order] of [["1", 1102], [unit.id, 1], [unit.id, 2]]) {
      const created = await materials.POST(jsonRequest({ ...material, unit_id }));
      assert.equal(created.status, 201);
      const row = await created.json();
      assert.deepEqual([row.name, row.sort_order], ["Audio", order]);
      assert.equal(requests.at(-1)[0], "COMMIT");
    }
    const loose = await wordsApi.POST(jsonRequest({ subject_id: "en", unit_id: null, word: "orange" }));
    assert.equal(loose.status, 201);
    assert.equal((await loose.json()).unit_id, null);
    await engine.exec("SET TIME ZONE 'Asia/Shanghai'");
    const replay = await review("retired", 3);
    assert.equal(replay.status, 200);
    const first = await replay.json();
    assert.deepEqual([first.id, first.interval, first.repetitions], ["1", 1, 1]);
    assert.ok(Math.abs(Date.parse(first.next_review) - Date.parse(first.last_review) - 86400000) < 3000);
    const second = await (await review("1", 2)).json();
    assert.deepEqual([second.interval, second.repetitions], [6, 2]);
    await engine.exec("ALTER TABLE study_words ADD CHECK (repetitions <= 2)");
    assert.equal((await review("retired", 3)).status, 500);
    assert.equal((await engine.query("SELECT repetitions FROM study_words WHERE id='1'")).rows[0].repetitions, 2);
    assert.equal((await review("absent", 0)).status, 404);
    await engine.exec("ALTER TABLE study_words ADD CHECK (word <> 'invalid')");
    await assert.rejects(importWords("en", parseImportRows('[{"word":"valid","meaning":"好"},{"word":"invalid","meaning":"坏"}]')));
    assert.equal((await engine.query("SELECT id FROM study_words WHERE word='valid'")).rows.length, 0);
    console.log("PostgreSQL in-memory integration passed with 205 units, 1101 materials and 2101 active words.");
  } finally {
    await engine.close();
  }
}
