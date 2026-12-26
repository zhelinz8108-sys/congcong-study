import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

export async function checkSubjectNavigation(base, headers) {
  for (const [subject, id, visible, removed] of [
    ['English', '8bd6f79b-99f5-4e68-a961-872d60d260b1',
      ['/english/final-exams', '/english/term-review', '/english/six', '/english/six-grammar', '/english/extension-practice/unit-', '/vocab', '/english/six-knowledge/'],
      ['/english/atlas', '/english/grammar', '/reading', '/listening/2026-11-09', '/phrases', '/grammar', '/sentences', '/sentence-structure', '/grammar-guide']],
    ['Math', '4ea6b4fe-bfd3-440f-b780-6d71c2011609',
      ['/math/atlas', '/math/problem-bank', '/math/extension-bank', '/math/final-exams'], ['/national-day-math', '/national-day-math-practice']],
  ]) {
    const page = await fetch(base + '/subjects/' + id, {headers, signal: AbortSignal.timeout(10000)});
    assert.equal(page.status, 200);
    const scripts = [...(await page.text()).matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)];
    const homeChunk = scripts.map(match => decodeURIComponent(match[1].split('?')[0]))
      .find(src => /^\/_next\/static\/chunks\/app\/subjects\/\[id\]\/page-[\w-]+\.js$/.test(src));
    assert.ok(homeChunk, 'The subject homepage must serve its compiled navigation.');
    const asset = await fetch(base + homeChunk, {headers, signal: AbortSignal.timeout(10000)});
    assert.equal(asset.status, 200);
    const navigation = await asset.text();
    if (subject === 'English') {
      assert.ok(navigation.includes('/english-knowledge/') && navigation.includes('选择单元'), 'Missing illustrated unit picker');
      assert.ok(!navigation.includes('/english/annual-knowledge'), 'Duplicate English knowledge entry');
      assert.doesNotMatch(navigation, /desc:"(?:Reading|Listening|Speaking|Writing)"/, 'Retired English skill shortcut');
    }
    assert.ok(navigation === await readFile('.next' + homeChunk.slice('/_next'.length), 'utf8'),
      'The homepage must load this release’s navigation.');
    for (const suffix of visible) assert.ok(navigation.includes(suffix), `Missing ${subject} home link: ${suffix}`);
    for (const suffix of removed) assert.ok(!navigation.includes('}' + suffix + '`'), `Unexpected ${subject} home link: ${suffix}`);
    console.log(`${subject} homepage navigation verified.`);
  }
}
