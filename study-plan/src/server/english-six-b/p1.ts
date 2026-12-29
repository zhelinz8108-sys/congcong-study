import type { Lesson } from "./types";

export default {
  title: "Being a good student",
  subtitle: "做一名好学生",
  words: [
    ["student", "学生", "a good student"],
    ["habit", "习惯", "good and bad habits"],
    ["classmate", "同班同学", "help my classmates"],
    ["before", "在……之前", "before dinner"],
    ["finish", "完成", "第三人称单数为 finishes。"],
    ["should", "应该", "提出建议时用 should 加动词原形。"],
    ["must", "必须", "强调规则和要求，后接动词原形。"],
    ["mustn't", "禁止，不准", "是 must not 的缩写。"],
    ["poster", "海报", "make a poster"],
    ["group", "小组", "work in groups"],
  ],
  phrases: [
    ["have breakfast every day", "每天吃早饭"], ["say good morning to my teachers", "向老师们道早安"],
    ["be late for school", "上学迟到"], ["help my classmates", "帮助我的同班同学"],
    ["finish my homework before dinner", "在晚饭前完成我的家庭作业"], ["listen carefully in class", "上课认真听讲"],
    ["eat too many sweets", "吃太多糖果"], ["eat too much meat", "吃太多肉"],
    ["wait for the green man", "等行人绿灯"], ["cross the road safely", "安全过马路"],
    ["make a poster", "制作一张海报"], ["work in groups", "分组合作"],
  ],
  sections: [
    { title: "读人物记录 · 给每个行为分类", rows: [
      ["Amy 的一天", "早起、吃早饭、早到校、帮助同学、晚饭前完成作业、等绿灯都是好习惯。她需要改进的是常吃太多糖果。", "Amy helps her classmates, but she often eats too many sweets."],
      ["John 的表现", "他向老师问好，过马路时等绿灯。他有时迟到、在马路上跑，午餐和晚餐肉吃得较多。注意 but 后的转折。", "John waits for the green man, but he sometimes runs on the road."],
      ["找证据", "先圈人物，再划出动作和频率。晚上做作业本身无法证明睡得晚，判断行为时要看原文是否给出足够信息。", "John does his homework in the evening. What time does he go to bed?"],
      ["说出改变", "先肯定一个具体优点，再选一项可改进的行为，提出可执行的建议。", "Amy is helpful. She should eat fewer sweets."],
    ] },
    { title: "单元串联 · 从观察到建议", rows: [
      ["Unit 1 · 动作怎样做", "形容词说人或事物的特点，副词说明怎样做。用 quietly、carefully、safely 说清行为。", "A careful student listens carefully."],
      ["Unit 2 · 多久做一次", "always、usually、often 等通常在实义动词前，be 动词后。一般现在时主语为 he 或 she 时，检查三单变化。", "He always packs his bag at night. He is never late."],
      ["Unit 3 · 多少合适", "a few 和 too many 接可数名词复数，a little 和 too much 接不可数名词。判断时先找后面的名词。", "She eats a few nuts and drinks a little milk."],
      ["Unit 4 · 规则和建议", "should 表示应该，must 表示必须，mustn’t 表示禁止。三者后都用动词原形。", "We should help others. We must follow traffic rules. We mustn’t play on the road."],
      ["写准主语和动词", "从日常行为 He goes 改成建议 He should go，移除 goes 末尾的 es。", "He goes to bed late. He should go to bed earlier."],
    ] },
    { title: "小组任务 · 制作并介绍海报", rows: [
      ["准备材料", "在课本第 99 页或白纸上写标题。围绕在家、在校、饮食、出行各画一个小图标，每幅图写一句英语。", "Good Habits Every Day"],
      ["分工讨论", "一人提问，一人提建议，一人记录，一人检查。轮流解释自己的建议，尽量说出理由。", "What should we do at school? We should put our books in order."],
      ["写海报", "给每条建议配一个具体动作。一般建议用 should，安全规定用 must 或 mustn’t。", "At home, we should get up early. At school, we should listen carefully. We should eat enough vegetables. We mustn’t run on the road."],
      ["展示与互评", "展示时先介绍主题，再指着图标说做法。听众检查主题是否齐全、建议是否具体、动词形式是否准确。", "This is our poster. Look at the traffic lights. We must stop at a red light. What other rules do you know?"],
    ] },
  ],
  practice: [
    { topic: "人物档案 · 回顾项目中的 Amy 和 John", items: [
      ["Which habit should Amy change?", "Eating too many sweets.", "Amy 常吃过量的糖果，可以减少摄入。其余都是好习惯。", ["Getting up early.", "Helping her classmates."]],
      ["What do both Amy and John do before crossing the road?", "They wait for the green man.", "两份记录里都有等绿灯的行为。John 有时在路上跑，仍需改进。", ["They run across the road.", "They call a teacher."]],
      ["John says good morning to his teachers, ___ he is sometimes late for school.", "but", "前半句是优点，后半句说明问题，用 but 表转折。", ["because", "or", "so"]],
    ] },
    { topic: "海报选句 · 选择适当的表达", items: [
      ["A good student should ___ to others carefully.", "listen", "情态动词 should 后用原形，不能因为 student 是单数就加 s。", ["listens", "to listen", "listening"]],
      ["We ___ chase a ball on the road. It is dangerous.", "mustn’t", "危险行为要禁止，mustn’t 意为不准。", ["must", "should", "can"]],
      ["There are too ___ sweets in the bag.", "many", "sweets 是可数名词复数，和 too many 搭配。", ["much", "little", "a few"]],
      ["A good student doesn’t drink too ___ cola.", "much", "cola 在此表示饮料，是不可数名词。", ["many", "a few", "a little"]],
      ["He speaks ___ in the library so that others can read.", "quietly", "用副词修饰 speaks，图书馆里说话要轻。", ["quiet", "loudly", "loudest"]],
    ] },
  ],
  test: [
    { topic: "阅读记录 · 哪些建议有证据", context: "Every morning, Lan has an egg and some bread. She walks to school with her brother. They wait for the green light and look out for cars. Lan listens carefully in class. She often leaves her pencils on the floor after class. At home, she reads in bed until eleven. She feels sleepy the next morning.", items: [
      ["How does Lan get to school?", "On foot.", "walks to school 的同义表达是 goes to school on foot。", ["By bus.", "By bike."]],
      ["Which is a good habit at school?", "She listens carefully.", "题目限定在校内。吃早饭虽好，却不是文中在校发生的事。", ["She has breakfast.", "She leaves pencils on the floor."]],
      ["Which suggestion will help keep the classroom tidy?", "Put the pencils in the pencil case.", "用铅笔盒收好铅笔，直接对应地板上乱放文具的问题。", ["Eat more fruit.", "Get up earlier.", "Wait for the green light."]],
      ["How does Lan feel the next morning? 填原文中的一个形容词。", "sleepy", "feel 后接形容词，sleepy 表示困倦的。"],
      ["Which sentence is supported by the passage?", "Lan goes to school with her brother.", "原文明确提到 with her brother。其余两项没有原文证据。", ["Lan is always late for class.", "Lan never helps her brother."]],
    ] },
    { topic: "海报校对 · 用括号内单词的适当形式填空", items: [
      ["Our class monitor always ___ (finish) her work on time.", "finishes", "主语指一位班长，一般现在时 finish 以 sh 结尾，加 es。"],
      ["My brother ___ (be) never late for school.", "is", "My brother 是第三人称单数，never 放在 be 动词后面。"],
      ["We must cross the road ___ (safe).", "safely", "cross 是动作，需要副词 safely 说明如何过马路。"],
      ["A good student should ___ (wait) in line.", "wait", "should 已表达建议，后面的 wait 不加 s。"],
    ] },
  ],
  advanced: [
    { topic: "小组任务 · 提建议，写海报", items: [
      ["把不安全的行为改写成禁令，用 We 和 mustn’t。Some children play football on the road.", "We mustn’t play football on the road.", "检查主语是否换成 We，是否有正确的否定形式，以及 play 是否保持原形。", "open"],
      ["Lan 常把铅笔落在教室地上，晚上在床上看书到十一点，早晨很困。请用 You should 开头，针对文具和睡眠各提一条建议。", "You should put your pencils away after class. You should go to bed earlier.", "每条建议各解决一个问题。用 should 加原形，分别写清动作和时间。", "open"],
      ["制作英语海报。自拟标题，写至少四条行动建议，覆盖家庭、学校、饮食和道路安全，至少用一次 must 和一次 mustn’t。", "Be a Good Student\nWe should keep our rooms tidy. We should listen carefully in class. We should eat more vegetables. We must wait for the green man. We mustn’t play on the road.", "按四个场景逐项核对。标题点明主题，每句有清楚的动作，情态动词后不加 to、s 或 ing。", "open"],
      ["同学说 I usually go to bed early. 请用 He 转述，并追问一个关于早晨习惯的问题。", "He usually goes to bed early. What time does he get up?", "转述时把 go 改为 goes。问句中出现 does，实义动词用原形。", "open"],
    ] },
  ],
} satisfies Lesson;
