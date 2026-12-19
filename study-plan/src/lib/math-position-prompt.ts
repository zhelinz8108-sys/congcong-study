import { compass, examPositionGrid, grid, ray, seats, strip, walk, type PositionDiagram, type Ray } from "./position-diagrams";

// Read only the question. Choices, submissions, solutions and grading keys must
// never determine the picture. Preserve a gap for unknown measures.
export function promptText(stem: string) {
  return stem.replace(/<mfrac\b[^>]*>[\s\S]*?<\/mfrac>/gi, "□")
    .replace(/<[^>]*>/g, "").replace(/&(?:nbsp|thinsp|#160);/gi, " ")
    .replace(/&(?:deg|#176|#xb0);/gi, "°").normalize("NFKC").replace(/\s+/g, "");
}

const headings: Record<string, number> = { 北: 0, 东北: 45, 东: 90, 东南: 135, 南: 180, 西南: 225, 西: 270, 西北: 315 };
const lengths: Record<string, number> = { 千米: 1000, 公里: 1000, km: 1000, 米: 1, m: 1, 分米: .1, 厘米: .01, cm: .01, 毫米: .001 };
const landmark = /(?:小[明红华军芳丽强刚亮宇林美安]家|图书馆|体育馆|少年宫|博物馆|科技馆|体育场|游泳馆|电影院|停车场|动物园|游乐场|火车站|邮局|商场|车站|商店|广场|车库|码头|港口|灯塔|学校|医院|超市|书店|公园|银行|[A-Z甲乙丙丁](?:地|点|站|城|村)?)/g;
type Leg = { vector: Ray; distance?: number; unit?: string; text: string; start?: string; end?: string };

function readLegs(text: string) {
  const legs: Leg[] = [];
  // A blank angle can't identify a ray. A cardinal direction must be
  // qualified (e.g. 正东、向北、南面) so place names are never bearings.
  const matches = [...text.matchAll(/([南北]偏[东西]|[东西]偏[南北])(?:方向)?(?:为|是)?(\d{1,2}(?:\.\d+)?)(?:°|度)|(?:向|往|朝|沿|正|的)(?:正)?(东北|东南|西北|西南|[东西南北])(?!偏|京|海|方偏)|(?:^|[，,。;])((?:东|西)[南北]|[东西南北])(?=方向|面|方|边)/g)];
  for (const [index, match] of matches.entries()) {
    const [full, direction, angle, straight, side] = match;
    if (+angle > 90) continue;
    const vector = direction ? ray("", direction as Parameters<typeof ray>[1], +angle) : { heading: headings[straight ?? side], label: "" };
    const before = text.slice(index ? matches[index - 1].index! + matches[index - 1][0].length : 0, match.index);
    const after = text.slice(match.index! + full.length, matches[index + 1]?.index).split(/[。?？;]|求|那么|则|反过来|返回|原路|再向|再往/)[0];
    const clause = before.split(/[,。?？;]|再从|然后从/).at(-1)!;
    const names = clause.match(landmark) ?? [];
    const relative = /在|位于|处于/.test(clause);
    const start = names.at(-1) ?? before.match(/从([^,。]{1,6})出发,?$/)?.[1].match(landmark)?.[0];
    const destination = after.match(/(?:到达|到|至|是|为|有)([^,。?]{1,5})/)?.[1].match(landmark)?.[0];
    const end = relative && names.length >= 2 ? names.at(-2) : destination;
    const distance = after.match(/(\d+(?:\.\d+)?)(千米|公里|厘米|分米|毫米|米|km|cm|m|格|步)(?!\/|每)/)
      ?? clause.match(/(?:相距|距|走|行)(\d+(?:\.\d+)?)(千米|公里|厘米|米|格|步)/);
    const unit = distance?.[2];
    const length = distance && unit ? Number(distance[1]) * (lengths[unit] ?? 1) : undefined;
    const label = direction ? direction + angle + "°" : straight ?? side;
    legs.push({ vector, start, end, unit, distance: length, text: label + (distance ? " " + distance[0] : "") });
  }
  return legs;
}

export function positionForPrompt(stem: string): PositionDiagram | undefined {
  const text = promptText(stem);
  const points = examPositionGrid(text);
  if (points) {
    if (/三角形/.test(text) && points.points.length === 3) points.join = "area";
    return points;
  }
  if (/正整数/.test(text) && /数对\([xy],[xy]\)/i.test(text)) return;
  if (/数对|坐标|第\d+列第\d+行|方格纸|格点/.test(text)) {
    const seat = text.match(/第(\d+)列第(\d+)行/);
    if (seat && +seat[1] <= 16 && +seat[2] <= 14 && !/从右|从后/.test(text)) {
      return seats(Math.max(7, +seat[1]+1), Math.max(6, +seat[2]+1), [[+seat[1], +seat[2]]]);
    }
    return grid(10, 8, [], { caption: "辅助方格 · 先看列，再看行" });
  }
  if (/偏[东西南北]|偏角|观测点|方位|[东西南北]面|[东西南北]方|[向往沿朝正][东西南北]|[东西南北]方向|方向.{0,12}距离|距离.{0,12}方向|方向和角度|方向与角度|方向.{0,6}(?:走|行|米)|行走路线|方向角|东南|东北|西南|西北|上北下南/.test(text)) {
    const legs = readLegs(text);
    const first = legs[0];
    if (!first) return compass("观测点", [], { caption: "方向参考图 · 以题中观测点为中心" });
    const caption = legs.map(leg => leg.text).join(" · ");
    const comparable = legs.every(leg => leg.distance && (leg.unit === first.unit || (leg.unit && first.unit && leg.unit in lengths && first.unit in lengths)));
    const sequential = legs.length > 1 && /然后|再[向往沿朝从走行转]|接着|依次|第二段|先.{1,35}再|转向|又[向往]|继续|改向/.test(text);
    if (sequential) {
      // A common schematic length preserves turns when a length is unknown.
      // Do not treat distances in mixed steps and metres as commensurate.
      return walk(first.start ?? "起点", legs.map((leg, i) =>
        [leg.end ?? (i + 1 === legs.length ? "终点" : "转点" + (i+1)), leg.vector.heading, comparable ? leg.distance! : 1]), comparable ? caption : caption + " · 仅示转向");
    }
    if (legs.length > 3 || legs.some(leg => leg.start && first.start && leg.start !== first.start)) {
      // Never draw successive displacements as rays from the same landmark.
      return compass("方向", [], { caption: "方向参考 · " + caption });
    }
    return compass(first.start ?? "观测点", legs.map((leg, i) => ({
      ...leg.vector, label: leg.end ?? (legs.length > 1 ? String(i + 1) : ""),
      length: comparable ? leg.distance! / Math.max(...legs.map(l => l.distance!)) : 1,
    })), { caption: caption + (legs.length > 1 && !comparable ? " · 仅示方向" : "") });
  }
  if (/方向|确定位置|面向|方位|偏角/.test(text) && !/顺时针|逆时针|旋转|圆|三角|长方|正方|数位|小数点|平移/.test(text)) {
    return compass("观测点", [], { caption: "方向参考图 · 以题中观测点为中心" });
  }
  if (/比例尺|图上距离|实际距离|地图上|两地.{0,8}(距离|相距)|相距|路线|方向和位置|确定位置|路程图|线路图|路径|直线距离/.test(text)
    && !/圆|扇形|三角形|长方形|正方形|面积|体积|跑道/.test(text)) {
    const ratio = text.match(/\d+(?:\.\d+)?[:∶]\d+(?:\.\d+)?/)?.[0];
    const length = text.match(/(?:图上|量得|图长)[^。?？,]{0,12}?(\d+(?:\.\d+)?(?:厘米|毫米|cm|mm))/)?.[1];
    return strip([[0, "起点"], [1, "终点"]], [ratio ? "比例尺 " + ratio : "两地间距离示意", length && "图上 " + length].filter(Boolean).join(" · "));
  }
}
