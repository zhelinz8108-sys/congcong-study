"use client";
import { type CSSProperties, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatChoiceFractions, examGroupsFor, finalExamPdf, finalExamQuestionPoints, finalExamSections, questionAnswered, type ExamField, type ExamQuestion, type ExamState } from "@/lib/math-final-exams";
import { sections as lowerSections } from "@/lib/six-lower";
import AnswerSheet from "./AnswerSheet";
import ExamDrawing from "./ExamDrawing";
import { ZoomableFigure } from "@/components/position-figure";
import { QuestionFigure } from "@/components/question-figure";
import { useExamDraft } from "./useExamDraft";

export function ExamFigure({ html, zoom, caption }: { html: string; zoom: boolean; caption?: string }) {
  if (!zoom) return <figure dangerouslySetInnerHTML={{ __html: html }} />;
  const title = caption ?? /aria-label="([^"]+)"/.exec(html)?.[1] ?? "题目示意图";
  return <ZoomableFigure kind="exam" caption={title}>
    <span className="exam-illustration" dangerouslySetInnerHTML={{ __html: html }} />
  </ZoomableFigure>;
}

function SourceStem({ html }: { html: string }) {
  // Standalone charts can be interleaved with several subquestions.
  const parts = html.split(/(<span class="bank-chart"><svg\b[\s\S]*?<\/svg><\/span>)/);
  return <div className="exam-stem source-stem">{parts.map((part, i) => !part ? null : i % 2
    ? <ExamFigure key={i} html={part} zoom caption="题目示意图" />
    : <div key={i} dangerouslySetInnerHTML={{ __html: part }} />)}</div>;
}

export function Field({ field, value, locked, change, fractions = false }: { fractions?: boolean; field: ExamField; value: string; locked: boolean; change: (v: string) => void }) {
  const id = "field-" + field.id;
  if (field.options) {
    const multiple = field.kind === "multi", selected = value ? value.split(",") : [];
    return <fieldset className="exam-field answers-choice" disabled={locked}><legend>{field.label}</legend>
      {field.options.map(option => <label className="exam-option" key={option.value}>
        <input type={multiple ? "checkbox" : "radio"} name={id} value={option.value}
          checked={multiple ? selected.includes(option.value) : value === option.value}
          onChange={event => change(multiple ? (event.target.checked ? [...selected, option.value] : selected.filter(item => item !== option.value)).join(",") : option.value)} />
        {field.label === "选择答案" && <b aria-hidden="true">{option.value}</b>}<span dangerouslySetInnerHTML={{ __html: fractions ? formatChoiceFractions(option.html) : option.html }} />
      </label>)}
    </fieldset>;
  }
  const placeholder = field.kind === "point" ? "列,行" : field.kind === "path" ? "列,行；列,行；…" : field.kind.endsWith("Ratio") || field.kind === "ratio" ? "前项:后项" : undefined;
  return <div className="exam-field written"><label htmlFor={id}>{field.label}</label><div>
    <input id={id} name={id} value={value} disabled={locked} autoComplete="off" placeholder={placeholder}
      maxLength={field.kind === "path" ? 256 : 120} onChange={event => change(event.target.value)} />
    {field.unit && <span>{field.unit}</span>}
  </div></div>;
}
function ReferenceValue({ value }: { value: string }) {
  const fraction = /^(\d+)(π?)\/(\d+)$/.exec(value);
  if (!fraction) return <>{value}</>;
  return <span className="exam-frac" aria-label={fraction[3]+"分之"+fraction[1]+fraction[2]}>
    <span>{fraction[1]}{fraction[2]}</span><span>{fraction[3]}</span>
  </span>;
}
export default function PaperForm({ number, legacy = false, student, initial, questions, directory, children, lower, lowerEdition, prior = false }: {
  lower?: "midterm" | "final";
  lowerEdition?: 1 | 2 | 3 | 4; prior?: boolean;
  number: number; legacy?: boolean; student: string; initial: ExamState; questions: ExamQuestion[]; directory: string; children: ReactNode;
}) {
  const router = useRouter();
  const finalExamGroups = useMemo(()=>examGroupsFor(questions),[questions]);
  const sections = lower ? lowerSections : finalExamSections(number, legacy);
  const draft = useExamDraft(number, student, initial, legacy, lower ? `/api/math/six-lower/${lower}/${number}` : undefined, lowerEdition, prior);
  const printEdition = lower === "final" ? lowerEdition : legacy ? 1 : undefined;
  const { values, result } = draft;
  const answered = questions.map(q => questionAnswered(q, values));
  const missing = answered.indexOf(false), count = answered.filter(Boolean).length;
  const [current, setCurrent] = useState(() => Math.max(0, questions.findIndex(q => !questionAnswered(q, initial.values))));
  const [onlyWrong, setOnlyWrong] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const hydrated = useRef(false);
  const locked = !!result || draft.sending || draft.conflict || !draft.ready;
  const correct = result?.marks?.filter(m => m.correct).length ?? 0;
  const group = finalExamGroups.findIndex(([a,b]) => current >= a && current < b);
  function openSheet() { if (!dialog.current?.open) dialog.current?.showModal(); }
  function go(index: number, updateAddress = true) {
    setCurrent(index);
    setOnlyWrong(false);
    if (updateAddress) window.history.replaceState(window.history.state, "", "#q"+(index+1));
    requestAnimationFrame(() => {
      const item = document.getElementById("q"+(index+1));
      if (!item) return;
      item.focus({preventScroll:true});
      if (item.getBoundingClientRect().top < 0 || item.getBoundingClientRect().top > innerHeight * .55) {
        item.scrollIntoView({block:"start",behavior:"instant"});
      }
    });
  }
  useEffect(() => {
    if (!draft.ready) return;
    function readAddress() {
      const hash = window.location.hash;
      const q = /^#q([1-9]\d?)$/.exec(hash), section = /^#part-([1-6])$/.exec(hash);
      if (q && Number(q[1]) <= 50) go(Number(q[1])-1, false);
      else if (section) go(finalExamGroups[Number(section[1])-1][0], false);
      else if (hash === "#exam-submit") openSheet();
    }
    let mounted = true;
    queueMicrotask(() => {
      if (!mounted || hydrated.current) return;
      hydrated.current = true;
      if (window.location.hash) readAddress();
      else if (!result && missing >= 0) setCurrent(missing);
    });
    window.addEventListener("hashchange", readAddress);
    return () => { mounted = false; window.removeEventListener("hashchange", readAddress); };
  }, [draft.ready, result, missing, finalExamGroups]);
  useEffect(() => {
    if (result && !initial.submittedAt) {
      dialog.current?.close();
      window.history.replaceState(window.history.state, "", "#results");
      resultHeading.current?.focus();
    }
  }, [result, initial.submittedAt]);
  if (legacy && initial.revision === 0 && !draft.restored) {
    return <>
      <nav className="exam-breadcrumb" aria-label="返回"><Link href={directory} prefetch={false}>← 全部试卷</Link></nav>
      {children}
      <p className="exam-empty" role="status">{draft.ready ? "没有找到这份原版试卷的作答记录。" : "正在读取本机草稿…"}</p>
    </>;
  }
  return <>
    <nav className="exam-breadcrumb" aria-label="返回"><Link href={directory} prefetch={false} onNavigate={event => {
      if (!result) {
        event.preventDefault();
        void draft.retry().then(() => router.push(directory));
      }
    }}>← 全部试卷</Link></nav>
    {children}
    {result ? <section className="exam-score" aria-label="考试成绩" id="results">
      <div className="exam-score-main"><div className="exam-score-ring" style={{"--score": (result.score ?? 0)+"%"} as CSSProperties}>
        <h2 ref={resultHeading} tabIndex={-1}><strong>{result.score}</strong><span> / 100 分</span></h2>
      </div><div><h3>本卷成绩</h3><p>答对 {correct} 题 · 答错 {50-correct} 题</p><small>已交卷 · 答案已锁定</small></div></div>
      <div className="exam-tools"><button type="button" onClick={openSheet}>答题卡</button>
        <button type="button" aria-pressed={onlyWrong} disabled={correct === 50} onClick={() => setOnlyWrong(!onlyWrong)}>{onlyWrong ? "显示全部题目" : "只看错题"}</button>
        {lower ? <Link prefetch={false} href={directory+"/"+number+"/print?answers=1"+(printEdition ? "&edition="+printEdition : "")}>打印答案解析</Link> : !legacy && <a href={finalExamPdf(number,"answers",prior)} download>下载本卷答案解析 ↓</a>}</div>
    </section> : <section className="exam-progress" aria-label="作答进度">
      <div className="exam-progress-top"><div><strong>已答 {count}</strong><span> / 50 题</span></div>
        <button type="button" className="sheet-trigger" onClick={openSheet}><i className="grid-icon" aria-hidden="true"/>答题卡</button></div>
      <progress value={count} max={50} aria-label="整卷作答进度"/>
      <div className="exam-progress-meta"><span role="status">{draft.saving || (initial.revision ? "已保存" : "作答时自动保存")}</span>
        <span>草稿可修改 · 交卷后锁定</span></div>
    </section>}
    <form onSubmit={e => e.preventDefault()}>
      <article className="exam-sheet" aria-label="在线试卷">
        {finalExamGroups.map(([a,b],k) => {
          if (onlyWrong && result?.marks?.slice(a,b).every(m => m.correct)) return null;
          // Keep the full-width reading and drawing prompts used by the original papers.
          const zoomFigures = !!lower || (number > 10 || number >= 6 && (k === 2 || questions[0]?.section !== undefined)) && sections[k] !== "读图与作图";
          return <section id={"part-"+(k+1)} key={k} hidden={!result && k !== group}>
            {result && <header className="review-section"><h2>{sections[k]}</h2><span>{b-a} 题 · {(b-a)*finalExamQuestionPoints} 分</span></header>}
            <ol start={a+1}>{questions.slice(a,b).map((question,j) => {
              const n = a+j+1, mark = result?.marks?.[n-1], workId = "work."+n;
              if (onlyWrong && mark?.correct) return null;
              return <li id={"q"+n} key={n} value={n} tabIndex={-1} hidden={!result && n !== current+1}>
                <div className="question-line"><span>第 <b>{String(n).padStart(2,"0")}</b> 题</span><i/> {sections[k]}<small>2 分</small></div>
                {question.sourcePage && <p className="exam-source">{question.sourcePage}</p>}
                {question.sourcePage ? <SourceStem html={question.stem} /> : <div className="exam-stem" dangerouslySetInnerHTML={{ __html: question.stem }} />}
                {question.grid ? <ExamDrawing question={question} values={values} locked={locked} change={draft.change} />
                  : question.figure ? <ExamFigure html={question.figure} zoom={zoomFigures} />
                  : !lower && number <= 10 ? <QuestionFigure stem={question.stem} /> : null}
                {question.choiceHint && <p className="choice-order">{question.choiceHint}</p>}
                <div className="exam-inputs">{question.fields.map(field => <Field key={field.id} fractions={question.section!==undefined} field={field} value={values[field.id] ?? ""} locked={locked} change={v => draft.change(field.id,v)}/>)}</div>
                {n >= 27 && (!result || values[workId]) && <details className="exam-work" open={result ? true : undefined}><summary>我的解题过程{!result && "（选填）"}</summary>
                  {result ? <p>{values[workId]}</p> : <textarea aria-label={"第 "+n+" 题解题过程"} maxLength={800} disabled={locked} rows={2} value={values[workId] ?? ""} onChange={e => draft.change(workId,e.target.value)} />}</details>}
                {mark && <section className={"exam-feedback "+(mark.correct ? "right" : "wrong")} aria-label={"第 "+n+" 题反馈"}>
                  <h3>{mark.correct ? "答对 · 2 分" : "答错 · 0 分"}</h3>
                  <p><b>正确答案　</b><span dangerouslySetInnerHTML={{ __html: mark.answer }} /></p>
                  {question.fields.length > 1 && <dl className="exam-field-key">{question.fields.map((f,fi) => <div key={f.id}><dt>{f.label}</dt>
                    <dd>{f.kind === "path" ? "见参考作图" : !lower && number === 7 && n === 40 && fi === 0 ? "第 6 行的任一格点" : <ReferenceValue value={mark.fieldAnswers[fi]} />}{f.unit && " "+f.unit}</dd></div>)}</dl>}
                  <p><b>解析　</b><span dangerouslySetInnerHTML={{ __html: mark.explanation }} /></p>
                  {mark.figure && <ExamFigure html={mark.figure} zoom={zoomFigures} caption="参考作图" />}
                </section>}
              </li>;
            })}</ol>
          </section>;
        })}
      </article>
      {!result && <nav className="question-pager" aria-label="逐题作答">
        <button type="button" className="exam-secondary" disabled={current === 0 || draft.sending} onClick={() => go(current-1)}>← 上一题</button>
        {current < 49 ? <button type="button" className="exam-primary" disabled={draft.sending} onClick={() => go(current+1)}>下一题 →</button>
          : <button type="button" className="exam-primary" disabled={locked} onClick={openSheet}>{count === 50 ? "检查并交卷" : "检查未答题"} →</button>}
      </nav>}
    </form>
    {!result && <div className="exam-utilities"><details><summary>试卷说明</summary><p>每题 2 分。多项作答全部正确得分。除题目另有说明外，圆周率取 3.14，要求用 π 表示时保留 π。</p></details>
      {lower ? <Link prefetch={false} href={directory+"/"+number+"/print"+(printEdition ? "?edition="+printEdition : "")}>打印本卷</Link> : !legacy && <a href={finalExamPdf(number,"student",prior)} download>打印本卷 ↓</a>}
      {count === 50 && current !== 49 && <button type="button" onClick={openSheet}>检查并交卷 →</button>}</div>}
    {draft.failure && <aside role="alert" className="exam-save-error">{draft.failure}
      {draft.conflict ? <><button type="button" onClick={() => draft.resolve(true)}>保留我的修改</button><button type="button" onClick={() => draft.resolve(false)}>采用云端作答</button></>
        : <button type="button" onClick={() => void draft.retry()}>重试保存</button>}</aside>}
    <AnswerSheet groups={finalExamGroups} sections={sections} dialog={dialog} answered={answered} current={current} marks={result?.marks} locked={locked} onSelect={go} onSubmit={() => {
      dialog.current?.close(); void draft.submit();
    }}/>
    {result && <nav className="exam-end"><Link href={directory} prefetch={false}>← 全部试卷</Link><a href="#results">回到成绩 ↑</a></nav>}
  </>;
}
