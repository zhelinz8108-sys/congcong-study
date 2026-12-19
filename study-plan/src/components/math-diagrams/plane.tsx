import { blue, circle, dot, gold, horizontal, label, measure, mist, path, peach, picture, ratioOf, repeat, rust, sea } from "./marks";

export function flatShapes(t: string) {
  const base = measure(t,"下底|底边长?|底"), top = measure(t,"上底"), height = measure(t,"高");
  const edge = measure(t,"边长"), length = measure(t,"(?<![周边总棱])长"), width = measure(t,"宽");
  if (/三角形|平行四边形|梯形/.test(t)) {
    const triangle = t.includes("三角形"), trapezoid = t.includes("梯形");
    const title = triangle?"三角形":trapezoid?"梯形":"平行四边形";
    const angle = triangle && /角度|内角|顶角|角的|角之|角比/.test(t);
    const x = /直角三角形/.test(t) ? 64 : /等[腰边]/.test(t) ? 169 : 124;
    return picture("polygon",title,<>
      {path(`M64 162L${x} 42${triangle?"":trapezoid?"H237":"H306"}L${triangle||trapezoid?274:246} 162Z`,blue,mist)}
      {angle ? <>{label(47,164,"A")}{label(x,25,"B")}{label(293,164,"C")}</> : <>
        {path(`M${x} 42V162`,rust,"none","5 4")}{path(`M${x} 151h11v11`,rust)}
        {label(x+29,103,height||"高",rust)}
        {horizontal(64,triangle||trapezoid?274:246,186,base||(trapezoid?"下底":"底"))}
        {trapezoid&&horizontal(x,237,22,top||"上底")}
      </>}
    </>,title+(angle?" · 角度以题干为准":" · 底与对应的高"));
  }
  if (/轴对称|对称轴/.test(t)) {
    return picture("symmetry","轴对称示意",<>
      {path("M180 19V187",gold,"none","6 4")}{path("M74 104H286M180 93h11v11",blue)}
      {dot(74,104)}{dot(286,104)}{label(74,83,"A")}{label(286,83,"A′")}{label(216,32,"对称轴")}
      {horizontal(74,286,147,measure(t,"相距")||"对应点")}
    </>);
  }
  if (/多边形|四边形|菱形/.test(t) && !/正方形|长方形/.test(t)) {
    const rhombus = t.includes("菱形");
    return picture("polygon",rhombus?"菱形":"多边形示意",<>
      {path(rhombus?"M60 105L180 33L300 105L180 177Z":"M58 156L101 29L294 69L251 181Z",blue,mist)}
      {rhombus&&path("M180 33V177M60 105H300",gold,"none","4 4")}
    </>);
  }
  if (/正方形|长方形|矩形|方形纸|正方的|长.{1,10}宽.{1,10}(?:米|cm|dm|mm|m)|宽.{1,10}长.{1,10}(?:米|cm|dm|mm|m)/.test(t)) {
    const square = /正方形/.test(t) && !/长方形|客厅|房间|地板|地砖|教室|铺/.test(t);
    if (square && /两个|大.{0,2}正方形|小正方形|正方形[A甲]|扩大到|扩建|缩小|放大/.test(t)) {
      const ratio = t.match(/(?:边长(?:的|之|原)?比|原边长比)(?:为|是)?(\d+)[:∶](\d+)/);
      const factor = ratio?Number(ratio[1])/Number(ratio[2]):.7;
      const a = Math.max(24,Math.min(126,126*factor)), b = Math.max(24,Math.min(126,126/factor));
      return picture("squares","正方形对照",<>
        {path(`M${91-a/2} 155v-${a}h${a}v${a}Z`,blue,sea)}
        {path(`M${270-b/2} 155v-${b}h${b}v${b}Z`,rust,peach)}
        {label(91,178,ratio?ratio[1]:"")}{label(270,178,ratio?ratio[2]:"")}
      </>,ratio?"边长比 "+ratio[1]+" ∶ "+ratio[2]:"正方形对照 · 示意图不作量取");
    }
    const factor = square?1:Math.max(.75,Math.min(2.6,ratioOf(length,width,1.6)));
    const w = Math.min(230, factor*148), h = w/factor, x = 172-w/2, y = 94-h/2;
    const paving = /地砖|瓷砖|方砖|铺/.test(t);
    const pieces = !square && /切去|剪.{0,3}最大.*正方形/.test(t);
    return picture(square?"square":"rectangle",square?"正方形":"长方形",<>
      {path(`M${x} ${y}h${w}v${h}h-${w}Z`,blue,mist)}
      {paving && repeat(3,i=>path(`M${x+26*i} ${y}h26v26h-26Z`,gold,peach))}
      {pieces && path(`M${x+h} ${y}v${h}`,rust,"none","5 4")}
      {horizontal(x,x+w,189,square?edge||"边长":length||"长")}
      {!square&&label(x+w+34,94,width||"宽")}
    </>,paving?"铺砖示意 · 仅画局部":square?"正方形示意":"长方形示意");
  }
}

export function scaleDrawing(t: string) {
  if (/图形按\d+[:∶]\d+变化|缩印|放大|缩小|缩为|缩图|相似图形|等比例|对应边|图形变形|拉伸|原图长宽|原图面积|两份原图|印.*原图|复印机|长度倍率|缩放/.test(t) &&
    !/圆|立体|正方体|长方体|小数点|商的|被除数|除数|分子|分母|乘数|因数|被乘数|比值|数位|算式|数字|甲数|乙数|某量|轴对称|横向|剪下/.test(t) &&
    /图|照片|纸|相似|边|长|比例|按\d+[:∶]|缩印|缩放|尺寸/.test(t)) {
    const ratio = t.match(/按(?:照)?(\d+(?:\.\d+)?)[:∶](\d+(?:\.\d+)?)/);
    const times = t.match(/放大(?:到原来的)?(\d+(?:\.\d+)?)倍/);
    const shrink = /缩小|缩为|缩印/.test(t);
    const f = ratio ? +ratio[1]/+ratio[2] : times ? +times[1] : 1.5;
    const k = f>0 && Number.isFinite(f) ? (shrink && !/放大.*再/.test(t) ? Math.min(f,1/f) : f) : 1;
    const both = /再.{0,8}(?:缩|放大)/.test(t);
    const a = Math.max(28, Math.min(124,124/k)), b = Math.max(28,Math.min(124,124*k));
    const square = /正方形/.test(t), line = /线段/.test(t);
    const shape = (x: number, size: number, color: string, fill: string) => {
      const h = square?size:size*.65;
      if (line) return path(`M${x-size/2} 95h${size}`,color);
      if (t.includes("三角形")) {
        const top = t.includes("直角三角形") ? x-size/2 : x;
        const height = t.includes("等边") ? size*Math.sqrt(3)/2 : h;
        return path(`M${x-size/2} ${95+height/2}L${top} ${95-height/2}L${x+size/2} ${95+height/2}Z`,color,fill);
      }
      if (t.includes("梯形")) return path(`M${x-size/2} ${95+h/2}l${size/4} -${h}h${size/2}l${size/4} ${h}Z`,color,fill);
      if (t.includes("平行四边形")) return path(`M${x-size/2} ${95+h/2}l${size/4} -${h}h${size*.75}l-${size/4} ${h}Z`,color,fill);
      return path(`M${x-size/2} ${95-h/2}h${size}v${h}h-${size}Z`,color,fill);
    };
    const labelText = ratio ? ratio[1]+" ∶ "+ratio[2] : times ? times[0] : "";
    return picture("scale","图形对照",<>
      {shape(83,a,blue,sea)}{shape(277,b,rust,peach)}
      {path("M155 95h50m-8 -6 8 6 -8 6",gold)}
      {label(83,181,"原图")}{label(277,181,both?"第一步":"变化后")}
      {label(180,70,labelText)}
    </>, "对应长度示意 · 不按图量取");
  }
  if (/比例尺|图上|地图|图纸|设计图|模型的高|模型的长|实际距离|线路示意|实长|实际长.{1,9}画|平面图|路线图/.test(t) && !/配制模型|赛制|模型[A-Z]|模型中|模型下|数学模型|三角形|梯形|平行四边形|长方形|正方形/.test(t)) {
    const ratio = t.match(/\d+(?:\.\d+)?[:∶]\d+(?:\.\d+)?/);
    const map = measure(t,"图上(?:距离|长)?|图长|量得|画成|画为");
    const real = measure(t,"实际(?:距离|长|相距)?|实长|相距|表示(?:实际)?|代表(?:实际)?");
    return picture("map-scale","图上与实际距离",<>
      {label(58,55,"图上",blue)}{path("M112 55H244M112 48V62M244 48V62")}
      {label(178,32,map||"图上长度",blue)}
      {label(58,133,"实际",rust)}{path("M112 133H324M112 126V140M324 126V140",rust)}
      {label(218,110,real||"实际长度",rust)}
    </>,(ratio?"比例尺 "+ratio[0]:"图上与实际长度")+" · 不按图量取",166);
  }
  if (/黄金分割|画面宽|线段分成|线段按0\.618|长段占|短段占|线段长/.test(t)) return picture("partition","线段的分割",<>
    {path("M32 84h183",blue)}{path("M215 84H328",rust)}
    {dot(32,84,blue)}{dot(215,84)}{dot(328,84)}
    {label(123,59,"较长部分",blue)}{label(273,59,"较短部分",rust)}
    {horizontal(32,328,119,measure(t,"长|宽")||"全长")}
  </>,"分段示意",150);
}

export function journeys(t: string) {
  if (!/相遇|相向|相对而行|相对开出|迎面|追上|追及|同向|背向|反向而行|两地|相距|路程|距离|路线|往返|原路返回|顺流|逆流/.test(t)) return;
  const same = /追上|追及|同向/.test(t), meet = /相向|相遇|相对|迎面/.test(t);
  const round = /往返|原路返回|返回|逆流/.test(t);
  const apart = /背向|相反方向|反向而行/.test(t);
  const known = measure(t,"相距|路程(?:全长)?|全长|一共|距离");
  return picture("journey","行程示意",<>
    {path("M38 72H322",gold,"none","6 4")}
    {dot(38,72,blue)}{dot(322,72,rust)}
    {apart ? <>{path("M180 72H58m7 -6 -7 6 7 6")}{path("M180 72H302m-7 -6 7 6 -7 6",rust)}{dot(180,72)}</>
      : <>{path("M38 72H157m-8 -6 8 6 -8 6")}
        {meet?path("M322 72H219m8 -6 -8 6 8 6",rust):same?path("M185 72H293m-8 -6 8 6 -8 6",rust)
          :round?path("M322 94H38m8 -6 -8 6 8 6",rust):null}</>}
    {label(44,45,meet?"甲地":"起点")}{label(313,45,meet?"乙地":"终点")}
    {known&&horizontal(38,322,121,known)}
  </>,apart?"背向行驶":meet?"相向而行":same?"同向行进":round?"去程与回程":"路程示意",known?147:119);
}

export function transforms(t: string) {
  if (/平移|旋转|对称|中心对称|图形.{0,9}(?:放大|缩小|周长|面积)|放大.{0,5}图形|缩小.{0,5}图形/.test(t)) return picture("transform","方格参考",<>
    {repeat(7,i=>path(`M30 ${15+i*30}h300`,"#e0d2bf"))}
    {repeat(11,i=>path(`M${30+i*30} 15v180`,"#e0d2bf"))}
    {circle(180,105,4,rust,rust)}
  </>,"辅助方格 · 中点仅作参考");
}
