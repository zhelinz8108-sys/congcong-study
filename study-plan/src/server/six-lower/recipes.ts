import { percents, moreSolids } from "./more";
import { R, draw } from "./items";
import { percent } from "./percent";
import { solids } from "./solids";
import { letters } from "./letters";
import { relations } from "./relations";
import { numbers } from "./numbers";
import { geometry } from "./geometry";
import { stats } from "./stats";
const percentPlot = R("按百分比标点", "2gd", (i) => {
  const x = (i % 7) + 1,
    y = 1 + (Math.floor(i / 7) % 7);
  return draw(
    `图中横轴每格代表一组，纵轴每格表示 10%。共调查 ${(i + 1) * 100} 人，其中第 ${x} 组占 ${10 * y}%。在第 ${x} 列标出表示这组占比的点 A。`,
    {},
    [],
    { A: [x, y] },
    `横坐标是组号 ${x}。纵坐标看占比而非人数，${10 * y}%÷10%＝${y}，所以向上数 ${y} 格。`,
  );
});
const netPlot = R("绘制侧面展开图", "2gd", (i) => {
  const x = 2 + (i % 6),
    y = 2 + (Math.floor(i / 6) % 6);
  return draw(
    `一个圆柱的底面周长 ${x} 厘米，高 ${y} 厘米。每格边长 1 厘米，从左下角 O 起，向右画周长、向上画高。依次标出右下 A、右上 B、左上 C，补全侧面展开图。`,
    { O: [1, 1] },
    [
      ["O", "A"],
      ["A", "B"],
      ["B", "C"],
      ["C", "O"],
    ],
    { A: [1 + x, 1], B: [1 + x, 1 + y], C: [1, 1 + y] },
    `侧面沿高展开是长方形。起点是（1，1），右端在第 ${1 + x} 列，上端在第 ${1 + y} 行。核对两条横边、两条竖边是否分别相等。`,
  );
});
export const recipes = [
  [...percent, ...percents, percentPlot],
  [...solids, ...moreSolids, netPlot],
  letters,
  relations,
  numbers,
  geometry,
  stats,
];
