// Runs only inside the existing production app. No raw records leave this process.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { randomBytes, createCipheriv, publicEncrypt, constants } from 'node:crypto';

const app = '/www/study-plan';
const recipientPublicKey = "-----BEGIN PUBLIC KEY-----\nMIIBojANBgkqhkiG9w0BAQEFAAOCAY8AMIIBigKCAYEAicXlag3z/JJQMHCClVFd\nBi198tS8A12K1/QRdd7Yh++pFeXZIVo2b91vUWIGL/+vi7MICrBOvmv4GTKkI+D6\nQF3egqquxusPTKkEvW+EKaXMXUAKXY7BjB2BD7eTZgpFhMNVE93NY0A4VZf4ayTT\nlO26kLIOaW9NU0/CAP6jCO0UHsXkAazA7dnIPM83rWeXnztogFCA18pyqOZBZ1pd\njJcbq+q25jKH9ltbRQoJL/emwMRTGcMfYaCoU5w0nh99nD0Co+M8J3W4EqqvbnBm\nVz2YF7Bl7U3ZeikVr198nXG+atSL9I/+5AulwloC5rqPED8JQxxzUOIdoNxJHlvn\nylPK//GMf09+VstPQYCS21lHzQYhrhRBo8MyfBZ5BvfzDuJx6fEZnE5pP5XOh24i\n0Zz0jx4g08gQ3rML6n6qOZfUb/MKxEy/grZpe5q+iWTeFJsIgvip9u5MRJcd0AUg\nddWri1sjRsSe6zhshtpZGEdCr4OefpLB18+86qpBra4XAgMBAAE=\n-----END PUBLIC KEY-----\n";
const require = createRequire(path.join(app, 'package.json'));
let stage = 'runtime-env';
function emitEncrypted(report) {
  const key = randomBytes(32), iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from('math-style-20261226'));
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(report), 'utf8'), cipher.final()]);
  const wrapped = publicEncrypt({ key: recipientPublicKey, padding: constants.RSA_PKCS1_OAEP_PADDING,
    oaepHash: 'sha256' }, key);
  const chunks = bytes => bytes.toString('base64').match(/.{1,240}/g) || [];
  console.log(JSON.stringify({ status: 'encrypted-readonly-learning-progress', version: 1,
    algorithm: 'RSA-OAEP-SHA256+A256GCM', iv: iv.toString('base64'), tag: cipher.getAuthTag().toString('base64'),
    wrappedKey: chunks(wrapped), ciphertext: chunks(ciphertext) }));
}

import {createHash} from 'node:crypto';
import {brotliDecompressSync} from 'node:zlib';
import {loadHolidayTestModule} from '/www/study-plan/scripts/holiday-math-test-utils.mjs';
assert.equal(process.cwd(),app);
const {decryptEnglishSixKnowledge:open}=await loadHolidayTestModule('src/server/english-six-knowledge-envelope.ts');
const read=name=>JSON.parse(fs.readFileSync(name,'utf8'));
const asset=meta=>{
 const chunks=[];
 for(let i=0;i<(meta.parts??1);i++){
  const file=meta.id+(i?'-'+(i+1):'')+'.encrypted.json';
  chunks.push(Buffer.from(open(read('content/grade-six-reviews/'+file),process.env.HOLIDAY_MATH_700_KEY.trim()),'base64'));
 }
 const bytes=Buffer.concat(chunks);
 assert.equal(createHash('sha256').update(bytes).digest('hex'),meta.sha256);
 return bytes;
};
const AdmZip=require('adm-zip');
const pack=new AdmZip(asset(read('src/data/grade-six-reviews.json').find(a=>a.id==='math-final-pack')));
const original=JSON.parse(brotliDecompressSync(asset(read('src/data/math-final-assessment.json')),{maxOutputLength:5000000}));
const sample=original.slice(0,10).map(({questions})=>questions.map(({figure})=>figure).filter(Boolean));
const pdf=(num,name)=>pack.readFile(name+'/第0'+num+'卷-'+name+'.pdf').toString('base64');
emitEncrypted({sample,student1:pdf(1,'学生卷'),student2:pdf(2,'学生卷'),student9:pdf(9,'学生卷'),answers1:pdf(1,'答案解析')});
