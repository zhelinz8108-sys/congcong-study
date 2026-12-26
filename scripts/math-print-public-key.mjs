// The release author needs the existing recipient's public key only.
import {loadHolidayTestModule} from '/www/study-plan/scripts/holiday-math-test-utils.mjs';
import {createPublicKey} from 'node:crypto';
const mod=await loadHolidayTestModule('src/server/english-six-knowledge-envelope.ts');
const key=createPublicKey(mod.englishSixKnowledgePublicKey(process.env.HOLIDAY_MATH_700_KEY.trim()));
if (key.type!=='public'||key.asymmetricKeyType!=='x25519') throw Error("Wrong public key");
console.log(key.export({format:"pem",type:"spki"}));
