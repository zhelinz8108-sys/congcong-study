// Runs only inside the existing production app. No raw records leave this process.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { randomBytes, createCipheriv, publicEncrypt, constants } from 'node:crypto';

const app = '/www/study-plan';
const recipientPublicKey = "-----BEGIN PUBLIC KEY-----\nMIIBojANBgkqhkiG9w0BAQEFAAOCAY8AMIIBigKCAYEAlkP10q4GaWqTex4qb3eR\nHhndOQ32ZTFY4It/eBVXPXyt3EAmCsvYpBx+wOQsAC86hRKpni2He0KtQeU/9S7J\nRjzEaRs/dItThBxCle3UZtoyH2N2jffAjg7pAQVIIDbiHGUOx9ax/NEyY3WS+kcZ\nyLWG1BfrIQJRM8ZgsKCQ5XQc+0+TYbMmfDN96014RtxDjDkFZkWBpt/6XP/o4bAG\nE0lSkUHC5Am8wrXXBhmbc11vuTxJE6BrZSHLsOkNv96Iwk/w7KUG7WzEpCKmr4r3\n7RL7VrFxOLyFKE1I3KW9cVAlxDEBUARAZsX/tAlOGvADCE/NaUfNkrWpnaUmyr3P\nkAKzOM3JnAcZtLhj5Aq5bqv7KaW4vTqGj4/KwPny+a68Rt0feQ2vdsvcdA17hD3t\nFoaqyLSuLCjXHB3uc6lQtK8vNJQXhAaHoa+HDRaTMFmZ+N29mUit5+W6y0eMlcJi\nqri/mGeFR7vuzEk3WezJ2EqcBIE/eQIFnHjnGpDohhRrAgMBAAE=\n-----END PUBLIC KEY-----\n";
const require = createRequire(path.join(app, 'package.json'));
let stage = 'runtime-env', pool;
function emitEncrypted(report) {
  const key = randomBytes(32), iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from('math-final-one-20261226'));
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(report), 'utf8'), cipher.final()]);
  const wrapped = publicEncrypt({ key: recipientPublicKey, padding: constants.RSA_PKCS1_OAEP_PADDING,
    oaepHash: 'sha256' }, key);
  const chunks = bytes => bytes.toString('base64').match(/.{1,240}/g) || [];
  console.log(JSON.stringify({ status: 'encrypted-readonly-learning-progress', version: 1,
    algorithm: 'RSA-OAEP-SHA256+A256GCM', iv: iv.toString('base64'), tag: cipher.getAuthTag().toString('base64'),
    wrappedKey: chunks(wrapped), ciphertext: chunks(ciphertext) }));
}
function plain(html) {
  return String(html ?? '').replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/ig, '（图）')
    .replace(/<mfrac\b[^>]*>\s*<mn>([^<]*)<\/mn>\s*<mn>([^<]*)<\/mn>\s*<\/mfrac>/g, '($1/$2)')
    .replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g,' ').trim().slice(0,500);
}
function summary(row, at) {
  if (!row) return {status:'no-submission',at};
  assert.equal(row.paper,1);
  const {score,correct} = row.grade;
  assert.equal(correct.length,50);
  assert.ok(correct.every(v => typeof v==='boolean'));
  assert.equal(score,2*correct.filter(Boolean).length);
  const wrong=correct.flatMap((v,i)=>v ? [] : [i+1]);
  const sections = [[1,12],[13,26],[27,32],[33,38],[39,43],[44,50]].map(([lo,hi])=>({
    lo,hi,correct:correct.slice(lo-1,hi).filter(Boolean).length
  }));
  return {status:'submitted',at,submittedAt:new Date(row.submitted_at).toISOString(),score,wrong,sections};
}
function diagnostic(paper, answers, wrong) {
  return wrong.map(n => {
    const q=paper.questions[n-1], k=paper.keys[n-1];
    const parts=q.fields.map((field,i)=>{
      const display=v=>String(v).split(',').map(a=>plain(field.options?.find(x=>x.value===a)?.html)).filter(Boolean).join(' | ');
      const given=answers[field.id],expected=k.values[i];
      return {label:plain(field.label),given,expected,unit:field.unit,
        picked:field.options ? display(given) : undefined, target:field.options ? display(expected) : undefined};
    });
    return {n,stem:plain(q.stem),parts,solution:plain(k.explanation),work:answers['work.'+n]?.slice(0,400)};
  });
}
function selftest() {
  const row={paper:1,submitted_at:'2026-01-01T00:00:00Z',grade:{score:96,correct:Array.from({length:50},(_,i)=>i!==0&&i!==49)}};
  const sample=summary(row,'test');
  assert.deepEqual(sample.wrong,[1,50]);
  assert.deepEqual(sample.sections.map(x=>x.correct),[11,14,6,6,5,6]);
  assert.equal(summary(null,'test').status,'no-submission');
  assert.throws(()=>summary({...row,paper:2},'test'));
  assert.throws(()=>summary({...row,grade:{...row.grade,score:98}},'test'));
  const result=diagnostic({questions:[{stem:'<b>5+6</b>',fields:[{label:'结果',id:'1.1'}]}],keys:[{values:['11'],explanation:'5+6=11'}]}, {'1.1':'12','2.1':'OMIT','work.2':'OMIT'}, [1]);
  assert.equal(result[0].stem,'5+6');
  assert.equal(result[0].parts[0].given,'12');
  assert.ok(!JSON.stringify(result).includes('OMIT'));
  console.log('Synthetic checks passed');
}

async function run() {
  stage = 'runtime-cwd';
  assert.equal(fs.realpathSync(process.cwd()), fs.realpathSync(app));
  process.env.NODE_ENV = 'production';
  process.env.PGOPTIONS = `${process.env.PGOPTIONS || ''} -c default_transaction_read_only=on -c statement_timeout=15000 -c idle_in_transaction_session_timeout=20000`;
  // Load the existing service environment through the app's normal env SDK.
  // Credentials stay in this remote process and are never logged or exported.
  stage = 'runtime-service-env';
  const envLoader = require('@next/env'), silent = { info() {}, error() {} };
  const envFile = fs.openSync('/etc/study-plan.env', fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW);
  try {
    const info = fs.fstatSync(envFile);
    // Use the exact service configuration as installed. Reading it does not
    // require changing its ownership or permissions to a newly imposed policy.
    assert.ok(info.isFile() && info.size <= 131072);
    const [, serviceEnv] = envLoader.processEnv([{ path: '/etc/study-plan.env',
      contents: fs.readFileSync(envFile, 'utf8'), env: {} }], app, silent, true);
    envLoader.updateInitialEnv(serviceEnv || {});
  } finally { fs.closeSync(envFile); }
  envLoader.loadEnvConfig(app, false, silent);
  const { Pool } = require('pg');
  pool = new Pool({ connectionString: process.env.DATABASE_URL,
    host: process.env.PGHOST || '127.0.0.1', port: Number(process.env.PGPORT || 5432),
    database: process.env.PGDATABASE || 'study_plan', user: process.env.PGUSER || 'study_plan',
    password: process.env.PGPASSWORD, max: 1, connectionTimeoutMillis: 10000,
    options: process.env.PGOPTIONS });
  stage = 'database-connect';
  const client = await pool.connect();
  let record, at;
  try {
    stage='read-only';
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const guard=await client.query("SELECT current_setting('transaction_read_only') AS readonly, transaction_timestamp() AS captured_at");
    assert.equal(guard.rows[0].readonly,'on');
    at=guard.rows[0].captured_at.toISOString();
    stage='paper-one';
    const {rows}=await client.query(
      'SELECT paper,grade,submitted_at,answers FROM math_final_papers WHERE student_id=$1 AND paper=1 AND submitted_at IS NOT NULL AND grade IS NOT NULL LIMIT 1',
      ['congcong']);
    record=rows[0];
  } finally {
    try { await client.query('ROLLBACK'); } finally { client.release(); await pool.end(); }
  }
  stage='validate';
  const report=summary(record,at);
  if (record) {
    try {
      // Same release reader and grading functions as the app's examination tests.
      stage='edition';
      const { loadHolidayTestModule }=await import(pathToFileURL(path.join(app,'scripts/holiday-math-test-utils.mjs')));
      const { decryptEnglishSixKnowledge }=await loadHolidayTestModule('src/server/english-six-knowledge-envelope.ts');
      const metadata=JSON.parse(fs.readFileSync('src/data/math-final-assessment.json','utf8'));
      const sealed=JSON.parse(fs.readFileSync('content/grade-six-reviews/math-final-assessment.encrypted.json','utf8'));
      const buffer=Buffer.from(decryptEnglishSixKnowledge(sealed,process.env.HOLIDAY_MATH_700_KEY.trim()),'base64');
      const { createHash } = await import('node:crypto');
      assert.equal(createHash('sha256').update(buffer).digest('hex'),metadata.sha256);
      const { brotliDecompressSync }=await import('node:zlib');
      const paper=JSON.parse(brotliDecompressSync(buffer,{maxOutputLength:2000000}).toString('utf8'))[0];
      assert.equal(paper.questions.length,50);
      stage='recheck';
      const {gradeExam,cleanExamValues}=await loadHolidayTestModule('src/server/math-final-grading.ts');
      const values=cleanExamValues(paper.questions,record.answers,true);
      const now=gradeExam(paper,values);
      report.discrepancies=now.correct.flatMap((c,i)=>c===record.grade.correct[i]?[]:[i+1]);
      report.verifiedPoints=now.score;
      stage='feedback';
      report.missed=diagnostic(paper,values,report.wrong);
    } catch { report.feedbackUnavailableAt=stage; }
  }
  emitEncrypted(report);
}

if (process.argv[2] === '--selftest') selftest();
else try { await run(); }
catch (error) {
  if (pool && !pool.ending) await pool.end().catch(() => {});
  const allowedCodes = new Set(['28P01', '28000', 'ECONNREFUSED', 'ENOTFOUND', '42P01',
    '42703', '57014', 'ERR_MODULE_NOT_FOUND', 'MODULE_NOT_FOUND', 'ERR_UNSUPPORTED_RESOLVE_REQUEST', 'ERR_ASSERTION']);
  emitEncrypted({ status: 'readonly-learning-progress-failed', stage,
    code: allowedCodes.has(error?.code) ? error.code : 'unclassified' });
}
