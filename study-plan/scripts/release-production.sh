#!/usr/bin/env bash
# Run as root after uploading a fresh study-plan/ tree to the release directory.
# This deliberately preserves the installed HTTPS, systemd and secret settings.
set -Eeuo pipefail
umask 077

fail() { printf 'Release stopped: %s\n' "$*" >&2; exit 1; }

# Internal modes run under transient systemd services, with the same environment
# file as production. No secrets are interpolated into command lines or logs.
if [[ ${1:-} == --worker ]]; then
  [[ $# == 4 || ( $# == 5 && ${2:-} == verify && ${5:-} == directory-only-paper-3 ) ]] || fail 'Invalid worker arguments.'
  mode=$2; work=$3; argument=$4
  cd -- "$work"
  export NODE_ENV=production STORAGE_ROOT=${STORAGE_ROOT:-/var/lib/study-plan/uploads}
  export ALLOW_LOCAL_DATA_FALLBACK=false STUDY_PLAN_BUILD_DIR=.next
  export ASSET_BASE_URL=${ASSET_BASE_URL:-https://media.githubusercontent.com/media/zhelinz8108-sys/congcong-study/main/study-plan/public}
  export NODE_OPTIONS=--max-old-space-size=768 STUDY_PLAN_LOW_MEMORY_BUILD=1
  export PGOPTIONS="${PGOPTIONS:+$PGOPTIONS }-c default_transaction_read_only=on"
  case "$mode" in
    build)
      # nginx reads .next/static directly; application output needs normal read
      # permissions. Preserved environment files retain their original modes.
      umask 022
      build_check() {
        local step=$1; shift
        if "$@"; then return 0; fi
        printf '::error title=Release validation stage::%s\n' "$step"
        return 1
      }
      build_check dependencies npm ci --include=dev
      build_check english-vocab-rounds node scripts/test-english-vocab-sessions.mjs
      build_check english-vocab-feedback node scripts/test-interactive-vocab-feedback.mjs
      build_check version npm run test:version
      build_check final-exam-grading node scripts/prepare-math-final-edition.mjs
      build_check final-choice-print node scripts/prepare-math-final-edition.mjs --choices
      build_check final-choice-print python3 -I scripts/retire-final-print-tools.py
      build_check final-exam-grading node scripts/test-math-final-grading.mjs
      build_check final-results node scripts/test-grade6-bank-result-release.mjs
      build_check grammar-reader node scripts/test-english-six-reader-practice.mjs --source
      build_check english-knowledge node scripts/test-english-six-knowledge-server.mjs
      build_check english-knowledge node scripts/test-english-six-knowledge-release.mjs
      build_check english-knowledge node scripts/test-english-six-grammar.mjs
      build_check english-knowledge node scripts/test-english-six-knowledge-speech.mjs
      build_check english-knowledge node scripts/test-english-knowledge-speech.mjs
      build_check english-six-new-only node scripts/test-english-six-new-only.mjs
      build_check english-knowledge node scripts/test-english-source-finals.mjs
      build_check extension-content node scripts/check-extension-practice-content.mjs
      build_check english-short-choices node scripts/test-english-extension-short-choices.mjs
      build_check dated-listening node scripts/test-dated-listening-api.mjs
      build_check next-build npm run build -- --webpack
      build_check public-playback python3 -I scripts/stage-playback.py --restore
      # These checks read the restored images and recordings. Complete them
      # inside the isolated build worker before preflight or activation.
      build_check chinese-seal npm run test:chinese-six:sealed
      build_check chinese npm run test:chinese-six
      build_check architecture npm run test:architecture
      build_check mathematics npm run test:grade6-bank
      ;;
    serve)
      [[ $argument == 3002 ]] || fail 'Invalid preflight port.'
      exec /usr/bin/node node_modules/next/dist/bin/next start -p 3002 -H 127.0.0.1
      ;;
    verify)
      [[ $argument == 3001 || $argument == 3002 ]] || fail 'Invalid verification port.'
      /usr/bin/node scripts/check-release-version.mjs "$argument"
      /usr/bin/node scripts/check-extension-practice-content.mjs "$argument"
      /usr/bin/node --input-type=module - "$argument" "${5:-}" <<'NODE'
import assert from 'node:assert/strict';
import { createHash, createHmac } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import nextEnv from '@next/env';
nextEnv.loadEnvConfig(process.cwd());
const port = process.argv[2];
const directoryOnlyPaper3 = process.argv[3] === 'directory-only-paper-3';
const base = `http://127.0.0.1:${port}`;
const notify = async method => fetch(base + '/dot/mcp', {
  method: 'POST', headers: {'Content-Type':'application/json'}, signal: AbortSignal.timeout(10000),
  body: JSON.stringify({jsonrpc:'2.0',id:1,method})
});
assert.equal((await (await notify('events/list')).json()).result.events[0].name, 'practice.completed');
assert.equal((await notify('events/subscribe')).status, 401);
const protectedResource = await fetch(base + '/.well-known/oauth-protected-resource/dot/mcp');
assert.equal((await protectedResource.json()).resource, 'https://congcong-study.cn/dot/mcp');
const health = await fetch(`${base}/api/health`, {signal: AbortSignal.timeout(10000)});
assert.equal(health.status, 200);
const result = await health.json();
assert.equal(result.status, 'ok');
assert.equal(result.checks.database, true);
assert.equal(result.checks.storage, true);
const secret = (process.env.FAMILY_ACCESS_SECRET || '').trim() || (process.env.FAMILY_ACCESS_PASSWORD || '').trim();
assert.ok(secret && (process.env.FAMILY_ACCESS_PASSWORD || '').trim(), 'Family access must be configured.');
const payload = `v1.${Date.now() + 30 * 60 * 1000}`;
const token = `${payload}.${createHmac('sha256', secret).update(payload).digest('base64url')}`;
const headers = {Cookie: `congcong_family_access=${token}`};
const { checkSubjectNavigation } = await import("./scripts/check-subject-navigation.mjs");
await checkSubjectNavigation(base, headers);
const catalogueResponse = await fetch(base + '/api/subjects', {headers, signal: AbortSignal.timeout(20000)});
assert.equal(catalogueResponse.status, 200);
const catalogue = await catalogueResponse.json();
for (const [subject, name, existingHub, count, sample, expectedRows] of [
  ['chinese', '语文', 'six', 45, 'word-index-01', 9],
  ['english', '英语', 'six-knowledge', 55, 'level-two-01', 60],
]) {
  const id = catalogue.find(entry => entry.name === name)?.id;
  assert.ok(id, 'Missing subject homepage: ' + name);
  const home = '/subjects/' + id + '/' + subject;
  const directory = home + (subject === 'english' ? '/six-knowledge' : '/annual-knowledge');
  const topicPath = directory + (subject === 'english' ? '/topics/' : '/');
  const read = async (route, family = true) => {
    const response = await fetch(base + route, {headers: family ? headers : {}, signal: AbortSignal.timeout(20000)});
    assert.equal(response.status, 200, route);
    return response.text();
  };
  const index = await read(directory);
  if (subject === 'chinese') {
    const { checkChineseTerm } = await import("./scripts/check-chinese-term-release.mjs");
    await checkChineseTerm(base, home, headers);
    assert.ok((await read(home + '/' + existingHub)).includes('href="' + directory + '"'), 'Missing annual knowledge entrance: ' + subject);
  } else {
    assert.ok(index.includes('data-knowledge-hub') && index.includes('/english-knowledge/cover.webp'));
    assert.ok(!index.includes('href="' + home + '/annual-knowledge'));
    const previous = await fetch(base + home + '/annual-knowledge/' + sample, {headers, signal: AbortSignal.timeout(15000)});
    assert.equal(new URL(previous.url).pathname, topicPath + sample);
    await previous.arrayBuffer();
  }
  assert.equal((index.match(/data-annual-chapter="/g) || []).length, count, directory);
  const chapter = await read(topicPath + sample);
  if (subject === 'english') assert.match(chapter, /data-picture-(?:prompt|words)=/);
  const article = chapter.match(/<article [^>]*data-annual-section="[^"]+"[^>]*>([\s\S]*?)<\/article>/)?.[1];
  assert.ok(article, 'Missing native annual chapter: ' + subject);
  assert.equal((article.match(/<tbody>([\s\S]*?)<\/tbody>/)?.[1].match(/<tr>/g) || []).length, expectedRows, sample);
  assert.doesNotMatch(article, /<(iframe|embed|object)\b/i);
  assert.doesNotMatch(await read(topicPath + sample, false), /data-annual-section|data-annual-chapter|data-picture-prompt|data-picture-words/);
  console.log('Annual native knowledge verified on port ' + port + ': ' + directory + ' (' + count + ' chapters)');
}
assert.equal((await fetch(base + '/practice-reports/rounds', {signal: AbortSignal.timeout(10000)})).status, 401);
const reportPage = await fetch(base + '/practice-reports', {headers, signal: AbortSignal.timeout(10000)});
assert.equal(reportPage.status, 200);
assert.match(await reportPage.text(), /练习报告授权/);
if (port === '3001') {
  const reportAccess = await fetch(base + '/api/practice-reports/access', {headers, signal: AbortSignal.timeout(10000)});
  assert.equal(reportAccess.status, 200);
  assert.deepEqual(Object.keys(await reportAccess.json()), ['startsAt']);
  console.log('Practice report settings, private feed and grant table verified.');
  const { verifyGradedWordbookRoutes } = await import(pathToFileURL(path.resolve('scripts/check-graded-wordbooks.mjs')));
  await verifyGradedWordbookRoutes(base, headers);
}
const guides = JSON.parse(await readFile('src/data/grade-six-reviews.json', 'utf8'));
const printEdition = JSON.parse(await readFile('src/data/math-final-choice-print.json','utf8'));
for (const guide of guides) {
  const currentPrint = printEdition.assets.find(a=>a.id === guide.id.replace(/^math-final-/,'math-choice-print-'));
  const url = `${base}/api/grade-six-reviews/${guide.id}`;
  // These combined downloads include paper 3. HEAD verifies the edition
  // hash server-side without streaming any part of the paper or answer key.
  const metadataOnly = directoryOnlyPaper3 && ['math-final-student','math-final-answers','math-final-pack'].includes(guide.id);
  const response = await fetch(url, {headers, signal: AbortSignal.timeout(20000),
    ...(metadataOnly ? {method:'HEAD', redirect:'error'} : {})});
  if (response.status === 403 && ['math-final-answers','math-final-pack'].includes(guide.id)) {
    assert.equal((await fetch(url, {method: 'HEAD'})).status, 401);
    continue;
  }
  assert.equal(response.status, 200, guide.id);
  assert.equal(response.headers.get('content-type'), guide.type);
  if (metadataOnly) {
    assert.match(response.headers.get('x-content-length') ?? '', /^[1-9]\d*$/);
    assert.equal(response.body, null);
    assert.equal((await fetch(url, {method:'HEAD', redirect:'error'})).status, 401);
    continue;
  }
  const bytes = new Uint8Array(await response.arrayBuffer());
  assert.equal(createHash('sha256').update(bytes).digest('hex'), currentPrint?.sha256 ?? guide.sha256, guide.id);
  assert.equal((await fetch(url, {method: 'HEAD'})).status, 401);
  if (guide.id === 'math') {
    assert.match(response.headers.get('content-disposition'), /^inline;/);
    const {getDocumentProxy} = await import('unpdf');
    const pdf = await getDocumentProxy(bytes);
    try {
      assert.equal(pdf.numPages, 58);
      const samples = new Map([[1, '全知识点图解'], [3, '分数除法与倒数'], [32, '认识圆'], [58, '位置与方向']]);
      let links = 0;
      for (let n = 1; n <= pdf.numPages; n++) {
        const page = await pdf.getPage(n);
        links += (await page.getAnnotations()).filter(item => item.subtype === 'Link').length;
        const items = (await page.getTextContent()).items.map(item => item.str ?? '');
        for (const item of items) {
          assert.doesNotMatch(item, /(?:\d|[acn])[/／⁄∕](?:\d|[bd])/, 'Unstacked fraction in PDF on page ' + n);
        }
        if (samples.has(n)) {
          const text = items.join('').normalize('NFKC').replace(/\s/g, '');
          assert.ok(text.includes(samples.get(n)), 'Unexpected original PDF page ' + n);
        }
      }
      assert.equal(links, 280);
    } finally {
      await pdf.destroy();
    }
  }
}
for (const [subjectPage, guide] of [
  ['/subjects/4ea6b4fe-bfd3-440f-b780-6d71c2011609/math/grade-6', 'math'],
  ['/subjects/8bd6f79b-99f5-4e68-a961-872d60d260b1/english/six', 'english'],
]) {
  const response = await fetch(base + subjectPage, {headers, signal: AbortSignal.timeout(20000)});
  assert.equal(response.status, 200, subjectPage);
  const html = await response.text();
  if (guide === 'math') {
    const home = subjectPage.slice(0, -'/math/grade-6'.length);
    const readerPath = home + '/math/atlas';
    assert.ok(html.includes(`href="${readerPath}"`), subjectPage);
    assert.ok(!html.includes('aria-label="图册正文"'), subjectPage);
    const reader = await fetch(base + readerPath, {headers, signal: AbortSignal.timeout(10000)});
    assert.equal(reader.status, 200, readerPath);
    const body = await reader.text();
    assert.ok(body.includes('aria-label="图册正文"') && body.includes(`href="${home}"`), readerPath);
    assert.ok(body.includes('href="/api/grade-six-reviews/math?download=1"'), readerPath);
    const start = body.indexOf('<article class="atlas-article"');
    assert.ok(start >= 0, 'Expected the complete server-rendered article');
    const article = body.slice(start, body.indexOf('</main>', start));
    assert.equal((article.match(/class="atlas-topic"/g) || []).length, 58);
    assert.equal((article.match(/class="atlas-diagram"/g) || []).length, 231);
    assert.equal((article.match(/class="atlas-model"/g) || []).length, 231);
    assert.equal((article.match(/data-kind="geometry"/g) || []).length, 149);
    assert.equal((article.match(/<table class="atlas-values"/g) || []).length, 36);
    assert.equal((article.match(/data-kind="scene"/g) || []).length, 2);
    assert.equal((article.match(/<table class="atlas-strip"/g) || []).length, 74);
    const example = article.match(/<div class="atlas-model" id="atlas-eighths".*?(?=<button type="button" class="atlas-zoom")/s)?.[0];
    assert.ok(example, 'Missing native eighths model');
    assert.doesNotMatch(example, /<(?:img|svg|canvas)\b/);
    assert.equal((example.match(/<td /g) || []).length, 8);
    assert.equal((example.match(/background-color:#dfae80/g) || []).length, 6);
    assert.equal((example.match(/background-color:#fffdf7/g) || []).length, 2);
    assert.equal((article.match(/<span class="atlas-label"[^>]*>(?!<\/span>)/g) || []).length, 1403);
    assert.equal((article.match(/<button type="button" class="atlas-zoom"/g) || []).length, 231);
    assert.doesNotMatch(article, /<text\b|<button[^>]+class="atlas-diagram"/);
    assert.equal((article.match(/<math display="inline"/g) || []).length, 39);
    assert.equal((article.match(/<mfrac>/g) || []).length, 192);
    assert.equal((example.match(/<mfrac>/g) || []).length, 3);
    for (const [, visibleText] of article.matchAll(/>([^<>]+)</g)) {
      assert.doesNotMatch(visibleText, /(?:\d|[acn])[/／⁄∕](?:\d|[bd])/, 'Unstacked fraction in math atlas');
    }
    assert.equal((article.match(/class="indexrow"/g) || []).length, 92);
    assert.doesNotMatch(article, /<(?:img|picture|svg|iframe|object|embed|canvas)\b|data:image\/|url\s*\(/i);
    assert.doesNotMatch(article, /class="coverkeys?"/);
    const contents = [...article.matchAll(/<a class="toc-row(?: alt)?" href="#atlas-(\d+)"/g)];
    assert.deepEqual(contents.map(([, page]) => Number(page)), [3, 5, 9, 14, 16, 20, 22, 30, 32, 40, 42, 45, 50, 55]);
    const opening = article.slice(0, contents[0].index);
    assert.equal(opening.replace(/<[^>]+>/g, '').trim(), '六上数学全知识点图解');
    assert.ok(opening.includes('<h1>六上数学全知识点图解</h1>'));
    assert.ok(opening.endsWith('<nav class="toc-list" aria-label="单元目录">'));
    for (let n = 1; n <= 58; n++) assert.ok(article.includes(`id="atlas-${n}"`), 'Missing topic ' + n);
    const destinations = [...article.matchAll(/href="#(atlas-\d+)"/g)];
    assert.equal(destinations.length, 272);
    for (const [, target] of destinations) assert.ok(article.includes(`id="${target}"`), target);
    const loggedOut = await fetch(base + readerPath, {signal: AbortSignal.timeout(10000)});
    assert.doesNotMatch(await loggedOut.text(), /class="atlas-article"|圆规应张开几厘米/);
  } else {
    const readerPath = subjectPage.replace(/\/six$/, '/atlas');
    assert.ok(html.includes(`href="${readerPath}"`), subjectPage);
    const reader = await fetch(base + readerPath, {headers, signal: AbortSignal.timeout(15000)});
    assert.equal(reader.status, 200, readerPath);
    const htmlReader = await reader.text();
    const article = htmlReader.match(/<article class="ea-article">([\s\S]*?)<\/article>/)?.[1];
    assert.ok(article, 'Expected a complete native English article');
    const edition = guides.find(guide => guide.id === 'english-atlas');
    assert.equal((article.match(/<section id="/g) ?? []).length, edition.pageCount);
    for (let unit = 1; unit <= 8; unit++) {
      for (const suffix of ['', '-words', '-usage', '-read', '-write']) {
        assert.ok(article.includes(`id="unit-${unit}${suffix}"`));
      }
    }
    for (const [, id] of article.matchAll(/href="#([^"]+)"/g)) assert.ok(article.includes(`id="${id}"`));
    assert.doesNotMatch(article, /<(?:iframe|embed|object|canvas|img)\b/i);
    assert.ok(htmlReader.includes('href="/api/grade-six-reviews/english-atlas?download=1"'));
    assert.ok(htmlReader.includes('href="/api/grade-six-reviews/english?download=1"'));
    assert.ok(article.includes('src="/api/grade-six-reviews/english-listening"'));
    const loggedOut = await fetch(base + readerPath, {signal: AbortSignal.timeout(10000)});
    assert.doesNotMatch(await loggedOut.text(), /class="ea-article"|Who did Lin help/);
  }
}
const grammarPath = '/subjects/8bd6f79b-99f5-4e68-a961-872d60d260b1/english/grammar';
const grammarCatalog = JSON.parse(await readFile('src/data/school-grammar-index.json', 'utf8'));
const grammarHome = await fetch(base + grammarPath, {headers, signal: AbortSignal.timeout(15000)});
assert.equal(grammarHome.status, 200);
const grammarLinks = await grammarHome.text();
for (const lesson of grammarCatalog.flatMap(group => group.lessons)) {
  assert.ok(grammarLinks.includes(`href="${grammarPath}/${lesson.id}"`), lesson.id);
}
for (const [slug, expectedContent] of [['01','class="sg-diagram"'], ['24','class="sg-example"'], ['examples','id="extra-36"']]) {
  const res = await fetch(base + grammarPath + '/' + slug, {headers, signal: AbortSignal.timeout(15000)});
  assert.equal(res.status, 200);
  const rendered = await res.text();
  assert.ok(rendered.includes(expectedContent) && rendered.includes('href="/api/grade-six-reviews/school-grammar?download=1"'), slug);
}
console.log('School grammar directory, lessons and supplementary examples verified.');
const pepPath = grammarPath.replace(/\/grammar$/, '/six-grammar');
const pepHome = await fetch(base + pepPath, {headers, signal: AbortSignal.timeout(15000)});
assert.equal(pepHome.status, 200);
const pepIndex = await pepHome.text();
assert.ok(pepIndex.includes('href="/api/grade-six-reviews/pep-six-grammar?download=1"'));
for (let unit = 1; unit <= 6; unit++) {
  for (const part of [1, 2]) {
    const url = pepPath + '/' + unit + '-' + part;
    assert.ok(pepIndex.includes('href="' + url + '"'), url);
    const lesson = await fetch(base + url, {headers, signal: AbortSignal.timeout(15000)});
    assert.equal(lesson.status, 200, url);
    const html = await lesson.text();
    assert.ok(html.includes('知识讲解') && html.includes('专项练习'), url);
    assert.ok(!html.includes('"accepted"') && !html.includes('\\"accepted\\"'), url);
  }
}
const pepAnonymous = await fetch(base + pepPath + '/1-1', {signal: AbortSignal.timeout(10000)});
assert.doesNotMatch(await pepAnonymous.text(), /知识讲解|专项练习/);
console.log('PEP grade six grammar directory and 12 protected lessons verified.');
console.log('Complete HTML math atlas verified: 229 teaching diagrams and 2 illustrated scenes, 36 value tables, 74 editable bars, 1403 selectable labels, 58 sections and zero embedded images.');
console.log(`Grade-six review links and original PDF/MP3 hashes verified on port ${port}.`);
const { verifyMathFinalExams } = await import(pathToFileURL(path.resolve('scripts/check-math-final-exams.mjs')));
await verifyMathFinalExams(base, headers, { directoryOnlyPaper3 });
for (const route of ['/', '/subjects/8bd6f79b-99f5-4e68-a961-872d60d260b1/chinese/six',
  '/subjects/8bd6f79b-99f5-4e68-a961-872d60d260b1/math/problem-bank',
  '/subjects/8bd6f79b-99f5-4e68-a961-872d60d260b1/listening/2026-11-09']) {
  const response = await fetch(`${base}${route}`, {headers, signal: AbortSignal.timeout(20000)});
  assert.equal(response.status, 200, route);
  await response.arrayBuffer();
}
// Loading the dated listening collection never initializes it or writes records.
const datedListening = `${base}/api/subjects/8bd6f79b-99f5-4e68-a961-872d60d260b1/listening/2026-11-09`;
const datedResponse = await fetch(datedListening, {headers, signal: AbortSignal.timeout(10000)});
assert.equal(datedResponse.status, 200);
assert.ok(datedResponse.headers.get('cache-control')?.includes('no-store'));
const datedData = await datedResponse.json();
assert.match(datedData.unitId, /^[a-f0-9-]{36}$/);
assert.ok(Array.isArray(datedData.materials));
console.log(`Dated listening read-only verification passed: ${datedData.materials.length} files.`);
assert.equal((await fetch(datedListening, {signal: AbortSignal.timeout(10000)})).status, 401);
// Exercise the compiled public question route with both assessment forms.
// These authenticated GETs never create drafts or learner submissions.
const { loadHolidayTestModule } = await import(pathToFileURL(path.resolve('scripts/holiday-math-test-utils.mjs')));
const { getBankManifest, getBankQuestion } = await loadHolidayTestModule('src/server/grade6-bank/bank.ts');
const samples = new Map();
for (const { id } of (await getBankManifest()).collections.flatMap(collection => collection.questions)) {
  const question = await getBankQuestion(id);
  assert.ok(question?.resultInputIds?.length);
  const kind = question.resultAssessment === 'closed-v1' ? 'choice' : 'final';
  if (!samples.has(kind)) samples.set(kind, question);
  if (samples.size === 2) break;
}
assert.equal(samples.size, 2);
for (const expected of samples.values()) {
  const response = await fetch(`${base}/api/math/grade6-bank/questions/${encodeURIComponent(expected.id)}`, {headers, signal: AbortSignal.timeout(20000)});
  assert.equal(response.status, 200);
  assert.ok(response.headers.get('cache-control')?.includes('no-store'));
  assert.deepEqual(await response.json(), JSON.parse(JSON.stringify(expected)));
}
const audio = await fetch(`${base}/api/english/toefl/media/clip-01`, {
  method: 'HEAD', headers, signal: AbortSignal.timeout(10000)
});
assert.equal(audio.status, 200, 'Existing TOEFL audio must remain available.');
const audioBytes = Number(audio.headers.get('content-length') ?? audio.headers.get('x-content-length'));
assert.ok(audioBytes > 0);
const sample = await fetch(`${base}/api/english/toefl/media/clip-01`, {
  headers: {...headers, Range: 'bytes=0-0'}, signal: AbortSignal.timeout(10000)
});
assert.equal(sample.status, 206);
assert.equal(sample.headers.get('content-range'), `bytes 0-0/${audioBytes}`);
assert.equal((await sample.arrayBuffer()).byteLength, 1);
process.argv = [process.execPath, path.resolve('scripts/check-english-layout-release.mjs'), port];
await import(pathToFileURL(process.argv[1]));
process.argv = [process.execPath, path.resolve('scripts/check-english-six-knowledge-release.mjs'), port];
await import(pathToFileURL(process.argv[1]));
process.argv = [process.execPath, path.resolve('scripts/check-toefl-temp-release.mjs'), port];
await import(pathToFileURL(process.argv[1]));
console.log('Database, storage, Chinese, mathematics result assessments, English and TOEFL GET checks passed.');
NODE
      ;;
    backup)
      /usr/bin/node --input-type=module - "$argument" <<'NODE'
import nextEnv from '@next/env';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
nextEnv.loadEnvConfig(process.cwd());
// Match src/lib/db.ts defaults rather than pg_dump's operating-system defaults.
process.env.PGHOST ??= '127.0.0.1';
process.env.PGPORT ??= '5432';
process.env.PGDATABASE ??= 'study_plan';
process.env.PGUSER ??= 'study_plan';
process.argv = [process.execPath, 'scripts/backup-postgres.mjs', '--output', process.argv[2]];
await import(pathToFileURL(path.resolve('scripts/backup-postgres.mjs')));
NODE
      ;;
    migrate|wordbooks)
      # The wordbook archive runs only after backup and after the old service has stopped.
      [[ $(sha256sum scripts/migrate-postgres.mjs | cut -d' ' -f1) == 7a623fb94ddc41c16caf6b2597398b75d3d47f958008308b3db71525f7fb34e3 ]] || fail 'Migration changed; review it before releasing.'
      [[ $(sha256sum scripts/practice-notifications.sql | cut -d' ' -f1) == ecfed7666917a175c00b575d4d31cde3e5bfc380e504b780a135f85d6bd22f8a ]] || fail 'Notification migration changed; review it before releasing.'
      export PGOPTIONS="${PGOPTIONS:+$PGOPTIONS }-c default_transaction_read_only=off"
      if [[ $mode == wordbooks ]]; then
        [[ $(sha256sum scripts/graded-wordbooks.sql | cut -d' ' -f1) == 146e284322087fe9d1bfe8100d9cd7cc074060cd38983c47d244f8f116f2a423 ]] || fail 'Wordbook migration changed; review it before releasing.'
        exec /usr/bin/node scripts/migrate-postgres.mjs --wordbooks-only
      fi
      exec /usr/bin/node scripts/migrate-postgres.mjs --schema-only
      ;;
    *) fail 'Unknown worker mode.' ;;
  esac
  exit 0
fi

[[ $EUID == 0 ]] || fail 'Run this script as root.'
[[ $# == 2 && $1 =~ ^[A-Za-z0-9][A-Za-z0-9._-]{0,95}$ && $2 =~ ^[0-9a-f]{40}$ ]] || fail 'Expected a safe release ID and a lowercase 40-character commit SHA.'
release=$1; commit=$2
app=/www/study-plan
releases=/www/study-plan-releases
stage=$releases/$release
previous=$releases/previous-$release
backup=/www/study-plan-data/backups/before-main-$release
preflight_unit=study-plan-preflight-$release.service
service_stop_started=0; finished=0; backup_ready=0; preflight_started=0
old_build=; new_build=

# Workers must keep using this reviewed script even when their working directory
# is the old app, or when staging is moved during activation. Keep a non-secret,
# root-owned copy outside both application directories and re-exec it before npm.
control_dir=/run/study-plan-release-code
control=$control_dir/$release.sh
[[ ! -L $control_dir ]] || fail 'Invalid control-script directory.'
if [[ ! -e $control_dir ]]; then install -d -m 0755 -o root -g root "$control_dir"; fi
[[ $(stat -c '%u:%a' "$control_dir") == 0:755 ]] || fail 'Control-script directory must be root-owned mode 755.'
if [[ $0 != "$control" ]]; then
  [[ ! -e $control && ! -L $control ]] || fail 'This release ID already has a control script; use a new ID.'
  install -m 0644 -o root -g root -- "$0" "$control"
  exec /bin/bash "$control" "$release" "$commit"
fi

for command in flock systemd-run systemctl python3 curl pg_dump pg_restore node npm realpath stat sha256sum; do
  command -v "$command" >/dev/null || fail "Required command is unavailable: $command"
done
[[ -d $app && ! -L $app && $(realpath -- "$app") == "$app" ]] || fail 'The current app must be a real directory.'
[[ -d $releases && ! -L $releases && $(realpath -- "$releases") == "$releases" ]] || fail 'Invalid releases directory.'
[[ -d $stage && ! -L $stage && $(realpath -- "$stage") == "$stage" ]] || fail 'Invalid staging directory.'
[[ ! -e $previous && ! -L $previous && ! -e $backup && ! -L $backup ]] || fail 'This release already has a backup or rollback directory; use a new release ID.'
[[ $(stat -c %d "$app") == $(stat -c %d "$stage") && $(stat -c %d "$app") == $(stat -c %d "$releases") ]] || fail 'Both activation moves must remain on the same filesystem.'
[[ -f $stage/package-lock.json && -f $stage/scripts/check-english-layout-release.mjs && -f $app/.next/BUILD_ID ]] || fail 'Required source or existing build is missing.'
[[ ! -e $stage/node_modules && ! -L $stage/node_modules && ! -e $stage/.next && ! -L $stage/.next ]] || fail 'Stage must have fresh dependencies and no existing build.'
[[ $(systemctl show study-plan.service -p User --value) == ubuntu && $(systemctl show study-plan.service -p WorkingDirectory --value) == "$app" ]] || fail 'Unexpected production service identity or working directory.'
systemctl is-active --quiet study-plan.service || fail 'Production must be healthy before preparing a release.'
[[ -d /var/lib/study-plan/uploads && ! -L /var/lib/study-plan/uploads ]] || fail 'The persistent upload directory is missing or is a symlink.'
[[ $(systemctl show "$preflight_unit" -p LoadState --value) == not-found ]] || fail 'A preflight unit already uses this release ID.'
python3 - <<'PY'
import socket
with socket.socket() as sock:
    sock.bind(('127.0.0.1', 3002))
PY

lockdir=/run/study-plan-release
[[ ! -L $lockdir ]] || fail 'Invalid lock directory.'
if [[ ! -e $lockdir ]]; then install -d -m 0700 -o root -g root "$lockdir"; fi
[[ $(stat -c '%u:%a' "$lockdir") == 0:700 ]] || fail 'The release lock directory must be root-owned mode 700.'
[[ ! -L $lockdir/lock ]] || fail 'Invalid lock file.'
exec 9>"$lockdir/lock"
flock -n 9 || fail 'Another production release is running.'

receipt() {
  (( backup_ready )) || return 0
  python3 - "$backup/receipt.json" "$1" "$release" "$commit" "$old_build" "$new_build" "$previous" <<'PY'
import json, os, sys, datetime
target, status, release, sha, old, new, previous = sys.argv[1:]
data = dict(status=status, release=release, commit=sha, oldBuildId=old,
            newBuildId=new, previousDirectory=previous,
            databaseRestorePerformed=False, timestamp=datetime.datetime.now(datetime.timezone.utc).isoformat())
temporary = target + '.tmp'
with open(temporary, 'w', encoding='utf-8') as out:
    json.dump(data, out, indent=2); out.write('\n'); out.flush(); os.fsync(out.fileno())
os.chmod(temporary, 0o600)
os.replace(temporary, target)
PY
}

cleanup() {
  local code=$?
  trap - EXIT INT TERM HUP
  set +e
  if (( preflight_started )); then systemctl stop "$preflight_unit" >/dev/null 2>&1; fi
  for mode in build verify backup migrate wordbooks; do
    systemctl stop "study-plan-release-$release-$mode.service" >/dev/null 2>&1
  done
  if (( ! finished )) && [[ -d $previous && ! -L $previous ]]; then
    printf 'Activation failed; restoring the previous application without restoring the database.\n' >&2
    systemctl stop study-plan.service
    if [[ ! -f $previous/.next/BUILD_ID || $(cat "$previous/.next/BUILD_ID") != "$old_build" ]]; then
      printf 'Rollback needs manual recovery: the preserved application has an unexpected BUILD_ID.\n' >&2
      receipt rollback-failed
      exit 1
    fi
    # Directory facts handle a signal before or after either atomic rename.
    if [[ -e $app || -L $app ]]; then
      if [[ -e $stage || -L $stage || -L $app ]] || ! mv -T -- "$app" "$stage"; then
        printf 'Rollback needs manual recovery: could not move the new application back to staging.\n' >&2
        receipt rollback-failed
        exit 1
      fi
    fi
    if mv -T -- "$previous" "$app" && systemctl start study-plan.service && wait_healthy 3001; then
      receipt rolled-back
      printf 'Previous application restored. Private diagnostic files: %s\n' "$backup" >&2
    else
      receipt rollback-failed
      printf 'Rollback needs manual recovery; existing directories and database backup were retained: %s\n' "$backup" >&2
    fi
  elif (( ! finished )); then
    if (( service_stop_started )); then
      if ! systemctl start study-plan.service || ! wait_healthy 3001; then
        receipt rollback-failed
        printf 'The original app is still in place but needs a service-health check.\n' >&2
        exit 1
      fi
    fi
    receipt preparation-failed
    printf 'The running application was retained. Private diagnostic files: %s\n' "$backup" >&2
  fi
  exit "$code"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM HUP

wait_healthy() {
  local port=$1
  for ((attempt=0; attempt<60; attempt++)); do
    if curl --fail --silent --max-time 3 "http://127.0.0.1:$port/api/health" >"$backup/health-$port.json" &&
      python3 - "$backup/health-$port.json" <<'PY'
import json, sys
try:
    value = json.load(open(sys.argv[1], encoding='utf-8'))
    assert value['status'] == 'ok' and value['checks']['database'] is True and value['checks']['storage'] is True
except Exception:
    sys.exit(1)
PY
    then return 0; fi
    sleep 2
  done
  return 1
}

run_worker() {
  local mode=$1 work=$2 argument=$3 user=${4:-ubuntu}
  local -a verify_options=()
  if [[ $mode == verify && $directory_only_paper_3 == 1 ]]; then
    verify_options=(directory-only-paper-3)
  fi
  if ! systemd-run --quiet --wait --collect --pipe --unit="study-plan-release-$release-$mode" \
    --uid="$user" --gid="$user" --working-directory="$work" \
    --property=EnvironmentFile=-/etc/study-plan.env \
    --property=MemoryHigh=1280M --property=MemoryMax=1280M --property=MemorySwapMax=2048M \
    --property=CPUQuota=100% --property=Nice=10 --property=RuntimeMaxSec=1800 \
    /bin/bash "$control" --worker "$mode" "$work" "$argument" "${verify_options[@]}" \
    >>"$backup/$mode.log" 2>&1; then
    # Forward only bounded, allowlisted counters and stage names. Full worker
    # logs remain private because they may contain production configuration.
    python3 - "$backup/$mode.log" "$mode" <<'PY'
import json, re, sys
stages = {'dependencies', 'version', 'architecture', 'final-exam-grading', 'final-choice-print', 'english-vocab-rounds', 'english-vocab-feedback',
          'extension-content', 'english-short-choices', 'dated-listening', 'mathematics', 'final-results', 'chinese-seal', 'chinese', 'grammar-reader', 'english-knowledge', 'english-six-new-only', 'next-build', 'public-playback'}
# Do not forward error messages or payloads. Only known script names and line numbers.
CHECKS = (
    'check-release-version.mjs', 'check-extension-practice-content.mjs',
    'check-subject-navigation.mjs', 'check-math-final-exams.mjs',
    'check-english-layout-release.mjs', 'check-english-six-knowledge-release.mjs',
    'check-toefl-temp-release.mjs', 'check-graded-wordbooks.mjs',
)
locations = set()
prefix = '::error title=Grammar lecture verification::'
for line in open(sys.argv[1], encoding='utf-8', errors='replace'):
    line = line.strip()
    if sys.argv[2] == 'build' and re.fullmatch(r'Final choice print paper (?:[1-9]|[1-3][0-9]|40)', line):
        last_choice_paper = line
    if sys.argv[2] == 'build' and line == '::error title=Release validation stage::final-choice-print' and 'last_choice_paper' in locals():
        print('::notice title=Print verification::' + last_choice_paper)
    if sys.argv[2] == 'build' and line.startswith('at '):
        for script in ('verify-math-choice-paper.mjs', 'print-math-choice-finals.mjs'):
            m = re.search(r'/' + re.escape(script) + r':([1-9][0-9]{0,3})\b', line[:1024])
            if m and (script,m[1]) not in locations:
                locations.add((script,m[1]))
                print('::notice title=Print verification location::' + script + ' line ' + m[1])
    if sys.argv[2] == 'verify' and line.startswith(('at ', 'file:')) and len(locations) < 6:
        for name in (*CHECKS, '[eval1]', '[eval]'):
            match = re.search(r'/' + re.escape(name) + r':([1-9][0-9]{0,3})\b', line[:1024])
            if match and (name, match[1]) not in locations:
                locations.add((name, match[1]))
                print('::notice title=Verification location::' + name + ' line ' + match[1])
    if line.startswith('::error title=Release validation stage::') and line.rsplit('::', 1)[-1] in stages:
        print(line)
    if not line.startswith(prefix) or len(line) > 16000:
        continue
    try:
        value = json.loads(line[len(prefix):]); safe = {}
        for key in ('questions', 'unmatched', 'page', 'block', 'inputCount', 'answerParts'):
            if type(value.get(key)) is int and 0 <= value[key] <= 100000: safe[key] = value[key]
        for key, pattern in {'resource': r'[a-f0-9]{12}', 'stage': r'load-source|verify-screenshot-exercises|submit-source-answer', 'kind': r'choice|judgment|fill|sentence|writing', 'grading': r'exact|reference'}.items():
            if isinstance(value.get(key), str) and re.fullmatch(pattern, value[key]): safe[key] = value[key]
        if isinstance(value.get('groups'), list):
            safe['groups'] = [{key: [n for n in group.get(key, [])[:1000] if type(n) is int and 0 <= n <= 100000] for key in ('questions', 'keys', 'pages')} for group in value['groups'][:100] if isinstance(group, dict)]
        if safe: print(prefix + json.dumps(safe, separators=(',', ':')))
    except (ValueError, TypeError, AttributeError):
        pass
print('::error title=Isolated release worker::' + sys.argv[2] + ' failed; full diagnostics remain private on the server.')
PY
    return 1
  fi
}

# Only these staging destinations may be replaced; never remove live resources.
prepare_stage_parent() {
  local parent
  parent=$(dirname -- "$1")
  [[ $(realpath -m -- "$parent") == "$parent" ]] || fail 'A staging destination has a symlinked parent.'
  mkdir -p -- "$parent"
}

replace_runtime() {
  local relative=$1 source=$app/$1 target=$stage/$1 resolved
  [[ -d $source ]] || fail "Current runtime resource is missing: $relative"
  resolved=$(realpath -- "$source")
  prepare_stage_parent "$target"
  rm -rf -- "$target"
  case "$resolved/" in
    "$app/"*|"$stage/"*) cp -aL -- "$source" "$target" ;;
    *) ln -s -- "$resolved" "$target" ;;
  esac
}

copy_private_tree() {
  local relative=$1 source=$app/$1 target=$stage/$1
  [[ -e $source || -L $source ]] || return 0
  [[ ! -L $source && -z $(find "$source" -type l -print -quit) ]] || fail "Private runtime tree contains symlinks; review before copying: $relative"
  prepare_stage_parent "$target"
  rm -rf -- "$target"
  cp -a -- "$source" "$target"
}

printf 'Preparing isolated release %s.\n' "$release"
[[ -d /www/study-plan-data && ! -L /www/study-plan-data ]] || fail 'The private data directory is unavailable.'
python3 - "$stage" /www/study-plan-data <<'PY'
import shutil, sys
assert shutil.disk_usage(sys.argv[1]).free >= 4 * 1024**3, 'At least 4 GiB must be available for the isolated app build.'
assert shutil.disk_usage(sys.argv[2]).free >= 10 * 1024**3, 'Retain at least 10 GiB of data-disk headroom.'
PY
install -d -m 0700 -o root -g root "$backup"
backup_ready=1
install -d -m 0700 "$backup/env"
old_build=$(cat "$app/.next/BUILD_ID")
# Only the upgrade from this build uses the directory instead of opening
# paper 3. Both verification workers use the same pre-activation identity.
directory_only_paper_3=0
if [[ $old_build == 5MZ07Ti6UWuruXZ8HP7I2 ]]; then directory_only_paper_3=1; fi
printf '%s\n' "$old_build" >"$backup/previous-BUILD_ID"
systemctl cat study-plan.service >"$backup/study-plan.service.txt"
if [[ -f /etc/study-plan.env ]]; then cp -L -- /etc/study-plan.env "$backup/env/etc-study-plan.env"; fi
if [[ -f /etc/nginx/sites-enabled/study-plan ]]; then cp -L -- /etc/nginx/sites-enabled/study-plan "$backup/nginx-study-plan.conf"; fi
if [[ -f /etc/nginx/nginx.conf ]]; then cp -L -- /etc/nginx/nginx.conf "$backup/nginx.conf"; fi

# The uploaded tree is new. Set ownership before bringing in private runtime files
# whose original modes and ownership must be retained.
chown -hR ubuntu:ubuntu -- "$stage"
chmod 0755 "$stage"
shopt -s nullglob
env_files=("$app"/.env*)
for source in "${env_files[@]}"; do
  [[ -f $source ]] || fail 'A top-level environment entry is not a regular file.'
  cp -pL -- "$source" "$stage/$(basename -- "$source")"
  cp -L -- "$source" "$backup/env/$(basename -- "$source")"
done
if (( ${#env_files[@]} )); then sha256sum -- "${env_files[@]}" >"$backup/live-env.sha256"; fi
chmod -R go-rwx "$backup"
copy_private_tree .data
copy_private_tree content/chinese-six/pages
for source in "$app"/content/chinese-six/*.private.json; do copy_private_tree "${source#"$app/"}"; done
for relative in content/grade6-bank/answers.private.json content/grade6-bank/import-audit.private.json content/grade6-bank/private; do copy_private_tree "$relative"; done
replace_runtime content/english-six
replace_runtime content/toefl-listening
replace_runtime public/listening
prepare_stage_parent "$stage/public/uploads"
rm -rf -- "$stage/public/uploads"
ln -s /var/lib/study-plan/uploads "$stage/public/uploads"

printf 'Installing dependencies, running non-database tests, and building in staging.\n'
run_worker build "$stage" -
[[ -s $stage/.next/BUILD_ID ]] || fail 'The staged build has no BUILD_ID.'
new_build=$(cat "$stage/.next/BUILD_ID")
/usr/bin/node "$stage/scripts/write-release-metadata.mjs" "$commit" "$stage"
chmod 0644 "$stage/release-metadata.json"
printf '%s\n' "$new_build" >"$backup/new-BUILD_ID"
receipt built

printf 'Starting read-only preflight on localhost:3002.\n'
preflight_started=1
systemd-run --quiet --collect --unit="$preflight_unit" --uid=ubuntu --gid=ubuntu \
  --working-directory="$stage" --property=EnvironmentFile=-/etc/study-plan.env \
  --property=MemoryHigh=512M --property=MemoryMax=768M --property=MemorySwapMax=512M \
  --property=RuntimeMaxSec=600 \
  /bin/bash "$control" --worker serve "$stage" 3002
wait_healthy 3002 || fail 'Staged database/storage health failed.'
run_worker verify "$stage" 3002
systemctl stop "$preflight_unit"

printf 'Creating fresh PostgreSQL backup before the additive migration and activation.\n'
run_worker backup "$app" "$backup/database.dump" root
[[ -s $backup/database.dump ]] || fail 'The PostgreSQL backup is empty.'
chmod 0600 "$backup/database.dump"
pg_restore --list "$backup/database.dump" >"$backup/database-contents.txt"
[[ $(cat "$app/.next/BUILD_ID") == "$old_build" ]] || fail 'The running build changed during preparation.'
if [[ -f $backup/live-env.sha256 ]]; then sha256sum --check --status "$backup/live-env.sha256" || fail 'A live environment file changed during preparation.'; fi
run_worker migrate "$stage" - root
receipt prepared

printf 'Activating the verified release.\n'
service_stop_started=1
systemctl stop study-plan.service
run_worker wordbooks "$stage" - root
mv -T -- "$app" "$previous"
mv -T -- "$stage" "$app"
systemctl start study-plan.service
wait_healthy 3001 || fail 'Activated database/storage health failed.'
run_worker verify "$app" 3001
# Forward bounded aggregate counts only. No question text or learner data.
sed -nE '/^Exam diagrams paper=([1-9]|[123][0-9]|40) checked=50 original=[0-9]{1,2} grid=[0-9]{1,2} compass=[0-9]{1,2} route=[0-9]{1,2} reference=[0-9]{1,2} missing=[0-9]{1,2} geometry=[0-9]{1,2} pending=[0-9]{1,2} added=[0-9]{1,2} positionAdded=[0-9]{1,2} geometryAdded=[0-9]{1,2}$/p' "$backup/verify.log" | tail -n "$((40 - directory_only_paper_3))"
if (( directory_only_paper_3 )); then grep -Fx 'Math paper 3 verified by directory entry only.' "$backup/verify.log"; fi
sed -nE '/^Vocabulary book [1-3]: source=[0-9]+ retained=[0-9]+ removed=[0-9]+$/p' "$backup/verify.log"
grep -Fx 'English homepage navigation verified.' "$backup/verify.log"
grep -Fx 'Math homepage navigation verified.' "$backup/verify.log"
grep -Fx 'Retired math thinking routes redirect to the subject homepage.' "$backup/verify.log"
grep -Fx 'Math training week verified.' "$backup/verify.log"
grep -Fx 'Complete HTML math atlas verified: 229 teaching diagrams and 2 illustrated scenes, 36 value tables, 74 editable bars, 1403 selectable labels, 58 sections and zero embedded images.' "$backup/verify.log"
receipt deployed
finished=1
printf 'Release deployed: commit=%s BUILD_ID=%s; private receipt=%s/receipt.json\n' "$commit" "$new_build" "$backup"
