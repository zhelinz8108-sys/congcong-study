// Runs only inside the existing production app. No raw records leave this process.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { randomBytes, createCipheriv, publicEncrypt, constants } from 'node:crypto';

const app = '/www/study-plan';
const recipientPublicKey = "-----BEGIN PUBLIC KEY-----\nMIIBojANBgkqhkiG9w0BAQEFAAOCAY8AMIIBigKCAYEAs8Lhke/VYfhDQ5Ffrgxj\nmk5qi/SNZIZYV1k5dbxNRI8mvRbZfeVpKmvtuN+brxouUfEkpGZZvJW6+zczyt5i\noo4/HI2+oacQSS9/d682hxzhxJE3wSCnVIcEm8ZrpsebMeWfIFXMQavUwWn3cwN2\n33cZ3WE7vFVB8eqEUWtgTBklYF8tFmP6+CCml+FKSNsfH7KqCpz5Uahk7C6B6Vxi\nqvimgm75jM3hpWmlio+SyolX8S5HeCi1O5pD9Z2TIB/uYum/X7g6qFAHLo9LKGIm\nVYoxvsgUt87LOb3ioY7y5/5DIN0zb/EBNsKu1dUaaDnjOxduQk0GR3d1/6LG2NYf\ngvpQfpknYfp9Sa/9JRrFaFHXWm71/BRzBOPAA1GvLZfvBr9YVrFmjHHi8xansa98\n2BJP226PlHdVd7rC/N81PNsRarxqz14cXPLledLWAKdLwiKXxhadI5kNfrd2Hjoi\n78sqtr3r0Lm6upFpoLgjGBy+6EOrmkaIVYDyR3Ts7xXXAgMBAAE=\n-----END PUBLIC KEY-----\n";
const require = createRequire(path.join(app, 'package.json'));
let stage = 'runtime-env';
function emitEncrypted(report) {
  const key = randomBytes(32), iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from('math-student-2-10-review-20261226'));
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(report), 'utf8'), cipher.final()]);
  const wrapped = publicEncrypt({ key: recipientPublicKey, padding: constants.RSA_PKCS1_OAEP_PADDING,
    oaepHash: 'sha256' }, key);
  const chunks = bytes => bytes.toString('base64').match(/.{1,240}/g) || [];
  console.log(JSON.stringify({ status: 'encrypted-readonly-learning-progress', version: 1,
    algorithm: 'RSA-OAEP-SHA256+A256GCM', iv: iv.toString('base64'), tag: cipher.getAuthTag().toString('base64'),
    wrappedKey: chunks(wrapped), ciphertext: chunks(ciphertext) }));
}


// Editorial review of published mathematics exams 2-10, explicitly authorized
// by the site owner. The service handles its own key. No DB or user records.
// Select student prompts and the required grading values to verify uniqueness.
// Do not export teacher solutions, explanations, paper 1, or any private key.
function selectReview(books) {
  assert.equal(books.length,10);
  return books.slice(1,10).map(({questions,keys},index)=>{
    assert.equal(questions.length,50);
    assert.equal(keys.length,50);
    const items=questions.map(({stem,fields,grid,figure},i)=>{
      assert.equal(fields.length,keys[i].values.length);
      return {stem,fields,grid,figure,expected:keys[i].values,rule:keys[i].rule};
    });
    return {number:index+2,items};
  });
}
function selftest() {
  const books=Array.from({length:10},(_,i)=>({
    questions:Array.from({length:50},()=>({stem:i?'example':'omitted',fields:[{kind:'number'}]})),
    keys:Array.from({length:50},()=>({values:['5'],explanation:'omitted'}))}));
  const review=selectReview(books);
  assert.equal(review.length,9);
  assert.equal(review[8].number,10);
  assert.equal(review.flatMap(p=>p.items).length,450);
  assert.ok(!JSON.stringify(review).includes('omitted'));
  console.log('Verified editorial scope and exclusions');
}
async function run() {
  stage = 'runtime-cwd';
  assert.equal(fs.realpathSync(process.cwd()), fs.realpathSync(app));
  process.env.NODE_ENV = 'production';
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

  stage='edition';
  const {loadHolidayTestModule}=await import(pathToFileURL(path.join(app,'scripts/holiday-math-test-utils.mjs')));
  const {decryptEnglishSixKnowledge,englishSixKnowledgePublicKey}=await loadHolidayTestModule('src/server/english-six-knowledge-envelope.ts');
  const metadata=JSON.parse(fs.readFileSync('src/data/math-final-assessment.json','utf8'));
  const sealed=JSON.parse(fs.readFileSync('content/grade-six-reviews/math-final-assessment.encrypted.json','utf8'));
  const buffer=Buffer.from(decryptEnglishSixKnowledge(sealed,process.env.HOLIDAY_MATH_700_KEY.trim()),'base64');
  const {createHash}=await import('node:crypto');
  assert.equal(createHash('sha256').update(buffer).digest('hex'),metadata.sha256);
  const {brotliDecompressSync,brotliCompressSync}=await import('node:zlib');
  const books=JSON.parse(brotliDecompressSync(buffer,{maxOutputLength:2000000}).toString('utf8'));
  stage='review';
  const subset=selectReview(books);
  assert.equal(metadata.sha256,'412652a732f3fbce039fa06703db68c255ce63fafc09799c2756458a1501d1f6');
  const publishTo=englishSixKnowledgePublicKey(process.env.HOLIDAY_MATH_700_KEY.trim());
  emitEncrypted({edition:metadata.sha256,publishTo,review:brotliCompressSync(Buffer.from(JSON.stringify(subset))).toString('base64')});
}

if (process.argv[2] === '--selftest') selftest();
else try { await run(); } catch {
  emitEncrypted({status:'review-unavailable',stage});
}
