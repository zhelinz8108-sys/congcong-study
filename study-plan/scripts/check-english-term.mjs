import assert from "node:assert/strict";

// Check the initial HTML, without the Flight payload or interactive exercises.
// Finding a string in a prop alone would not mean a child can read it.
export function checkEnglishTerm(html, units) {
  const main = html.match(/<main\b[^>]*data-term-review[^>]*>([\s\S]*?)<\/main>/)?.[1];
  assert.ok(main, "Missing English review article");
  const chapters = [...main.matchAll(/<article\b[^>]*data-review-unit="(\d+)"[^>]*>([\s\S]*?)<\/article>/g)];
  assert.deepEqual(chapters.map(match => Number(match[1])), units.map(unit => unit.id));
  assert.doesNotMatch(main, /选择复习单元|下一单元|\shidden(?:\s|=|>)/);
  for (const [index, unit] of units.entries()) {
    const chapter = chapters[index][0];
    assert.ok(chapter.includes('id="unit-' + unit.id + '"'));
    const prose = chapter.split("<details")[0].replaceAll("&#x27;", "'").replaceAll("&amp;", "&");
    assert.equal(prose.match(/data-review-point="/g)?.length, unit.steps.length);
    for (const value of [
      ...unit.dialogue, ...unit.dialogueMeaning, unit.dialogueNote,
      ...unit.steps.flatMap(step => Object.values(step)), ...Object.values(unit.mistake),
      ...unit.words.flat(), ...unit.chunks.flat(), unit.sound.hint,
      ...unit.writing.plan, ...unit.writing.model, unit.writing.meaning, unit.writing.coaching,
    ]) assert.ok(prose.includes(value), "Missing open text in Unit " + unit.id + " · " + value.slice(0, 28));
    assert.ok(chapter.includes(unit.quiz[0].prompt.replaceAll("'", "&#x27;")));
  }
  const focus = main.slice(main.indexOf('id="focus"'), main.indexOf('id="exam"'));
  assert.doesNotMatch(focus, /<details/);
  for (const topic of ["Yesterday", "Now", "Tomorrow", "动词变过去式", "全册语音速查", "听读写"]) {
    assert.ok(focus.includes(topic), topic);
  }
  assert.ok(main.indexOf('id="focus"') > chapters.at(-1).index);
  assert.ok(main.indexOf('id="index"') > main.indexOf('id="exam"'));
  assert.equal(main.match(/data-reference="/g)?.length, 64);
}
