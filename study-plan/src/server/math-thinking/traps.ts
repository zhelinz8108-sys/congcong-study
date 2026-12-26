import type { Problem } from "@/lib/math-thinking";
import { svg, table, grid } from "./sketch";

export const traps: Problem[] = [
  // 入门
  {
    title: "两个四分之一",
    stem: "两杯果汁各有 600 毫升。甲杯喝去原来的 1/4，乙杯喝去 1/4 升。哪杯剩得多？多多少毫升？",
    hint: "读完每一个 1/4 后面的字，判断它表示占比还是具体容量。",
    fields: [
      { label: "剩得较多", answer: "A", kind: "choice", options: ["甲杯", "乙杯", "两杯一样多"] },
      { label: "相差", answer: "100", unit: "毫升" },
    ],
    steps: [
      "甲杯喝去 600×1/4＝150 毫升，还剩 450 毫升。",
      "乙杯喝去的是 1/4 升。1 升＝1000 毫升，所以喝去 250 毫升，还剩 350 毫升。",
      "450 大于 350，甲杯剩得多。两杯相差 450－350＝100 毫升。",
    ],
    trap: "不带单位的 1/4 是这杯果汁的四分之一，带升的 1/4 升是整整一升的四分之一。",
  },
  {
    title: "九折能不能补回来",
    stem: "一双鞋标价 200 元。先按原价的九折卖，第二天又在折后价的基础上涨价 10%。第二天售价是多少元？比最初标价低多少元？",
    hint: "把第一天的售价写出来，再决定第二次的 10% 用哪个数来乘。",
    fields: [
      { label: "第二天售价", answer: "198", unit: "元" },
      { label: "比标价低", answer: "2", unit: "元" },
    ],
    steps: [
      "九折是按原价的 90% 付款，第一天售价 200×0.9＝180 元。",
      "第二天涨价用 180 元作基准，涨了 180×0.1＝18 元。",
      "第二天售价为 180＋18＝198 元，低于原价 200－198＝2 元。",
    ],
    trap: "第一次降了原价的 10%，第二次涨了折后价的 10%，两次的基准不同。",
  },
  {
    title: "阅览室的借书卡",
    stem: "阅览室有 36 个座位、8 个书架和 1260 本书。每张借书卡最多同时借 4 本，最多可借 14 天。一个小组看中的 35 本书都可外借，要同时借走这 35 本书，最少需要几张当前未借书的有效卡？给出的哪些数是计算所必需的？",
    hint: "想一想，改变座位数、书架数或借阅天数，会改变这次同时借书的上限吗？",
    fields: [
      { label: "最少用卡", answer: "9", unit: "张" },
      {
        label: "必需的数据",
        answer: "C,E",
        kind: "multi",
        options: ["36个座位", "8个书架", "每卡最多4本", "最多14天", "同时借35本", "共有1260本书"],
      },
    ],
    steps: [
      "要同时借 35 本，关键是每张卡最多同时借 4 本。",
      "35÷4＝8 余 3。8 张卡最多借 32 本，剩下的 3 本还需要 1 张卡。",
      "9 张卡可以借 36 本，足够。座位数、书架数、借阅天数和总藏书量都不参与这一步计算。",
    ],
    trap: "借阅天数限制的是归还时间。题目说同时借，不能把 14 天当成可以反复借 14 次。",
  },
  {
    title: "每段都要锯吗",
    stem: "一根木条长 3.6 米，要锯成每段 0.45 米的短木条。每次只锯一处，不叠起来锯，不计锯缝损耗。每锯一次用 40 秒，共需几分几秒？",
    hint: "先算有几段，再用一根木条锯成两段的情形检验锯的次数。",
    fields: [
      { label: "整分钟", answer: "4", unit: "分" },
      { label: "余下", answer: "40", unit: "秒" },
    ],
    steps: [
      "先算段数，3.6÷0.45＝8 段。",
      "原来就有一段，每锯一次只增加一段，从 1 段变成 8 段要锯 7 次。",
      "用时 7×40＝280 秒。280÷60＝4 余 40，即 4 分 40 秒。",
    ],
    trap: "最后一锯会同时得到最后两段。把段数直接当作锯的次数会多算一次。",
    figure: svg(
      "总长3.6米，标出第一段0.45米和第一处锯缝",
      128,
      `<path d="M20 31L340 31" stroke="#17675d" stroke-width="1.3" fill="none"/>
       <path d="M20 27L20 35" stroke="#17675d" stroke-width="1.3" fill="none"/>
       <path d="M340 27L340 35" stroke="#17675d" stroke-width="1.3" fill="none"/>
       <text x="180" y="23" text-anchor="middle" font-size="14" fill="#17675d">原长 3.6 米</text>
       <rect x="20" y="49" width="320" height="23" fill="#fff9ef" stroke="#cebda8" stroke-width="1.5"/>
       <rect x="20" y="49" width="40" height="23" fill="#c6e6df" stroke="none" stroke-width="1.5"/>
       <path d="M60 40L60 82" stroke="#ad4620" stroke-width="2.5" fill="none" stroke-dasharray="4 3"/>
       <path d="M40 72V94H64" fill="none" stroke="#17675d" stroke-width="1.5"/>
       <text x="123" y="100" text-anchor="middle" font-size="14" fill="#17675d">每段 0.45 米</text>
       <text x="268" y="100" text-anchor="middle" font-size="14" fill="#ad4620">每锯一次 40 秒</text>`,
    ),
  },
  {
    title: "比的前后谁在先",
    stem: "甲用 0.4 小时完成一项任务，乙做同一项任务用 30 分钟。求甲、乙的用时比，再求甲、乙平均工作效率的比。都写成最简整数比。",
    hint: "化成同一种时间单位。再比较两人在同样长的时间里能完成多少项。",
    fields: [
      { label: "甲乙用时比", answer: "4:5", kind: "simplestRatio" },
      { label: "甲乙效率比", answer: "5:4", kind: "simplestRatio" },
    ],
    steps: [
      "甲用 0.4×60＝24 分钟，乙用 30 分钟。用时比 24∶30＝4∶5。",
      "取两人都容易算的 120 分钟作比较。甲能做完 120÷24＝5 项。",
      "同样时间里，乙能做完 120÷30＝4 项，所以效率比是 5∶4。",
    ],
    trap: "工作总量相同，用时少的人效率高。把用时比照搬为效率比会把快慢写反。",
  },
  {
    title: "只装弧边的灯带",
    stem: "一块半圆形招牌的直径是 80 厘米。只沿图中橙色弧边装一条灯带，直边不装，接头不另留长度。取圆周率 3.14，至少需要多长的灯带？",
    hint: "先在图上找出真正要装灯的部位。",
    fields: [{ label: "灯带长", answer: "125.6", unit: "厘米" }],
    steps: [
      "已知直径 80 厘米。若给整个圆的圆周装灯，需要 3.14×80＝251.2 厘米。",
      "半圆的弧恰好占整圆圆周的一半，弧长 251.2÷2＝125.6 厘米。",
      "直边不装灯，不加直径。接头也没有额外用量，灯带长就是弧长。",
    ],
    trap: "半圆的周长包含直径。只求弧长时多加一条直径，会多出 80 厘米。",
    figure: svg(
      "橙色弧边装灯，水平直边不装灯",
      177,
      `<path d="M70 128A110 110 0 0 1 290 128" fill="#fff9ef" stroke="#ad4620" stroke-width="5"/>
       <path d="M70 128L290 128" stroke="#493729" stroke-width="1.8" fill="none"/>
       <text x="180" y="152" text-anchor="middle" font-size="15" fill="#493729">直径80厘米</text>
       <text x="180" y="80" text-anchor="middle" font-size="15" fill="#ad4620">只装弧边</text>`,
    ),
  },
  // 进阶
  {
    title: "谁比谁多",
    stem: "甲队修完 96 米道路，乙队修完的长度比甲队少 1/4。甲队修完的长度比乙队多几分之几？",
    hint: "把两队实际修的长度都求出来，再看最后一句拿谁作比较的基准。",
    fields: [{ label: "甲比乙多", answer: "1/3" }],
    steps: [
      "乙比甲少的长度是甲的 1/4，等于 96×1/4＝24 米。",
      "乙修了 96－24＝72 米。两队相差 24 米。",
      "最后问甲比乙多几分之几，要用差除以乙的长度，24÷72＝1/3。",
    ],
    trap: "差还是 24 米，但“比甲少”以甲为基准，“比乙多”以乙为基准。",
  },
  {
    title: "估算能保证够用吗",
    stem: "买 3 本同价练习册。每本原价四舍五入到整元是 6 元，实际标价精确到分。小新带了 19 元，没有其他费用。哪种说法一定正确？若要保证付得起，最少带多少元？",
    hint: "先找出所有标价中可能的最大值，再用一个低价和一个高价分别试一试。",
    fields: [
      {
        label: "一定正确的说法",
        answer: "C",
        kind: "choice",
        options: ["19元一定够", "19元一定不够", "可能够也可能不够"],
      },
      { label: "保证够用", answer: "19.47", unit: "元" },
    ],
    steps: [
      "每本标价可以从 5.50 元到 6.49 元。6.50 元四舍五入会到 7 元，不能取。",
      "假如每本 6 元，总价为 18 元，19 元够用。假如每本 6.49 元，总价为 19.47 元，19 元不够。",
      "因此是否够用取决于实际价格。要保证够用，必须按最高标价备足 3×6.49＝19.47 元。",
    ],
    trap: "把近似单价当作实际单价，只能得到一个估计总价，不能据此保证钱够用。",
  },
  {
    title: "倒水之前知道什么",
    stem: "甲、乙两杯原来共有 120 毫升水。把甲杯的 20 毫升水倒入乙杯，没有溢出。仅凭这些条件能确定甲杯原有多少水吗？若补充“倒完后乙杯比甲杯多 10 毫升”，甲杯原有多少毫升水？",
    hint: "先试两组总量都是 120 毫升的数。补充条件后，从倒完时的水量开始算。",
    fields: [
      { label: "原条件能否确定", answer: "B", kind: "choice", options: ["能确定", "不能确定"] },
      { label: "补充后甲原有", answer: "75", unit: "毫升" },
    ],
    steps: [
      "原来可以各 60 毫升，也可以甲有 80 毫升、乙有 40 毫升，两种情况都能倒出 20 毫升。只给总量和倒水量不能确定原量。",
      "加上条件后，倒完仍共 120 毫升，乙比甲多 10 毫升。倒完时甲有（120－10）÷2＝55 毫升。",
      "把倒出的 20 毫升还给甲，甲原有 55＋20＝75 毫升。验算乙原有 45 毫升，倒完为 65 毫升，确实多 10 毫升。",
    ],
    trap: "两只杯子不代表起初装得一样多。题目没有给出的相等关系，不能自己补上。",
    figure: svg(
      "甲乙杯原有水量未知，甲向乙倒20毫升",
      142,
      `<text x="180" y="22" text-anchor="middle" font-size="15" fill="#493729">两杯原来共 120 毫升</text>
       <path d="M24 44l7 61h56l7 -61" fill="#fff9ef" stroke="#17675d" stroke-width="2"/>
       <text x="59" y="81" text-anchor="middle" font-size="19" fill="#ad4620">?</text>
       <text x="59" y="128" text-anchor="middle" font-size="15" fill="#493729">甲杯</text>
       <path d="M266 44l7 61h56l7 -61" fill="#fff9ef" stroke="#17675d" stroke-width="2"/>
       <text x="301" y="81" text-anchor="middle" font-size="19" fill="#ad4620">?</text>
       <text x="301" y="128" text-anchor="middle" font-size="15" fill="#493729">乙杯</text>
       <path d="M104 77H256M248 70L256 77L248 84" fill="none" stroke="#ad4620" stroke-width="2"/>
       <text x="180" y="65" text-anchor="middle" font-size="14" fill="#ad4620">倒入 20 毫升</text>`,
    ),
  },
  {
    title: "同一片菜地，两张图",
    stem: "一片长方形菜地在甲图上长 12 厘米、宽 6 厘米。把甲图的长和宽都缩小到原来的 1/3，得到乙图。乙图上这片菜地占多少平方厘米？乙图上面积比甲图上减少了几分之几？",
    hint: "一边缩到原来的 1/3，另一边也缩到原来的 1/3。分别求出两个图上面积。",
    fields: [
      { label: "乙图面积", answer: "8", unit: "平方厘米" },
      { label: "面积减少", answer: "8/9" },
    ],
    steps: [
      "甲图上面积为 12×6＝72 平方厘米。",
      "乙图上长 12÷3＝4 厘米、宽 6÷3＝2 厘米，图上面积 4×2＝8 平方厘米。",
      "减少了 72－8＝64 平方厘米。与甲图上面积相比，减少了 64/72＝8/9。",
    ],
    trap: "1/3 是边长缩小后的比例，1/9 是面积缩小后的比例。问面积减少几分之几，要用 1 减去 1/9。",
    figure: svg(
      "同一片菜地的两张示意图",
      146,
      `<rect x="35" y="27" width="180" height="90" fill="#c6e6df" stroke="#17675d" stroke-width="1.5"/>
       <text x="125" y="18" text-anchor="middle" font-size="15" fill="#493729">12厘米</text>
       <text x="125" y="76" text-anchor="middle" font-size="15" fill="#493729">甲图</text>
       <text x="245" y="76" text-anchor="middle" font-size="15" fill="#493729">6厘米</text>
       <rect x="281" y="87" width="60" height="30" fill="#fff9ef" stroke="#ad4620" stroke-width="1.5"/>
       <text x="311" y="76" text-anchor="middle" font-size="15" fill="#ad4620">乙图</text>`,
    ),
  },
  {
    title: "走到路口，转多少度",
    stem: "小宁从甲地沿北偏东 30° 的方向走到乙地，再从乙地沿南偏东 20° 的方向走到丙地。站在乙地看甲、丙两地，两条视线的较小夹角是多少度？小宁到乙地后从原前进方向向右转了多少度？",
    hint: "从乙看甲的方向和刚到乙时身体朝向相反。可以把从甲到乙的线段向前延长。",
    fields: [
      { label: "两条视线夹角", answer: "50", unit: "°" },
      { label: "向右转角", answer: "130", unit: "°" },
    ],
    steps: [
      "从甲看乙是北偏东 30°，反过来从乙看甲就是南偏西 30°。",
      "从乙看丙是南偏东 20°，两条视线分居正南两侧，所以夹角为 30°＋20°＝50°。",
      "到达乙时，小宁仍面向北偏东 30°。从这个方向向右转到正东要 60°，从正东再转到南偏东 20° 要 70°。",
      "实际向右转了 60°＋70°＝130°，与两条视线的夹角之和正好是 180°。",
    ],
    trap: "站在路口回头看起点，和到达路口时面向前方，观察方向正好相反。",
    figure: svg(
      "甲经乙到丙的路线及向北向南的参考线",
      236,
      `<path d="M101 34L101 204" stroke="#cebda8" stroke-width="1.4" fill="none" stroke-dasharray="4 4"/>
       <path d="M180 16L180 206" stroke="#cebda8" stroke-width="1.4" fill="none" stroke-dasharray="4 4"/>
       <text x="101" y="27" text-anchor="middle" font-size="15" fill="#493729">北</text>
       <text x="180" y="222" text-anchor="middle" font-size="15" fill="#493729">南</text>
       <text x="164" y="21" text-anchor="middle" font-size="15" fill="#493729">北</text>
       <path d="M101 174.83L180 38" stroke="#17675d" stroke-width="2.8" fill="none"/>
       <path d="M180 38L234.04 186.47" stroke="#ad4620" stroke-width="2.8" fill="none"/>
       <path d="M101 126A49 49 0 0 1 125.5 132.4" fill="none" stroke="#17675d" stroke-width="1.5"/>
       <text x="119" y="108" text-anchor="middle" font-size="13" fill="#17675d">30°</text>
       <path d="M180 94A56 56 0 0 0 199.15 90.62" fill="none" stroke="#ad4620" stroke-width="1.5"/>
       <text x="194" y="119" text-anchor="middle" font-size="13" fill="#ad4620">20°</text>
       <circle cx="101" cy="174.83" r="3.5" fill="#ad4620" stroke="none" stroke-width="1.8"/>
       <circle cx="180" cy="38" r="3.5" fill="#ad4620" stroke="none" stroke-width="1.8"/>
       <circle cx="234.04" cy="186.47" r="3.5" fill="#ad4620" stroke="none" stroke-width="1.8"/>
       <text x="80" y="181" text-anchor="middle" font-size="15" fill="#493729">甲</text>
       <text x="159" y="47" text-anchor="middle" font-size="15" fill="#493729">乙</text>
       <text x="253" y="193" text-anchor="middle" font-size="15" fill="#493729">丙</text>
       <text x="285" y="44" text-anchor="middle" font-size="14" fill="#493729">上北下南</text>`,
    ),
    solutionFigure: svg(
      "虚线表示到乙时继续前行的方向",
      236,
      `<path d="M101 34L101 204" stroke="#cebda8" stroke-width="1.4" fill="none" stroke-dasharray="4 4"/>
       <path d="M180 16L180 206" stroke="#cebda8" stroke-width="1.4" fill="none" stroke-dasharray="4 4"/>
       <text x="101" y="27" text-anchor="middle" font-size="15" fill="#493729">北</text>
       <text x="180" y="222" text-anchor="middle" font-size="15" fill="#493729">南</text>
       <text x="164" y="21" text-anchor="middle" font-size="15" fill="#493729">北</text>
       <path d="M101 174.83L180 38" stroke="#17675d" stroke-width="2.8" fill="none"/>
       <path d="M180 38L234.04 186.47" stroke="#ad4620" stroke-width="2.8" fill="none"/>
       <path d="M101 126A49 49 0 0 1 125.5 132.4" fill="none" stroke="#17675d" stroke-width="1.5"/>
       <text x="119" y="108" text-anchor="middle" font-size="13" fill="#17675d">30°</text>
       <path d="M180 94A56 56 0 0 0 199.15 90.62" fill="none" stroke="#ad4620" stroke-width="1.5"/>
       <text x="194" y="119" text-anchor="middle" font-size="13" fill="#ad4620">20°</text>
       <circle cx="101" cy="174.83" r="3.5" fill="#ad4620" stroke="none" stroke-width="1.8"/>
       <circle cx="180" cy="38" r="3.5" fill="#ad4620" stroke="none" stroke-width="1.8"/>
       <circle cx="234.04" cy="186.47" r="3.5" fill="#ad4620" stroke="none" stroke-width="1.8"/>
       <text x="80" y="181" text-anchor="middle" font-size="15" fill="#493729">甲</text>
       <text x="159" y="47" text-anchor="middle" font-size="15" fill="#493729">乙</text>
       <text x="253" y="193" text-anchor="middle" font-size="15" fill="#493729">丙</text>
       <text x="285" y="44" text-anchor="middle" font-size="14" fill="#493729">上北下南</text>
       <path d="M180 38L199.05 5" stroke="#17675d" stroke-width="2.2" fill="none" stroke-dasharray="5 3"/>
       <path d="M193 15.5A26 26 0 0 1 188.9 62.43" fill="none" stroke="#ad4620" stroke-width="2"/>
       <text x="230" y="63" text-anchor="middle" font-size="14" fill="#ad4620">130°</text>`,
    ),
  },
  {
    title: "平移折线后的拐点",
    stem: "图中从 A（1，2）出发，沿格线先向右到 B（6，2），再向上到 C（6，5）。把整条折线向左平移 1 格、向上平移 1 格。新的拐点 B′ 的数对是多少？若每格边长 20 米，平移后的折线总长是多少米？",
    hint: "数对中哪个数表示列？再数一数相邻两个格点之间有几个间隔。",
    fields: [
      { label: "点B′", answer: "5,3", kind: "point" },
      { label: "平移后总长", answer: "160", unit: "米" },
    ],
    steps: [
      "B 在第 6 列第 2 行。左移使列数减 1，上移使行数加 1，所以 B′ 是（5，3）。",
      "横段长 6－1＝5 格，竖段长 5－2＝3 格。总共 8 个间隔。",
      "平移不改变折线长度，所以平移后总长仍为 8×20＝160 米。",
    ],
    trap: "横段经过 6 个格点，只有 5 个间隔。移动的 2 格也不属于这条折线的长度。",
    figure: grid(
      [
        [1, 2, "A"],
        [6, 2, "B"],
        [6, 5, "C"],
      ],
      [
        [1, 2, 6, 2],
        [6, 2, 6, 5],
      ],
      "原折线的位置",
    ),
    solutionFigure: grid(
      [
        [0, 3, "A′"],
        [5, 3, "B′"],
        [5, 6, "C′"],
      ],
      [
        [0, 3, 5, 3],
        [5, 3, 5, 6],
      ],
      "平移后的折线",
    ),
  },
  {
    title: "名册里重复的名字",
    stem: "一个班 46 人。手工组有 28 人，摄影组有 21 人，还有 5 人两个组都没参加。恰好只参加摄影组的有几人？只参加一个组的共有几人？",
    hint: "先从全班人数中去掉没参加的人，再找出两张名册重合的那部分。",
    fields: [
      { label: "只参加摄影", answer: "13", unit: "人" },
      { label: "只参加一组", answer: "33", unit: "人" },
    ],
    steps: [
      "至少参加一项的有 46－5＝41 人。",
      "两张名册共有 28＋21＝49 人次，比 41 多出的 8 人次，来自两个组都参加的 8 人。",
      "只参加摄影的有 21－8＝13 人。只参加一个组的合计 41－8＝33 人。",
    ],
    trap: "全班 46 人里还有 5 人没有报名。不能用两张名册总人数直接减 46 求重合。",
    figure: svg(
      "两个圆表示手工组与摄影组，交叠部分表示两个组都参加的学生",
      188,
      `<rect x="11" y="7" width="338" height="173" fill="none" stroke="#cebda8" stroke-width="1.5"/>
       <text x="111" y="30" text-anchor="middle" font-size="14" fill="#17675d">手工组 28 人</text>
       <text x="249" y="30" text-anchor="middle" font-size="14" fill="#ad4620">摄影组 21 人</text>
       <circle cx="143" cy="93" r="54" fill="#c6e6df" stroke="#17675d" stroke-width="1.8"/>
       <circle cx="217" cy="93" r="54" fill="#f6c98366" stroke="#ad4620" stroke-width="1.8"/>
       <text x="124" y="98" text-anchor="middle" font-size="14" fill="#17675d">仅手工</text>
       <text x="236" y="98" text-anchor="middle" font-size="14" fill="#ad4620">仅摄影</text>
       <text x="180" y="99" text-anchor="middle" font-size="17" fill="#493729">?</text>
       <text x="180" y="169" text-anchor="middle" font-size="14" fill="#493729">全班 46 人，两个组都没参加的有 5 人</text>`,
    ),
  },
  {
    title: "停车费的分界点",
    stem: "停车前 1 小时共收 5 元。超出的时间每 15 分钟收 1.5 元，不足 15 分钟按 15 分钟收。甲车停 1 小时 45 分钟，乙车只比它多停 1 分钟。两车各付多少元？",
    hint: "第一小时单独收费，把超出的分钟数分别按 15 分钟一段划分。",
    fields: [
      { label: "甲车", answer: "9.5", unit: "元" },
      { label: "乙车", answer: "11", unit: "元" },
    ],
    steps: [
      "甲车超时 45 分钟，45÷15＝3，恰好 3 段，不必再加一段。",
      "乙车超时 46 分钟，46÷15＝3 余 1。余下的 1 分钟要算作第 4 段。",
      "甲付 5＋3×1.5＝9.5 元，乙付 5＋4×1.5＝11 元。",
    ],
    trap: "只有出现不足 15 分钟的零头才进一段。恰好到分界点时，前一段已经覆盖了全部时间。",
    figure: svg(
      "第一小时之后按每十五分钟分段，甲车正好在四十五分钟处，乙车在四十六分钟处",
      133,
      `<text x="180" y="20" text-anchor="middle" font-size="14" fill="#493729">超过 1 小时的部分（分钟）</text>
       <rect x="30" y="59" width="75" height="19" fill="#fff9ef" stroke="#17675d" stroke-width="1.5"/>
       <rect x="105" y="59" width="75" height="19" fill="#c6e6df" stroke="#17675d" stroke-width="1.5"/>
       <rect x="180" y="59" width="75" height="19" fill="#fff9ef" stroke="#17675d" stroke-width="1.5"/>
       <rect x="255" y="59" width="75" height="19" fill="#c6e6df" stroke="#17675d" stroke-width="1.5"/>
       <text x="30" y="99" text-anchor="middle" font-size="14" fill="#493729">0</text>
       <text x="105" y="99" text-anchor="middle" font-size="14" fill="#493729">15</text>
       <text x="180" y="99" text-anchor="middle" font-size="14" fill="#493729">30</text>
       <text x="255" y="99" text-anchor="middle" font-size="14" fill="#493729">45</text>
       <text x="330" y="99" text-anchor="middle" font-size="14" fill="#493729">60</text>
       <path d="M215 41H255V59" fill="none" stroke="#17675d" stroke-width="1.6"/>
       <text x="191" y="46" text-anchor="middle" font-size="14" fill="#17675d">甲车</text>
       <path d="M260 59V41H282" fill="none" stroke="#ad4620" stroke-width="1.6"/>
       <text x="305" y="46" text-anchor="middle" font-size="14" fill="#ad4620">乙车</text>
       <circle cx="255" cy="59" r="2.5" fill="#17675d" stroke="none" stroke-width="1.8"/>
       <circle cx="260" cy="59" r="2.5" fill="#ad4620" stroke="none" stroke-width="1.8"/>
       <text x="180" y="122" text-anchor="middle" font-size="14" fill="#493729">每满或不足 15 分钟，均按一段计费</text>`,
    ),
  },
  // 挑战
  {
    title: "晒果子少了多少水",
    stem: "一批鲜果重 80 千克，水占总质量的 9/10。晒制时只有水分减少，果肉中的其他物质不增不减。晒后水占新总质量的 4/5。晒后这批果子重多少千克？蒸发的水占原有水量的几分之几？",
    hint: "新旧总质量不同。先找到晒前、晒后质量没有改变的那一部分。",
    fields: [
      { label: "晒后总重", answer: "40", unit: "千克" },
      { label: "蒸发量占原有水量", answer: "5/9" },
    ],
    steps: [
      "原有水 80×9/10＝72 千克，其他物质为 80－72＝8 千克。",
      "晒后其他物质仍重 8 千克，占新总质量的 1－4/5＝1/5。晒后重 8÷1/5＝40 千克。",
      "总质量减少 80－40＝40 千克，减少的全是水。原有水是 72 千克，蒸发量占 40/72＝5/9。",
    ],
    trap: "第二问拿原有水量作分母。若用 80 千克作分母，求到的是蒸发量占整批鲜果的比例。",
    figure: svg(
      "两条分别表示晒前和晒后各自的总质量，浅绿部分表示水",
      142,
      `<text x="180" y="21" text-anchor="middle" font-size="14" fill="#493729">每条表示各自的总质量（单位“1”）</text>
       <text x="49" y="55" text-anchor="middle" font-size="15" fill="#493729">晒前</text>
       <rect x="86" y="37" width="20" height="26" fill="#c6e6df" stroke="#17675d" stroke-width="1.5"/>
       <rect x="106" y="37" width="20" height="26" fill="#c6e6df" stroke="#17675d" stroke-width="1.5"/>
       <rect x="126" y="37" width="20" height="26" fill="#c6e6df" stroke="#17675d" stroke-width="1.5"/>
       <rect x="146" y="37" width="20" height="26" fill="#c6e6df" stroke="#17675d" stroke-width="1.5"/>
       <rect x="166" y="37" width="20" height="26" fill="#c6e6df" stroke="#17675d" stroke-width="1.5"/>
       <rect x="186" y="37" width="20" height="26" fill="#c6e6df" stroke="#17675d" stroke-width="1.5"/>
       <rect x="206" y="37" width="20" height="26" fill="#c6e6df" stroke="#17675d" stroke-width="1.5"/>
       <rect x="226" y="37" width="20" height="26" fill="#c6e6df" stroke="#17675d" stroke-width="1.5"/>
       <rect x="246" y="37" width="20" height="26" fill="#c6e6df" stroke="#17675d" stroke-width="1.5"/>
       <rect x="266" y="37" width="20" height="26" fill="#fff9ef" stroke="#ad4620" stroke-width="1.5"/>
       <text x="318" y="56" text-anchor="middle" font-size="15" fill="#17675d">9/10</text>
       <text x="49" y="95" text-anchor="middle" font-size="15" fill="#493729">晒后</text>
       <rect x="86" y="77" width="40" height="26" fill="#c6e6df" stroke="#17675d" stroke-width="1.5"/>
       <rect x="126" y="77" width="40" height="26" fill="#c6e6df" stroke="#17675d" stroke-width="1.5"/>
       <rect x="166" y="77" width="40" height="26" fill="#c6e6df" stroke="#17675d" stroke-width="1.5"/>
       <rect x="206" y="77" width="40" height="26" fill="#c6e6df" stroke="#17675d" stroke-width="1.5"/>
       <rect x="246" y="77" width="40" height="26" fill="#fff9ef" stroke="#ad4620" stroke-width="1.5"/>
       <text x="318" y="96" text-anchor="middle" font-size="15" fill="#17675d">4/5</text>
       <rect x="92" y="116" width="17" height="13" fill="#c6e6df" stroke="#17675d" stroke-width="1.5"/>
       <text x="127" y="128" text-anchor="middle" font-size="14" fill="#17675d">水</text>
       <rect x="169" y="116" width="17" height="13" fill="#fff9ef" stroke="#ad4620" stroke-width="1.5"/>
       <text x="226" y="128" text-anchor="middle" font-size="14" fill="#ad4620">其他物质</text>`,
    ),
  },
  {
    title: "修好一半才开始合作",
    stem: "甲队独修一段路要 12 天，乙队独修要 18 天。甲队先独修了全长的一半，接着两队合作 2 天。此后甲队调走，乙队独自修完。两队各自效率不变。从开工到修完共几天？乙队实际完成全长的几分之几？",
    hint: "按时间顺序分成甲独做、两队合作、乙独做三个阶段。乙的工作量应包括哪两段时间？",
    fields: [
      { label: "共用", answer: "12", unit: "天" },
      { label: "乙完成", answer: "1/3" },
    ],
    steps: [
      "把全长平均分成 36 份，甲每天修 3 份，乙每天修 2 份。甲先修 18 份，用了 6 天。",
      "两队合作 2 天，又修（3＋2）×2＝10 份。剩下 36－18－10＝8 份。",
      "乙独修这 8 份要 8÷2＝4 天，共用 6＋2＋4＝12 天。",
      "乙在合作和独修时都出了力，一共修（2＋4）×2＝12 份，占全长的 12/36＝1/3。",
    ],
    trap: "甲独修时已经修了一半，合作阶段甲还在继续修。不能把剩下的一半都算成乙的工作量。",
    figure: svg(
      "工作分为三个阶段，时间未按比例绘制",
      112,
      `<rect x="12" y="12" width="96" height="56" fill="#c6e6df" stroke="#17675d" stroke-width="1.5"/>
       <text x="60" y="34" text-anchor="middle" font-size="15" fill="#493729">甲独修</text>
       <text x="60" y="56" text-anchor="middle" font-size="14" fill="#17675d">全长一半</text>
       <rect x="132" y="12" width="96" height="56" fill="#fff9ef" stroke="#ad4620" stroke-width="1.5"/>
       <text x="180" y="34" text-anchor="middle" font-size="15" fill="#493729">甲乙合作</text>
       <text x="180" y="56" text-anchor="middle" font-size="14" fill="#ad4620">2 天</text>
       <rect x="252" y="12" width="96" height="56" fill="#c6e6df" stroke="#17675d" stroke-width="1.5"/>
       <text x="300" y="34" text-anchor="middle" font-size="15" fill="#493729">乙独修</text>
       <text x="300" y="56" text-anchor="middle" font-size="14" fill="#17675d">剩余部分</text>
       <path d="M111 40H129M123 35L129 40L123 45M231 40H249M243 35L249 40L243 45" fill="none" stroke="#17675d" stroke-width="2"/>
       <text x="180" y="96" text-anchor="middle" font-size="14" fill="#493729">单独修完全程，甲用 12 天，乙用 18 天</text>`,
    ),
  },
  {
    title: "相遇和折返分开算",
    stem: "甲从 A 地、乙从 B 地同时相向步行，两地相距 2100 米。甲每分钟走 80 米，乙每分钟走 60 米。相遇后甲立刻按原速返回 A 地，乙继续按原速走向 A 地。甲回到 A 地时，乙离 A 地还有多远？此时乙还要走几分钟才到 A 地？",
    hint: "画出相遇点。折返之后，甲乙的行进方向发生了什么变化？",
    fields: [
      { label: "乙还差", answer: "300", unit: "米" },
      { label: "乙还需", answer: "5", unit: "分钟" },
    ],
    steps: [
      "两人相向而行，每分钟合走 80＋60＝140 米，经过 2100÷140＝15 分钟相遇。",
      "相遇点离 A 地 80×15＝1200 米。甲原速返回，也要走 15 分钟。",
      "折返后两人同向。甲回来这 15 分钟里，乙又走 60×15＝900 米，离 A 地还有 1200－900＝300 米。",
      "乙再走 300÷60＝5 分钟就能到 A 地。",
    ],
    trap: "相遇前用速度和。甲折返后，两人都走向 A 地，继续用速度和就会重复计算。",
    figure: svg(
      "甲乙两人从A、B两地相向出发",
      143,
      `<path d="M34 80L325 80" stroke="#493729" stroke-width="1.8" fill="none"/>
       <path d="M34 38L142 38" stroke="#17675d" stroke-width="1.8" fill="none"/>
       <path d="M142 38L134 34L134 42Z" fill="#17675d" stroke="#17675d" stroke-width="2"/>
       <path d="M325 38L217 38" stroke="#ad4620" stroke-width="1.8" fill="none"/>
       <path d="M217 38L225 34L225 42Z" fill="#ad4620" stroke="#ad4620" stroke-width="2"/>
       <text x="84" y="25" text-anchor="middle" font-size="14" fill="#17675d">甲每分80米</text>
       <text x="276" y="25" text-anchor="middle" font-size="14" fill="#ad4620">乙每分60米</text>
       <circle cx="34" cy="80" r="3.5" fill="#ad4620" stroke="none" stroke-width="1.8"/>
       <circle cx="325" cy="80" r="3.5" fill="#ad4620" stroke="none" stroke-width="1.8"/>
       <text x="34" y="105" text-anchor="middle" font-size="15" fill="#493729">A地</text>
       <text x="325" y="105" text-anchor="middle" font-size="15" fill="#493729">B地</text>
       <text x="179" y="104" text-anchor="middle" font-size="15" fill="#493729">全程2100米</text>`,
    ),
  },
  {
    title: "便宜的单价，贵的运费",
    stem: "合买同款练习本，至少需要 47 本，多买的可以备用。甲店每包 10 本，每包 23 元，整单包邮。乙店每包 8 本，每包 17 元，每个快递箱最多装 3 包，每箱运费 8 元。只能选一家整包购买，无其他费用。乙店买够并运到至少多少钱？选较省钱的一家能少付多少元？",
    hint: "每本单价只是比较的第一步。把两家的包数、货款、箱数和运费逐项列出。",
    fields: [
      { label: "乙店最低总价", answer: "118", unit: "元" },
      { label: "可少付", answer: "3", unit: "元" },
    ],
    steps: [
      "甲店 4 包只有 40 本，至少买 5 包，共付 5×23＝115 元。",
      "乙店至少买 6 包，能得到 48 本，货款 6×17＝102 元。",
      "6 包恰好装满 2 个箱子。运费 2×8＝16 元，所以乙店至少付 102＋16＝118 元。",
      "两家都没有买得更多反而减价的规则。比较总价，选甲店少付 118－115＝3 元。",
    ],
    trap: "乙店按箱收运费，每箱能装 3 包。少算一箱或只看练习本单价，都会选错。",
    figure: table([
      ["商店", "每包本数", "每包价格", "运费"],
      ["甲", "10 本", "23 元", "包邮"],
      ["乙", "8 本", "17 元", "8 元/箱"],
    ]),
  },
  {
    title: "一圈小路有多大",
    stem: "圆形花坛的直径是 8 米，沿花坛外侧铺一圈宽 2 米的小路。小路与花坛同心。取圆周率 3.14，求小路的面积。如果只沿小路的外边缘围一圈护栏，留一个沿外圆弧长 1.68 米的缺口，需护栏多少米？",
    hint: "用半径来比较内外两个圆。想想算面积要用哪两个圆，算护栏又要用哪一条边。",
    fields: [
      { label: "小路面积", answer: "62.8", unit: "平方米" },
      { label: "护栏长", answer: "36", unit: "米" },
    ],
    steps: [
      "内圆直径为 8 米，半径是 4 米。外圆半径为 4＋2＝6 米，所以外圆直径为 12 米。",
      "小路面积是外圆面积减内圆面积，3.14×（6×6－4×4）＝3.14×20＝62.8 平方米。",
      "外边缘周长为 3.14×12＝37.68 米。缺口处不装护栏，需要 37.68－1.68＝36 米。",
    ],
    trap: "路宽是两个半径的差。把 2 米直接加在内圆直径上，只加到了一侧。缺口影响护栏，不影响铺路面积。",
    figure: svg(
      "在圆形花坛外侧铺设等宽小路",
      236,
      `<circle cx="178" cy="115" r="96" fill="#f5d5b0" stroke="#493729" stroke-width="1.8"/>
       <circle cx="178" cy="115" r="64" fill="#c6e6df" stroke="#17675d" stroke-width="1.8"/>
       <circle cx="178" cy="115" r="3.5" fill="#ad4620" stroke="none" stroke-width="1.8"/>
       <path d="M114 115L242 115" stroke="#493729" stroke-width="1.8" fill="none"/>
       <path d="M242 115L274 115" stroke="#ad4620" stroke-width="3" fill="none"/>
       <text x="178" y="103" text-anchor="middle" font-size="15" fill="#493729">直径8米</text>
       <text x="178" y="150" text-anchor="middle" font-size="15" fill="#17675d">花坛</text>
       <path d="M258 113L288 67" stroke="#ad4620" stroke-width="1.8" fill="none"/>
       <text x="313" y="61" text-anchor="middle" font-size="15" fill="#ad4620">宽2米</text>`,
    ),
  },
  {
    title: "两次取货的基准",
    stem: "仓库有一批零件。上午发出原有总数的 2/5，下午比上午少发 1/4。傍晚另收到退回的 18 个零件。此时库存等于最初的 9/20。最初有多少个零件？若上午发货不变，下午改成发出上午结束后库存的 1/4，傍晚同样收到退回的 18 个零件，此时会比实际多存多少个？",
    hint: "下午比上午少发的 1/4 是谁的 1/4？第二问另换了一个参照量，退回的 18 个在两种情况下相同。",
    fields: [
      { label: "最初", answer: "120", unit: "个" },
      { label: "改后多存", answer: "18", unit: "个" },
    ],
    steps: [
      "实际下午发出原有总数的 2/5×（1－1/4）＝3/10，退货前还剩全数的 1－2/5－3/10＝3/10。",
      "退回的 18 个使库存从原来的 3/10 增为 9/20，增加了原有总数的 3/20。原有 18÷3/20＝120 个。",
      "上午发出 48 个，上午后余 72 个。实际下午发出 48×3/4＝36 个，改后下午只发 72×1/4＝18 个。",
      "两种情况下都退回 18 个，库存差只由下午发货量决定。改后比实际多存 36－18＝18 个。",
    ],
    trap: "“比上午少发 1/4”要先看上午发出的数量。“发出余下的 1/4”则看上午结束后的库存。",
    figure: table([
      ["发货时段", "以什么为准", "发货情况"],
      ["上午", "最初库存", "发出 2/5"],
      ["实际下午", "上午发货量", "比它少 1/4"],
      ["假设下午", "上午剩余量", "发出 1/4"],
    ]),
  },
];
