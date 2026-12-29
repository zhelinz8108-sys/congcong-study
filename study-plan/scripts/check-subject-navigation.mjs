import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

export async function checkSubjectNavigation(base, headers) {
  for (const [subject, id, visible, removed] of [
    ['English', '8bd6f79b-99f5-4e68-a961-872d60d260b1',
      ['/english/focus', '/english/final-exams', '/english/term-review', '/english-term/reading.webp', '/english/six', '/english/six-grammar', '/english/extension-practice/unit-', '/vocab', '/english/six-knowledge/'],
      ['/english/atlas', '/english/grammar', '/reading', '/listening/2026-11-09', '/phrases', '/grammar', '/sentences', '/sentence-structure', '/grammar-guide']],
    ['Math', '4ea6b4fe-bfd3-440f-b780-6d71c2011609',
      ['/math/atlas', '/math/problem-bank', '/math/extension-bank', '/math/final-exams', '/math/week'], ['/national-day-math', '/national-day-math-practice', '/math/thinking']],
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
      assert.ok(navigation.includes('english-finals-title') && navigation.includes('?set=written') && navigation.includes('?set=advanced') && navigation.includes('?set=sprint'),
        'Missing featured exam set navigation');
      assert.ok(navigation.includes('/english-knowledge/') && navigation.includes('选择单元'), 'Missing illustrated unit picker');
      assert.ok(!navigation.includes('/english/annual-knowledge'), 'Duplicate English knowledge entry');
      assert.doesNotMatch(navigation, /desc:"(?:Reading|Listening|Speaking|Writing)"/, 'Retired English skill shortcut');
    }
    assert.ok(navigation === await readFile('.next' + homeChunk.slice('/_next'.length), 'utf8'),
      'The homepage must load this release’s navigation.');
    for (const suffix of visible) assert.ok(navigation.includes(suffix), `Missing ${subject} home link: ${suffix}`);
    for (const suffix of removed) assert.ok(!navigation.includes('}' + suffix + '`'), `Unexpected ${subject} home link: ${suffix}`);
    console.log(`${subject} homepage navigation verified.`);
    if (subject === 'Math') {
      const home = '/subjects/' + id;
      assert.ok(!navigation.includes('/math/thinking') && !navigation.includes('数学思维拔高与易错题专项'));
      for (const path of ['', '/open', '/reason', '/geometry?q=1', '/transfer', '/traps']) {
        const oldPage = await fetch(base + home + '/math/thinking' + path, {headers, redirect:'manual', signal:AbortSignal.timeout(10000)});
        assert.equal(oldPage.status, 308, path);
        assert.equal(new URL(oldPage.headers.get('location'), base).pathname, home, path);
      }
      console.log('Retired math thinking routes redirect to the subject homepage.');
      const week = home + '/math/week';
      const read = async (suffix) => {
        const response = await fetch(base + week + suffix, {headers, redirect:'error', signal:AbortSignal.timeout(10000)});
        assert.equal(response.status,200);
        return response.text();
      };
      const schedule = await read('');
      assert.ok(schedule.includes('七天数学专项训练') && schedule.includes('/math/final-exams/4'));
      for (let day = 1; day <= 7; day++) {
        assert.ok(schedule.includes(week + '/day' + day + '?q='), 'Missing day ' + day);
        const first = await read('/day' + day + '?q=1');
        assert.ok(first.includes('今日安排') && first.includes('<article') && first.includes('<fieldset'), 'Day ' + day);
        if ([1,3,4,5].includes(day)) assert.ok(first.includes('放大题图'), 'Missing diagram on day ' + day);
      }
      console.log('Math training week verified.');
    }
  }
}
