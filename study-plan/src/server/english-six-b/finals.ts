import type { Group } from "./types";

const paperA: Group[] = [
  { topic: "语音与朗读 · 选出符合要求的一项", items: [
    ["Which pair has the same vowel sound in the letters ow?", "window, yellow", "两个词的 ow 都读 /əʊ/。brown、how 中的 ow 读 /aʊ/，show、snow 中读 /əʊ/。", ["show, brown", "how, snow"]],
    ["找出与 toy 中 oy 发音相同的字母组合。", "oi in noise", "noise 中的 oi 和 toy 中的 oy 都读 /ɔɪ/。boat 中的 oa 读 /əʊ/，house 中的 ou 读 /aʊ/。", ["oa in boat", "ou in house"]],
    ["按通常语调朗读，哪一句的句末最适合用降调？", "Where did you find the key?", "Where 引导的特殊疑问句在正常询问信息时常用降调，另外两句是一般疑问句。", ["Can I use this key?", "Is the key in your bag?"]],
    ["哪一组相邻单词能按“词尾辅音接词首元音”的方式连读？", "take‿it", "take 末尾的 e 不发音，把 /k/ 接到 it 的 /ɪ/。其余两组的后一个词以辅音开头。", ["take‿care", "take‿photos"]],
  ] },
  { topic: "单项选择 · 从句意判断词形和搭配", items: [
    ["The little rabbit was ___. It ran into the hole ___.", "quick, quickly", "was 后的形容词说明兔子动作敏捷，ran 后的副词说明它跑得快。", ["quickly, quick", "quickly, quickly", "quick, quickness"]],
    ["Sue never ___ her homework after ten. She usually finishes it before dinner.", "does", "Sue 是单数主语，never 是频率副词，后面的 do 仍需变成 does。", ["do", "doing", "didn't do"]],
    ["There is only ___ bread left, but we still have ___ oranges.", "a little, a few", "bread 不可数，用 a little。oranges 是复数，用 a few。", ["a few, a little", "a few, a few", "a little, a little"]],
    ["The light is red for people on foot. We ___ step onto the crossing.", "mustn't", "行人红灯亮时禁止通行，mustn't 表示禁止，needn't 表示不必。", ["needn't", "can", "must"]],
    ["My aunt is going to ___ a puppet show for us this evening.", "put on", "上演节目用 put on，be going to 后接原形。", ["puts on", "putting on", "putting up"]],
    ["I'll ask Lucy ___ her life in Sydney and send an email ___ her.", "about, to", "ask sb about sth 表示向某人打听某事，send an email to sb 表示给某人发邮件。", ["to, about", "with, for", "about, from"]],
    ["___ will your cousins stay in Wuxi? — Until next Friday.", "How long", "Until next Friday 指明停留到什么时候，可以回答关于停留时长的问题。", ["How many", "How often", "How far"]],
    ["Alice loves looking at the stars. She hopes to fly a spaceship as ___.", "an astronaut", "根据 fly a spaceship 选择宇航员，astronaut 以元音音素开头。", ["an artist", "a dentist", "a astronaut"]],
    ["What ___ Paul's brother want to ___ when he grows up? — A writer.", "does, be", "Paul's brother 是第三人称单数，借助 does 提问。回答是职业，因此用 want to be。", ["do, be", "does, do", "is, be"]],
  ] },
  { topic: "用括号中词的适当形式填空 · 每空一词", items: [
    ["A loud noise ___ (wake) the cat up last night.", "woke", "last night 表示过去，wake 的过去式是 woke。"],
    ["Look! A man is helping two ___ (child) cross the road.", "children", "two 后用复数，child 的复数是不规则形式 children。"],
    ["Dad always reads the map ___ (careful) before a trip.", "carefully", "修饰 reads 用副词，careful 加 ly 得 carefully。"],
    ["How many ___ (tomato) did you buy for the salad?", "tomatoes", "How many 后接复数，tomato 加 es。"],
    ["They are going to ___ (fly) to London in July.", "fly", "be going to 后填动词原形。"],
    ["The two girls want to be ___ (dance) in the future.", "dancers", "be 后需职业名词，dance 加 r 成 dancer，两个人用复数。"],
    ["My teacher showed ___ (we) some photos of the Great Barrier Reef.", "us", "show 后表示给谁看，人称代词用宾格 us。"],
  ] },
  { topic: "补全对话 · 郊游前的一通电话", context: "Nina: Hi, Rob! We're having a picnic this Saturday. (1)\nRob: I'd love to. (2)\nNina: At the south gate of Xuanwu Lake Park.\nRob: (3)\nNina: At half past nine. Please bring a hat and some water.\nRob: All right. Can I bring my little sister too?\nNina: (4) My sister will be there too!", items: [
    ["为野餐邀请选出第 (1) 句。", "Would you like to join us?", "I'd love to. 表示乐意接受邀请。", ["Where did you go?", "What do you want to eat?"]],
    ["Rob 在第 (2) 处需要问什么？", "Where shall we meet?", "下一句的 At the south gate 给出集合地点。", ["How shall we get there?", "Who will go with us?"]],
    ["选择第 (3) 句，使 Nina 的答话自然。", "What time shall we meet?", "half past nine 是集合钟点，用 What time 来问。", ["How long will we stay?", "What day is it today?"]],
    ["Nina 在第 (4) 处如何表示同意？", "Of course!", "同意带妹妹可说 Of course!，下句还说自己的妹妹也去。", ["I'm afraid not.", "No, you mustn't."]],
  ] },
  { topic: "完形填空 · 一份没有买来的礼物", context: "Yesterday was our last Friday at primary school. We wanted to give Miss Lu a gift. She often told (1) stories about different countries. “Let's make a travel book!” said Kai. We each (2) a page. I drew a picture of a koala in a tree and wrote a few lines about (3). Kai wrote about Big Ben in (4). We put the pages together and gave the book to Miss Lu. She opened it (5) and smiled. “This summer, I (6) take your book on my trip,” she said.", items: [
    ["礼物故事 (1) 选词。", "us", "tell sb stories 表示给某人讲故事，told 后用宾格。", ["we", "our", "ours"]],
    ["礼物故事 (2) 选词。", "made", "事情发生在昨天，make 的过去式是 made。", ["make", "makes", "will make"]],
    ["礼物故事 (3) 选词。", "it", "这里指前文单数的 a koala，介词 about 后用 it。", ["them", "they", "we"]],
    ["礼物故事 (4) 选词。", "London", "Big Ben 在英国的伦敦。", ["Melbourne", "Sydney", "Beijing"]],
    ["礼物故事 (5) 选词。", "carefully", "说明打开书的方式，用副词 carefully 修饰 opened。", ["careful", "care", "cares"]],
    ["礼物故事 (6) 选词。", "will", "直接引语中的 This summer 指老师接下来的旅行计划，take 前用 will。", ["am", "am going", "going to"]],
  ] },
  { topic: "阅读海报 · 选择合适的活动", context: "SATURDAY AT THE CHILDREN'S CENTRE\n9:00–10:00    Room 1    Make a healthy breakfast    ¥12\n9:30–10:30    Room 2    Meet a young pianist    Free\n10:15–11:00    Room 3    Learn about road safety    Free\n14:00–15:30    Room 1    Paint your dream city    ¥15\nPlease arrive ten minutes before each activity. Bring your own pencils for the art activity. We have paper for everyone. Children under eight must come with an adult.", items: [
    ["At what time should a child arrive for the breakfast activity?", "8:50", "第一项九点开始，海报要求提前十分钟到。", ["9:00", "9:10"]],
    ["Which two morning activities can Ben attend in full, including the early arrival time?", "Breakfast and road safety.", "早餐活动十点结束，交通安全活动需十点零五分到。钢琴家见面会与另外两项均有重叠。", ["Breakfast and music.", "Music and road safety."]],
    ["How much will one child pay for the music and art activities together?", "¥15", "音乐活动免费，美术活动十五元，合计十五元。", ["¥12", "¥27"]],
    ["What does a child need to bring to paint a city?", "Pencils.", "海报要求自带 pencils，纸由活动中心提供。", ["Paper.", "Breakfast."]],
    ["A seven-year-old can go to the centre without an adult.", "False", "under eight 包括七岁，须有成人陪同。", ["True"]],
  ] },
  { topic: "阅读故事 · 书包里的第二张地图", context: "Jia and her father planned to spend three days in Suzhou. Before the trip, Jia made a map with a famous garden, a small museum and a bookshop on it. “You want to see all three on the first day?” Dad asked. Jia nodded.\nOn Monday morning, they arrived at the garden. An old man there was painting a bridge. Jia loved drawing, so she stopped to watch. He gave her a brush and showed her how to paint the bridge in the water. When she looked at the clock, it was already noon!\n“I'm sorry, Dad. We won't have time for the museum this afternoon,” Jia said.\nDad took another map out of his bag. Only the garden was on it for Monday. “I know my little artist,” he said. “We can visit the museum tomorrow and the bookshop on Wednesday.” Jia smiled and painted a second bridge for him.", items: [
    ["What did Jia hope to do on the first day?", "Visit all three places.", "爸爸问她是否想在第一天看完三处，Jia nodded 表示点头赞同。", ["Stay at a hotel.", "Visit only the bookshop."]],
    ["Who gave Jia a brush?", "An old man in the garden.", "He 指前文正在画桥的老人，爸爸后来拿出的是地图。", ["Her father.", "A visitor at the museum."]],
    ["Why did the morning go by so quickly for Jia?", "She enjoyed watching and learning to paint.", "Jia 喜欢画画，先驻足观看，又跟着老人学画，回过神已是中午。", ["She went to all three places.", "She slept until noon."]],
    ["What was different about Dad's plan for Monday?", "It included just one place.", "父亲的周一计划只安排了园林，给孩子留出了更多时间。", ["It started at the museum.", "It included a trip to another city."]],
    ["On which day does Dad suggest going to the museum?", "Tuesday.", "对话发生在 Monday，爸爸说 tomorrow 去博物馆，所以是周二。", ["Monday.", "Wednesday."]],
    ["What does Dad mean by “I know my little artist”?", "He knows Jia likes to spend time drawing.", "父亲提前安排了宽松的日程，因为了解女儿会花时间画画。", ["He thinks Jia dislikes gardens.", "He wants Jia to finish three pictures today."]],
  ] },
  { topic: "句型转换 · 按要求完成句子", items: [
    ["We will see a film tonight.（改为否定句，填缩写）We ___ see a film tonight.", "won't", "将 will not 写成缩写 won't，注意拼写。"],
    ["Sam went to the lake by bus.（对交通方式提问，填一个词）___ did Sam go to the lake?", "How", "by bus 表示交通方式，用 How 提问。"],
    ["My aunt visits us once a month.（询问频率，填一个词）How ___ does your aunt visit you?", "often", "once a month 是频率，how often 问多久一次。"],
    ["Helen is going to bring her guitar to the party.（对 her guitar 提问，写完整问句）", "What is Helen going to bring to the party?", "去掉物品，用 What 开头，is 放在 Helen 前面，保留 to the party。", "open"],
    ["The boys want to be football players.（把 The boys 改成 Tom，写完整句子）", "Tom wants to be a football player.", "主语改为单数后用 wants，职业名词用单数，前面加 a。", "open"],
  ] },
  { topic: "根据中文补全句子", items: [
    ["我叔叔上周带我参观了他的学校。My uncle ___ me around his school last week.（用 show 的适当形式）", "showed", "show sb around 表示带某人参观，last week 要用过去式。"],
    ["我们会照顾好这只小猫。We'll take good ___ of this little cat.（填一词）", "care", "take good care of 表示好好照顾。"],
    ["把这句话译成英语。为了实现梦想，我会每天练习弹钢琴。", "To make my dream come true, I'll practise playing the piano every day.", "表达目的可用 To make my dream come true，practise 后接 playing，乐器前用 the。", "open"],
  ] },
  { topic: "书面表达 · 欢送会计划", items: [
    ["交换生 Jack 下周回国。请给他写一封至少六句的英文邀请信。写明欢送会的时间、地点、两项活动、你负责准备的物品和一条到场的安全提示。使用 be going to 和 will。", "Dear Jack,\nPlease come to our party in Room 3 this Friday. It will begin at two in the afternoon. We are going to sing a song for you. Then we will play a guessing game. I am going to bring some fruit. Please look out for bikes near the school gate. See you there!\nYours,\nLin", "检查邀请对象、时间地点、两项活动、个人分工和安全提示。两种将来结构都要用到，动词用原形。称呼和署名不计入六句。", "open"],
  ] },
];

const paperB: Group[] = [
  { topic: "语音与重音 · 根据读音判断", items: [
    ["找出 or 与 horse 中 or 的读音不同的词。", "world", "按教材英式读音，world 中 or 读 /ɜː/，horse、short、sport 中读 /ɔː/。", ["short", "sport"]],
    ["下面哪一组中的 ou 都读 /aʊ/？", "mouth, shout", "mouth 和 shout 的 ou 都读 /aʊ/。soup 中读 /uː/，young 中读 /ʌ/。", ["soup, house", "out, young"]],
    ["按教材常用英式读音，哪一个词能和 hair 押韵？", "chair", "hair 与 chair 的韵尾都是 /eə/。hear 读 /hɪə/，here 常读 /hɪə/。", ["hear", "here"]],
    ["朋友以为你周日出发。你纠正他时，We will leave on Saturday. 中最该重读哪一个词？", "Saturday", "需要更正的是出发的日子，应突出 Saturday。", ["We", "on"]],
  ] },
  { topic: "单项选择 · 看懂情境再选择", items: [
    ["The box was heavy, but the two boys moved it ___ a long stick.", "with", "介词 with 可引出所用的工具，后接 a long stick。", ["at", "from", "about"]],
    ["When the little girl won the game, her friends cheered ___.", "loudly", "修饰动作 cheered 用副词 loudly。", ["loudness", "happy", "exciting"]],
    ["We want to make soup. How ___ water do we need?", "much", "water 是不可数名词，问量用 How much。", ["many", "long", "often"]],
    ["Which sign tells visitors that they must be quiet?", "No talking.", "No talking. 禁止交谈，符合需要安静的场所。", ["No eating.", "No parking.", "No photos."]],
    ["A week ago, Mia ___ some balloons. Now she ___ them on the wall.", "bought, is putting", "A week ago 对应过去式 bought，Now 说明她正在布置，put 变现在分词双写 t。", ["buys, is putting", "bought, put", "buy, will put"]],
    ["The film about koalas is so ___ that I want to watch it again.", "interesting", "描述电影本身引人入胜用 interesting。interested 常说人的感受。", ["interested", "interest", "interests"]],
    ["Will your parents travel ___ train or ___ plane? — They'll take a train.", "by, by", "by 后直接加交通工具，by train 和 by plane 结构相同。", ["on, on", "by, on", "in, by"]],
    ["I ___ be a scientist. I plan to read more books about the world.", "want to", "want to be + 职业名词表达想从事的职业，I 后用 want。", ["wants to", "want", "am want to"]],
    ["___ does your cousin want to be a nurse? — Because she likes helping sick people.", "Why", "答句用 Because 引出原因，反推疑问词 Why。", ["Who", "Where", "When"]],
  ] },
  { topic: "词形变化 · 每空填一个词", items: [
    ["The mouse ___ (bite) a hole in the bag two days ago.", "bit", "two days ago 提示过去，bite 的过去式是 bit。"],
    ["Does your sister ___ (brush) her teeth before bed?", "brush", "句首的 Does 已经体现第三人称单数，后面的动词用原形。"],
    ["The dentist says I have twenty-four healthy ___ (tooth).", "teeth", "数量大于一，tooth 的复数是 teeth。"],
    ["These wet steps are not ___ (safety) for young children.", "safe", "are not 后描述台阶的状态，填形容词 safe。"],
    ["Look at those colourful ___ (balloon) in the sky!", "balloons", "those 修饰复数名词，balloon 的复数直接加 s。"],
    ["There will ___ (be) two basketball games this month.", "be", "There will be 表示将有，will 后用 be，即使后面是复数也一样。"],
    ["Zoe loves music and dreams of becoming a ___ (piano).", "pianist", "这里要填职业，piano 对应 pianist。"],
  ] },
  { topic: "补全采访 · 听听小小旅行家的计划", context: "Dan: Our school radio wants to know about your summer. (1)\nAmy: I'll go to Chengdu.\nDan: (2)\nAmy: My parents and my little brother.\nDan: (3)\nAmy: No, we won't. We'll fly there.\nDan: What will you do there?\nAmy: (4) My brother loves those black and white animals.", items: [
    ["采访的第 (1) 个问题应该是什么？", "Where will you go?", "回答中 Chengdu 是目的地，Where 问去哪里。", ["What did you do last summer?", "When will you come back?"]],
    ["采访的第 (2) 个问题询问什么？", "Who will go with you?", "回答列出了家人，要询问同行者。", ["How many days will you stay?", "What is your dream?"]],
    ["根据 Amy 的否定回答推断第 (3) 个问题。", "Will you drive there?", "No, we won't. 对应 Will you ...? 后一句明确要乘飞机，因而否定的是开车出行。", ["Will you go by plane?", "How will you get there?"]],
    ["Amy 在第 (4) 处最可能说哪句话？", "We'll go to see the pandas.", "Chengdu 与 black and white animals 两条线索共同指向熊猫。", ["We'll read about koalas.", "We'll take pictures of kangaroos."]],
  ] },
  { topic: "完形填空 · 小牙医进课堂", context: "At school last week, a dentist came to our class. He (1) a big model of a mouth with him. “How often do you brush your teeth?” he asked. “Twice a day!” we (2). He smiled. “That's a good (3). But don't eat too (4) sweets.” Then he let us (5) with the model. I want to be a dentist too, so I listened very (6).", items: [
    ["牙医故事 (1) 选词。", "brought", "上周发生的事，bring 的过去式是 brought。", ["bring", "brings", "bringing"]],
    ["牙医故事 (2) 选词。", "answered", "医生刚提出问题，Twice a day! 是同学们作出的回答。", ["slept", "cooked", "painted"]],
    ["牙医故事 (3) 选词。", "habit", "每天刷两次牙是好习惯，a 后用可数名词单数。", ["habits", "traffic", "dreams"]],
    ["牙医故事 (4) 选词。", "many", "sweets 是可数名词复数，太多糖果用 too many sweets。", ["much", "little", "a few"]],
    ["牙医故事 (5) 选词。", "practise", "let sb do sth 表示让某人做某事，中间不用 to。", ["to practise", "practising", "practised"]],
    ["牙医故事 (6) 选词。", "carefully", "未来也想当牙医，因此专心听。修饰 listened 用副词。", ["careful", "care", "careless"]],
  ] },
  { topic: "阅读任务 · 四张梦想卡", context: "Our class will invite two parents to talk about their jobs. Read the four dream cards.\nMei: I like painting animals. I hope to draw pictures for storybooks.\nLuke: I'm good at writing. I want children to laugh when they read my funny stories.\nFeng: My dream is to play for our country in the World Cup. I practise with my team every morning.\nNora: I want to study the Moon. One day I hope to travel in a spaceship.\nOn Friday an artist and a writer will visit us.", items: [
    ["Whose card mentions daily practice with a team?", "Feng's.", "Feng 提到 with my team every morning，说明每天和队友一起训练。", ["Luke's.", "Nora's."]],
    ["Who wants to make young readers laugh?", "Luke.", "Luke 想写有趣的故事，让孩子们读了发笑。", ["Feng.", "Mei."]],
    ["Which job would be closest to Nora's dream?", "An astronaut.", "研究月球、乘坐宇宙飞船这两条线索都与宇航员相关。", ["A football player.", "A dancer."]],
    ["Which two children could work together to make a picture book?", "Mei and Luke.", "Mei 想画插图，Luke 想写故事，两项技能可以合作完成绘本。", ["Luke and Feng.", "Feng and Nora."]],
    ["On Friday the class will meet someone who plays in the World Cup.", "False", "周五的两位来宾是画家和作家。参加世界杯是 Feng 的梦想。", ["True"]],
  ] },
  { topic: "阅读理解 · 改变计划的雨", context: "Last autumn, Class Six had a nice party in the playground. This year the children wanted to do something different for Children's Day. They planned a food market in the school garden. Each group would sell one kind of food. With the money, they wanted to buy books for the reading room.\nOn the morning of the market, it began to rain. The teachers were ready to move the market to the hall. But the hall was full of chairs for a music show. “What about our classrooms?” asked Bo. “We can put a sign on each door and give our visitors a map.”\nEveryone liked his idea. That afternoon, Bo stood by the stairs and gave out maps. He also told little children to walk slowly on the wet floor. The next week, he opened a new book in the reading room. On the first page he saw a photo of the whole class holding a big map.", items: [
    ["Where did Class Six have a party last autumn?", "In the playground.", "第一句说的是去年的活动，花园是今年原计划的地点。", ["In the school garden.", "In the hall."]],
    ["Why did the children want to sell food?", "To get money for books.", "第一段最后一句解释了筹款用途，要给阅览室买书。", ["To pay for a music show.", "To buy new chairs."]],
    ["Why couldn't the class use the hall?", "There were too many chairs in it.", "雨天的备选地点是大厅，但里面已经摆满了为音乐表演准备的椅子。", ["The floor was too hot.", "It had no doors."]],
    ["What did the visitors use to find the different groups?", "Maps and signs.", "Bo 建议每间教室门上贴标志，再给来宾发地图。", ["Photos of food.", "New books."]],
    ["What did Bo do to help keep younger children safe?", "He told them to walk slowly.", "地面被雨水打湿，Bo 提醒年龄小的孩子慢慢走。", ["He asked them to run upstairs.", "He told them to wait in the garden."]],
    ["Which is the best title for this story?", "A Rainy Day and a Clever Plan", "故事重点是下雨后同学们怎样想办法把义卖办成。音乐会和阅览室只是背景。", ["How to Draw a Chair", "A Music Lesson in the Library"]],
  ] },
  { topic: "改写句子 · 保持指定含义", items: [
    ["I can walk to school.（换一种说法，填一词）I can go to school on ___.", "foot", "步行的固定说法是 on foot，foot 用单数。"],
    ["You must not run by the pool.（改为祈使句，填缩写）___ run by the pool.", "Don't", "否定祈使句用 Don't 加动词原形，句首字母大写。"],
    ["Here are some pears.（改成单数句，一空一词）Here ___ a pear.", "is", "名词变成单数 a pear，要把 are 改成 is。"],
    ["Mia will stay with her grandparents for two weeks.（对 for two weeks 提问，写完整问句）", "How long will Mia stay with her grandparents?", "问一段时间用 How long，will 移到 Mia 前。", "open"],
    ["Leo made a model plane last night.（改为一般疑问句并作否定回答）", "Did Leo make a model plane last night? No, he didn't.", "一般过去时借助 Did 提问，made 还原成 make，答句用 he 代替 Leo。", "open"],
  ] },
  { topic: "根据提示完成翻译", items: [
    ["请把玩具摆放整齐。Please put your toys in ___.（填一词）", "order", "put ... in order 表示把物品整理好。"],
    ["你能帮我查明火车几点到吗？Can you help me find ___ when the train will arrive?（填一词）", "out", "find out 在这里表示查明具体信息。"],
    ["用英语表达这句话。明年暑假，我打算和家人一起环游中国。", "I'm going to travel around China with my family next summer holiday.", "旅行计划可用 be going to 或 will，travel around China 表示环游中国，next 引导时间短语前不加介词。", "open"],
  ] },
  { topic: "书面表达 · 我给未来的自己", items: [
    ["以 My Dream 为题写至少六句英语。介绍你想从事的职业、理由、一个已经养成的好习惯、暑假要做的两件事，以及将来想怎样帮助别人。", "My Dream\nI want to be a doctor. I like science and I want to help sick people. I read a science book every evening. This summer I will visit a science museum. I will also ask my aunt about her work in a hospital. One day I hope to help children stay healthy.", "用 want to be 引出职业，再写原因。习惯用一般现在时，暑假计划可用 will 或 be going to。检查是否写了两件具体的事，标题不计入句数。", "open"],
  ] },
];

export default [paperA, paperB] satisfies Group[][];
