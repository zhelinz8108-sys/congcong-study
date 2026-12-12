export interface WordUsageExample {
  phrase: string;
  chinese: string;
  label?: string;
  note?: string;
}

export const COMMON_USAGE_EXAMPLES: Record<string, WordUsageExample[]> = {
  a: [
    { phrase: "a book", chinese: "一本书" },
    { phrase: "a good friend", chinese: "一个好朋友" },
  ],
  an: [
    { phrase: "an egg", chinese: "一个鸡蛋" },
    { phrase: "an old book", chinese: "一本旧书" },
  ],
  the: [
    { phrase: "the same day", chinese: "同一天" },
    { phrase: "the next morning", chinese: "第二天早上" },
  ],
  as: [
    { phrase: "as usual", chinese: "像往常一样" },
    { phrase: "as well", chinese: "也；同样" },
  ],
  for: [
    { phrase: "wait for me", chinese: "等我" },
    { phrase: "for you", chinese: "给你；为了你" },
  ],
  to: [
    { phrase: "go to school", chinese: "去上学" },
    { phrase: "listen to music", chinese: "听音乐" },
  ],
  have: [
    { phrase: "have lunch", chinese: "吃午饭" },
    { phrase: "have time", chinese: "有时间" },
  ],
  she: [
    { phrase: "she is kind", chinese: "她很友好" },
    { phrase: "she can read", chinese: "她会阅读" },
  ],
  of: [
    { phrase: "a piece of bread", chinese: "一片面包" },
    { phrase: "a glass of milk", chinese: "一杯牛奶" },
  ],
  and: [
    { phrase: "bread and milk", chinese: "面包和牛奶" },
    { phrase: "read and write", chinese: "读和写" },
  ],
  some: [
    { phrase: "some water", chinese: "一些水" },
    { phrase: "some food", chinese: "一些食物" },
  ],
  drink: [
    { phrase: "drink water", chinese: "喝水" },
    { phrase: "drink milk", chinese: "喝牛奶" },
  ],
  time: [
    { phrase: "have time", chinese: "有时间" },
    { phrase: "spend time", chinese: "花时间" },
  ],
  lunch: [
    { phrase: "have lunch", chinese: "吃午饭" },
    { phrase: "make lunch", chinese: "做午饭" },
  ],
  breakfast: [
    { phrase: "have breakfast", chinese: "吃早饭" },
    { phrase: "eat breakfast", chinese: "吃早餐" },
  ],
  supper: [
    { phrase: "have supper", chinese: "吃晚饭" },
    { phrase: "cook supper", chinese: "做晚饭" },
  ],
  dinner: [
    { phrase: "have dinner", chinese: "吃晚饭" },
    { phrase: "cook dinner", chinese: "做晚饭" },
  ],
  meal: [
    { phrase: "have a meal", chinese: "吃一顿饭" },
    { phrase: "cook a meal", chinese: "做一顿饭" },
  ],
  sandwich: [
    { phrase: "make a sandwich", chinese: "做一个三明治" },
    { phrase: "eat a sandwich", chinese: "吃一个三明治" },
  ],
  salad: [
    { phrase: "make salad", chinese: "做沙拉" },
    { phrase: "eat salad", chinese: "吃沙拉" },
  ],
  noodle: [
    { phrase: "eat noodles", chinese: "吃面条" },
    { phrase: "cook noodles", chinese: "煮面条" },
  ],
  noodles: [
    { phrase: "eat noodles", chinese: "吃面条" },
    { phrase: "cook noodles", chinese: "煮面条" },
  ],
  pie: [
    { phrase: "make a pie", chinese: "做一个馅饼" },
    { phrase: "eat a pie", chinese: "吃一个馅饼" },
  ],
  pizza: [
    { phrase: "order pizza", chinese: "点披萨" },
    { phrase: "eat pizza", chinese: "吃披萨" },
  ],
  egg: [
    { phrase: "boil an egg", chinese: "煮一个鸡蛋" },
    { phrase: "eat an egg", chinese: "吃一个鸡蛋" },
  ],
  bread: [
    { phrase: "eat bread", chinese: "吃面包" },
    { phrase: "buy bread", chinese: "买面包" },
  ],
  milk: [
    { phrase: "drink milk", chinese: "喝牛奶" },
    { phrase: "a glass of milk", chinese: "一杯牛奶" },
  ],
  juice: [
    { phrase: "drink juice", chinese: "喝果汁" },
    { phrase: "make juice", chinese: "榨果汁" },
  ],
  tea: [
    { phrase: "drink tea", chinese: "喝茶" },
    { phrase: "make tea", chinese: "泡茶" },
  ],
  water: [
    { phrase: "drink water", chinese: "喝水" },
    { phrase: "save water", chinese: "节约用水" },
  ],
  food: [
    { phrase: "eat food", chinese: "吃食物" },
    { phrase: "buy food", chinese: "买食物" },
  ],
  book: [
    { phrase: "read a book", chinese: "读一本书" },
    { phrase: "open your book", chinese: "打开你的书" },
  ],
  school: [
    { phrase: "go to school", chinese: "去上学" },
    { phrase: "after school", chinese: "放学后" },
  ],
  class: [
    { phrase: "have class", chinese: "上课" },
    { phrase: "in class", chinese: "在课堂上" },
  ],
  homework: [
    { phrase: "do homework", chinese: "做作业" },
    { phrase: "finish homework", chinese: "完成作业" },
  ],
  home: [
    { phrase: "go home", chinese: "回家" },
    { phrase: "at home", chinese: "在家" },
  ],
  friend: [
    { phrase: "make friends", chinese: "交朋友" },
    { phrase: "help a friend", chinese: "帮助朋友" },
  ],
  family: [
    { phrase: "love family", chinese: "爱家人" },
    { phrase: "family photo", chinese: "全家福" },
  ],
  music: [
    { phrase: "listen to music", chinese: "听音乐" },
    { phrase: "play music", chinese: "播放音乐" },
  ],
  football: [
    { phrase: "play football", chinese: "踢足球" },
    { phrase: "watch football", chinese: "看足球比赛" },
  ],
  basketball: [
    { phrase: "play basketball", chinese: "打篮球" },
    { phrase: "watch basketball", chinese: "看篮球比赛" },
  ],
  bike: [
    { phrase: "ride a bike", chinese: "骑自行车" },
    { phrase: "by bike", chinese: "骑车" },
  ],
  help: [
    { phrase: "help me", chinese: "帮助我" },
    { phrase: "ask for help", chinese: "寻求帮助" },
  ],
  happy: [
    { phrase: "feel happy", chinese: "感到开心" },
    { phrase: "make me happy", chinese: "让我开心" },
  ],
  tired: [
    { phrase: "feel tired", chinese: "感到累" },
    { phrase: "look tired", chinese: "看起来累" },
  ],
  hungry: [
    { phrase: "feel hungry", chinese: "感到饿" },
    { phrase: "get hungry", chinese: "变饿" },
  ],
  thirsty: [
    { phrase: "feel thirsty", chinese: "感到渴" },
    { phrase: "get thirsty", chinese: "变渴" },
  ],
  pain: [
    { phrase: "feel pain", chinese: "感到疼痛" },
    { phrase: "have a pain", chinese: "感到疼；有疼痛" },
  ],
};

export const FUNCTION_USAGE_EXAMPLES: Record<string, WordUsageExample[]> = {
  in: [
    { phrase: "in class", chinese: "在课堂上" },
    { phrase: "in the morning", chinese: "在早上" },
  ],
  on: [
    { phrase: "on Monday", chinese: "在星期一" },
    { phrase: "on the desk", chinese: "在桌子上" },
  ],
  at: [
    { phrase: "at home", chinese: "在家" },
    { phrase: "at school", chinese: "在学校" },
  ],
  by: [
    { phrase: "by bus", chinese: "乘公交车" },
    { phrase: "by hand", chinese: "用手工" },
  ],
  with: [
    { phrase: "with my family", chinese: "和我的家人一起" },
    { phrase: "with me", chinese: "和我一起" },
  ],
  from: [
    { phrase: "from school", chinese: "从学校来" },
    { phrase: "from China", chinese: "来自中国" },
  ],
  about: [
    { phrase: "talk about it", chinese: "谈论它" },
    { phrase: "learn about animals", chinese: "了解动物" },
  ],
  into: [
    { phrase: "go into the room", chinese: "走进房间" },
    { phrase: "put it into the bag", chinese: "把它放进包里" },
  ],
  onto: [
    { phrase: "jump onto the chair", chinese: "跳到椅子上" },
    { phrase: "put it onto the table", chinese: "把它放到桌上" },
  ],
  over: [
    { phrase: "over the bridge", chinese: "过桥" },
    { phrase: "over there", chinese: "在那边" },
  ],
  under: [
    { phrase: "under the tree", chinese: "在树下" },
    { phrase: "under the bed", chinese: "在床下" },
  ],
  between: [
    { phrase: "between two trees", chinese: "在两棵树之间" },
    { phrase: "between you and me", chinese: "在你我之间" },
  ],
  among: [
    { phrase: "among the students", chinese: "在学生中间" },
    { phrase: "among the trees", chinese: "在树木之间" },
  ],
  after: [
    { phrase: "after school", chinese: "放学后" },
    { phrase: "after class", chinese: "下课后" },
  ],
  before: [
    { phrase: "before class", chinese: "上课前" },
    { phrase: "before lunch", chinese: "午饭前" },
  ],
  during: [
    { phrase: "during the class", chinese: "在课堂期间" },
    { phrase: "during the holiday", chinese: "在假期期间" },
  ],
  without: [
    { phrase: "without water", chinese: "没有水" },
    { phrase: "without help", chinese: "没有帮助" },
  ],
  within: [
    { phrase: "within one hour", chinese: "在一小时内" },
    { phrase: "within the group", chinese: "在小组内" },
  ],
  through: [
    { phrase: "walk through the park", chinese: "穿过公园" },
    { phrase: "read through the story", chinese: "通读这个故事" },
  ],
  across: [
    { phrase: "walk across the road", chinese: "穿过马路" },
    { phrase: "across the river", chinese: "在河对面" },
  ],
  around: [
    { phrase: "walk around the school", chinese: "绕着学校走" },
    { phrase: "look around", chinese: "四处看看" },
  ],
  or: [
    { phrase: "tea or milk", chinese: "茶或牛奶" },
    { phrase: "today or tomorrow", chinese: "今天或明天" },
  ],
  but: [
    { phrase: "small but useful", chinese: "小但有用" },
    { phrase: "try but fail", chinese: "尝试但失败" },
  ],
  if: [
    { phrase: "if you can", chinese: "如果你可以" },
    { phrase: "if it rains", chinese: "如果下雨" },
  ],
  when: [
    { phrase: "when I get home", chinese: "当我到家时" },
    { phrase: "when class begins", chinese: "当上课开始时" },
  ],
  while: [
    { phrase: "while I read", chinese: "当我阅读时" },
    { phrase: "wait for a while", chinese: "等一会儿" },
  ],
  than: [
    { phrase: "older than me", chinese: "比我年长" },
    { phrase: "more than ten", chinese: "超过十个" },
  ],
  that: [
    { phrase: "that book", chinese: "那本书" },
    { phrase: "I know that", chinese: "我知道那件事" },
  ],
  this: [
    { phrase: "this book", chinese: "这本书" },
    { phrase: "this morning", chinese: "今天早上" },
  ],
  these: [
    { phrase: "these books", chinese: "这些书" },
    { phrase: "these days", chinese: "这些天" },
  ],
  those: [
    { phrase: "those students", chinese: "那些学生" },
    { phrase: "those days", chinese: "那些日子" },
  ],
  which: [
    { phrase: "which one", chinese: "哪一个" },
    { phrase: "which color", chinese: "哪种颜色" },
  ],
  who: [
    { phrase: "who is he", chinese: "他是谁" },
    { phrase: "who can help", chinese: "谁能帮忙" },
  ],
  whom: [
    { phrase: "with whom", chinese: "和谁一起" },
    { phrase: "for whom", chinese: "为了谁" },
  ],
  whose: [
    { phrase: "whose book", chinese: "谁的书" },
    { phrase: "whose bag", chinese: "谁的包" },
  ],
  what: [
    { phrase: "what time", chinese: "几点" },
    { phrase: "what color", chinese: "什么颜色" },
  ],
  where: [
    { phrase: "where to go", chinese: "去哪里" },
    { phrase: "where is it", chinese: "它在哪里" },
  ],
  why: [
    { phrase: "why not", chinese: "为什么不呢" },
    { phrase: "why do that", chinese: "为什么那样做" },
  ],
  how: [
    { phrase: "how much", chinese: "多少钱；多少" },
    { phrase: "how old", chinese: "多大年龄" },
  ],
  any: [
    { phrase: "any time", chinese: "任何时候" },
    { phrase: "any questions", chinese: "任何问题" },
  ],
  no: [
    { phrase: "no problem", chinese: "没问题" },
    { phrase: "no way", chinese: "没门；不可能" },
  ],
  not: [
    { phrase: "not yet", chinese: "还没有" },
    { phrase: "not at all", chinese: "一点也不" },
  ],
  yes: [
    { phrase: "yes please", chinese: "好的，请" },
    { phrase: "yes I can", chinese: "是的，我可以" },
  ],
  so: [
    { phrase: "so happy", chinese: "如此开心" },
    { phrase: "so much", chinese: "这么多" },
  ],
  very: [
    { phrase: "very good", chinese: "很好" },
    { phrase: "very much", chinese: "非常" },
  ],
  too: [
    { phrase: "too late", chinese: "太晚" },
    { phrase: "me too", chinese: "我也是" },
  ],
  also: [
    { phrase: "also like it", chinese: "也喜欢它" },
    { phrase: "also need help", chinese: "也需要帮助" },
  ],
  only: [
    { phrase: "only one", chinese: "只有一个" },
    { phrase: "only you", chinese: "只有你" },
  ],
  just: [
    { phrase: "just now", chinese: "刚才" },
    { phrase: "just a little", chinese: "只是一点" },
  ],
  even: [
    { phrase: "even better", chinese: "甚至更好" },
    { phrase: "even now", chinese: "即使现在" },
  ],
  then: [
    { phrase: "and then", chinese: "然后" },
    { phrase: "then go home", chinese: "然后回家" },
  ],
  now: [
    { phrase: "right now", chinese: "现在立刻" },
    { phrase: "now and then", chinese: "偶尔" },
  ],
  here: [
    { phrase: "come here", chinese: "到这里来" },
    { phrase: "right here", chinese: "就在这里" },
  ],
  there: [
    { phrase: "over there", chinese: "在那边" },
    { phrase: "go there", chinese: "去那里" },
  ],
  up: [
    { phrase: "get up", chinese: "起床" },
    { phrase: "stand up", chinese: "站起来" },
  ],
  down: [
    { phrase: "sit down", chinese: "坐下" },
    { phrase: "write down", chinese: "写下" },
  ],
  off: [
    { phrase: "get off", chinese: "下车" },
    { phrase: "turn off", chinese: "关掉" },
  ],
  out: [
    { phrase: "go out", chinese: "出去" },
    { phrase: "find out", chinese: "查明" },
  ],
  away: [
    { phrase: "go away", chinese: "走开" },
    { phrase: "far away", chinese: "很远" },
  ],
  back: [
    { phrase: "come back", chinese: "回来" },
    { phrase: "go back", chinese: "回去" },
  ],
  i: [
    { phrase: "I am ready", chinese: "我准备好了" },
    { phrase: "I can help", chinese: "我能帮忙" },
  ],
  me: [
    { phrase: "help me", chinese: "帮助我" },
    { phrase: "with me", chinese: "和我一起" },
  ],
  my: [
    { phrase: "my book", chinese: "我的书" },
    { phrase: "my family", chinese: "我的家人" },
  ],
  mine: [
    { phrase: "this is mine", chinese: "这是我的" },
    { phrase: "mine is here", chinese: "我的在这里" },
  ],
  you: [
    { phrase: "thank you", chinese: "谢谢你" },
    { phrase: "you can try", chinese: "你可以试试" },
  ],
  your: [
    { phrase: "your name", chinese: "你的名字" },
    { phrase: "your book", chinese: "你的书" },
  ],
  yours: [
    { phrase: "this is yours", chinese: "这是你的" },
    { phrase: "is it yours", chinese: "这是你的吗" },
  ],
  he: [
    { phrase: "he is tall", chinese: "他很高" },
    { phrase: "he can swim", chinese: "他会游泳" },
  ],
  him: [
    { phrase: "help him", chinese: "帮助他" },
    { phrase: "tell him", chinese: "告诉他" },
  ],
  his: [
    { phrase: "his book", chinese: "他的书" },
    { phrase: "his friend", chinese: "他的朋友" },
  ],
  her: [
    { phrase: "her bag", chinese: "她的包" },
    { phrase: "help her", chinese: "帮助她" },
  ],
  hers: [
    { phrase: "this is hers", chinese: "这是她的" },
    { phrase: "hers is new", chinese: "她的是新的" },
  ],
  we: [
    { phrase: "we are ready", chinese: "我们准备好了" },
    { phrase: "we can go", chinese: "我们可以走了" },
  ],
  us: [
    { phrase: "help us", chinese: "帮助我们" },
    { phrase: "with us", chinese: "和我们一起" },
  ],
  our: [
    { phrase: "our class", chinese: "我们的班级" },
    { phrase: "our school", chinese: "我们的学校" },
  ],
  ours: [
    { phrase: "this is ours", chinese: "这是我们的" },
    { phrase: "ours is big", chinese: "我们的是大的" },
  ],
  they: [
    { phrase: "they are friends", chinese: "他们是朋友" },
    { phrase: "they can help", chinese: "他们能帮忙" },
  ],
  them: [
    { phrase: "help them", chinese: "帮助他们" },
    { phrase: "tell them", chinese: "告诉他们" },
  ],
  their: [
    { phrase: "their home", chinese: "他们的家" },
    { phrase: "their teacher", chinese: "他们的老师" },
  ],
  theirs: [
    { phrase: "this is theirs", chinese: "这是他们的" },
    { phrase: "theirs is clean", chinese: "他们的是干净的" },
  ],
  it: [
    { phrase: "try it", chinese: "试试它" },
    { phrase: "it is easy", chinese: "它很简单" },
  ],
  its: [
    { phrase: "its name", chinese: "它的名字" },
    { phrase: "its color", chinese: "它的颜色" },
  ],
  am: [
    { phrase: "I am fine", chinese: "我很好" },
    { phrase: "I am ready", chinese: "我准备好了" },
  ],
  is: [
    { phrase: "it is good", chinese: "它很好" },
    { phrase: "she is kind", chinese: "她很友好" },
  ],
  are: [
    { phrase: "we are ready", chinese: "我们准备好了" },
    { phrase: "they are here", chinese: "他们在这里" },
  ],
  was: [
    { phrase: "it was fun", chinese: "它很有趣" },
    { phrase: "he was late", chinese: "他迟到了" },
  ],
  were: [
    { phrase: "we were happy", chinese: "我们很开心" },
    { phrase: "they were there", chinese: "他们在那里" },
  ],
  be: [
    { phrase: "be careful", chinese: "小心" },
    { phrase: "be ready", chinese: "准备好" },
  ],
  been: [
    { phrase: "have been there", chinese: "去过那里" },
    { phrase: "has been ready", chinese: "已经准备好了" },
  ],
  being: [
    { phrase: "human being", chinese: "人类" },
    { phrase: "being kind", chinese: "保持友好" },
  ],
  do: [
    { phrase: "do homework", chinese: "做作业" },
    { phrase: "do well", chinese: "做得好" },
  ],
  does: [
    { phrase: "does homework", chinese: "做作业" },
    { phrase: "does well", chinese: "做得好" },
  ],
  did: [
    { phrase: "did homework", chinese: "做了作业" },
    { phrase: "did well", chinese: "做得好" },
  ],
  can: [
    { phrase: "can help", chinese: "能够帮忙" },
    { phrase: "can read", chinese: "会阅读" },
  ],
  could: [
    { phrase: "could help", chinese: "可以帮忙" },
    { phrase: "could be better", chinese: "可以更好" },
  ],
  may: [
    { phrase: "May I come in", chinese: "我可以进来吗" },
    { phrase: "may be right", chinese: "可能是对的" },
  ],
  might: [
    { phrase: "might be late", chinese: "可能会迟到" },
    { phrase: "might need help", chinese: "可能需要帮助" },
  ],
  must: [
    { phrase: "must be careful", chinese: "必须小心" },
    { phrase: "must go now", chinese: "现在必须走" },
  ],
  shall: [
    { phrase: "shall we go", chinese: "我们走好吗" },
    { phrase: "shall be ready", chinese: "将会准备好" },
  ],
  should: [
    { phrase: "should be careful", chinese: "应该小心" },
    { phrase: "should do homework", chinese: "应该做作业" },
  ],
  will: [
    { phrase: "will go home", chinese: "将要回家" },
    { phrase: "will be ready", chinese: "将会准备好" },
  ],
  would: [
    { phrase: "would like to", chinese: "想要" },
    { phrase: "would be better", chinese: "会更好" },
  ],
};

export const PRONOUN_USAGE_EXAMPLES: Record<string, WordUsageExample[]> = {
  i: [
    { label: "主语句型", phrase: "I am ready.", chinese: "我准备好了。" },
    { label: "表达喜好", phrase: "I like English.", chinese: "我喜欢英语。" },
    { label: "能力表达", phrase: "I can read it.", chinese: "我能读它。" },
  ],
  you: [
    { label: "交际句", phrase: "Thank you.", chinese: "谢谢你。" },
    { label: "请求帮助", phrase: "Can you help me?", chinese: "你能帮我吗？" },
    { label: "描述别人", phrase: "You are very kind.", chinese: "你很友好。" },
  ],
  he: [
    { label: "主语句型", phrase: "He is my friend.", chinese: "他是我的朋友。" },
    { label: "能力表达", phrase: "He can swim.", chinese: "他会游泳。" },
    { label: "一般现在时", phrase: "He likes music.", chinese: "他喜欢音乐。" },
  ],
  she: [
    { label: "主语句型", phrase: "She is kind.", chinese: "她很友好。" },
    { label: "能力表达", phrase: "She can read.", chinese: "她会阅读。" },
    { label: "一般现在时", phrase: "She likes apples.", chinese: "她喜欢苹果。" },
  ],
  it: [
    { label: "指代物品", phrase: "It is on the desk.", chinese: "它在桌子上。" },
    { label: "天气表达", phrase: "It is sunny today.", chinese: "今天是晴天。" },
    { label: "评价事物", phrase: "It looks nice.", chinese: "它看起来很好。" },
  ],
  we: [
    { label: "一起行动", phrase: "We go to school together.", chinese: "我们一起去上学。" },
    { label: "课堂表达", phrase: "We are in Class One.", chinese: "我们在一班。" },
    { label: "建议句", phrase: "We can try again.", chinese: "我们可以再试一次。" },
  ],
  they: [
    { label: "复数主语", phrase: "They are my classmates.", chinese: "他们是我的同学。" },
    { label: "现在进行时", phrase: "They are playing football.", chinese: "他们正在踢足球。" },
    { label: "一般现在时", phrase: "They often read books.", chinese: "他们经常读书。" },
  ],
  me: [
    { label: "宾语用法", phrase: "Please help me.", chinese: "请帮助我。" },
    { label: "给某人", phrase: "Give it to me.", chinese: "把它给我。" },
    { label: "和我一起", phrase: "Come with me.", chinese: "跟我来。" },
  ],
  my: [
    { label: "物主代词", phrase: "my book", chinese: "我的书" },
    { label: "家庭表达", phrase: "my family", chinese: "我的家人" },
    { label: "完整句", phrase: "This is my bag.", chinese: "这是我的书包。" },
  ],
  your: [
    { label: "物主代词", phrase: "your name", chinese: "你的名字" },
    { label: "课堂表达", phrase: "Open your book.", chinese: "打开你的书。" },
    { label: "提问句", phrase: "What is your name?", chinese: "你叫什么名字？" },
  ],
};
