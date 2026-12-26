import "server-only";
import { storyPassages } from "./chinese-methods/story-passages";
import { infoPassages } from "./chinese-methods/info-passages";
import { revisedStory } from "./chinese-methods/revised-story";
import { revisedInformation } from "./chinese-methods/revised-information";
import { revisedLife } from "./chinese-methods/revised-life";
import { summaryChoices } from "./chinese-methods/summary-choices";
import { clueChoices } from "./chinese-methods/clue-choices";
import { shortModels } from "./chinese-methods/short-models";

const editions = { ...revisedStory, ...revisedInformation, ...revisedLife };

export type ChineseReadingTopicKey =
  | "summary"
  | "character"
  | "sentence"
  | "expression"
  | "title"
  | "theme"
  | "information"
  | "life"
  | "noncontinuous";

export type ChineseReadingQuestionType = "choice" | "fill" | "short";

export type ChineseReadingQuestion = {
  id: string;
  type: ChineseReadingQuestionType;
  prompt: string;
  options?: string[];
  answer: string;
  acceptedAnswers?: string[];
  scoringPoints: string[];
  template: string;
  explanation: string;
  mistakeTags: string[];
};

export type ChineseReadingPassage = {
  id: string;
  topicKey: ChineseReadingTopicKey;
  title: string;
  genre: "记叙文" | "说明文" | "非连续性文本";
  difficulty: "基础" | "提高" | "挑战";
  estimatedMinutes: number;
  focus: string;
  body: string;
  questions: ChineseReadingQuestion[];
};

export type ChineseReadingTopic = {
  key: ChineseReadingTopicKey;
  name: string;
  shortName: string;
  goal: string;
  method: string;
};

type PassageBlueprint = {
  id: keyof typeof editions;
  topicKey: ChineseReadingTopicKey;
  title: string;
  genre: ChineseReadingPassage["genre"];
  difficulty: ChineseReadingPassage["difficulty"];
  character: string;
  detail: string;
  quote: string;
  symbol: string;
  summaryAnswer: string;
  previousFill: string;
};

export const CHINESE_READING_TOPICS: ChineseReadingTopic[] = [
  {
    key: "summary",
    name: "概括主要内容",
    shortName: "概括",
    goal: "抓人物、事件、结果，避免只抄一句话。",
    method: "先找谁做了什么，再补上原因和结果，用一句完整话概括。",
  },
  {
    key: "character",
    name: "人物形象分析",
    shortName: "人物",
    goal: "从动作、语言、心理和事件中判断人物特点。",
    method: "先写特点，再回到原文找依据，最后说明这个细节表现了什么。",
  },
  {
    key: "sentence",
    name: "句子含义理解",
    shortName: "句意",
    goal: "读懂句子的表层意思和深层意思。",
    method: "先解释关键词，再联系上下文和中心，不能只翻译字面。",
  },
  {
    key: "expression",
    name: "表达作用赏析",
    shortName: "赏析",
    goal: "说明修辞、描写、对比等表达方法的作用。",
    method: "按“方法 + 内容 + 情感/效果”答题，句子赏析更完整。",
  },
  {
    key: "title",
    name: "标题作用",
    shortName: "标题",
    goal: "理解标题和线索、人物、中心之间的关系。",
    method: "从概括内容、设置悬念、作为线索、点明中心四个角度判断。",
  },
  {
    key: "theme",
    name: "中心思想",
    shortName: "中心",
    goal: "能说清文章表达的情感、道理或品质。",
    method: "看结尾、看人物变化、看反复出现的词语，再用完整句表达中心。",
  },
  {
    key: "information",
    name: "信息提取",
    shortName: "信息",
    goal: "从文中快速定位关键词，准确回答。",
    method: "圈题干关键词，回原文找对应句，答案尽量用原文信息组织。",
  },
  {
    key: "life",
    name: "联系生活谈理解",
    shortName: "生活",
    goal: "结合文章道理和自己的生活经历答题。",
    method: "先说文章启示，再说生活例子，最后表明自己怎么做。",
  },
  {
    key: "noncontinuous",
    name: "非连续性文本",
    shortName: "图文",
    goal: "读懂图表、通知、清单和多则材料。",
    method: "先看标题和项目，再比较数据变化，最后整合多处信息。",
  },
];

const topicByKey = Object.fromEntries(
  CHINESE_READING_TOPICS.map((topic) => [topic.key, topic])
) as Record<ChineseReadingTopicKey, ChineseReadingTopic>;

const BLUEPRINTS: PassageBlueprint[] = [
  {
    id: "summary-1",
    topicKey: "summary",
    title: "旧操场上的新尺子",
    genre: "记叙文",
    difficulty: "基础",
    character: "林晨",
    detail: "他把铅笔头夹在本子中间，蹲在跑道边一格一格地对数字",
    quote: "别急着怪谁，先把问题找出来。",
    symbol: "那把旧卷尺",
    summaryAnswer: "林晨和同学测量操场时发现数据不一致，他带大家重新核对，找出绳子松动的原因，最终完成了准确记录。",
    previousFill: "绳子被踩松，少量了半米",
  },
  {
    id: "summary-2",
    topicKey: "summary",
    title: "雨天的图书角",
    genre: "记叙文",
    difficulty: "提高",
    character: "小雅",
    detail: "她把湿雨伞靠在门边，袖口沾着水，却一直低头擦书脊",
    quote: "书也需要一个能回家的地方。",
    symbol: "蓝色借阅卡",
    summaryAnswer: "小雅发现班级图书角混乱，主动分类贴标签并制作借阅卡，使同学们更方便地找书、借书。",
    previousFill: "按主题分类、贴标签、制作借阅登记板",
  },
  {
    id: "summary-3",
    topicKey: "summary",
    title: "一封没有寄出的信",
    genre: "记叙文",
    difficulty: "挑战",
    character: "周远",
    detail: "他把信纸折了又展开，最后只在署名处写下“被帮助过的人”",
    quote: "谢谢那个没有留下名字的人。",
    symbol: "没有寄出的信",
    summaryAnswer: "周远想感谢曾经默默帮助自己的人，虽然没有找到具体姓名，却用一封公开信让全班开始关注和传递善意。",
    previousFill: "感谢曾经帮他擦干被雨淋湿作业的人",
  },
  {
    id: "character-1",
    topicKey: "character",
    title: "留下来的队长",
    genre: "记叙文",
    difficulty: "基础",
    character: "队长顾南",
    detail: "他手上沾满胶水，仍用纸巾垫住模型底座，怕弄脏展示台",
    quote: "奖状可以晚一点，问题不能留在作品里。",
    symbol: "松动的接口",
    summaryAnswer: "顾南在比赛后发现模型接口松动，坚持留下修好问题，表现出认真负责的品质。",
    previousFill: "他坚持先修好模型接口",
  },
  {
    id: "character-2",
    topicKey: "character",
    title: "慢半拍的掌声",
    genre: "记叙文",
    difficulty: "提高",
    character: "沈念",
    detail: "她没有大声催促，只把掌声放得很慢，像给人留出一条路",
    quote: "你可以慢一点，但别停下来。",
    symbol: "慢半拍的掌声",
    summaryAnswer: "沈念用慢半拍的掌声和提醒帮助紧张的同桌完成朗读，表现出体贴和善于鼓励别人。",
    previousFill: "她轻轻鼓掌并用口型提醒同桌",
  },
  {
    id: "character-3",
    topicKey: "character",
    title: "窗边的值日生",
    genre: "记叙文",
    difficulty: "挑战",
    character: "值日生阿衡",
    detail: "他把冻红的手缩进袖子里，又伸出来按住被风掀起的纸角",
    quote: "值日不是让别人看见，是让教室能好好开始一天。",
    symbol: "关不严的窗户",
    summaryAnswer: "阿衡提前到教室清理窗台并固定窗扣，表现出踏实、负责、不张扬的品质。",
    previousFill: "提前半小时清理窗台、整理试卷、固定窗扣",
  },
  {
    id: "sentence-1",
    topicKey: "sentence",
    title: "桥下的灯",
    genre: "记叙文",
    difficulty: "基础",
    character: "外婆和小辰",
    detail: "手电光不大，却稳稳落在每一级台阶边缘",
    quote: "灯坏了，人心里的光不能也灭了。",
    symbol: "小手电",
    summaryAnswer: "外婆在桥下路灯坏掉时用手电为行人照路，小辰受到影响，也学会关心他人。",
    previousFill: "外婆每天用小手电为行人照台阶",
  },
  {
    id: "sentence-2",
    topicKey: "sentence",
    title: "被擦亮的奖杯",
    genre: "记叙文",
    difficulty: "提高",
    character: "讲解员小珂",
    detail: "她用软布慢慢擦奖杯，像是在擦一段被时间盖住的故事",
    quote: "亮的不是金属，是那些坚持过的早晨。",
    symbol: "旧奖杯",
    summaryAnswer: "小珂通过查校史和讲故事，让旧奖杯重新被理解，表现了荣誉来自坚持的道理。",
    previousFill: "奖杯代表第一届合唱队长期坚持练习",
  },
  {
    id: "sentence-3",
    topicKey: "sentence",
    title: "墙角的向日葵",
    genre: "记叙文",
    difficulty: "挑战",
    character: "转学生鹿鸣",
    detail: "阳光斜斜照进来，花盘一点点转向窗外，像在认真倾听",
    quote: "有些弯路不是错误，是寻找光的方向。",
    symbol: "长歪的向日葵",
    summaryAnswer: "鹿鸣照顾长歪的向日葵，并从中理解自己适应新环境的过程。",
    previousFill: "向日葵被书架挡住阳光，向窗外弯曲",
  },
  {
    id: "expression-1",
    topicKey: "expression",
    title: "风把纸船推远",
    genre: "记叙文",
    difficulty: "基础",
    character: "晓然",
    detail: "风像一只看不见的手，轻轻把纸船推向芦苇丛",
    quote: "原来慢一点，也能走得更稳。",
    symbol: "纸船",
    summaryAnswer: "晓然通过观察风向和水流调整纸船，明白做事要看规律、会调整。",
    previousFill: "风把纸船推向芦苇丛",
  },
  {
    id: "expression-2",
    topicKey: "expression",
    title: "会呼吸的菜园",
    genre: "说明文",
    difficulty: "提高",
    character: "劳动老师和五年级同学",
    detail: "松过的土像刚揉开的面团，轻轻一按就散出潮湿的气息",
    quote: "土地也要呼吸。",
    symbol: "松软的土",
    summaryAnswer: "同学们通过给菜园松土、铺稻草、记录湿度，理解土壤需要空气和细心照料。",
    previousFill: "松土、铺稻草、记录湿度",
  },
  {
    id: "expression-3",
    topicKey: "expression",
    title: "雪后的第一行脚印",
    genre: "记叙文",
    difficulty: "挑战",
    character: "保安叔叔",
    detail: "扫帚在雪地上划出沙沙的声音，像给清晨写下第一行字",
    quote: "总得有人先走一遍，后面的人才稳。",
    symbol: "第一行脚印",
    summaryAnswer: "保安叔叔雪后提前清理校园道路，让学生安全进校，表现了平凡守护的可贵。",
    previousFill: "扫帚声像给清晨写下第一行字",
  },
  {
    id: "title-1",
    topicKey: "title",
    title: "一粒迟到的种子",
    genre: "记叙文",
    difficulty: "基础",
    character: "米粒",
    detail: "那一点白根短得像逗号，却把她皱着的眉头轻轻打开",
    quote: "它只是走得慢，不是不会长。",
    symbol: "迟到的种子",
    summaryAnswer: "米粒耐心照顾迟迟不发芽的豆种，最终等到它长出白根，懂得了等待和坚持的意义。",
    previousFill: "第七天早晨种子露出白根",
  },
  {
    id: "title-2",
    topicKey: "title",
    title: "借来的铅笔",
    genre: "记叙文",
    difficulty: "提高",
    character: "贺言",
    detail: "铅笔很普通，木屑还留着淡淡的清香，却让紧张的教室安静下来",
    quote: "它不是借给你一个人，是借给需要帮助的时候。",
    symbol: "借来的铅笔",
    summaryAnswer: "贺言把备用铅笔借给忘带文具的同学，并希望这份帮助继续传递。",
    previousFill: "备用铅笔在班里多次传递帮助同学",
  },
  {
    id: "title-3",
    topicKey: "title",
    title: "校门口的第三棵树",
    genre: "记叙文",
    difficulty: "挑战",
    character: "小满",
    detail: "冬天的树枝像沉默的线，春天却忽然在末端点出绿色的小灯",
    quote: "不是生活没变化，是我以前走得太匆忙。",
    symbol: "第三棵树",
    summaryAnswer: "小满持续观察校门口第三棵树，发现生活细节并写出优秀观察作文。",
    previousFill: "第三棵树贯穿全文，是观察生活变化的线索",
  },
  {
    id: "theme-1",
    topicKey: "theme",
    title: "半张课程表",
    genre: "记叙文",
    difficulty: "基础",
    character: "新同学予安",
    detail: "纸边缺了一角，像她刚来时不完整的安心",
    quote: "有人带我走过一次，我也能带别人走一次。",
    symbol: "半张课程表",
    summaryAnswer: "予安因为课程表不完整得到班长帮助，后来也主动帮助新同学。",
    previousFill: "予安后来主动帮助下一位新同学",
  },
  {
    id: "theme-2",
    topicKey: "theme",
    title: "没有冠军的接力",
    genre: "记叙文",
    difficulty: "提高",
    character: "五年级三班",
    detail: "终点线前的掌声比名次牌更响，落在每个人心里",
    quote: "我们输掉了速度，但没有输掉一个班的样子。",
    symbol: "接力棒",
    summaryAnswer: "五年级三班在接力赛中先扶起摔倒同学再跑完全程，体现了团结和担当。",
    previousFill: "第四棒先扶同学站稳，再接棒跑完",
  },
  {
    id: "theme-3",
    topicKey: "theme",
    title: "最后一盏教室灯",
    genre: "记叙文",
    difficulty: "挑战",
    character: "班主任和学生们",
    detail: "那盏灯把窗玻璃照成温暖的方格，像一页没有写完的作业纸",
    quote: "学习不是老师追着你走，而是你也愿意往前迈一步。",
    symbol: "最后一盏教室灯",
    summaryAnswer: "学生们发现老师放学后仍认真批改和整理反馈，于是主动分担订正整理，理解了学习也需要自己的主动。",
    previousFill: "教室灯象征老师的付出和师生共同努力",
  },
  {
    id: "information-1",
    topicKey: "information",
    title: "校园植物认养记录",
    genre: "说明文",
    difficulty: "基础",
    character: "五年级植物小组",
    detail: "记录表上有日期、天气、浇水量和叶片变化四栏",
    quote: "养植物不能只靠热心，还要看它真正需要什么。",
    symbol: "观察表",
    summaryAnswer: "植物小组通过持续记录浇水、光照和叶片变化，帮助班级调整植物养护方式。",
    previousFill: "日期、天气、浇水量、叶片变化",
  },
  {
    id: "information-2",
    topicKey: "information",
    title: "失物招领处的一上午",
    genre: "说明文",
    difficulty: "提高",
    character: "大队部志愿者",
    detail: "清单上写着“蓝色水杯，操场东侧，第三节课后”",
    quote: "信息越具体，寻找越有方向。",
    symbol: "失物清单",
    summaryAnswer: "志愿者通过分类和登记失物信息，提高了同学找回物品的效率。",
    previousFill: "物品类别、发现地点、发现时间",
  },
  {
    id: "information-3",
    topicKey: "information",
    title: "一份节水调查",
    genre: "说明文",
    difficulty: "挑战",
    character: "节水调查小组",
    detail: "表格中午餐后的用水次数最高，备注栏写着“排队急，忘关闭”",
    quote: "找到浪费发生在哪里，节水才不是一句口号。",
    symbol: "调查表",
    summaryAnswer: "节水调查小组通过连续观察和统计，发现午餐后洗手池浪费较多，并推动学校改进提醒方式。",
    previousFill: "午餐后洗手池排队时最容易忘关水龙头",
  },
  {
    id: "life-1",
    topicKey: "life",
    title: "多带的一把伞",
    genre: "记叙文",
    difficulty: "基础",
    character: "琪琪",
    detail: "雨点砸在伞面上很响，她却把伞柄往小同学那边又推了推",
    quote: "多带一点准备，也许就能帮别人少淋一点雨。",
    symbol: "多带的一把伞",
    summaryAnswer: "琪琪把多带的伞借给低年级同学，并从中体会到主动帮助别人的意义。",
    previousFill: "她陪低年级同学走到校门口",
  },
  {
    id: "life-2",
    topicKey: "life",
    title: "不响的闹钟",
    genre: "记叙文",
    difficulty: "提高",
    character: "昊然",
    detail: "那只不响的闹钟静静躺在桌上，像在提醒他别把责任推给别人",
    quote: "工具会出错，习惯不能总缺席。",
    symbol: "不响的闹钟",
    summaryAnswer: "昊然因闹钟没响迟到，后来通过反思和准备清单改掉依赖借口的习惯。",
    previousFill: "提前整理书包、确认电量、早睡",
  },
  {
    id: "life-3",
    topicKey: "life",
    title: "被退回的海报",
    genre: "记叙文",
    difficulty: "挑战",
    character: "宣传委员若溪",
    detail: "她把删掉的句子一条条划去，才发现少一点反而更有力量",
    quote: "宣传不是把我知道的全写上去，而是让别人愿意照着做。",
    symbol: "被退回的海报",
    summaryAnswer: "若溪接受同学建议修改环保海报，使内容更清楚、更有行动效果。",
    previousFill: "第二版只保留三个行动建议并配上图标",
  },
  {
    id: "noncontinuous-1",
    topicKey: "noncontinuous",
    title: "班级阅读周统计",
    genre: "非连续性文本",
    difficulty: "基础",
    character: "学习委员",
    detail: "统计表显示：小说18人，科普15人，历史9人，诗歌6人",
    quote: "数据会告诉我们下一步该补什么书。",
    symbol: "阅读统计表",
    summaryAnswer: "学习委员根据阅读周统计发现小说人数最多、科普增长快，于是建议增加科普类图书。",
    previousFill: "小说18人，科普15人，历史9人，诗歌6人",
  },
  {
    id: "noncontinuous-2",
    topicKey: "noncontinuous",
    title: "春游通知和路线图",
    genre: "非连续性文本",
    difficulty: "提高",
    character: "班主任",
    detail: "通知写着：7:40操场南侧集合；带水壶、雨衣、垃圾袋；不带玻璃瓶",
    quote: "通知不是看一眼时间，还要看清地点和要求。",
    symbol: "春游通知",
    summaryAnswer: "班主任通过通知和路线图提醒同学核对春游时间、地点、物品和注意事项。",
    previousFill: "7:40操场南侧集合；带水壶、雨衣、垃圾袋；不带玻璃瓶",
  },
  {
    id: "noncontinuous-3",
    topicKey: "noncontinuous",
    title: "午餐满意度调查",
    genre: "非连续性文本",
    difficulty: "挑战",
    character: "少先队调查员",
    detail: "四项满分5分，口味4.2，温度4.0，排队时间3.1，蔬菜种类3.4",
    quote: "一张表不能解决问题，但能让问题被看清楚。",
    symbol: "满意度图表",
    summaryAnswer: "调查员通过满意度图表发现排队时间和蔬菜种类是主要问题，推动食堂改进。",
    previousFill: "排队时间得分最低，蔬菜种类得分也较低",
  },
];

function choiceQuestion(
  id: string,
  prompt: string,
  answer: string,
  options: string[],
  scoringPoints: string[],
  explanation: string,
  tags: string[]
): ChineseReadingQuestion {
  return {
    id,
    type: "choice",
    prompt,
    options,
    answer,
    scoringPoints,
    template: id.endsWith("-q1") ? "比较每项写的起因、经过和结果，把不符或只说局部的选项排除。" : "找出题目中事物出现的地方，联系前后内容，看它把哪些事串了起来。",
    explanation,
    mistakeTags: tags,
  };
}

function fillQuestion(
  id: string,
  prompt: string,
  answer: string,
  scoringPoints: string[],
  tags: string[]
): ChineseReadingQuestion {
  return {
    id,
    type: "fill",
    prompt,
    answer,
    acceptedAnswers: [answer],
    scoringPoints,
    template: "用题干里的线索找到原句，照原文摘录，再核对字数。",
    explanation: `把“${answer}”放回题干核对，看它是否回答了所问的内容。`,
    mistakeTags: tags,
  };
}

function shortQuestion(
  id: string,
  prompt: string,
  answer: string,
  scoringPoints: string[],
  template: string,
  explanation: string,
  tags: string[]
): ChineseReadingQuestion {
  return {
    id,
    type: "short",
    prompt,
    answer,
    scoringPoints,
    template,
    explanation,
    mistakeTags: tags,
  };
}

function topicQuestion(blueprint: PassageBlueprint): ChineseReadingQuestion {
  const answer = editions[blueprint.id].model;
  const id = `${blueprint.id}-q3`;

  if (blueprint.topicKey === "summary") {
    return shortQuestion(
      id,
      "请用一句话概括文章的主要内容。",
      answer,
      ["说清主要人物或对象", "说清关键事件", "补出结果或启示"],
      "谁 + 做了什么 + 结果怎样。",
      "概括题不能只抄开头或结尾，要把事件过程和结果合在一起说。",
      ["概括不完整", "只抄原文"]
    );
  }

  if (blueprint.topicKey === "character") {
    return shortQuestion(
      id,
      `你觉得${blueprint.character}是一个怎样的人？请结合文章内容说明。`,
      answer,
      ["写出人物特点", "引用或概括原文依据", "说明细节表现出的品质"],
      "人物特点 + 原文依据 + 表现了什么。",
      "人物分析题一定要有依据，不能只写“很好”“很棒”。",
      ["缺少依据", "特点空泛"]
    );
  }

  if (blueprint.topicKey === "sentence") {
    return shortQuestion(
      id,
      `联系上下文，说说“${blueprint.quote}”这句话的含义。`,
      answer,
      ["解释表层意思", "联系上下文", "说出深层情感或道理"],
      "表面意思 + 深层意思 + 中心。",
      "句子含义题要联系前后文，不能只把句子换个说法。",
      ["只解释字面", "没有联系中心"]
    );
  }

  if (blueprint.topicKey === "expression") {
    return shortQuestion(
      id,
      `赏析文中这句话：“${blueprint.detail}”`,
      answer,
      ["指出表达方法或描写特点", "说清写出了什么", "说明表达效果"],
      "方法 + 内容 + 效果。",
      "赏析题不能只说“写得好”，要说明好在哪里。",
      ["赏析空泛", "表达作用不清"]
    );
  }

  if (blueprint.topicKey === "title") {
    return shortQuestion(
      id,
      `你认为题目“${blueprint.title}”有什么作用？`,
      answer,
      ["点明重要事物", "概括或串联内容", "暗示中心"],
      "标题内容作用 + 结构作用 + 中心作用。",
      "标题作用通常不止一个角度，要结合文章内容判断。",
      ["标题作用漏点", "没有结合文章"]
    );
  }

  if (blueprint.topicKey === "theme") {
    return shortQuestion(
      id,
      "这篇文章表达了怎样的中心思想？",
      answer,
      ["说清文章赞美或说明的品质", "联系人物行为", "表达完整"],
      "通过什么事 + 表现什么品质/道理。",
      "中心思想题要从全文看，不能只说某一个细节。",
      ["中心偏离", "表达不完整"]
    );
  }

  if (blueprint.topicKey === "information") {
    return shortQuestion(
      id,
      "根据文章，解决问题时最关键的信息是什么？请写清楚。",
      answer,
      ["找到原文对应信息", "写完整具体", "不加入无关猜测"],
      "题干关键词 + 原文定位 + 简洁作答。",
      "信息提取题重在准确定位，不能凭印象回答。",
      ["信息遗漏", "凭印象作答"]
    );
  }

  if (blueprint.topicKey === "life") {
    return shortQuestion(
      id,
      "读了这篇文章，你得到什么启示？请联系自己的生活说一说。",
      answer,
      ["写出文章启示", "联系生活例子", "写出今后做法"],
      "文章启示 + 生活例子 + 今后做法。",
      "联系生活题不能只喊口号，要有自己的具体例子或做法。",
      ["联系生活空泛", "缺少做法"]
    );
  }

  return shortQuestion(
    id,
    "阅读材料中的数据或要求，最应该关注哪一项？为什么？",
    answer,
    ["找准关键数据或要求", "说明判断原因", "整合多处信息"],
    "先看标题，再看项目和数据，最后说明结论。",
    "非连续性文本要比较信息，不能只看一个数字。",
    ["数据比较错误", "信息整合不足"]
  );
}

// Keep the saved prompt and choices available for reviewing locked attempts.
// Historical feedback is never used to score a new answer.
const pastQuestions = new Map<string, ChineseReadingQuestion>();
export function previousReadingQuestion(id: string) {
  return pastQuestions.get(id);
}

function withAnswer(distractors: string[], answer: string, position: number) {
  const items = [...distractors];
  items.splice(position, 0, answer);
  return items;
}

function buildQuestions(blueprint: PassageBlueprint, index: number): ChineseReadingQuestion[] {
  const { id, summaryAnswer, symbol, previousFill } = blueprint;
  const { fill, fillPrompt } = editions[id];
  const clue = clueChoices[id];
  const models = shortModels[id];
  const summary = choiceQuestion(
    id + "-q1", "下列哪一项最能概括文章主要内容？", summaryAnswer,
    withAnswer(summaryChoices[id], summaryAnswer, (index * 3 + Math.floor(index / 4) + 2) % 4),
    ["抓住主要人物或对象", "核对主要行动和结果，排除片面或不符的说法"],
    "把选项和原文中的关键行动、最后结果分别核对。概括时要保留这条主线：" + summaryAnswer,
    ["概括题"]
  );
  const extraction = fillQuestion(
    id + "-q2", fillPrompt, fill,
    ["定位题目指定的原文信息", "摘录准确，符合题目要求"], ["信息提取"]
  );
  const role = choiceQuestion(
    id + "-q4", "文中“" + symbol + "”最主要的作用是什么？", clue.answer,
    withAnswer(clue.distractors, clue.answer, (index * 5 + Math.floor(index / 3)) % 4),
    ["说清它联系了哪些内容", "结合具体作用和中心判断"], clue.explanation, ["标题线索"]
  );

  const oldChoice = "先排除与原文不符或只说局部的选项，再选择最完整的一项。";
  pastQuestions.set(summary.id, { ...summary, template: oldChoice, options: [summaryAnswer,
    "文章主要写大家参加比赛并获得第一名。", "文章主要写老师批评同学不认真。", "文章主要写同学们只顾玩耍，没有解决问题。"] });
  pastQuestions.set(extraction.id, { ...extraction, prompt: "文中事情发生变化的关键原因是什么？",
    answer: previousFill, acceptedAnswers: [previousFill], template: "回到原文找关键词，答案要具体，不能只写很笼统的话。",
    explanation: "答案要抓住“" + previousFill + "”这一关键信息。", scoringPoints: ["定位原文关键细节", "答案具体完整"] });
  const oldRole = "串联内容，并提示文章中心";
  pastQuestions.set(role.id, { ...role, template: oldChoice, answer: oldRole,
    options: [oldRole, "只说明故事发生的地点", "只为了让文章字数更多", "与人物变化完全无关"],
    explanation: "文章反复写到的重要事物，通常和线索、人物变化或中心有关。" });

  return [summary, extraction, topicQuestion(blueprint), role,
    shortQuestion(
      id + "-q5", "请从文中找出一个能表现中心的细节，并说明理由。", models.detail,
      ["找出具体细节", "说明细节表现的内容", "联系中心"],
      "细节 + 表现了什么 + 与中心的关系。",
      "这类题要用原文细节作依据，不能只写自己的感受。", ["依据不足"]
    ),
    shortQuestion(
      id + "-q6", "如果让你给文中的人物写一句评价，你会怎么写？", models.evaluation,
      ["评价紧扣人物行为", "语言完整", "能联系文章主题"],
      "人物行为 + 品质评价。", "评价人物时要扣住文章中真实发生的事。", ["人物评价"]
    ),
  ];
}

const originalPassages: ChineseReadingPassage[] = BLUEPRINTS.map((blueprint, index) => ({
  id: blueprint.id,
  topicKey: blueprint.topicKey,
  title: blueprint.title,
  genre: blueprint.genre,
  difficulty: blueprint.difficulty,
  estimatedMinutes: 20,
  focus: topicByKey[blueprint.topicKey].goal,
  body: editions[blueprint.id].body,
  questions: buildQuestions(blueprint, index),
}));

export const featuredReadings = [...storyPassages, ...infoPassages];
export const CHINESE_READING_PASSAGES = [...originalPassages, ...featuredReadings];

export function getChineseReadingTopic(key: ChineseReadingTopicKey) {
  return topicByKey[key];
}

export function getChineseReadingPassage(id: string) {
  return CHINESE_READING_PASSAGES.find((passage) => passage.id === id);
}

export function getChineseReadingPassagesByTopic(topicKey: ChineseReadingTopicKey) {
  return CHINESE_READING_PASSAGES.filter((passage) => passage.topicKey === topicKey);
}

export function normalizeChineseAnswer(value: string) {
  return value.replace(/\s+/g, "").replace(/[，。！？、；：“”‘’（）()]/g, "").toLowerCase();
}

export function gradeChineseReadingQuestion(question: ChineseReadingQuestion, value: string) {
  if (question.type === "short") return null;
  const normalized = normalizeChineseAnswer(value);
  const accepted = question.acceptedAnswers?.length ? question.acceptedAnswers : [question.answer];
  return accepted.some((answer) => normalizeChineseAnswer(answer) === normalized);
}
