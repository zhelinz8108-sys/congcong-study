import { recheck } from "./recheck";
import { names } from "./skills";
import { memory } from "./memory";
import { semesters } from "./semesters";
import { cases } from "./weeks";
import { projects } from "./projects";

export const domains: Record<string, string> = {
  R: "阅读理解",
  A: "文学鉴赏",
  W: "写作",
  L: "思维论证",
  E: "表达应用",
  C: "古诗文",
};
export const days = [
  "读例辨析",
  "回忆与改答",
  "陌生材料",
  "写作工坊",
  "限时验收",
  "间隔默写",
  "换例复测",
  "整书笔记",
];
// Domain, habits, purpose, answer routine, two self-checks.
const teaching: Record<string, string[]> = {
  R: [
    "阅读与鉴赏",
    "专注与推断",
    "准确读懂别人说了什么，避免把猜测当事实。",
    "先说题目在问什么。圈出改变判断的原词，拿掉它试试结论还能不能成立。最后用自己的话把词和结论接起来。",
    "回应了所有分问",
    "有原文依据，解释了联系",
  ],
  A: [
    "阅读与鉴赏",
    "联想与审美",
    "感受文字怎样改变读者的心情，也为自己的表达积累选择。",
    "先把眼前的画面说清。换掉一个词或删一句，再读两遍。说出失去的细节以及它怎样影响人物、气氛或读者。",
    "点明具体词句或写法",
    "说清效果及其来由",
  ],
  W: [
    "表达与交流",
    "观察与创造",
    "让没在场的读者也能看见、听见，理解你的想法。",
    "想一个真实的读者。先写他最想知道的事，给出一个可以看见的细节或可核的理由。遮住题目重读，看他能不能猜出你在写什么。",
    "符合文体和题意",
    "细节或事例支撑表达目的",
  ],
  E: [
    "表达与交流",
    "共情与自检",
    "让接收消息的人听得懂、愿意做，也知道下一步做什么。",
    "先说清谁对谁说。把必须保留的信息列成小单，再换成对方熟悉的话。扮演听者复述，检查有没有第二种理解。",
    "对象、格式和语气合适",
    "关键条件清楚无歧义",
  ],
  L: [
    "梳理与探究",
    "比较与求证",
    "判断一条建议值不值得采纳，也能说服持不同意见的人。",
    "把能查证的事和你下的判断分开。中间补一句为什么，再问有没有相反的例子。必要时在结论前加上条件。",
    "区分事实和主张",
    "推理有依据，保留必要条件",
  ],
  C: [
    "阅读与鉴赏",
    "想象与迁移",
    "把古人的话讲给今天的人听，读出文字背后的处境。",
    "先读两遍，找出谁在何处做什么。试着补出省略的成分，把关键词放回整句再译。表达感受时指明是哪个字让你这样想。",
    "词句和人物关系读准",
    "译意或感受有语境支撑",
  ],
};
export const stages = [
  "先认出合适的示范",
  "完成回忆与引导改写，或在提示下完成新题",
  "独立完成一次任务并对照两项标准自查",
  "再独立完成不同材料，两次均达到两项要求",
  "跨至少七天，完成换例复测和限时验收，最近三次独立稳定",
  "继续用更难的材料验证，出现困难时回到对应环节",
];
export const remedies: Record<string, string> = {
  待核对:
    "先和参考思路比较。如果能说清不同之处和你的理由，请把它写进学习小结。",
  没审清题: "先不答题，把要求改写成两条待办，再检查对象与范围。",
  缺证据: "先只选一个决定答案的词，把它接在“因为”后面。",
  推不出来: "把证据和结论分写两行，中间补一句理由，再找一个反例。",
  说不清: "先说给家人听，再写一句主干，最后补条件。",
  字词或背景: "先复习本周积累，查一个最妨碍理解的词，把解释代回原句。",
  需要示范: "回到第一天，把好答案拆成两步，再遮住它重答。",
  材料太难: "先只读第一句，复述谁做了什么。到技能树回练前置课。",
  记忆有误: "比较原字与误字，读准音，遮住后重写，再隔天默写。",
  时间不够: "先确定要交几项。下一次先写短答案，留一分钟补证据。",
};
export const courses = cases.flatMap((block, term) =>
  block.split("\n").map((row, j) => {
    const [chain, title, method, scene, weak, model, transfer, key, write] =
      row.split("|");
    const [skill, ...requires] = chain.split(" ");
    const [strand, thinking, purpose, routine, ...criteria] =
      teaching[skill[0]];
    const [cue, answer] = memory[term][j];
    const unit = Math.floor(j / 6);
    const number = term * 18 + j;
    const project = j % 6 === 5 ? projects[term * 3 + unit] : undefined;
    const level = Math.floor(term / 2) + 1;
    const context = semesters[term];
    const checkpoint = project
      ? j === 17
        ? term === 3
          ? "小初衔接"
          : term === 9
            ? "毕业综合演练"
            : term % 2
              ? "学年回顾"
              : "学期回顾"
        : "单元综合"
      : j % 4 === 3
        ? "月度回顾"
        : term >= 8
          ? "中考专项练习"
          : "周验收";
    const timed = project
      ? project[0] + "\n" + project[1]
      : [
          "给同学批改这份答卷，引用题中一个细节，解释哪里需要修改，再给出改答。",
          "为下面的题写一条提示和一份完整答案。解释你保留了哪项条件或线索。",
          "反过来出题。改变题中一个关键条件或词语，比较改变前后应怎样作答。",
          "模拟口试。先判断这份回答能否解决问题，再结合依据向提问者解释。",
        ][j % 4] +
        "\n" +
        scene +
        (j % 4 === 0 || j % 4 === 3 ? "\n答卷　" + weak : "");
    const support = j % 6 === 0 ? null : number - 1;
    return {
      number,
      term,
      week: j + 1,
      unit,
      level,
      context,
      title,
      skill,
      requires,
      method,
      scene,
      weak,
      model,
      transfer,
      key,
      write,
      cue,
      answer,
      project,
      checkpoint,
      timed,
      support,
      exemplar:
        project?.[2] ??
        model +
          " " +
          method +
          (j % 4 === 2 ? " 对照原答，再检查改动是否确实影响了答案。" : ""),
      strand,
      thinking,
      purpose,
      routine,
      criteria,
      pieces: transfer.match(/[^。？！；，、]+[。？！；，、]?/gu) ?? [transfer],
      correct: (number * 13 + Math.floor(number / 3) + 1) % 5 < 2 ? 0 : 1,
      placement: context.name + " · 第 " + (j + 1) + " 周",
      limit: project ? 15 : 6 + level,
    };
  }),
);
export type Course = (typeof courses)[number];
export const skills = Object.keys(names).map((id) => {
  const lessons = courses.filter((w) => w.skill === id);
  const first = lessons[0];
  const next = courses
    .filter((w) => w.requires.includes(id))
    .map((w) => w.skill);
  const target = semesters[Math.min(9, first.term + 2)].name;
  return {
    id,
    name: names[id],
    first,
    lessons,
    next,
    target,
    requires: first.requires,
  };
});
export const bySkill = Object.fromEntries(skills.map((s) => [s.id, s]));
export const phases = [
  "先读目录，给章节分组，画关系箭头",
  "每章记一处选择，猜结果，再查下章",
  "比较开头与结尾，用两处原文验证看法",
];
export function bookTask(c: Course) {
  const { book, question, parts, compare } = c.context;
  return [
    "《" + book + "》" + parts[c.unit],
    phases[c.unit],
    [
      "按手上版本把这一段目录分成五份，今天读第一份。用一句话写下读前猜想。",
      "读第二份。用“谁 → 做了什么 → 影响谁”记两条关系，标页码。",
      "读第三份。给一个转折起小标题，区分作者写的和你推想的。",
      "读第四份。画出一个人物或观察对象的变化，找一处不合最初印象的细节。",
      "读完这一段目录。限时复述一件事，引用两处细节回答专题问题。",
      c.week === 18
        ? compare
        : "回翻本段最难的一页，写百字短评，回应读前猜想。",
    ][(c.week - 1) % 6],
    question,
  ];
}
export function assignment(w: Course, day: number, attempt = 0) {
  const [book, method, part, ask] = bookTask(w);
  if (day === 6 && !attempt && bySkill[w.skill].first.number === w.number) {
    const [q, key] = recheck[w.skill];
    return [q, "先独立解决，再补一句自己为什么这样想。", key + " " + w.method];
  }
  return [
    [w.scene, "选择更合适的回答，再对照老师的想法。", w.model],
    [
      w.cue,
      "先默写。再用自己的话改好这份回答。\n" + w.scene + "\n原答　" + w.weak,
      w.answer + " · " + w.model,
    ],
    [w.transfer, "在材料里点选依据，再独立写出答案。", w.key],
    [
      w.write,
      [
        "写下自己的第一版。",
        "读上一次反馈，选一处实质修改。",
        "朗读校对，写出定稿。",
      ][attempt],
      w.method,
    ],
    [
      w.timed,
      "分清题中各项要求，按顺序作答。" +
        (w.number === 179 ? "作文可另存到本周写作档案。" : ""),
      w.exemplar,
    ],
    [w.cue, "合上书，独立写出字词、读音或原句。", w.answer],
    [
      w.write,
      "从" +
        [
          "家庭生活",
          "一本没在这课用过的书",
          "一条新的校园消息",
          "一次旅行或公共活动",
          "刚读过的陌生文章",
        ][attempt % 5] +
        "另选材料。先交代新情境，再用「" +
        names[w.skill] +
        "」完成同类任务，解释你的做法。",
      w.method + " 对比原例的思路。" + w.model,
    ],
    [
      book,
      method + "。" + part + "\n" + ask,
      "依据你手中版本的章节核对。观点可以不同，至少留下一处可以回查的页码和细节。",
    ],
  ][day];
}
