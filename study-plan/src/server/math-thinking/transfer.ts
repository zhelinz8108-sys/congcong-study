import type { Problem } from "@/lib/math-thinking";
import { svg, table, grid } from "./sketch";

export const transfer: Problem[] = [
  // 入门
  {
    title: "两次取中",
    stem: "游戏规定，a◇b 表示把 a 和 b 相加后除以 2。先算 8◇14，再把所得的数与 17 做一次◇运算。最后得到几？",
    hint: "把◇看成一台机器，每次只放进去两个数。",
    fields: [{ label: "最后的数", answer: "14" }],
    steps: [
      "第一轮放入 8 和 14，先求和，8＋14＝22。",
      "按规则除以 2，得到 11。第二轮放入的是 11 和 17。",
      "再次按规则计算，（11＋17）÷2＝14。",
    ],
    trap: "每轮只对两个输入数取平均。直接把三个数加起来除以 3，就改变了规则。",
  },
  {
    title: "刻度背后的质量",
    stem: "科学馆里有一台弹簧测量仪。刻度 0 对应 2 千克，刻度 20 对应 7 千克，刻度每增加 1，质量都增加同样多。图中指针指向 12，此时质量是多少千克？",
    hint: "先找两个已知刻度相差多少，再看这段对应的质量差。",
    fields: [{ label: "质量", answer: "5", unit: "千克" }],
    steps: [
      "从刻度 0 到 20，质量一共增加 7－2＝5 千克。",
      "每增加 1 个刻度，质量增加 5÷20＝0.25 千克。",
      "到刻度 12 增加了 12×0.25＝3 千克，连同起点的 2 千克，共 5 千克。",
    ],
    trap: "刻度为 0 时已有 2 千克。与刻度成正比例的是增加的质量。",
    figure: svg(
      "测量仪刻度与指针",
      118,
      `<path d="M30 45L330 45" stroke="#493729" stroke-width="1.8" fill="none"/>
       <path d="M30 45L30 25" stroke="#493729" stroke-width="1.8" fill="none"/>
       <text x="30" y="66" text-anchor="middle" font-size="13" fill="#493729">0</text>
       <path d="M60 45L60 33" stroke="#493729" stroke-width="1.8" fill="none"/>
       <text x="60" y="66" text-anchor="middle" font-size="13" fill="#493729">2</text>
       <path d="M90 45L90 33" stroke="#493729" stroke-width="1.8" fill="none"/>
       <text x="90" y="66" text-anchor="middle" font-size="13" fill="#493729">4</text>
       <path d="M120 45L120 33" stroke="#493729" stroke-width="1.8" fill="none"/>
       <text x="120" y="66" text-anchor="middle" font-size="13" fill="#493729">6</text>
       <path d="M150 45L150 33" stroke="#493729" stroke-width="1.8" fill="none"/>
       <text x="150" y="66" text-anchor="middle" font-size="13" fill="#493729">8</text>
       <path d="M180 45L180 25" stroke="#493729" stroke-width="1.8" fill="none"/>
       <text x="180" y="66" text-anchor="middle" font-size="13" fill="#493729">10</text>
       <path d="M210 45L210 33" stroke="#493729" stroke-width="1.8" fill="none"/>
       <text x="210" y="66" text-anchor="middle" font-size="13" fill="#493729">12</text>
       <path d="M240 45L240 33" stroke="#493729" stroke-width="1.8" fill="none"/>
       <text x="240" y="66" text-anchor="middle" font-size="13" fill="#493729">14</text>
       <path d="M270 45L270 33" stroke="#493729" stroke-width="1.8" fill="none"/>
       <text x="270" y="66" text-anchor="middle" font-size="13" fill="#493729">16</text>
       <path d="M300 45L300 33" stroke="#493729" stroke-width="1.8" fill="none"/>
       <text x="300" y="66" text-anchor="middle" font-size="13" fill="#493729">18</text>
       <path d="M330 45L330 25" stroke="#493729" stroke-width="1.8" fill="none"/>
       <text x="330" y="66" text-anchor="middle" font-size="13" fill="#493729">20</text>
       <text x="30" y="18" text-anchor="middle" font-size="15" fill="#493729">2千克</text>
       <text x="330" y="18" text-anchor="middle" font-size="15" fill="#493729">7千克</text>
       <path d="M205 88L210 72L215 88Z" fill="#ad4620" stroke="#ad4620" stroke-width="2"/>
       <text x="210" y="108" text-anchor="middle" font-size="14" fill="#ad4620">指针</text>`,
    ),
  },
  {
    title: "找出状态变化",
    stem: "五个传感器分别记作甲、乙、丙、丁、戊。图中 1 表示开启，0 表示关闭。比较前后两次读数，状态不同的位置记 1，状态相同的位置记 0。哪些传感器的状态发生了变化？如果变化记录从左到右各位对应的数依次为 16、8、4、2、1，把记 1 的位置对应的数相加，得到多少？",
    hint: "同一列的上下两格配成一组，逐列比较。",
    fields: [
      { label: "状态发生变化", answer: "A,C,D", kind: "multi", options: ["甲", "乙", "丙", "丁", "戊"] },
      { label: "数值", answer: "22" },
    ],
    steps: [
      "甲从开启变成关闭，乙两次都关闭。丙从关闭变成开启，丁从开启变成关闭，戊两次都开启。",
      "发生变化的是甲、丙、丁，变化记录依次为 1、0、1、1、0。",
      "只取记录为 1 的位置，分别对应 16、4、2，相加得 16＋4＋2＝22。",
    ],
    trap: "比较的是状态有没有变化。无论是开启后关闭，还是关闭后开启，都要记 1。",
    figure: svg(
      "五个传感器的两次读数",
      125,
      `<text x="111.5" y="21" text-anchor="middle" font-size="15" fill="#493729">甲</text>
       <text x="161.5" y="21" text-anchor="middle" font-size="15" fill="#493729">乙</text>
       <text x="211.5" y="21" text-anchor="middle" font-size="15" fill="#493729">丙</text>
       <text x="261.5" y="21" text-anchor="middle" font-size="15" fill="#493729">丁</text>
       <text x="311.5" y="21" text-anchor="middle" font-size="15" fill="#493729">戊</text>
       <text x="50" y="54" text-anchor="middle" font-size="14" fill="#493729">第一次</text>
       <rect x="91" y="32" width="41" height="34" fill="#c6e6df" stroke="#17675d" stroke-width="1.5"/>
       <text x="111.5" y="54" text-anchor="middle" font-size="16" fill="#17675d">1</text>
       <rect x="141" y="32" width="41" height="34" fill="#fff9ef" stroke="#17675d" stroke-width="1.5"/>
       <text x="161.5" y="54" text-anchor="middle" font-size="16" fill="#17675d">0</text>
       <rect x="191" y="32" width="41" height="34" fill="#fff9ef" stroke="#17675d" stroke-width="1.5"/>
       <text x="211.5" y="54" text-anchor="middle" font-size="16" fill="#17675d">0</text>
       <rect x="241" y="32" width="41" height="34" fill="#c6e6df" stroke="#17675d" stroke-width="1.5"/>
       <text x="261.5" y="54" text-anchor="middle" font-size="16" fill="#17675d">1</text>
       <rect x="291" y="32" width="41" height="34" fill="#c6e6df" stroke="#17675d" stroke-width="1.5"/>
       <text x="311.5" y="54" text-anchor="middle" font-size="16" fill="#17675d">1</text>
       <text x="50" y="100" text-anchor="middle" font-size="14" fill="#493729">第二次</text>
       <rect x="91" y="78" width="41" height="34" fill="#fff9ef" stroke="#ad4620" stroke-width="1.5"/>
       <text x="111.5" y="100" text-anchor="middle" font-size="16" fill="#ad4620">0</text>
       <rect x="141" y="78" width="41" height="34" fill="#fff9ef" stroke="#ad4620" stroke-width="1.5"/>
       <text x="161.5" y="100" text-anchor="middle" font-size="16" fill="#ad4620">0</text>
       <rect x="191" y="78" width="41" height="34" fill="#c6e6df" stroke="#ad4620" stroke-width="1.5"/>
       <text x="211.5" y="100" text-anchor="middle" font-size="16" fill="#ad4620">1</text>
       <rect x="241" y="78" width="41" height="34" fill="#fff9ef" stroke="#ad4620" stroke-width="1.5"/>
       <text x="261.5" y="100" text-anchor="middle" font-size="16" fill="#ad4620">0</text>
       <rect x="291" y="78" width="41" height="34" fill="#c6e6df" stroke="#ad4620" stroke-width="1.5"/>
       <text x="311.5" y="100" text-anchor="middle" font-size="16" fill="#ad4620">1</text>`,
    ),
  },
  {
    title: "机器人换班",
    stem: "清扫机器人从开机起反复执行同一程序，先清扫 4 分钟，再停 1 分钟。清扫时每分钟扫 2.5 平方米，各次清扫不重叠。开机满 18 分钟时，共扫了多少平方米？",
    hint: "把一次工作和一次停顿合成一轮，看看余下的时间用在什么地方。",
    fields: [{ label: "已清扫", answer: "37.5", unit: "平方米" }],
    steps: [
      "一轮占 4＋1＝5 分钟。18÷5＝3 余 3，已经完成 3 个整轮。",
      "3 个整轮共清扫 12 分钟。余下 3 分钟处在新一轮的清扫阶段。",
      "实际清扫 12＋3＝15 分钟，扫了 15×2.5＝37.5 平方米。",
    ],
    trap: "停顿期间没有清扫，最后不足一轮的 3 分钟也要计入工作时间。",
    figure: svg(
      "清扫四分钟、停一分钟，按此顺序重复",
      110,
      `<text x="179" y="21" text-anchor="middle" font-size="14" fill="#493729">每格 1 分钟</text>
       <rect x="35" y="33" width="58" height="34" fill="#c6e6df" stroke="#17675d" stroke-width="1.5"/>
       <text x="64" y="55" text-anchor="middle" font-size="14" fill="#17675d">清扫</text>
       <rect x="93" y="33" width="58" height="34" fill="#c6e6df" stroke="#17675d" stroke-width="1.5"/>
       <text x="122" y="55" text-anchor="middle" font-size="14" fill="#17675d">清扫</text>
       <rect x="151" y="33" width="58" height="34" fill="#c6e6df" stroke="#17675d" stroke-width="1.5"/>
       <text x="180" y="55" text-anchor="middle" font-size="14" fill="#17675d">清扫</text>
       <rect x="209" y="33" width="58" height="34" fill="#c6e6df" stroke="#17675d" stroke-width="1.5"/>
       <text x="238" y="55" text-anchor="middle" font-size="14" fill="#17675d">清扫</text>
       <rect x="267" y="33" width="58" height="34" fill="#fff9ef" stroke="#ad4620" stroke-width="1.5"/>
       <text x="296" y="55" text-anchor="middle" font-size="14" fill="#ad4620">停</text>
       <path d="M325 73V88H35V74" fill="none" stroke="#17675d" stroke-width="1.6"/>
       <path d="M30 79L35 73L40 79" fill="none" stroke="#17675d" stroke-width="1.6"/>
       <rect x="126" y="71" width="108" height="33" fill="white" stroke="none" stroke-width="1.5"/>
       <text x="180" y="93" text-anchor="middle" font-size="14" fill="#17675d">重复执行</text>`,
    ),
  },
  {
    title: "乐队的稳定分",
    stem: "五次节奏测试按从小到大排列，正中间的分数叫作稳定分。小乐五次得分是 7.6、8.2、8.0、7.5、8.7。若只把最低的一次改为 8.9，稳定分增加多少分？",
    hint: "同一组数修改前后各排一次队，分别圈出第三个数。",
    fields: [{ label: "增加", answer: "0.2", unit: "分" }],
    steps: [
      "原来从小到大为 7.5、7.6、8.0、8.2、8.7，正中间是 8.0。",
      "把 7.5 改为 8.9 后，重新排列为 7.6、8.0、8.2、8.7、8.9，正中间变成 8.2。",
      "稳定分增加 8.2－8.0＝0.2 分。",
    ],
    trap: "这里取排好序后的中间数。平均分和第三次测试的分数都不一定是稳定分。",
  },
  {
    title: "墨盒的色彩配方",
    stem: "一种印章每盖一次，按质量比 2∶3 同时消耗蓝墨和黄墨，共用 0.5 克墨水。现有蓝墨 3.8 克、黄墨 5.4 克。最多能盖出多少个完整印章？最后还剩多少克蓝墨？",
    hint: "分开算两种墨各能支持多少次完整印刷。",
    fields: [
      { label: "完整印章", answer: "18", unit: "个" },
      { label: "余下蓝墨", answer: "0.2", unit: "克" },
    ],
    steps: [
      "每次用墨 0.5 克，分成 5 份，每份 0.1 克。蓝墨用 0.2 克，黄墨用 0.3 克。",
      "蓝墨够 3.8÷0.2＝19 次，黄墨够 5.4÷0.3＝18 次，因此最多盖 18 次。",
      "实际用蓝墨 18×0.2＝3.6 克，还剩 3.8－3.6＝0.2 克。",
    ],
    trap: "两种墨的配比固定，一种有剩余也不能代替另一种。",
  },
  // 进阶
  {
    title: "换格指令",
    stem: "机器人每执行一次指令，就把新列数定为原列数与原行数的和，把新行数定为原列数。两项都按移动前的数对计算。它从 A（2，1）出发，连续执行两次，先后到达 B、C。写出这两个点的数对。",
    hint: "先把每一步的旧列、旧行写在纸上，算完两个新数再移动。",
    fields: [
      { label: "点B", answer: "3,2", kind: "point" },
      { label: "点C", answer: "5,3", kind: "point" },
    ],
    steps: [
      "点 A 在第 2 列、第 1 行。第一次新列数是 2＋1＝3，新行数取原列数 2，所以 B 为（3，2）。",
      "第二次要读 B 的数对。新列数是 3＋2＝5，新行数取 B 的列数 3。",
      "所以 C 是（5，3）。对照方格图，C 在 B 的右上方。",
    ],
    trap: "同一轮要同时使用旧数对。刚求出的新列数不能马上拿来当本轮的新行数。",
    figure: grid([[2, 1, "A"]], [], "机器人起点"),
    solutionFigure: grid(
      [
        [2, 1, "A"],
        [3, 2, "B"],
        [5, 3, "C"],
      ],
      [
        [2, 1, 3, 2],
        [3, 2, 5, 3],
      ],
      "执行两次后的点位",
    ),
  },
  {
    title: "两种环保奖",
    stem: "回收活动设两个奖。总量奖给回收总量最多的班，人均奖给平均每人回收最多的班。根据表格，若各班人数及其他班的回收量不变，要让一班单独获得人均奖，一班至少还需回收多少整千克？原来同时获得两个奖的是哪个班？",
    hint: "把每班的回收量除以对应人数。单独获奖需要严格超过其他班。",
    fields: [
      { label: "一班至少再收", answer: "5", unit: "千克" },
      {
        label: "原来两奖得主",
        answer: "C",
        kind: "choice",
        options: ["一班", "二班", "三班", "没有同一个班获两奖"],
      },
    ],
    steps: [
      "一班人均 18÷30＝0.6 千克，二班人均 21÷35＝0.6 千克，三班人均 27÷36＝0.75 千克。",
      "三班总量 27 千克也是最多的，原来两奖都归三班。",
      "一班若与三班并列，需要 30×0.75＝22.5 千克。要独得人均奖，至少要有 23 千克，故要再收 23－18＝5 千克。",
    ],
    trap: "先比较每人平均回收量，再按一班人数换算达标总量。还差 4.5 千克只能打平。",
    figure: table([
      ["班级", "一班", "二班", "三班"],
      ["回收/千克", "18", "21", "27"],
      ["人数", "30", "35", "36"],
    ]),
  },
  {
    title: "花房里的数列",
    stem: "花房用一串数安排各批播种的盆数。从第 3 批起，每批盆数都等于前两批盆数之和。第 5 批有 29 盆，第 7 批有 76 盆。第 1 批播了几盆？前 4 批一共播了几盆？",
    hint: "第 7 批可以看成第 5 批和第 6 批的合计。尝试不断往前推。",
    fields: [
      { label: "第1批", answer: "4", unit: "盆" },
      { label: "前4批合计", answer: "40", unit: "盆" },
    ],
    steps: [
      "由第 7 批减第 5 批，得到第 6 批有 76－29＝47 盆。",
      "第 4 批有 47－29＝18 盆，第 3 批有 29－18＝11 盆。",
      "第 2 批有 18－11＝7 盆，第 1 批有 11－7＝4 盆。前 4 批合计 4＋7＋11＋18＝40 盆。",
    ],
    trap: "已知两批中间隔了一批，先补齐缺的那批，再按邻近两批相减。",
    figure: svg(
      "七批播种量，已知第五批二十九盆、第七批七十六盆",
      111,
      `<text x="39" y="23" text-anchor="middle" font-size="13" fill="#493729">第1批</text>
       <rect x="18" y="33" width="42" height="33" fill="#fff9ef" stroke="#cebda8" stroke-width="1.5"/>
       <text x="39" y="55" text-anchor="middle" font-size="15" fill="#ad4620">?</text>
       <text x="86" y="23" text-anchor="middle" font-size="13" fill="#493729">第2批</text>
       <rect x="65" y="33" width="42" height="33" fill="#fff9ef" stroke="#cebda8" stroke-width="1.5"/>
       <text x="86" y="55" text-anchor="middle" font-size="15" fill="#ad4620">?</text>
       <text x="133" y="23" text-anchor="middle" font-size="13" fill="#493729">第3批</text>
       <rect x="112" y="33" width="42" height="33" fill="#fff9ef" stroke="#cebda8" stroke-width="1.5"/>
       <text x="133" y="55" text-anchor="middle" font-size="15" fill="#ad4620">?</text>
       <text x="180" y="23" text-anchor="middle" font-size="13" fill="#493729">第4批</text>
       <rect x="159" y="33" width="42" height="33" fill="#fff9ef" stroke="#cebda8" stroke-width="1.5"/>
       <text x="180" y="55" text-anchor="middle" font-size="15" fill="#ad4620">?</text>
       <text x="227" y="23" text-anchor="middle" font-size="13" fill="#493729">第5批</text>
       <rect x="206" y="33" width="42" height="33" fill="#c6e6df" stroke="#17675d" stroke-width="1.5"/>
       <text x="227" y="55" text-anchor="middle" font-size="15" fill="#17675d">29</text>
       <text x="274" y="23" text-anchor="middle" font-size="13" fill="#493729">第6批</text>
       <rect x="253" y="33" width="42" height="33" fill="#fff9ef" stroke="#cebda8" stroke-width="1.5"/>
       <text x="274" y="55" text-anchor="middle" font-size="15" fill="#ad4620">?</text>
       <text x="321" y="23" text-anchor="middle" font-size="13" fill="#493729">第7批</text>
       <rect x="300" y="33" width="42" height="33" fill="#c6e6df" stroke="#17675d" stroke-width="1.5"/>
       <text x="321" y="55" text-anchor="middle" font-size="15" fill="#17675d">76</text>
       <text x="180" y="94" text-anchor="middle" font-size="14" fill="#17675d">从第 3 批起，每批盆数等于前两批之和</text>`,
    ),
  },
  {
    title: "照片铺满画框",
    stem: "照片原长 16 厘米、宽 12 厘米。打印机按相同比例放大长和宽，照片不旋转。要把边长 18 厘米的正方形画框铺满，不留白，且放大倍数尽量小。放大后照片长多少厘米？超出画框、需要裁掉的总面积是多少平方厘米？",
    hint: "比较照片的两条边，想想哪条边先决定不能再缩小。",
    fields: [
      { label: "放大后的长", answer: "24", unit: "厘米" },
      { label: "裁掉的面积", answer: "108", unit: "平方厘米" },
    ],
    steps: [
      "要铺满画框，较短的 12 厘米也要放大到 18 厘米。最小放大倍数为 18÷12＝1.5。",
      "长边随之变为 16×1.5＝24 厘米，比画框多 6 厘米。",
      "裁掉部分合起来的宽为 6 厘米，高为 18 厘米，面积为 6×18＝108 平方厘米。",
    ],
    trap: "若只把长边放大到 18 厘米，短边就会留下空白。裁去的是放大后多出的部分。",
    figure: svg(
      "原图横竖边长与正方形画框",
      149,
      `<rect x="14" y="29" width="132" height="99" fill="#c6e6df" stroke="#17675d" stroke-width="1.5"/>
       <text x="80" y="20" text-anchor="middle" font-size="15" fill="#493729">16厘米</text>
       <text x="80" y="81" text-anchor="middle" font-size="15" fill="#493729">原图</text>
       <text x="80" y="114" text-anchor="middle" font-size="14" fill="#493729">高12厘米</text>
       <path d="M159 79L202 79" stroke="#493729" stroke-width="1.8" fill="none"/>
       <path d="M202 79L193 74L193 84Z" fill="#17675d" stroke="#17675d" stroke-width="2"/>
       <rect x="215" y="18" width="120" height="120" fill="#fff9ef" stroke="#ad4620" stroke-width="1.5"/>
       <text x="275" y="77" text-anchor="middle" font-size="15" fill="#493729">画框</text>
       <text x="275" y="97" text-anchor="middle" font-size="13" fill="#493729">边长18厘米</text>`,
    ),
  },
  {
    title: "展馆的分组编号",
    stem: "展馆把每 5 张散票换成 1 小包，每 5 小包换成 1 大包，尽量换到最大单位。编号从左到右依次记大包、小包、散票的个数，缺项写 0。例如 102 表示 1 大包、0 小包、2 张散票。原编号 243 的一批票发出 19 张后，重新打包的三位编号是多少？",
    hint: "先解释每个位置代表多少张，再把余下的票重新分组。",
    fields: [{ label: "新编号", answer: "204" }],
    steps: [
      "1 大包有 5×5＝25 张。原编号代表 2×25＋4×5＋3＝73 张票。",
      "发出后余下 73－19＝54 张，最多装 54÷25＝2 大包余 4 张。",
      "余下不足 5 张，装不了小包。按 2 大包、0 小包、4 张散票，写成 204。",
    ],
    trap: "这里满五进一，243 是包装编号。把 243 直接减去 19 会把三个位值全算错。",
  },
  {
    title: "环线小车的报站码",
    stem: "小车从 0 号站出发，按图中顺时针方向行驶。12 个车站等距排列，站号从 0 到 11。每经过 5 个站间隔播报一次当前位置，出发时不报。第 8 次播报在哪一站？第一次在 0 号站播报是第几次？",
    hint: "每走满一圈，站号会重新从 0 开始。回到 0 号站播报时，走过的间隔总数要同时满足哪两个条件？",
    fields: [
      { label: "第8次的站号", answer: "4" },
      { label: "首次在0号站播报", answer: "12", unit: "次" },
    ],
    steps: [
      "到第 8 次播报共走了 5×8＝40 个间隔。",
      "40÷12＝3 余 4，走完 3 圈后又过 4 个间隔，在 4 号站。",
      "要在 0 号站播报，间隔总数既是 12 的倍数又是 5 的倍数。最小的正数是 60，所以是第 60÷5＝12 次播报。",
    ],
    trap: "经过 0 号站与在 0 号站播报是两件事。每个完整的 12 站环线有 12 个间隔。",
    figure: svg(
      "从零号站顺时针依次经过各站",
      215,
      `<circle cx="180" cy="105" r="75" fill="#fff9ef" stroke="#17675d" stroke-width="1.8"/>
       <circle cx="180" cy="30" r="4" fill="#ad4620" stroke="none" stroke-width="1.8"/>
       <text x="180" y="18" text-anchor="middle" font-size="14" fill="#ad4620">0</text>
       <circle cx="217.5" cy="40.05" r="4" fill="#17675d" stroke="none" stroke-width="1.8"/>
       <text x="227.5" y="27.73" text-anchor="middle" font-size="14" fill="#493729">1</text>
       <circle cx="244.95" cy="67.5" r="4" fill="#17675d" stroke="none" stroke-width="1.8"/>
       <text x="262.27" y="62.5" text-anchor="middle" font-size="14" fill="#493729">2</text>
       <circle cx="255" cy="105" r="4" fill="#17675d" stroke="none" stroke-width="1.8"/>
       <text x="275" y="110" text-anchor="middle" font-size="14" fill="#493729">3</text>
       <circle cx="244.95" cy="142.5" r="4" fill="#17675d" stroke="none" stroke-width="1.8"/>
       <text x="262.27" y="157.5" text-anchor="middle" font-size="14" fill="#493729">4</text>
       <circle cx="217.5" cy="169.95" r="4" fill="#17675d" stroke="none" stroke-width="1.8"/>
       <text x="227.5" y="192.27" text-anchor="middle" font-size="14" fill="#493729">5</text>
       <circle cx="180" cy="180" r="4" fill="#17675d" stroke="none" stroke-width="1.8"/>
       <text x="180" y="205" text-anchor="middle" font-size="14" fill="#493729">6</text>
       <circle cx="142.5" cy="169.95" r="4" fill="#17675d" stroke="none" stroke-width="1.8"/>
       <text x="132.5" y="192.27" text-anchor="middle" font-size="14" fill="#493729">7</text>
       <circle cx="115.05" cy="142.5" r="4" fill="#17675d" stroke="none" stroke-width="1.8"/>
       <text x="97.73" y="157.5" text-anchor="middle" font-size="14" fill="#493729">8</text>
       <circle cx="105" cy="105" r="4" fill="#17675d" stroke="none" stroke-width="1.8"/>
       <text x="85" y="110" text-anchor="middle" font-size="14" fill="#493729">9</text>
       <circle cx="115.05" cy="67.5" r="4" fill="#17675d" stroke="none" stroke-width="1.8"/>
       <text x="97.73" y="62.5" text-anchor="middle" font-size="14" fill="#493729">10</text>
       <circle cx="142.5" cy="40.05" r="4" fill="#17675d" stroke="none" stroke-width="1.8"/>
       <text x="132.5" y="27.73" text-anchor="middle" font-size="14" fill="#493729">11</text>
       <path d="M151 91A32 32 0 0 1 211 97" fill="none" stroke="#17675d" stroke-width="2"/>
       <path d="M212 104L202 93L217 90Z" fill="#17675d" stroke="#17675d" stroke-width="2"/>
       <text x="180" y="129" text-anchor="middle" font-size="13" fill="#493729">顺时针</text>`,
    ),
  },
  {
    title: "听书的快慢档",
    stem: "播放器的 1.5 倍速表示实际听 1 分钟能听完原录音 1.5 分钟的内容。某段录音原长 48 分钟，前 3/8 的内容用 1.5 倍速听，剩下的内容用 1.25 倍速听。中途不停，实际听几分钟？相当于全程用几倍速听？",
    hint: "先按原录音长度切成两段。合并时要分别合计原长度和实际用时。",
    fields: [
      { label: "实际用时", answer: "36", unit: "分钟" },
      { label: "全程相当于", answer: "4/3", unit: "倍速" },
    ],
    steps: [
      "第一段原长 48×3/8＝18 分钟，第二段原长 48－18＝30 分钟。",
      "前段实际听 18÷1.5＝12 分钟，后段实际听 30÷1.25＝24 分钟，共 36 分钟。",
      "同样的 48 分钟内容用 36 分钟听完，相当于全程用 48÷36＝4/3 倍速。",
    ],
    trap: "两档的使用时长不相等，不能把 1.5 和 1.25 直接求平均。",
  },
  {
    title: "标本盒的芯片",
    stem: "一块芯片由三种零件组成。传感片占总质量的 2/5，保护层与导线的质量比为 2∶3。升级时传感片不变，保护层减轻一半，导线增重 1/3。新芯片总质量为 50 克。原保护层重几克？新导线占新芯片质量的几分之几？",
    hint: "把原来传感片以外的质量看成 5 份，让原来三种零件都用同样大小的份来表示。",
    fields: [
      { label: "原保护层", answer: "12", unit: "克" },
      { label: "新导线占比", answer: "12/25" },
    ],
    steps: [
      "把原总质量看作 25 份。传感片 10 份，余下 15 份按 2∶3 分，保护层 6 份、导线 9 份。",
      "升级后保护层有 3 份，导线为 9×（1＋1/3）＝12 份，合计 10＋3＋12＝25 份。",
      "新总质量仍为 25 份，每份 50÷25＝2 克。原保护层重 6×2＝12 克，新导线占新总质量的 12/25。",
    ],
    trap: "减轻一半和增重 1/3 分别针对不同零件，先还原每个零件的份数，才能比较变化。",
    figure: table([
      ["零件", "升级前", "升级时"],
      ["传感片", "占全重 2/5", "不变"],
      ["保护层", "剩余中占 2 份", "减轻一半"],
      ["导线", "剩余中占 3 份", "增重 1/3"],
    ]),
  },
  // 挑战
  {
    title: "接力加工",
    stem: "8 盘点心要依次经过成形、烘烤两道工序。成形机每盘用 2 分钟，烤箱每盘用 3 分钟，各一次只能处理一盘。两台设备可以同时工作，有料就开工。烤箱每烤完 4 盘必须冷却 4 分钟才能再用。从第一盘开始成形到最后一盘烤好，共需几分钟？",
    hint: "写出第一盘进烤箱和第四盘出烤箱的时刻，再看冷却结束时有没有盘子在等。",
    fields: [{ label: "共用", answer: "30", unit: "分钟" }],
    steps: [
      "以开工为第 0 分钟。第一盘在第 2 分钟成形，烤到第 5 分钟。",
      "成形只用 2 分钟，比烘烤快，烤箱接下来不会缺料。第 4 盘在第 2＋4×3＝14 分钟烤好。",
      "冷却到第 18 分钟。成形机在第 8×2＝16 分钟已完成全部成形工作，后 4 盘可连续烘烤。",
      "还需 4×3＝12 分钟，共用 18＋12＝30 分钟。最后一盘出炉就停止计时。",
    ],
    trap: "成形和烘烤可以同时进行，不要把两台设备的全部用时相加。最后一次冷却不影响出炉时刻。",
    figure: table([
      ["工序", "每盘用时", "冷却规则"],
      ["成形", "2 分钟", "无需冷却"],
      ["烘烤", "3 分钟", "烤4盘停4分钟"],
    ]),
  },
  {
    title: "色样的两次调配",
    stem: "蓝液与清水混合后，蓝液原液质量占总质量的分数叫作色度。甲样的色度为 1/3，乙样为 1/6。将两种样液混合得到 360 克色度为 1/4 的丙样。问用了多少克甲样？再从搅匀的丙样中倒出一部分，补入等量清水使色度变成 1/5，应倒出几克？",
    hint: "先比较每 6 克甲样和乙样分别含多少原液。第二轮换液时，混合物的总质量不变。",
    fields: [
      { label: "甲样", answer: "180", unit: "克" },
      { label: "倒出丙样", answer: "72", unit: "克" },
    ],
    steps: [
      "丙样中含原液 360×1/4＝90 克。若全用乙样，只有 360×1/6＝60 克，差 30 克。",
      "每用 6 克甲样替代 6 克乙样，原液就增加 6×（1/3－1/6）＝1 克。所以需要甲样 30×6＝180 克。",
      "换水后要留原液 360×1/5＝72 克，需带走 90－72＝18 克原液。",
      "倒出的丙样色度仍是 1/4，所以应倒出 18÷1/4＝72 克，再补入 72 克清水。",
    ],
    trap: "倒出的是含水的丙样。倒出多少原液与倒出多少样液是两个不同的量。",
    figure: svg(
      "两种样液混合，搅匀后倒出部分再补等量清水",
      177,
      `<rect x="14" y="11" width="145" height="35" fill="#c6e6df" stroke="#17675d" stroke-width="1.5"/>
       <rect x="201" y="11" width="145" height="35" fill="#c6e6df" stroke="#17675d" stroke-width="1.5"/>
       <text x="86" y="34" text-anchor="middle" font-size="15" fill="#493729">甲样　色度 1/3</text>
       <text x="273" y="34" text-anchor="middle" font-size="15" fill="#493729">乙样　色度 1/6</text>
       <path d="M86 46V59H274V46M180 59V73" fill="none" stroke="#17675d" stroke-width="2"/>
       <path d="M175 68L180 73L185 68" fill="none" stroke="#17675d" stroke-width="2"/>
       <rect x="76" y="76" width="208" height="33" fill="#fff9ef" stroke="#ad4620" stroke-width="1.5"/>
       <text x="180" y="98" text-anchor="middle" font-size="15" fill="#ad4620">丙样 360 克　色度 1/4</text>
       <path d="M180 110V139" fill="none" stroke="#17675d" stroke-width="2"/>
       <path d="M175 134L180 139L185 134" fill="none" stroke="#17675d" stroke-width="2"/>
       <text x="104" y="130" text-anchor="middle" font-size="14" fill="#17675d">倒出一部分</text>
       <text x="262" y="130" text-anchor="middle" font-size="14" fill="#17675d">补等量清水</text>
       <text x="180" y="162" text-anchor="middle" font-size="15" fill="#493729">目标色度 1/5</text>`,
    ),
  },
  {
    title: "跨过不能踩的一级",
    stem: "从地面出发到第 8 级台阶，每步只能向上走 1 级或 2 级，不能踩第 4 级。只要步子顺序不同，就算不同走法。从地面到第 8 级共有几种走法？其中恰好走 4 步的有几种？",
    hint: "先看怎样才能越过第 4 级。把越过它之前、之后的走法分开列。",
    fields: [
      { label: "全部走法", answer: "9", unit: "种" },
      { label: "恰好4步", answer: "0", unit: "种" },
    ],
    steps: [
      "不能踩第 4 级，每步最多跨 2 级，所以必须从第 3 级直接到第 5 级。",
      "地面到第 3 级一共上 3 级，步子可以是 1、1、1 或 1、2 或 2、1，共 3 种。",
      "第 5 级到第 8 级也上 3 级，也有 3 种。前后可以任意搭配，共 3×3＝9 种。",
      "4 步走完 8 级只能每次走 2 级，必定踩到第 4 级，所以没有这样的走法。",
    ],
    trap: "禁止踩第 4 级，仍允许从第 3 级跨过去。把两段走法搭配时用乘法。",
    figure: svg(
      "起点到第8级台阶，第4级禁踩",
      182,
      `<rect x="15" y="144" width="36" height="17" fill="#c6e6df" stroke="#17675d" stroke-width="1.5"/>
       <text x="33" y="137" text-anchor="middle" font-size="13" fill="#493729">起点</text>
       <rect x="52" y="129" width="36" height="17" fill="#c6e6df" stroke="#17675d" stroke-width="1.5"/>
       <text x="70" y="122" text-anchor="middle" font-size="13" fill="#493729">1级</text>
       <rect x="89" y="114" width="36" height="17" fill="#c6e6df" stroke="#17675d" stroke-width="1.5"/>
       <text x="107" y="107" text-anchor="middle" font-size="13" fill="#493729">2级</text>
       <rect x="126" y="99" width="36" height="17" fill="#c6e6df" stroke="#17675d" stroke-width="1.5"/>
       <text x="144" y="92" text-anchor="middle" font-size="13" fill="#493729">3级</text>
       <rect x="163" y="84" width="36" height="17" fill="#ffdece" stroke="#ad4620" stroke-width="1.5"/>
       <text x="181" y="77" text-anchor="middle" font-size="13" fill="#ad4620">禁踩</text>
       <rect x="200" y="69" width="36" height="17" fill="#c6e6df" stroke="#17675d" stroke-width="1.5"/>
       <text x="218" y="62" text-anchor="middle" font-size="13" fill="#493729">5级</text>
       <rect x="237" y="54" width="36" height="17" fill="#c6e6df" stroke="#17675d" stroke-width="1.5"/>
       <text x="255" y="47" text-anchor="middle" font-size="13" fill="#493729">6级</text>
       <rect x="274" y="39" width="36" height="17" fill="#c6e6df" stroke="#17675d" stroke-width="1.5"/>
       <text x="292" y="32" text-anchor="middle" font-size="13" fill="#493729">7级</text>
       <rect x="311" y="24" width="36" height="17" fill="#c6e6df" stroke="#17675d" stroke-width="1.5"/>
       <text x="329" y="17" text-anchor="middle" font-size="13" fill="#493729">8级</text>`,
    ),
  },
  {
    title: "阶梯积分换入场券",
    stem: "活动规定，前 8 次打卡每次得 3 分，之后每次得 2 分。此外，每完成 5 次打卡再奖励 4 分，第 5、10、15 次等都发奖。每张入场券换取时扣 17 分。小禾从 0 分开始，至少打卡几次能换 3 张券？全部兑换后还剩几分？",
    hint: "先算出目标分数，再选几个发奖的时刻作分界，找出第一次达标的时刻。",
    fields: [
      { label: "至少打卡", answer: "16", unit: "次" },
      { label: "剩下", answer: "1", unit: "分" },
    ],
    steps: [
      "3 张票共需 17×3＝51 分。第 8 次打卡后有 8×3＋4＝28 分。",
      "到第 15 次，基础分 24＋7×2＝38 分，累计奖励 3×4＝12 分，共 50 分。",
      "第 16 次打卡没有额外奖励，增加 2 分，累计得 50＋2＝52 分。",
      "第 15 次只有 50 分，分数只增不减。所以第 16 次是首次达标，兑换后还剩 52－51＝1 分。",
    ],
    trap: "第 9 次起变化的是每次的基础分。按每 5 次发的奖励还要另外累计。",
  },
  {
    title: "像素邮票的编码",
    stem: "一条黑白像素带由若干连续同色段组成。编码时，先写起始颜色，再依次写各段的格数。例如“黑 2、3、1”表示 2 黑、3 白、1 黑。甲带的编码为“黑 3、2、4”，乙带为“白 2、3、1、2”。把乙带左右翻转后接在甲带右端。新带有几段？黑格与白格的最简整数比是多少？",
    hint: "把乙带最后一段的颜色写出来，翻转后它会先碰到甲带的哪一段？",
    fields: [
      { label: "同色段数", answer: "6", unit: "段" },
      { label: "黑格∶白格", answer: "12:5", kind: "simplestRatio" },
    ],
    steps: [
      "甲带从左到右是 3 黑、2 白、4 黑，共 3 段。",
      "乙带原来是 2 白、3 黑、1 白、2 黑。翻转后是 2 黑、1 白、3 黑、2 白。",
      "接缝处 4 黑和 2 黑连成 6 黑，总段数为 3＋4－1＝6。",
      "黑格共 3＋4＋2＋3＝12 格，白格共 2＋1＋2＝5 格，所以比为 12∶5。",
    ],
    trap: "翻转只会改变顺序，不会改变各色格数。连接处颜色相同要合为一段。",
    figure: svg(
      "示例、原始甲带和未翻转的乙带，自左向右读",
      141,
      `<text x="49" y="35" text-anchor="middle" font-size="15" fill="#17675d">示例</text>
       <rect x="91" y="16" width="27" height="25" fill="#34342f" stroke="#a59680" stroke-width="1.5"/>
       <rect x="118" y="16" width="27" height="25" fill="#34342f" stroke="#a59680" stroke-width="1.5"/>
       <rect x="145" y="16" width="27" height="25" fill="#fff" stroke="#a59680" stroke-width="1.5"/>
       <rect x="172" y="16" width="27" height="25" fill="#fff" stroke="#a59680" stroke-width="1.5"/>
       <rect x="199" y="16" width="27" height="25" fill="#fff" stroke="#a59680" stroke-width="1.5"/>
       <rect x="226" y="16" width="27" height="25" fill="#34342f" stroke="#a59680" stroke-width="1.5"/>
       <text x="49" y="80" text-anchor="middle" font-size="15" fill="#493729">原甲带</text>
       <rect x="91" y="61" width="27" height="25" fill="#34342f" stroke="#a59680" stroke-width="1.5"/>
       <rect x="118" y="61" width="27" height="25" fill="#34342f" stroke="#a59680" stroke-width="1.5"/>
       <rect x="145" y="61" width="27" height="25" fill="#34342f" stroke="#a59680" stroke-width="1.5"/>
       <rect x="172" y="61" width="27" height="25" fill="#fff" stroke="#a59680" stroke-width="1.5"/>
       <rect x="199" y="61" width="27" height="25" fill="#fff" stroke="#a59680" stroke-width="1.5"/>
       <rect x="226" y="61" width="27" height="25" fill="#34342f" stroke="#a59680" stroke-width="1.5"/>
       <rect x="253" y="61" width="27" height="25" fill="#34342f" stroke="#a59680" stroke-width="1.5"/>
       <rect x="280" y="61" width="27" height="25" fill="#34342f" stroke="#a59680" stroke-width="1.5"/>
       <rect x="307" y="61" width="27" height="25" fill="#34342f" stroke="#a59680" stroke-width="1.5"/>
       <text x="49" y="125" text-anchor="middle" font-size="15" fill="#493729">原乙带</text>
       <rect x="91" y="106" width="27" height="25" fill="#fff" stroke="#a59680" stroke-width="1.5"/>
       <rect x="118" y="106" width="27" height="25" fill="#fff" stroke="#a59680" stroke-width="1.5"/>
       <rect x="145" y="106" width="27" height="25" fill="#34342f" stroke="#a59680" stroke-width="1.5"/>
       <rect x="172" y="106" width="27" height="25" fill="#34342f" stroke="#a59680" stroke-width="1.5"/>
       <rect x="199" y="106" width="27" height="25" fill="#34342f" stroke="#a59680" stroke-width="1.5"/>
       <rect x="226" y="106" width="27" height="25" fill="#fff" stroke="#a59680" stroke-width="1.5"/>
       <rect x="253" y="106" width="27" height="25" fill="#34342f" stroke="#a59680" stroke-width="1.5"/>
       <rect x="280" y="106" width="27" height="25" fill="#34342f" stroke="#a59680" stroke-width="1.5"/>`,
    ),
    solutionFigure: svg(
      "拼接时接缝两侧同为黑色",
      92,
      `<rect x="10" y="29" width="20" height="20" fill="#34342f" stroke="#cebda8" stroke-width="1.5"/>
       <rect x="30" y="29" width="20" height="20" fill="#34342f" stroke="#cebda8" stroke-width="1.5"/>
       <rect x="50" y="29" width="20" height="20" fill="#34342f" stroke="#cebda8" stroke-width="1.5"/>
       <rect x="70" y="29" width="20" height="20" fill="#fff" stroke="#cebda8" stroke-width="1.5"/>
       <rect x="90" y="29" width="20" height="20" fill="#fff" stroke="#cebda8" stroke-width="1.5"/>
       <rect x="110" y="29" width="20" height="20" fill="#34342f" stroke="#cebda8" stroke-width="1.5"/>
       <rect x="130" y="29" width="20" height="20" fill="#34342f" stroke="#cebda8" stroke-width="1.5"/>
       <rect x="150" y="29" width="20" height="20" fill="#34342f" stroke="#cebda8" stroke-width="1.5"/>
       <rect x="170" y="29" width="20" height="20" fill="#34342f" stroke="#cebda8" stroke-width="1.5"/>
       <rect x="190" y="29" width="20" height="20" fill="#34342f" stroke="#cebda8" stroke-width="1.5"/>
       <rect x="210" y="29" width="20" height="20" fill="#34342f" stroke="#cebda8" stroke-width="1.5"/>
       <rect x="230" y="29" width="20" height="20" fill="#fff" stroke="#cebda8" stroke-width="1.5"/>
       <rect x="250" y="29" width="20" height="20" fill="#34342f" stroke="#cebda8" stroke-width="1.5"/>
       <rect x="270" y="29" width="20" height="20" fill="#34342f" stroke="#cebda8" stroke-width="1.5"/>
       <rect x="290" y="29" width="20" height="20" fill="#34342f" stroke="#cebda8" stroke-width="1.5"/>
       <rect x="310" y="29" width="20" height="20" fill="#fff" stroke="#cebda8" stroke-width="1.5"/>
       <rect x="330" y="29" width="20" height="20" fill="#fff" stroke="#cebda8" stroke-width="1.5"/>
       <path d="M190 15L190 60" stroke="#ad4620" stroke-width="2" fill="none" stroke-dasharray="4 3"/>
       <text x="190" y="77" text-anchor="middle" font-size="15" fill="#ad4620">接缝</text>`,
    ),
  },
  {
    title: "拼车费怎样分",
    stem: "甲、乙共乘一辆车，路线依次经过 A、B、C、D。甲从 A 坐到 C，乙从 B 坐到 D。平台规定，起步费 9 元由两人平分，另按全程每千米 3 元收取里程费。每段里程费由当时在车上的乘客平分。按图中路程，甲应付多少元？若改为整笔车费按各自乘车路程比分摊，甲的费用如何变化？两种方案下甲的费用相差多少元？",
    hint: "先按每段车上有几个人分摊。换方案后，两人乘车路程相加时，共乘的那段要算几次？",
    fields: [
      { label: "原方案甲付", answer: "19.5", unit: "元" },
      { label: "新方案甲的变化", answer: "A", kind: "choice", options: ["多付", "少付", "不变"] },
      { label: "相差", answer: "0.5", unit: "元" },
    ],
    steps: [
      "甲独坐 2 千米，与乙合坐 6 千米。甲分摊起步费 4.5 元、独乘费 2×3＝6 元、共乘费 6×3÷2＝9 元，共付 19.5 元。",
      "车行路程是 2＋6＋4＝12 千米，整笔车费为 9＋12×3＝45 元。",
      "甲乘车 8 千米，乙乘车 10 千米。路程比为 8∶10＝4∶5，按新方案甲要付 45×4/9＝20 元。",
      "甲比原来多付 20－19.5＝0.5 元。",
    ],
    trap: "整车只经过共乘段一次，统计个人乘车路程时，甲和乙都要算上这段路。",
    figure: svg(
      "甲从A到C，乙从B到D",
      145,
      `<path d="M24 70L336 70" stroke="#493729" stroke-width="1.8" fill="none"/>
       <circle cx="24" cy="70" r="3.5" fill="#ad4620" stroke="none" stroke-width="1.8"/>
       <text x="24" y="94" text-anchor="middle" font-size="15" fill="#493729">A</text>
       <circle cx="76" cy="70" r="3.5" fill="#ad4620" stroke="none" stroke-width="1.8"/>
       <text x="76" y="94" text-anchor="middle" font-size="15" fill="#493729">B</text>
       <circle cx="232" cy="70" r="3.5" fill="#ad4620" stroke="none" stroke-width="1.8"/>
       <text x="232" y="94" text-anchor="middle" font-size="15" fill="#493729">C</text>
       <circle cx="336" cy="70" r="3.5" fill="#ad4620" stroke="none" stroke-width="1.8"/>
       <text x="336" y="94" text-anchor="middle" font-size="15" fill="#493729">D</text>
       <text x="50" y="59" text-anchor="middle" font-size="13" fill="#493729">2千米</text>
       <text x="154" y="59" text-anchor="middle" font-size="15" fill="#493729">6千米</text>
       <text x="284" y="59" text-anchor="middle" font-size="15" fill="#493729">4千米</text>
       <path d="M24 29L232 29" stroke="#17675d" stroke-width="3" fill="none"/>
       <text x="128" y="21" text-anchor="middle" font-size="15" fill="#17675d">甲</text>
       <path d="M76 113L336 113" stroke="#ad4620" stroke-width="3" fill="none"/>
       <text x="206" y="134" text-anchor="middle" font-size="15" fill="#ad4620">乙</text>`,
    ),
  },
];
