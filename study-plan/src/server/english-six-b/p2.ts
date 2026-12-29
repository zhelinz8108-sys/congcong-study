import type { Lesson } from "./types";

export default {
  title: "A travel book",
  subtitle: "制作旅行手册",
  words: [
    ["favourite", "最喜欢的", "英式拼写保留 u。"],
    ["city", "城市", "复数 cities。"],
    ["information", "信息，资料", "不可数名词，可说 some information。"],
    ["weather", "天气", "通常作不可数名词。"],
    ["place", "地方，地点", "interesting places"],
    ["food", "食物", "local food 表示当地美食。"],
    ["usually", "通常", "描述常见天气时可用在 be 动词后。"],
    ["choose", "选择", "choose a city"],
    ["stick", "粘贴", "stick a photo on the page"],
    ["visitor", "游客", "复数 visitors"],
  ],
  phrases: [
    ["choose a city", "选择一个城市"], ["find information about London", "查找关于伦敦的资料"],
    ["my favourite city", "我最喜欢的城市"], ["work in pairs", "两人一组合作"],
    ["ask and answer questions", "提问和回答问题"], ["in spring", "在春天"],
    ["interesting places", "有趣的地方"], ["try local food", "品尝当地美食"],
    ["take a boat trip", "乘船游览"], ["stick a photo on the page", "在页面上贴一张照片"],
    ["make a class travel book", "制作班级旅行手册"], ["tell the class about the city", "向全班介绍这座城市"],
  ],
  sections: [
    { title: "选城市 · 收集三类信息", rows: [
      ["先选一个地方", "可以从北京、台北、上海、香港、伦敦中挑选，也可以介绍家乡。写出英文地名，专有名词注意大写。", "My favourite city is Suzhou. It is in Jiangsu, China."],
      ["Weather", "说清季节，再用形容词描述常见天气。在气候描述里适当加 usually、often 或 sometimes。", "It is usually warm in spring. It sometimes rains."],
      ["Interesting places", "选一处有代表性的景点，并告诉同伴能在那里做什么。查资料时核对景点和城市是否配对。", "You can see beautiful gardens in Suzhou. You can take a boat trip on the canals too."],
      ["Food", "介绍一两样当地美食。食品名是复数时检查词尾。", "You can try sweet cakes and local noodles."],
      ["资料来源", "从书、地图、城市介绍或家人的旅行记录中找信息。合上资料，用自己的话说一遍，再写成句子。", "I found some information about Suzhou in a travel book."],
    ] },
    { title: "同伴互访 · 让回答切题", rows: [
      ["问天气", "How’s the weather? 与 What’s the weather like? 意思相近。第一种问法末尾不加 like。", "What’s the weather like in Harbin in winter? It’s very cold."],
      ["问景点", "用 What interesting places 加 will 提问。答句用 You’ll see 加景点名。", "What interesting places will we see in London? You’ll see Tower Bridge and the London Eye."],
      ["问食物", "food 问吃什么，不能用交通方式或天气回答。", "What food will we try in Beijing? You’ll try roast duck."],
      ["追问交通", "用 How 询问怎样到某处，by 加交通工具，步行说 on foot。", "How will we get there? We’ll go by underground."],
      ["分清事实和计划", "一般现在时介绍城市位置和天气，will 加原形介绍未来行程。be going to 也可表达已经安排好的计划。", "Shanghai is in China. We will visit the Bund. We are going to take photos there."],
    ] },
    { title: "制作手册 · 从关键词到一页短文", rows: [
      ["准备书页", "用课本第 101 页或一张纸。写英文城市名，配照片或简笔画，再写天气、景点、美食三个关键词。", "Nanjing. Warm in spring. Xuanwu Lake. Salted duck."],
      ["开头定位", "介绍城市以及推荐旅行的季节。", "Nanjing is my favourite city. It is in Jiangsu, China. It is usually warm in spring."],
      ["行程展开", "把景点、活动与当地美食连起来。用 First、Then 或 After that 说明顺序。", "First, you’ll visit Xuanwu Lake. You can walk by the lake and take photos. Then you’ll try some salted duck."],
      ["合订与展示", "同伴交换书页，核对地名拼写、三类信息和时态。把全班书页按地名排序合订，展示时邀请同学提问。", "Welcome to Nanjing! What would you like to see first?"],
    ] },
    { title: "跨单元复习 · 四个问题检查手册", rows: [
      ["Unit 5", "计划的时间和地点明确吗？用 be going to 说出第一项安排。", "We are going to meet at the station at nine."],
      ["Unit 6", "景点能在所选城市或附近找到吗？了解城市与国家的区别。", "London is a city in the UK."],
      ["Unit 7", "能用 will 询问行程和停留时间吗？回答时注意 for 后接时长。", "How long will we stay in Shanghai? For three days."],
      ["Unit 8", "若梦想成为旅行家，你最想做什么？用 want to be 和 want to 加动作表达。", "I want to be a traveller. I want to write about different cities."],
    ] },
  ],
  practice: [
    { topic: "搜集资料 · 分类与配对", items: [
      ["Which note belongs under Weather?", "Cool and windy in autumn.", "cool 和 windy 是描述天气的形容词，autumn 指季节。", ["A boat trip on the lake.", "Rice and fish."]],
      ["Which note belongs under Food?", "Roast duck.", "roast duck 是烤鸭，一种食物。", ["A long bridge.", "Warm and sunny.", "By train."]],
      ["You want a photo of Tower Bridge. Which city page should you open?", "London", "Tower Bridge 是伦敦塔桥，属于伦敦这一页的景点。", ["Shanghai", "Beijing", "Taipei"]],
      ["Which place can you put on a page about Hong Kong?", "Ocean Park", "香港海洋公园与香港对应。London Eye 在伦敦，the Bund 在上海。", ["The London Eye", "The Bund"]],
    ] },
    { topic: "结对问答 · 选择合适的表达", items: [
      ["___ is the weather like in Nanjing in summer? — It’s usually hot.", "What", "描述天气的问句里有 like，应用 What is the weather like ...? 句型。", ["How", "Where", "Who"]],
      ["What interesting places will we see in Shanghai? — ___.", "You’ll see the Bund", "问的是景点，应回答上海的外滩。", ["You’ll eat some dumplings", "It’s often hot in summer", "By underground"]],
      ["Which question matches “We’ll try some local noodles”?", "What food will you try?", "noodles 属于食物，只有询问 food 才切题。", ["How will you go there?", "How long will you stay?", "What’s the weather like?"]],
      ["We’re going to ___ a class travel book next week.", "make", "be going to 后接动词原形，制作手册用 make。", ["making", "made", "makes"]],
    ] },
  ],
  test: [
    { topic: "读旅行手册 · 周末两座城市", context: "Our weekend guide\nSuzhou: Spring is usually warm. Walk in an old garden in the morning. Take a boat trip in the afternoon. Try a bowl of noodles for lunch.\nYangzhou: It is often cool in autumn. Start your day with tea and steamed buns. Walk around Slender West Lake after breakfast. In the afternoon, visit a museum.", items: [
      ["Which season does the Suzhou page describe?", "Spring.", "苏州段第一句提到 Spring。秋天是扬州段描述的季节。", ["Summer.", "Autumn.", "Winter."]],
      ["What can you do in Suzhou after lunch according to the guide?", "Take a boat trip.", "in the afternoon 对应午饭后的活动。游园安排在上午。", ["Visit the garden.", "Drink morning tea.", "Visit a museum."]],
      ["Which food goes with morning tea in the Yangzhou guide?", "Steamed buns.", "Start your day with tea and steamed buns 介绍的是早餐搭配。", ["Noodles.", "Fish.", "Roast duck."]],
      ["What is the first activity after breakfast in Yangzhou?", "A walk around Slender West Lake.", "抓住 after breakfast，下午才去博物馆。", ["A museum visit.", "A boat trip.", "A train ride."]],
      ["Which city guide mentions a museum? 填城市的英文名。", "Yangzhou", "两段中只有扬州部分写了 visit a museum。"],
      ["Complete the food note with one word from the guide. Suzhou lunch — a bowl of ___.", "noodles", "先看城市和餐次，再定位 a bowl of noodles，保留复数。"],
    ] },
    { topic: "手册校对 · 用括号内单词的适当形式填空", items: [
      ["These two ___ (city) are both in Jiangsu.", "cities", "city 以辅音字母加 y 结尾，复数把 y 变 i 加 es。"],
      ["Here ___ (be) some information about Beijing.", "is", "information 是不可数名词，前面有 some 仍用 is。"],
      ["It is often ___ (rain) in spring here. 填形容词。", "rainy", "be 动词后用形容词 rainy。若用动词，应写 It often rains。"],
      ["Our visitors will ___ (try) local food on Sunday.", "try", "will 后接动词原形，try 在这里是品尝。"],
    ] },
  ],
  advanced: [
    { topic: "编辑与展示 · 完成你的旅行书页", items: [
      ["改正两处错误。How is the weather like in Beijing? It often rain in summer.", "What is the weather like in Beijing? It often rains in summer.", "第一句也可去掉 like，写 How is the weather in Beijing? 第二句主语是 It，rain 加 s。", "open"],
      ["对 for four days 提问。We will stay in Taipei for four days. 用 you 询问对方。", "How long will you stay in Taipei?", "询问停留时间用 How long。will 移到主语前，主语换成 you。", "open"],
      ["给手册补一段两人对话，分别询问上海的天气和景点，并各作一次回答。", "How’s the weather in Shanghai in summer? It’s usually hot. What interesting places will we see? You’ll see the Bund and Yu Garden.", "共两问两答。天气用一般现在时，行程可用 will。景点须与上海相符。", "open"],
      ["给最喜欢的城市写一页英文旅行手册。至少五句话，写出位置、季节和天气、景点、活动、美食。", "My favourite city is Yangzhou. It is in Jiangsu, China. It is often cool in autumn. You’ll see Slender West Lake. You can walk by the lake and take photos. You can also try Yangzhou fried rice.", "先写位置和天气，再安排活动及饮食。核对城市和景点首字母大写，检查 will 和 can 后是否为原形。", "open"],
    ] },
  ],
} satisfies Lesson;
