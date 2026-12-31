import { type RefObject } from "react";
import { type ExamMark } from "@/lib/math-final-exams";

export default function AnswerSheet({ groups, sections, dialog, answered, current, marks, locked, onSelect, onSubmit }: {
  groups: readonly (readonly [number,number])[]; sections: string[]; dialog: RefObject<HTMLDialogElement | null>; answered: boolean[]; current: number; marks?: ExamMark[];
  locked: boolean; onSelect: (index: number) => void; onSubmit: () => void;
}) {
  const count = answered.filter(Boolean).length, missing = answered.indexOf(false);
  function go(index: number) { dialog.current?.close(); onSelect(index); }
  return <dialog ref={dialog} className="answer-sheet-dialog" aria-labelledby="sheet-title" onClick={e => {
    if (e.target === e.currentTarget) {
      const rect = e.currentTarget.getBoundingClientRect();
      if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) e.currentTarget.close();
    }
  }}>
    <div className="sheet-head"><div><h2 id="sheet-title">答题卡</h2>
      <p>{marks ? "选题号查看作答和解析" : <>已答 <strong>{count}</strong> / 50 题</>}</p></div>
      <button type="button" className="exam-close" aria-label="关闭答题卡" onClick={() => dialog.current?.close()}>×</button>
    </div>
    <div className="sheet-body">
      <div className="sheet-legend">{(marks ? [["right","答对"],["wrong","答错"]] : [["done","已答"],["blank","未答"],["current","当前题"]]).map(([state,label]) => <span key={state}><i data-state={state}/>{label}</span>)}</div>
      {groups.map(([start,end],k) => <fieldset key={start}><legend>{sections[k]}</legend>
        <div className="sheet-grid">{answered.slice(start,end).map((done,j) => {
          const idx = start+j, state = marks ? marks[idx].correct ? "right" : "wrong" : done ? "done" : "blank";
          return <button key={idx} type="button" data-state={state} aria-current={!marks && idx === current ? "step" : undefined}
            aria-label={`第 ${idx+1} 题，${marks ? marks[idx].correct ? "答对" : "答错" : done ? "已答" : "未答"}`} onClick={() => go(idx)}>{idx+1}</button>;
        })}</div>
      </fieldset>)}
    </div>
    {!marks && <div className="sheet-foot">
      {missing >= 0 ? <><p>还有 {50-count} 题待完成</p><button className="exam-primary" type="button" onClick={() => go(missing)}>去做第 {missing+1} 题 →</button></>
        : <><p>提交后将锁定答案和成绩。</p><button className="exam-primary" type="button" disabled={locked} onClick={onSubmit}>确认交卷并查看成绩</button></>}
    </div>}
  </dialog>;
}
