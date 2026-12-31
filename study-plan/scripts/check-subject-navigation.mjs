import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

export async function checkSubjectNavigation(base, headers) {
  for (const [subject, id, visible, removed] of [
    ['English', '8bd6f79b-99f5-4e68-a961-872d60d260b1',
      ['/english/six-b', '/english/focus', '/english/final-exams', '/english/term-review', '/english-term/reading.webp', '/english/six', '/english/six-grammar', '/english/extension-practice/unit-', '/vocab', '/english/six-knowledge/'],
      ['/english/atlas', '/english/grammar', '/reading', '/listening/2026-11-09', '/phrases', '/grammar', '/sentences', '/sentence-structure', '/grammar-guide']],
    ['Math', '4ea6b4fe-bfd3-440f-b780-6d71c2011609',
      ['/math/six-lower', '/math/atlas', '/math/final-exams'],
      ['/national-day-math', '/national-day-math-practice', '/math/thinking', '/math/problem-bank', '/math/extension-bank', '/math/week']],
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
      assert.ok(navigation.includes('english-finals-title') && navigation.includes('我的试卷与成绩'),
        'Missing English exam and score directory');
      const subjectHome = "/subjects/" + id;
      const spring = subjectHome + "/english/six-b";
      const readSpring = async suffix => {
        const response = await fetch(base + spring + suffix, { headers, redirect: "error", signal: AbortSignal.timeout(15000) });
        assert.equal(response.status, 200, suffix);
        return response.text();
      };
      const lower = await readSpring("");
      const terms = lower.match(/<nav aria-label="英语学期"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
      assert.ok(terms?.includes(`href="${subjectHome}"`) && terms.includes(`href="${spring}"`));
      assert.match(terms, /aria-current="page"/);
      assert.ok(lower.includes(`href="${spring}/knowledge"`) && lower.includes(`href="${spring}/1/picture"`));
      assert.doesNotMatch(lower, /\/english\/(?:six-knowledge|term-review|final-exams|extension-practice)/);
      const guide = await readSpring("/knowledge");
      assert.ok(guide.includes("data-knowledge-hub") && guide.includes("查找知识点"));
      for (let n = 1; n <= 10; n++) {
        assert.ok(guide.includes(`href="${spring}/${n}"`) && guide.includes(`href="${spring}/${n}#spring-${n}-s1"`));
      }
      for (const n of [1, 10]) {
        const reader = await readSpring("/" + n);
        assert.ok(reader.includes("data-knowledge-reader") && reader.includes("data-knowledge-audio-controls"));
        assert.ok(reader.includes(`id="spring-${n}-s1"`) && reader.includes(`href="${spring}/${n}/practice"`));
        assert.ok(reader.includes(`href="${spring}?lesson=${n}"`) && !reader.includes("data-picture-words"));
      }
      const springPapers = await readSpring("?lesson=11");
      for (const paper of ["mid-a","mid-b","final-a","final-b"]) assert.ok(springPapers.includes(`href="${spring}/11/${paper}"`));
      const guest = await fetch(base + spring + "/knowledge", { signal: AbortSignal.timeout(10000) });
      assert.doesNotMatch(await guest.text(), /data-knowledge-hub|spring-1-s1/);
      const path = '/subjects/' + id + '/english/final-exams';
      const list = await fetch(base + path, { headers, signal: AbortSignal.timeout(15000) });
      assert.equal(list.status, 200);
      const html = await list.text();
      const rows = html.match(/<ol[^>]+aria-label="模拟试卷"[^>]*>([\s\S]*?)<\/ol>/)?.[1];
      assert.ok(rows, 'Missing English exam directory');
      const entries = [...rows.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/g)].map(m => m[1]);
      assert.equal(entries.length, 55);
      for (const [index, entry] of entries.entries()) {
        const id = index < 15 ? index + 41 : index - 14;
        assert.ok(entry.includes('href="' + path + '/' + id + '"'), 'Wrong link at position ' + (index + 1));
        assert.equal(entry.match(/<span\b[^>]*>(\d+)<\/span>/)?.[1], String(index + 1).padStart(2, "0"));
      }
      const source = await fetch(base + path + "?set=source", { headers, signal: AbortSignal.timeout(15000) });
      assert.equal(source.status, 200);
      const sourceRows = (await source.text()).match(/<ol[^>]+aria-label="模拟试卷"[^>]*>([\s\S]*?)<\/ol>/)?.[1];
      assert.ok(sourceRows);
      assert.equal((sourceRows.match(/<li\b/g) ?? []).length, 15);
      for (let id = 41; id <= 55; id++) assert.ok(sourceRows.includes('href="' + path + '/' + id + '"'));
      assert.ok(!rows.includes('download=') && html.includes('打印试卷') && html.includes('按作答状态筛选'));
      const scoresUrl = base + '/api/english/final-exams/scores';
      const scores = await fetch(scoresUrl, { headers, signal: AbortSignal.timeout(10000) });
      assert.equal(scores.status, 200);
      assert.match(scores.headers.get('cache-control') ?? '', /no-store/);
      assert.ok(Array.isArray((await scores.json()).scores));
      const anonymous = await fetch(scoresUrl, { redirect: 'manual', signal: AbortSignal.timeout(10000) });
      assert.equal(anonymous.status, 401);
      console.log('English exam directory and private score access verified.');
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
      const lower=base+home+'/math/six-lower';
      const getLower=async (suffix) => {
        const page=await fetch(lower+suffix,{headers,redirect:'error',signal:AbortSignal.timeout(15000)});
        assert.equal(page.status,200,suffix);
        return await page.text();
      };
      const lowerHome=await getLower('');
      const termNav = lowerHome.match(/<nav aria-label="数学学期"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
      assert.ok(termNav?.includes('href="' + home + '"') && termNav.includes('六年级上册'));
      assert.ok(termNav.includes('href="' + home + '/math/six-lower"') && termNav.includes('六年级下册'));
      assert.match(termNav, /aria-current="page"/);
      assert.doesNotMatch(lowerHome, /\/math\/(?:problem-bank|extension-bank|final-exams|week|atlas)"/);
      assert.ok(!navigation.includes("进入六下"), "Retire the mixed-term homepage banner");
      for(const group of ['review','practice','midterm','final']){
        assert.ok(lowerHome.includes('/math/six-lower/'+group),group);
        const html=await getLower('/'+group);
        if(group==='review'){
          const article = html.match(/<article class="atlas-article"[^>]*>([\s\S]*?)<\/article>/)?.[1];
          assert.ok(article?.includes('珍贵的水资源') && article.includes('营养午餐'));
          assert.equal((article.match(/class="toc-row"/g) ?? []).length, 7);
          assert.equal((article.match(/class="indexrow"/g) ?? []).length, 45);
          assert.equal((article.match(/<details>/g) ?? []).length, 7);
          assert.ok(article.includes('<mfrac>') && article.includes('千米/时'));
          for (const [, target] of article.matchAll(/href="#([^"]+)"/g)) {
            assert.ok(article.includes('id="' + target + '"'), 'Missing math review destination ' + target);
          }
          for (let i = 1; i <= 7; i++) assert.ok(article.includes('/math/six-lower/practice/' + i + '"'));
        }else{
          const total=group==='practice'?7:20;
          for(let n=1;n<=total;n++)assert.ok(html.includes('/math/six-lower/'+group+'/'+n+'"'));
        }
      }
      const lowerReview=await fetch(base+'/api/math/six-lower/review',{headers,signal:AbortSignal.timeout(15000)});
      assert.equal(lowerReview.status,200);
      assert.ok((await lowerReview.arrayBuffer()).byteLength>10000);
      for(const route of ['/practice/2?q=4','/midterm/1','/final/20','/final/20/print']){
        const page=await getLower(route);
        assert.ok(page.includes('六下数学')||page.includes('六年级下册数学'));
      }
      console.log('Sixth grade spring math navigation, papers and review verified.');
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
