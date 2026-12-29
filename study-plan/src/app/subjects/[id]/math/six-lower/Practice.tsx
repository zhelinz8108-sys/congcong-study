"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { prefix, levels, levelAt, type LowerRecord } from "@/lib/six-lower";
import {
  questionAnswered,
  type ExamQuestion,
  type ExamState,
} from "@/lib/math-final-exams";
import { Field, ExamFigure } from "../final-exams/[paper]/PaperForm";
import { useExamDraft } from "../final-exams/[paper]/useExamDraft";
import ExamDrawing from "../final-exams/[paper]/ExamDrawing";

type Props = {
  edition: 1 | 2 | 3;
  student: string;
  root: string;
  n: number;
  item: number;
  records: LowerRecord[];
  skills: string[];
  initial: ExamState;
  question: ExamQuestion;
};
function Exercise({
  edition,
  student,
  root,
  n,
  item,
  records,
  skills,
  initial,
  question: q,
}: Props) {
  const legacy = edition === 1;
  const router = useRouter();
  const draft = useExamDraft(
    item,
    student,
    initial,
    legacy,
    `/api/math/six-lower/practice/${n}?item=${item}`,
    edition,
  );
  const { result, values } = draft;
  const [wrong, setWrong] = useState(false);
  const locked = !!result || draft.sending || draft.conflict || !draft.ready;
  const mark = result?.marks?.[0];
  const known = new Map(records.map((r) => [r.item, r.score]));
  if (mark) known.set(item, mark.correct ? 2 : 0);
  const scores = Array.from(known.values()),
    done = scores.filter((s) => s != null).length,
    right = scores.filter((s) => s === 2).length;
  const base = root + "/practice/" + n + (legacy ? "?edition=1&q=" : "?q=");
  async function go(href: string) {
    if (!result) await draft.retry();
    router.push(href);
  }
  const nextWrong = [...known.entries()]
    .filter(([i, s]) => s === 0 && i !== item)
    .map(([i]) => i)
    .sort((a, b) => a - b);
  if (legacy && initial.revision === 0 && !draft.restored) {
    return (
      <main className="final-exams exam-reader lower">
        <Link href={root + "/practice"}>← 全部专题</Link>
        <p role="status">{draft.ready ? "没有找到这道原版题的作答记录。" : "正在读取本机草稿…"}</p>
      </main>
    );
  }
  const attempted = Array.from(known.keys()).sort((a, b) => a - b);
  const previous = legacy ? attempted.findLast((i) => i < item) : item > 1 ? item - 1 : undefined;
  const next = legacy ? attempted.find((i) => i > item) : item < 100 ? item + 1 : undefined;
  return (
    <main className="final-exams exam-reader lower">
      <nav className="exam-breadcrumb">
        <Link
          href={root + "/practice"}
          prefetch={false}
          onNavigate={(e) => {
            e.preventDefault();
            void go(root + "/practice");
          }}
        >
          ← 全部专题
        </Link>
        <Link href={root + "/review#t" + n}>复习知识点 ↗</Link>
      </nav>
      <header className="exam-reader-title">
        <p className="reader-course">六下数学 · 章节专项训练</p>
        <h1>{legacy && "原版 · "}{prefix("practice", n)}</h1>
      </header>
      <div className="exam-progress">
        <div className="exam-progress-top">
          <span>
            已完成 <strong>{done}</strong> / 100　答对 {right} 题
          </span>
          <span role="status">
            {draft.saving || (!result ? "自动保存" : "已提交")}
          </span>
        </div>
        <progress value={done} max={100} aria-label="本专题进度" />
        <details className="lower-list">
          <summary>选题与错题回顾 · {done - right} 道错题</summary>
          <div className="lower-controls">
            <button
              type="button"
              aria-pressed={wrong}
              onClick={() => setWrong(!wrong)}
            >
              {wrong ? "显示全部" : "只看错题"}
            </button>
          </div>
          {wrong && right === done && <p>本专题还没有错题。</p>}
          {levels.map((l, level) => {
            const ids = skills
              .map((_, i) => i + 1)
              .filter(
                (i) => levelAt(i) === level && (!legacy || known.has(i) || item === i) && (!wrong || known.get(i) === 0),
              );
            return ids.length ? (
              <fieldset key={l}>
                <legend>{l}</legend>
                <div className="sheet-grid">
                  {ids.map((i) => (
                    <button
                      type="button"
                      key={i}
                      aria-current={item === i ? "step" : undefined}
                      title={skills[i - 1]}
                      disabled={draft.sending}
                      onClick={() => void go(base + i)}
                      data-state={
                        known.get(i) === 0
                          ? "wrong"
                          : known.get(i) === 2
                            ? "right"
                            : known.has(i)
                              ? "done"
                              : "blank"
                      }
                    >
                      {i}
                    </button>
                  ))}
                </div>
              </fieldset>
            ) : null;
          })}
        </details>
      </div>
      <article className="exam-sheet">
        <div className="question-line">
          <span>
            第 <b>{item}</b> 题
          </span>
          <i />
          {levels[levelAt(item)]}
        </div>
        <div className="lower-skill">
          {skills[item - 1]}
          {item > 85 ? " · 可跳过" : ""}
        </div>
        <div className="exam-stem">{q.stem}</div>
        {q.grid ? (
          <ExamDrawing
            question={q}
            locked={locked}
            values={values}
            change={draft.change}
          />
        ) : q.figure ? (
          <ExamFigure html={q.figure} zoom />
        ) : null}
        <div className="exam-inputs">
          {q.fields.map((f) => (
            <Field
              key={f.id}
              field={f}
              value={values[f.id] ?? ""}
              locked={locked}
              change={(v) => draft.change(f.id, v)}
            />
          ))}
        </div>
        {mark ? (
          <section
            aria-live="polite"
            className={"exam-feedback " + (mark.correct ? "right" : "wrong")}
          >
            <h3>{mark.correct ? "答对了" : "再想一想"}</h3>
            <p>
              <b>参考答案　</b>
              {mark.answer}
            </p>
            <p>
              <b>解题思路　</b>
              {mark.explanation}
            </p>
            {mark.figure && (
              <ExamFigure html={mark.figure} zoom caption="参考作图" />
            )}
          </section>
        ) : (
          <button
            type="button"
            className="exam-primary lower-submit"
            disabled={locked || !questionAnswered(q, values)}
            onClick={() => void draft.submit()}
          >
            {draft.sending ? "正在提交…" : "提交本题，查看解析"}
          </button>
        )}
        {draft.failure && (
          <aside role="alert" className="exam-save-error">
            {draft.failure}
            {draft.conflict ? (
              <>
                <button onClick={() => draft.resolve(true)}>保留本机</button>
                <button onClick={() => draft.resolve(false)}>采用云端</button>
              </>
            ) : (
              <button onClick={() => void draft.retry()}>重试保存</button>
            )}
          </aside>
        )}
      </article>
      <nav className="question-pager">
        <button
          className="exam-secondary"
          disabled={!previous || draft.sending}
          onClick={() => previous && void go(base + previous)}
        >
          ← 上一题
        </button>
        {mark && nextWrong.length > 0 && (
          <button
            className="exam-secondary"
            onClick={() =>
              void go(base + (nextWrong.find((i) => i > item) ?? nextWrong[0]))
            }
          >
            看错题
          </button>
        )}
        <button
          className="exam-primary"
          disabled={draft.sending}
          onClick={() =>
            void go(next ? base + next : root + "/practice")
          }
        >
          {!next ? "全部专题" : next === 86 ? "选做拓展" : "下一题"} →
        </button>
      </nav>
      <p className="lower-note">
        圆周率取 3.14。分数可输入
        3/4，百分数只填百分号前的数。提交后保留首次作答。
      </p>
    </main>
  );
}
export default function Practice(props: Props) {
  return (
    <Exercise key={[props.student, props.edition, props.n, props.item].join(":")} {...props} />
  );
}
