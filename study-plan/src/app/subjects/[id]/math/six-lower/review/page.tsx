import { createElement } from "react";
import Link from "next/link";
import { MathAtlasArticle } from "@/components/math-atlas";
import "@/components/math-atlas.css";
import { topics, topicNumber } from "@/lib/six-lower";
import { checks, lessons } from "@/server/six-lower/review";
import { ExamFigure } from "../../final-exams/[paper]/PaperForm";
import { access } from "../access";
import "./review.css";

export const metadata = { title: "六下数学全册知识点总结" };

// Group short calculations so a fraction cannot wrap away from its equals sign.
// Use the same native, copyable MathML as the upper atlas, keeping units like 千米/时 intact.
function typeset(text: string) {
  if (!/\d\/\d/.test(text)) return text;
  return text.split(/([\d.%＋－÷×＝∶（）/]+)/).map((part, i) => {
    if (!/\d\/\d/.test(part)) return part;
    return (
      <span className="review-calculation" key={i}>
        {part.split(/(\d+\/\d+)/).map((term, j) => {
          if (j % 2 === 0) return term;
          const [top, bottom] = term.split("/");
          return createElement(
            "math",
            { key: j, className: "atlas-fraction", "aria-label": bottom + "分之" + top },
            createElement("mfrac", null, createElement("mn", null, top), createElement("mn", null, bottom)),
          );
        })}
      </span>
    );
  });
}

// Preserve existing links to the first lesson of each unit.
const anchor = (i: number, j: number) => j ? `t${i + 1}-${j + 1}` : `t${i + 1}`;

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { root } = await access((await params).id);
  return (
    <main className="math-atlas-web lower-review">
      <nav className="atlas-site-nav" aria-label="图册导航">
        <Link href={root}>← 六下数学</Link>
        <a href="#knowledge">知识点索引</a>
        <a href="/api/math/six-lower/review" download>下载 PDF</a>
      </nav>
      <MathAtlasArticle>
        <header className="atlas-topic" id="index">
          <p className="eyebrow">苏教版　·　四个新授单元与小学总复习</p>
          <h1>六下数学全册知识点总结</h1>
        </header>
        <div className="atlas-topic review-contents">
          <p className="lead">
            先看例题，试着自己说出第一步，再对照下面的解法。图形的尺寸以题中标注为准，圆周率取 3.14。
          </p>
          <nav className="stack" aria-label="全册目录">
            {topics.map((topic, i) => (
              <a className="toc-row" key={topic} href={"#" + anchor(i, 0)}>
                <span className="unit">{topicNumber(i + 1)}</span>
                <b>{topic}</b>
                <span className="pages">{lessons[i].length} 个知识点</span>
                <small className="print-outline">
                  {lessons[i].map(([name]) => <span key={name}>{name.replace("实践 · ", "")}</span>)}
                </small>
              </a>
            ))}
          </nav>
        </div>
        {lessons.map((notes, i) =>
          notes.map(([name, idea, example, reason, tip, figure], j) => (
            <section className="atlas-topic" key={name} id={anchor(i, j)}>
              <div className="content">
                <span className="running">{i + 1}.{j + 1}</span>
                <p className="eyebrow">{topicNumber(i + 1)}　·　{topics[i]}</p>
                <h2>{name}</h2>
                <p className="lead">{typeset(idea)}</p>
                <div className="stack worked">
                  <span className="tag">例题</span>
                  <p className="prompt">{typeset(example)}</p>
                  {figure && <ExamFigure html={figure} zoom />}
                  <p><b className="tag">解法　</b>{typeset(reason)}</p>
                </div>
                <p className="check"><b>提醒　</b>{typeset(tip)}</p>
              </div>
              {j === notes.length - 1 && (
                <>
                  <div className="testrow">
                    <h3>试一试</h3>
                    <p>{typeset(checks[i][0])}</p>
                    <details>
                      <summary>展开自测解析</summary>
                      <p className="sol">{typeset(checks[i][1])}</p>
                    </details>
                  </div>
                  <footer className="foot">
                    <Link href={root + "/practice/" + (i + 1)} prefetch={false}>练习本专题 →</Link>
                    <a href="#index">回到目录 ↑</a>
                  </footer>
                </>
              )}
            </section>
          )),
        )}
        <section className="atlas-topic" id="knowledge">
          <h2>知识点索引</h2>
          <div className="indexgroups">
            {lessons.map((notes, i) => (
              <div key={topics[i]}>
                <h3>{topicNumber(i + 1)}　{topics[i]}</h3>
                {notes.map(([name], j) => (
                  <div key={name} className="indexrow">
                    <input id={"check-" + anchor(i, j)} className="seq" type="checkbox" />
                    <label htmlFor={"check-" + anchor(i, j)}>{name}</label>
                    <span className="links">
                      <a href={"#" + anchor(i, j)} aria-label={"查看" + name}>{i + 1}.{j + 1}</a>
                    </span>
                  </div>
                ))}
              </div>
            ))}
          </div>
          <footer className="foot"><a href="#index">回到目录 ↑</a></footer>
        </section>
        <section className="print-answers">
          <h2>自测参考解析</h2>
          {checks.map(([q, a], i) => (
            <div className="testrow" key={q}>
              <b>{i + 1}.　{typeset(q)}</b>
              <p className="sol">{typeset(a)}</p>
            </div>
          ))}
        </section>
      </MathAtlasArticle>
    </main>
  );
}
