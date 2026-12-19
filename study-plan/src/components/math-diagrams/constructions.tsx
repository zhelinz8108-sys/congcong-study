import type { ReactNode } from "react";
import { blue, circle, dot, gold, horizontal, label, mist, paper, path, peach, picture, polar, repeat, rust, sea, sector } from "./marks";
import { dial } from "./round";

// Compound figures are keyed to their stated construction. No coordinates
// are inferred from blanks, answer choices, saved work or grading feedback.
const scene = (title: string, content: ReactNode) => picture("construction",title,content);
const disks = (coords: [number,number,number][], fill = paper) =>
  repeat(coords.length,i=>circle(...coords[i],fill));
const options = (names: string, content: ReactNode) => picture("comparison","图形对照",<>
  {content}{repeat(4,i=>label(54+i*84,134,names[i]))}
</>,"按题中顺序示意 · 不按大小排序",165);

export function construction(id?: string) {
  switch (id) {
    case "MX-0-210":
      return scene("甲、乙两张纸的等分",<>
        {repeat(6,i=>path(`M45 ${45+i*20}h98v20H45Z`,blue,mist))}
        {repeat(8,i=>path(`M215 ${25+i*20}h98v20H215Z`,rust,peach))}
        {label(94,25,"甲")}{label(264,199,"乙")}</>);
    case "MX-0-211":
      return scene("全长平均分成七份",<>
        {path("M40 100H320")}{repeat(8,i=>path(`M${40+i*40} 95v10`))}
        {dot(160,100)}{dot(240,100)}{label(160,79,"A")}{label(240,79,"B")}{horizontal(160,240,134,"18厘米")}</>);
    case "MX-0-262":
      return scene("D 是 AC 的中点",<>
        {path("M44 100H316")}{repeat(4,i=>{const x=[44,180,236,316][i];return <>{dot(x,100)}{label(x,80,"ADBC"[i])}</>})}
        {horizontal(44,236,129,"3/5米")}{horizontal(236,316,129,"1/4米")}</>);
    case "MX-0-279":
      return scene("同样一格代表的面积不同",<>
        {path("M46 37h108v108H46ZM206 37h108v108H206Z",blue,mist)}
        {path("M46 37h72v108H46ZM82 37v108",blue,sea)}
        {label(100,171,"甲 · 3/4平方米")}{label(260,171,"乙 · 1/2平方米")}</>);
    case "MX-3-217":
      return scene("先留通道，其余三等分",<>
        {repeat(3,i=>path(`M50 ${34+i*46}h215v46H50Z`,blue,mist))}
        {path("M265 34h45v138h-45Z",rust,peach)}{label(288,103,"通道")}</>);
    case "MX-4-247":
      return scene("甲乙图形的重叠部分",<>
        {path("M36 45h160v120H36Z",blue,mist)}
        {path("M164 45h128v120H164Z",rust,peach)}
        {path("M164 45h32v120H164Z",blue,sea)}
        {label(100,105,"甲")}{label(244,105,"乙")}</>);
    case "MX-4-218":
      return scene("沿虚线依次剪下正方形",<>{path("M40 44h280v112H40Z",blue,mist)}
        {path("M152 44V156M264 44V156",rust,"none","5 5")}{label(95,100,"①")}{label(208,100,"②")}</>);
    case "G6E-CH04-Q042":
      return scene("两人从两侧走向奶奶家",<>
        {path("M34 110h292",gold,"none","4 4")}{path("M34 110H154l-8 -6m8 6 -8 6")}
        {path("M326 110H224l8 -6m-8 6 8 6",rust)}
        {dot(195,110)}{label(52,80,"哥哥家")}{label(195,80,"奶奶家")}{label(307,80,"弟弟家")}</>);
    case "G6-T13-Q011":
    case "G6-T13-Q013":
      return scene("变化前后的图形对照",<>
        {path("M45 77h85v56H45Z",blue,sea)}{path("M175 55h136v90H175Z",rust,peach)}
        {label(88,169,"原图")}{label(243,169,"变化后")}</>);
    case "SYNC-CH05-P173-0005":
      return scene("比较已给图形的对称性",<>{path("M38 51h108v108H38ZM192 69h136v72H192Z",blue,mist)}{label(92,180,"正方形")}{label(260,180,"长方形")}</>);
    case "MX-5-216":
      return scene("标牌的正面与背面",<>
        {circle(94,94,72)}{circle(266,94,72)}{sector(94,94,72,-90,216)}{sector(266,94,72,-90,288)}
        {label(94,183,"正面 3/5")}{label(266,183,"背面 4/5")}</>);
    case "MX-5-219":
      return scene("内圆与待定角度的扇环",<>
        {circle(180,105,84)}{sector(180,105,84,-90,63,"#ed967e")}{circle(180,105,42,"#ed967e",rust)}
        {label(211,53,"?")}{dot(180,105)}</>);
    case "MX-5-231":
    case "MX-5-259":
      return scene("各扇形的相对位置示意",<>{circle(180,105,84)}{sector(180,105,84,-90,90,sea,blue)}
        {sector(180,105,84,0,157,peach,rust)}{dot(180,105)}</>);
    case "MX-5-277":
      return scene("空心点表示取走的花盆",<>{circle(180,105,79)}
        {repeat(20,i=>{const [x,y]=polar(180,105,79,-117+i*18);return circle(x,y,5,i<4?paper:rust,rust)})}</>);
    case "MX-6-237":
      return scene("图上路段 · 按原路返回 B",<>
        {path("M40 95H320M139 88l8 7 -8 7M278 88l8 7 -8 7")}
        {path("M320 119H240l8 -6m-8 6 8 6",rust)}
        {dot(40,95)}{dot(240,95)}{dot(320,95)}
        {label(40,72,"A")}{label(240,72,"B")}{label(320,72,"C")}
        {horizontal(40,240,149,"5厘米")}{horizontal(240,320,149,"2厘米")}</>);
    case "MX-6-254":
      return scene("横向变长，总面积保持不变",<>
        {path("M28 56h112v96H28Z",blue,sea)}{path("M188 65.6h140v76.8H188Z",rust,peach)}
        {horizontal(188,328,166,"横向 1.25 倍")}{label(340,104,"?")}</>);

    case "SYNC-CH05-P173-0001":
      return scene("固定一端 · 旋转示意",<>{path("M169 103H268M169 103L218 17",blue)}{path("M268 103A99 99 0 0 0 218 17",rust,"none","5 4")}{dot(169,103)}{label(130,103,"固定点")}</>);
    case "G6E-CH05-Q001":
      return scene("直径为底，顶点在圆周上",<>{circle(180,105,83)}{path("M97 105L222 33.4L263 105Z",rust,peach)}{dot(180,105)}{label(180,126,"6 cm")}</>);
    case "M6A_CH05_Q003":
      return options("ABCD",<>{path("M23 39h62v62H23ZM104 99l34 -59 34 59ZM270 48h72v44h-72Z",blue,mist)}{circle(222,70,34)}</>);
    case "M6A_CH05_Q023":
      return scene("圆内的线段",<>{circle(180,105,83)}{path("M97 105H263M113.75 55H246.25M180 105V188",rust)}{dot(180,105)}{label(164,125,"O")}</>);
    case "M6A_CH05_Q031":
      return scene("四个小圆与一条直径",<>{circle(180,105,72,paper)}{disks([[108,105,18],[252,105,18],[180,177,18]])}{circle(180,33,18,rust)}{path("M129.09 155.91L230.91 54.09")}</>);
    case "M6A_CH05_Q034":
    case "M6A_CH05_Q057": {
      const pq = id.endsWith("057");
      const x = pq ? 163 : 205.5;
      return scene("内圆移动后的相对位置",<>{circle(180,105,85,peach)}{circle(x,105,51,paper)}
        {path("M95 105H265",gold,"none","4 5")}{dot(180,105)}{dot(x,105,blue)}
        {pq ? <>{label(77,105,"P")}{label(283,105,"Q")}{horizontal(95,x,82,"4厘米")}</> : label(193,82,"1.5厘米")}</>);
    }
    case "M6A_CH05_Q047":
      return options("PQRS",<>{disks([[54,70,33],[138,70,33],[222,70,33]],mist)}{path("M274 38h64v64h-64Z",blue,mist)}{path("M21 70H87M222 70h33",rust)}{dot(222,70)}</>);
    case "M6A_CH05_Q064":
      return options("ABCD",<>{circle(54,70,34)}{circle(54,70,18,paper)}{path("M102 48h72v44h-72Z",blue,mist)}{sector(222,87,36,180,180,mist,blue)}{circle(306,70,34)}</>);
    case "M6A_CH05_Q087":
      return options("PQRS",<>{circle(54,70,34)}{sector(138,87,34,180,180,mist,blue)}{sector(205,87,34,-90,90,mist,blue)}{path("M272 36h68v68h-68Z",blue,mist)}</>);
    case "MX-5-201":
      return scene("两种挖孔方案",<>{disks([[95,93,72],[265,93,72]],sea)}{circle(95,93,24,paper)}
        {disks([[242,70,12],[288,70,12],[242,116,12],[288,116,12]])}{label(95,184,"甲")}{label(265,184,"乙")}</>);
    case "MX-5-202":
      return scene("两条互相垂直的直径",<>{circle(180,105,85,paper)}{path("M180 20V190")}{path("M95 105H265","#d22018")}</>);
    case "MX-5-203":
      return scene("上边外接，下边内剪",<>{path("M124 78a56 56 0 0 1 112 0v112a56 56 0 0 0 -112 0Z",blue,sea)}{path("M124 78H236M124 190H236",rust,"none","5 5")}</>);
    case "MX-5-204":
      return scene("已知圆心与纸边的距离",<>{path("M60 16h240v160H60Z",blue,mist)}
        {path("M60 76h60V176",rust,"none","5 4")}{dot(120,76)}{label(90,58,"3厘米")}{label(146,126,"5厘米")}{horizontal(60,300,193,"12厘米")}{label(328,96,"8厘米")}</>);
    case "MX-5-206":
      return scene("四个圆心在正方形顶点上",<>{disks([[134,59,46],[226,59,46],[134,151,46],[226,151,46]],mist)}{path("M134 59h92v92h-92Z",rust,"none","5 4")}</>);
    case "MX-5-207":
      return scene("直杆绕端点转过 90°",<>{sector(107,172,150,-90,90,mist,blue)}{path("M107 59.5a112.5 112.5 0 0 1 112.5 112.5",rust,"none","4 4")}{dot(107,172)}{dot(219.5,172)}{horizontal(107,257,192,"8厘米")}</>);
    case "MX-5-212":
      return scene("以两个相对顶点为圆心",<>{path("M100 25h160v160H100Z")}
        {path("M100 25A160 160 0 0 1 260 185A160 160 0 0 1 100 25",rust,peach)}{dot(100,185)}{dot(260,25)}</>);
    case "MX-5-213":
      return scene("纸片内部的两条切缝",<>{circle(180,105,88)}{path("M146 78h48M160 135h80",rust)}{label(170,61,"3厘米")}{label(200,118,"5厘米")}</>);
    case "MX-5-215": case "MX-5-236": case "MX-5-238":
      return scene("圆周上的十二个等分点",dial(12,true));
    case "MX-5-217":
      return scene("A、O、B 在同一直线上",<>{circle(180,98,80)}{path("M61 98H299",gold,"none","4 4")}
        {dot(100,98)}{dot(180,98)}{dot(233.33,98)}{label(88,79,"A")}{label(180,79,"O")}{label(233,79,"B")}{horizontal(100,233.33,126,"10厘米")}</>);
    case "MX-5-222": case "MX-5-295": {
      const n = id.endsWith("222")?3:10;
      return scene("同心扇形印章 · 依次顺时针旋转",<>
        {repeat(n,i=><g opacity={.52}>{sector(180,105,85,-90+i*(n===3?60:36),n===3?90:60,i%2?peach:sea,i%2?rust:blue)}</g>)}{dot(180,105)}</>);
    }
    case "MX-5-223":
      return scene("三圆依次外切",<>{disks([[60,105,24],[132,105,48],[252,105,72]],mist)}{path("M60 105H252",gold,"none","4 5")}
        {label(60,105,"甲")}{label(132,105,"乙")}{label(252,105,"丙")}</>);
    case "MX-5-225":
      return scene("圆与长方形部分重叠",<>{circle(124,100,79,sea)}<g opacity=".7">{path("M133 51h178v112H133Z",rust,peach)}</g></>);
    case "MX-5-229":
      return scene("甲圆过四个顶点，乙圆以长边为直径",<>
        {circle(180,87,78)}{path("M117.6 40.2h124.8v93.6H117.6ZM117.6 40.2l124.8 93.6",gold)}
        {circle(180,133.8,62.4,"none",rust)}{label(83,74,"甲",blue)}{label(259,162,"乙",rust)}</>);
    case "MX-5-239":
      return scene("折后纸片与半圆缺口",<>{path("M108 172V28a144 144 0 0 1 144 144h-48a24 24 0 0 0 -48 0Z",blue,sea)}
        {path("M156 172h48",rust,"none","4 3")}{dot(108,172)}{dot(180,172)}{horizontal(108,180,193,"3厘米")}</>);
    case "MX-5-240":
      return scene("从最低点顺时针转过 60°",<>{circle(180,101,80)}{sector(180,101,80,90,60)}{dot(110.72,141)}{dot(180,181)}{label(81,142,"起始")}{label(225,181,"最低点")}</>);
    case "MX-5-241":
      return scene("贴着大圆内侧和外侧的两种位置",<>{circle(170,105,80)}{circle(114,105,24,peach,rust)}{circle(274,105,24,peach,rust)}{dot(170,105)}{dot(114,105)}{dot(274,105)}</>);
    case "MX-5-242":
      return scene("以正方形的一边为直径",<>{path("M118 18h124v124H118Z",blue,sea)}{circle(180,142,62,"none",rust)}{dot(180,142)}</>);
    case "MX-5-246":
      return scene("两个大小不同的圆孔",<>{circle(180,105,88,sea)}{disks([[142,87,29],[213,147,14]])}</>);
    case "MX-5-249":
      return scene("两圆圆心相距 3 厘米",<>{circle(199,105,84,mist)}{circle(157,105,56,"none",rust)}{dot(199,105)}{dot(157,105)}
        {path("M157 105H199",gold)}{label(178,85,"3厘米")}</>);
    case "MX-5-254":
      return scene("扇环 · 两条弧与两条直边",<>{path("M38.2 151.4A150 150 0 0 1 321.8 151.4L227.3 183.7A50 50 0 0 0 132.7 183.7Z",blue,sea)}
        {label(180,79,"外弧 18.84厘米")}{label(180,133,"内弧 6.28厘米")}</>);
    case "MX-5-255":
      return scene("甲乙重合，丙与甲部分重叠",<>{circle(132,103,76,sea)}{circle(228,103,76,"none",rust)}{label(103,103,"甲、乙")}{label(252,103,"丙")}</>);
    case "MX-5-258":
      return scene("挖孔示意 · 孔数未定",<>{path("M50 27h260v156H50Z",blue,sea)}{disks([[86,65,13],[129,101,13],[238,94,13]])}{label(183,96,"…")}</>);
    case "MX-5-260":
      return scene("纸边与半径为 3 厘米的圆",<>{path("M63 21h234v156H63Z",blue,mist)}{circle(119,98,39,paper,rust)}{dot(119,98)}{path("M119 98h39",rust)}{horizontal(63,297,193,"18厘米")}{label(326,99,"12厘米")}</>);
    case "MX-5-262":
      return scene("两条半径与端点连线",<>{sector(113,174,142,-90,90)}{path("M113 32V174H255ZM113 161h13v13",blue,mist)}</>);
    case "MX-5-269":
      return scene("正方形中心开孔，一个顶点涂黑",<>{path("M100 25h160v160H100Z",blue,sea)}{circle(180,105,38,paper)}{circle(100,25,6,"#222","#222")}</>);
    case "MX-5-270":
      return scene("两个半圆共用一段直径",<>{sector(180,125,108,180,180,mist,blue)}{sector(180,125,64.8,0,180)}{path("M115.2 125h129.6",gold,"none","5 4")}</>);
    case "MX-5-273":
      return scene("沿扇环边缘剪去外层",<>{path("M180 63v-42a84 84 0 1 0 84 84h-42a42 42 0 0 0 -42 -42Z",blue,sea)}
        {path("M180 21a84 84 0 0 1 84 84",rust,"none","5 5")}{dot(180,105)}</>);
    case "MX-5-274":
      return scene("弦 AB 与圆心的距离",<>{circle(180,102,85)}{path("M112 153H248M180 102v51m0 -10h10v10",rust)}
        {dot(180,102)}{label(99,151,"A")}{label(261,151,"B")}{label(151,124,"3厘米")}{label(180,169,"8厘米")}</>);
    case "MX-5-276":
      return scene("两个小圆外切，且都与大圆内切",<>
        {circle(180,105,90,sea)}{disks([[144,105,54],[234,105,36]])}{path("M90 105H270",gold,"none","4 4")}{dot(144,105)}{dot(234,105)}{dot(180,105)}</>);
    case "MX-5-278":
      return scene("过圆心作平行于边的直线",<>{path("M100 25h160v160H100Z",blue,sea)}{circle(180,105,80,paper)}{path("M100 105h160",rust)}{dot(180,105)}</>);
    case "MX-5-279":
      return scene("沿虚线对折",<>{sector(180,164,137,180,180,mist,blue)}{path("M180 27V164",rust,"none","6 4")}{dot(180,164)}</>);
    case "MX-5-282":
      return scene("两种裁剪方案",<>{path("M25 23h140v140H25ZM195 23h140v140H195Z",blue,sea)}
        {disks([[95,93,70],[230,58,35],[300,58,35],[230,128,35],[300,128,35]])}{label(95,185,"甲")}{label(265,185,"乙")}</>);
    case "MX-5-284":
      return scene("圆周八等分与两条直径",<>{dial(8,true)}{path("M180 27V183M235.15 49.85L124.85 160.15",rust)}</>);
    case "MX-5-288":
      return scene("圆片从左向右平移",<>{path("M100 40H260a60 60 0 0 1 0 120H100a60 60 0 0 1 0 -120Z",blue,sea)}
        {circle(100,100,60,"none")}{circle(260,100,60,"none",rust)}{path("M100 100H260m-9 -6 9 6 -9 6",rust)}{horizontal(100,260,185,"8厘米")}</>);
    case "MX-5-289":
      return scene("三个圆心组成等腰三角形",<>{disks([[102,154,26],[180,50,26],[258,154,26]],mist)}{path("M102 154L180 50L258 154Z",gold,"none","5 4")}{label(181,172,"12厘米")}{label(106,96,"10厘米")}{label(254,96,"10厘米")}</>);
    case "MX-5-290":
      return scene("三个顶点处的扇形",<>{path("M48 179H308V28.9Z",blue,mist)}{sector(48,179,84,-30,30)}{sector(308,179,42,180,90)}{sector(308,28.9,42,90,60)}</>);
    case "MX-5-293":
      return scene("圆心沿固定圆周移动",<>{circle(140,105,56,paper)}{circle(196,105,84,"none",rust)}{dot(140,105,blue)}{dot(196,105)}{path("M140 105H196",gold,"none","4 4")}</>);
    case "MX-5-296": return scene("转盘十二等分",dial(12,false,-90,true));
    case "MX-5-298": return scene("十六个扇形 · 依次编号",dial(16,true,-90,true));
    case "MX-5-299":
      return scene("圆形标牌中心开正方形孔",<>{circle(180,105,84,sea)}{path("M166 91h28v28h-28Z",rust,paper)}</>);
    case "MX-5-300":
      return scene("从 A 顺时针依次经过 B、C",<>{circle(180,105,80)}{repeat(3,i=>{
        const a = [-90,-30,60][i], [x,y] = polar(180,105,80,a);
        return <>{path(`M180 105L${x} ${y}`,gold)}{dot(x,y)}{label(x+(i?14:0),y+(i?0:-13),"ABC"[i])}</>;
      })}{label(205,61,"60°")}{label(223,117,"90°")}</>);
  }
}
