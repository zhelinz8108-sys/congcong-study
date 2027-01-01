"use client";

import Image from "next/image";
import Link from "next/link";
import { Fragment, useEffect, useRef, useState } from "react";
import { bands as listeningBands, criteria, displayNumber, earned, examRevision, finalSet, finalTotal, gradesByBlank, letter, orderedPaperNumbers, skillFor as listeningSkillFor, skills as listeningSkills,
  sprintBands, sprintSkills, writtenBands, writtenPdf, writtenSkillFor, writtenSkills, writingGuide, type ListeningPaper,
  type Assessment, type FinalScore, type EnglishPaper, type Explanation, type Prompt } from "@/lib/english-finals";
import { examTargets, focusTitle } from "@/lib/english-focus";
import { answerComplete, blank, markScoreSynced, needsRegrade, score, syncResult, useAttempt, PreviousAttempt } from "../progress";
import { AnswerText, questionBank, ReviewLinks, Topic } from "../review-links";
import s from "../exams.module.css";

const numerals = "一 二 三 四 五 六 七 八 九 十 十一 十二 十三 十四 十五".split(" ");
const target = (id: string) => document.getElementById(id)?.scrollIntoView({ block: "start" });
const words = (text: string) => text.match(/[a-zA-Z0-9]+(?:['’-][a-zA-Z]+)*/g)?.length ?? 0;
const media = (n: number) => "/api/english/final-exams/media/" + n + ".mp3?v=" + examRevision;

function AudioPlayer({ paper }: { paper: ListeningPaper }) {
  const player = useRef<HTMLAudioElement>(null);
  const [error, setError] = useState(false);
  async function play(index: number) {
    const audio = player.current;
    if (!audio) return;
    try {
      audio.currentTime = paper.times[index];
      await audio.play();
      setError(false);
    } catch { setError(true); }
  }
  return <div className={s.audio}>
    <div className={s.row}><strong>听力 · 每段读两遍</strong>
      <a href={media(paper.number) + "&download=1"} download>下载 MP3 ↓</a></div>
    <audio controls preload="metadata" aria-label="本卷听力" src={media(paper.number)}
      ref={player} onError={() => setError(true)} onPlaying={() => setError(false)} />
    <div className={s.controls}>{["问答", "对话", "判断", "听写"].map((label, i) =>
      <button key={label} onClick={() => { void play(i); target("sec-" + i); }}>▷ {label}</button>)}</div>
    {error && <p role="alert">暂时无法播放。请尝试下载 MP3，或重新登录后再试。</p>}
  </div>;
}

function Gap({ id, value, disabled, set, index = 0, count = 1, correct }: {
  id: number; value: string; disabled: boolean; set: (value: string) => void; index?: number; count?: number; correct?: boolean;
}) {
  const label = count === 1 ? `第 ${id} 空` : `第 ${id} 题第 ${index + 1} 空`;
  const next = index + 1 < count ? `#gap-${id}-${index + 1}` : `#q-${id + 1} input`;
  // The API accepts 180 characters per question including slot separators.
  const limit = Math.min(64, Math.floor((180 - 3 * (count - 1)) / count));
  return <span className={s.gap} data-multi={count > 1} data-correct={correct}>
    <input type="text" id={`gap-${id}-${index}`} lang="en" aria-label={label} autoCorrect="off" autoComplete="off"
      autoCapitalize="off" spellCheck={false} maxLength={limit} value={value} disabled={disabled}
      onChange={e => set(e.target.value)} enterKeyHint="next"
      onKeyDown={e => {
        if (e.key === "Enter" && !e.nativeEvent.isComposing) document.querySelector<HTMLInputElement>(next)?.focus();
      }} />
    {correct !== undefined && <span role="img" aria-label={correct ? "正确" : value.trim() ? "错误" : "未填"}>{correct ? "✓" : "✗"}</span>}
  </span>;
}

function Item({ paperNumber, question: q, response, set, mark, base, disabled, matching, written }: {
  paperNumber: number; question: Prompt; response: string; set: (text: string) => void; mark?: Explanation;
  base: string; disabled: boolean; matching: boolean; written: boolean;
}) {
  const group = "question-" + q.id;
  const split = q.stem.split(/_{3,}/);
  const source = finalSet(paperNumber) === "source";
  const slots = split.length - 1;
  const inline = written && !q.options.length && (slots === 1 || (source && slots > 1));
  // Keep a whole question in one draft entry, including any empty middle slots.
  const values = slots > 1 ? response.split(" | ") : [response];
  function fill(index: number, value: string) {
    if (slots === 1) return set(value);
    const fields = Array.from({ length: slots }, (_, i) => i === index ? value.replaceAll("|", "") : values[i] ?? "");
    set(fields.some(v => v.trim()) ? fields.join(" | ") : "");
  }
  return <div className={s.item} id={"q-" + q.id} data-question={q.id}>
    <div className={s.stem} id={group}><b>{q.id}.</b><span>{inline
      ? split.map((fragment, i) => <Fragment key={i}>{fragment}{i < slots &&
          <Gap id={q.id} index={i} count={slots} value={values[i] ?? ""} correct={mark?.blanks?.[i]}
            disabled={disabled} set={value => fill(i, value)} />}</Fragment>)
      : q.stem}</span></div>
    {q.options.length
      ? <div role="radiogroup" aria-labelledby={group} className={matching ? s.match : q.pictures ? s.options + " " + s.pictures : s.options}>
        {q.options.map((option, i) => <label key={option} data-checked={option === response}
          data-right={mark?.answers.includes(option)}>
          <input type="radio" name={group} value={option} checked={option === response} disabled={disabled}
            aria-label={source && matching ? letter(i) + ". " + option : undefined}
            onChange={() => set(option)} />
          {!matching && <b>{letter(i)}.</b>}
          {q.pictures ? <Image src={"data:image/svg+xml;charset=utf-8," + encodeURIComponent(q.pictures[i])}
            width={100} height={60} unoptimized loading="eager" alt={option} /> : source && matching ? letter(i) : option}
        </label>)}
      </div>
      : !inline && <input type="text" className={s.fill} aria-labelledby={group} placeholder={q.id >= 41 && q.id <= 45 ? "写完整单词，含首字母" : "在此填入答案"} autoCorrect="off"
        autoComplete="off" autoCapitalize="off" spellCheck={false} maxLength={180}
        value={response} disabled={disabled} onChange={e => set(e.target.value)} />}
    {source && matching && response && <p className={s.selection}>{response}</p>}
    {mark && <div className={s.explain} data-wrong={!mark.correct}>
      <strong>{mark.blanks ? `答对 ${mark.blanks.filter(Boolean).length}/${mark.blanks.length} 空`
        : mark.correct ? "答对了" : response.trim() ? "再想一想" : "未作答"} · {earned(mark, q.points)}/{q.points} 分</strong>
      <p>参考答案　<AnswerText mark={mark} options={written ? q.options : []} /></p>
      {mark.script && <p className={s.text} lang="en">{mark.script}</p>}
      <p>{mark.why}</p>
      {!mark.correct && mark.point && <nav className={s.focusLinks} aria-label="专项突破">
        {(mark.focus ?? examTargets(paperNumber, q.id, mark.point, "", q.stem)).map(id =>
          <Link prefetch={false} href={base + "/focus/" + id + "?point=" + mark.point} key={id}>
            练习 · {focusTitle(id)} →</Link>)}
      </nav>}
      <ReviewLinks mark={mark} base={base} />
    </div>}
  </div>;
}

export function AnswerSheet({ paper, profile, subject, sharedScore }: { paper: EnglishPaper; profile: string; subject: string; sharedScore?: FinalScore }) {
  const base = "/subjects/" + subject + "/english";
  const { attempt, save, ready, temporary } = useAttempt(profile, paper.number);
  const { answers, essay, report, rubric } = attempt;
  const listening = "times" in paper;
  const set = finalSet(paper.number);
  const source = set === "source";
  const sprint = set === "sprint";
  const advanced = set === "advanced";
  const number = displayNumber(paper.number);
  const nextPaper = orderedPaperNumbers[number];
  const gapSection = source ? -1 : sprint ? 4 : 3;
  const indexUrl = base + "/final-exams" + (listening ? "" : "?set=" + set);
  const back = listening ? "全部试卷" : source ? "原题卷目录" : "无听力卷目录";
  const banks = paper.sections.map(questionBank);
  const skills = source ? paper.sections.map(section => section.title)
    : listening ? listeningSkills.slice(0, 3) : sprint ? sprintSkills : writtenSkills;
  const bands = source ? paper.sections.map(section => section.questions.reduce((sum, q) => sum + q.points, 0))
    : listening ? listeningBands : sprint ? sprintBands : writtenBands;
  const skillFor = source ? (i: number) => i : listening ? listeningSkillFor : writtenSkillFor;
  const count = answers.length + (listening ? 1 : 0);
  const total = score(attempt, paper.number);
  const [syncFailed, setSyncFailed] = useState(false);
  useEffect(() => {
    if (!ready || !attempt.report) return;
    let active = true;
    const send = () => { void syncResult(profile, paper.number, attempt).then(
      () => { if (active) setSyncFailed(false); }, () => { if (active) setSyncFailed(true); }); };
    send();
    window.addEventListener("online", send);
    return () => { active = false; window.removeEventListener("online", send); };
  }, [attempt, paper.number, profile, ready]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(false);
  const unanswered = (listening ? [...answers, essay] : answers).flatMap((entry, i) =>
    answerComplete(entry, source) ? [] : [i + 1]);
  const mistakes = report?.marks.flatMap((mark, index) => mark.correct ? [] : [index + 1]) ?? [];
  const blocked = busy || !ready || !!report;
  const subtotals = skills.map((_, area) => paper.sections
    .filter((_, i) => skillFor(i) === area)
    .flatMap(section => section.questions)
    .reduce((sum, q) => sum + earned(report?.marks[q.id - 1], q.points), 0));

  function answer(id: number, value: string) {
    const next = answers.slice();
    next[id - 1] = value;
    save({ ...attempt, attemptId: undefined, answers: next });
    setConfirm(false);
  }

  async function submit() {
    if (blocked) return;
    setBusy(true);
    setError("");
    try {
      // Only objective responses leave the device. The composition stays in the browser.
      const attemptId = attempt.attemptId ?? globalThis.crypto?.randomUUID?.();
      const writingMarks = listening && essay.trim() ? rubric : ["0", "0", "0", "0"];
      if (attemptId && !attempt.attemptId) save({ ...attempt, attemptId });
      const result = await fetch("/api/english/final-exams/" + paper.number, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile, answers, attemptId, rubric: writingMarks, revision: examRevision }), signal: AbortSignal.timeout(25000),
      });
      const data = await result.json();
      if (!result.ok || !data.marks) throw new Error(data.error ?? "交卷失败，请稍后再试。");
      const completed = { ...attempt, attemptId: data.attemptId, report: data as Assessment, rubric: writingMarks };
      if (data.scoreSaved) markScoreSynced(profile, paper.number, completed);
      save(completed);
      setConfirm(false);
      requestAnimationFrame(() => target("result"));
    } catch (reason) {
      setError(reason instanceof Error && reason.message.includes("请") ? reason.message : "未能交卷，答卷仍在本页，请稍后再试。");
    } finally { setBusy(false); }
  }

  return <main className={s.page} data-english-paper={paper.number} data-written-paper={listening ? undefined : paper.number}>
    <nav className={s.back}>
      <Link href={indexUrl}>← {back}</Link>
      {listening ? <button onClick={() => window.print()}>打印空白卷</button>
        : <a href={writtenPdf(paper.number)} download>下载学生卷 · {source ? "A4" : `PDF 原第 ${paper.number} 卷`} ↓</a>}
    </nav>
    <header className={s.paperHead}>
      <p className={s.kicker}>{source ? `译林六上 · 教辅原题 · 第 ${number} 卷` : listening
        ? "译林六上英语　/　修订版 · 期末模拟卷 " + String(number).padStart(2, "0")
        : "译林六上 · 第 " + number + " 卷　/　无听力 · " + (sprint ? "考前冲刺" : advanced ? "综合提高" : "语法强化")}</p>
      <h1>{paper.title}</h1>
      <p>{source ? "八单元笔试 · 60 分钟 · 100 分" :
        <>建议 60 分钟　·　满分 100 分　·　{sprint ? "八单元综合" : advanced ? "综合提高" : "中等偏难"}</>}</p>
      <div className={s.print}>班级 __________　姓名 __________　得分 ________</div>
    </header>
    {sharedScore && (!report || (sharedScore.attemptId !== "legacy" && sharedScore.attemptId !== (attempt.attemptId ?? "legacy"))) && <section className={s.result} aria-label="最近一次交卷">
      <strong>上次成绩 · {finalTotal(sharedScore) === null ? `客观题 ${sharedScore.objective}/90，作文待评` : `${finalTotal(sharedScore)} / 100 分`}</strong>
      {sharedScore.pendingRegrade && <p>{sharedScore.verifiedCredit
        ? `第 ${sharedScore.verifiedCredit.question} 题已补 ${sharedScore.verifiedCredit.points} 分，已计入总分。`
        : "这里显示的是原分数。"}用交卷时的浏览器打开本站，系统会核对整张答卷。</p>}
    </section>}
    <div id="previous-attempts"><PreviousAttempt profile={profile} number={paper.number} /></div>
    {!report && <p className={s.note}>{listening ? "听力可分段播放，每段读两遍。首字母填空请写完整单词。" :
      source ? "共 40 题，交卷后可查看逐题解析和原题出处。" :
      "25 道单选，15 道填空。每空填 1–2 个单词，交卷后自动评分。"}草稿保存在本机。交卷后可在英语首页和试卷列表查看成绩。</p>}
    {temporary && <p role="alert" className={s.warning}>浏览器禁止保存，关闭本页会丢失本次作答。</p>}
    <div className={s.jump}>
      <select aria-label="跳到大题" value="" onChange={e => target(e.target.value)}>
        <option value="" disabled>跳到大题</option>
        {paper.sections.map((section, i) => <option key={i} value={"sec-" + i}>{numerals[i]}、{section.title}</option>)}
        {listening && <option value="q-71">十五、书面表达</option>}
      </select>
      <span>{report ? "错题 " + mistakes.length : "已答 " + (count - unanswered.length) + "/" + count}</span>
      <button onClick={() => target(report ? "result" : "submit")}>{report ? "成绩" : "交卷"}</button>
    </div>
    {report && <section className={s.result} id="result" aria-live="polite">
      <p className={s.kicker}>模拟卷 {number} · 本次成绩</p>
      {needsRegrade(paper.number, report)
        ? <p role="status">{syncFailed ? "重算未完成，当前保留原分数。请联网后刷新重试。" : "正在按空重算，当前显示原分数。"}</p>
        : syncFailed && <p role="status">成绩已保存在本机，联网后会再次同步。</p>}
      <h2>{total === null ? "客观题 " + report.score + " / 90" : "总分 " + total + " / 100"}</h2>
      <div className={s.distribution}>
        {subtotals.map((n, i) => <span key={i}>{skills[i]} {n}/{bands[i]}</span>)}
        {listening && <button onClick={() => target("q-71")}>{total === null ? "作文待评" : "写作 " + (total - report.score) + "/10"} →</button>}
      </div>
      <p>{mistakes.length ? "点题号看错题或漏答题的解析。" : "客观题全部答对了！"}</p>
      <div className={s.grid}>{mistakes.map(n => <button key={n} onClick={() => target("q-" + n)}>{n}</button>)}</div>
      <div className={s.row}>
        {listening ? <button onClick={() => target("q-71")}>范文与评分表 →</button>
          : <button onClick={() => target("q-1")}>逐题解析 →</button>}
        <button onClick={() => {
          if (window.confirm("重新作答会清空本卷在本机的作答和成绩。确定重做吗？")) {
            save(blank(answers.length)); window.scrollTo(0, 0);
          }
        }}>重新作答</button>
      </div>
    </section>}
    {skills.map((label, area) => <div key={area} className={s.area}>
      {listening && <h2><span>0{area + 1}</span>{label} · {bands[area]} 分</h2>}
      {listening && area === 0 && <AudioPlayer paper={paper} />}
      {paper.sections.map((section, index) => skillFor(index) !== area ? null
        : <section key={index} id={"sec-" + index} className={s.section}>
          <h3>{numerals[index]}、{section.title}<small>
            {section.questions.every(q => q.points === section.questions[0].points) && <>每题 {section.questions[0].points} 分，</>}
            共 {section.questions.reduce((sum, q) => sum + q.points, 0)} 分
          </small></h3>
          <p className={s.instruction}>{section.instruction}
            {gradesByBlank(paper.number) && section.questions.some(q => !q.options.length && q.stem.split(/_{3,}/).length > 2)
              && "每题分值按空数均分，答对几空就得几空的分。"}</p>
          {section.passage && <div className={s.passage} lang="en">
            {!listening && index === gapSection && !report
              ? section.passage.split(/\((\d+)\) ___/).map((part, i) => i % 2 === 0 ? part :
                <span key={part} className={s.numberedGap} id={"q-" + part} data-question={part}>
                  <b>({part})</b>
                  <Gap id={Number(part)} value={answers[Number(part) - 1]} disabled={blocked}
                    set={value => answer(Number(part), value)} />
                </span>)
              : section.passage}
          </div>}
          {banks[index].length > 0 && <div className={s.bank}>{banks[index].map((entry, i) =>
            <p key={entry}><b>{letter(i)}.</b> {entry}</p>)}</div>}
          {report?.scripts[index] && <div className={s.transcript}><strong>听力原文</strong><p lang="en">{report.scripts[index]}</p></div>}
          {(listening || index !== gapSection || report) && section.questions.map(q =>
            <Item key={q.id} paperNumber={paper.number} question={q} response={answers[q.id - 1]} set={value => answer(q.id, value)}
              mark={report?.marks[q.id - 1]} base={base} disabled={blocked} matching={banks[index].length > 0} written={!listening} />)}
        </section>)}
    </div>)}
    {listening && <div className={s.area} id="q-71">
      <h2><span>04</span>书面表达 · 10 分</h2>
      <section className={s.section}>
        <h3>十五、英语写作</h3><p className={s.instruction}>{writingGuide}</p>
        <label className={s.task} htmlFor="essay">71. {paper.task}</label>
        <textarea rows={9} id="essay" value={essay} maxLength={3000} disabled={blocked} autoCorrect="off" spellCheck={false}
          placeholder="Write here..." onChange={e => { save({ ...attempt, attemptId: undefined, essay: e.target.value }); setConfirm(false); }} />
        <div className={s.print}>{Array.from({ length: 10 }, (_, n) => <hr key={n} />)}</div>
        <p className={s.note}>共 {words(essay)} 词（含标题和称呼） · 作文只保存在本机</p>
        {report && <div className={s.review}>
          <h3>作文评分表</h3>
          <p>请对照要点由自己或家长评分。四项评完后计入总分。</p>
          <p>本卷要点　{paper.targets.join("、")}</p>
          {criteria.map(([name, max, guide], i) =>
            <label key={name} className={s.criterion}>
              <span><b>{name} · {max} 分</b><br />{guide}</span>
              <select aria-label={name + "得分"} value={rubric[i]} disabled={!essay.trim()} onChange={e => {
                const next = rubric.slice(); next[i] = e.target.value;
                save({ ...attempt, rubric: next });
              }}>
                <option value="">待评</option>
                {Array.from({ length: max + 1 }, (_, j) => <option key={j} value={j}>{j} 分</option>)}
              </select>
            </label>)}
          <button className={s.primary} onClick={() => target("result")}>{total === null ? "返回成绩" : "查看总分 " + total + " / 100"} ↑</button>
          <h3>参考范文</h3>
          <p className={s.passage} lang="en">{report.model}</p>
          <p>{report.tip}</p>
          <Link prefetch={false} href={base + "/focus/t15"}>作文专项练习 →</Link>
          <Topic point={report.point} base={base} label="回看写作方法" />
        </div>}
      </section>
    </div>}
    {!report ? <section className={s.submit} id="submit">
      <h2>检查答卷</h2>
      {unanswered.length ? <>
        <p>还有 {unanswered.length} 题未答，点题号可以回到原题。</p>
        <div className={s.grid}>{unanswered.map(n => <button key={n} onClick={() => target("q-" + n)}>{n}</button>)}</div>
      </> : <p>全部题目已填写。交卷后可查看逐题解析{listening && "和作文评分表"}。</p>}
      {error && <p role="alert" className={s.warning}>{error}</p>}
      {confirm && <p>交卷后本次答案将锁定，未答题按 0 分计。确认交卷吗？</p>}
      <div className={s.row}>
        <button disabled={blocked} className={s.primary}
          onClick={() => confirm ? void submit() : setConfirm(true)}>{busy ? "正在批改…" : confirm ? "确认交卷" : "提交答卷"}</button>
        {confirm && <button disabled={busy} onClick={() => setConfirm(false)}>继续检查</button>}
      </div>
      {!listening && <Link className={s.download} prefetch={false}
        href={base + "/final-exams/" + paper.number + "?review=1"}>纸上做完了，查看答案与解析 →</Link>}
    </section> : <nav className={s.back}>
      <Link href={indexUrl}>← {back}</Link>
      {nextPaper && <Link href={base + "/final-exams/" + nextPaper} prefetch={false}>下一套 →</Link>}
    </nav>}
  </main>;
}
