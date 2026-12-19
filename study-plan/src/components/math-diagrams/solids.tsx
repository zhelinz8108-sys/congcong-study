import { blue, circle, dot, gold, horizontal, label, measure, mist, paper, path, peach, picture, ratioOf, repeat, rust, sea } from "./marks";

function roundSolid(x: number, cone: boolean, width: number, base: string, height: string, diameter: boolean) {
  const r = width/2, y = 150, top = 35;
  const front = `M${x-r} ${y}a${r} 16 0 0 0 ${width} 0`;
  const back = `M${x-r} ${y}a${r} 16 0 0 1 ${width} 0`;
  return <>
    {path(front + (cone ? `L${x} ${top}Z` : `V${top}h-${width}Z`), blue, mist)}
    {path(back, blue, "none", "5 4")}
    {!cone && <ellipse cx={x} cy={top} rx={r} ry={16} fill={sea} stroke={blue} strokeWidth={2}/>}
    {path(`M${x} ${top}V150`, gold, "none", "5 4")}
    {path(`M${diameter ? x-r : x} 150H${x+r}M${x} 141h9v9`, rust)}
    {dot(x,top)}{dot(x,y)}
    {base && label(x,182,base,rust)}
    {height && label(x,96,height)}
  </>;
}

export function solids(t: string) {
  if (/圆柱|圆锥|圆筒|圆锥体|圆形.*横截面|圆柱形/.test(t)) {
    const pair = t.includes("圆柱") && t.includes("圆锥");
    const cone = t.includes("圆锥");
    if (pair) return picture("cylinder-cone","圆柱与圆锥",<>
      {roundSolid(92,false,132,"圆柱","高",false)}{roundSolid(263,true,/等底|底面相同|底面积相等/.test(t)?132:104,"圆锥","高",false)}
    </>, "圆柱与圆锥 · 高和底面分别比较，示意图不作量取");
    const diameter = measure(t,"直径"), radius = measure(t,"半径");
    const height = measure(t,"高");
    const section = /横截面/.test(t);
    return picture(cone?"cone":"cylinder",cone?"圆锥":"圆柱",<>
      {roundSolid(section?94:180,cone,136,diameter||radius||(t.includes("直径")?"直径":"半径"),section?"":height||"高",!!diameter||(!radius&&t.includes("直径")))}
      {section && <>{circle(261,94,61,peach,rust)}{dot(261,94)}
        {path(t.includes("直径")?"M200 94H322":"M261 94H322",blue)}{label(261,181,"横截面")}</>}
    </>,section?"圆柱与横截面 · 周长 "+measure(t,"周长"):"虚线标出高和底面背侧");
  }
  if (/球体|球形|球的体积|球的表面积/.test(t)) {
    return picture("sphere","球体",<>
      {circle(180,105,83,mist)}
      {path("M97 105a83 25 0 0 0 166 0",blue)}
      {path("M97 105a83 25 0 0 1 166 0",blue,"none","5 4")}
      {path("M180 105h83",rust)}{dot(180,105)}
    </>);
  }
  if (/金鱼|条鱼/.test(t)) return;
  if (!/长方体|正方体|立方体|棱长|水槽|水箱|鱼缸|立体模型|表面积|底面积.{0,14}高|长.{1,9}宽.{1,9}高\d/.test(t)) return;
  const immersed = /浸入|没入|浸没/.test(t);
  const water = /水槽|水箱|鱼缸|水深/.test(t);
  const cube = !water && !t.includes("长方体") && /正方体|立方体|棱长/.test(t);
  const open = /无盖|敞口|没有盖|不带盖/.test(t) || water;
  const wire = /框架|铁丝/.test(t);
  const edge = measure(t,"棱长");
  const l = measure(t,"(?<![棱边周总])长"), w = measure(t,"宽"), h = measure(t,"高"), depth = measure(t,"水深");
  const ratio = t.match(/长[、,]?宽[、,]?高(?:的比|之比|比)(?:是|为)?(\d+)[:∶](\d+)[:∶](\d+)/);
  const parts = Number(t.match(/切成(\d+)(?:段|块)/)?.[1]);
  const n = /涂色|涂上|染色|涂漆/.test(t) ? Number(t.match(/(?:棱长(?:为|是)?|^.*?)(\d+)(?=×|的大正方体|厘米的大正方体)/)?.[1]) : 0;
  const count = n >= 2 && n <= 12 ? n : 1;
  if (cube && /展开图/.test(t) && !/几个|多少个|有几/.test(t)) {
    return picture("net","正方体展开示意",<>
      {repeat(4,i=>path(`M${68+56*i} 77h56v56h-56Z`,blue,sea))}
      {path("M124 77V21h56v56M124 133v56h56v-56",rust,peach)}
    </>,"展开示例 · 沿边折叠");
  }
  const dx = cube?50:Math.max(32,Math.min(70,ratioOf(w,l,.6)*80)), dy = dx*.59;
  const width = cube ? 120 : 172, height = cube ? 120 : Math.min(115, Math.max(62,ratioOf(h,l,.55)*width));
  const x = (330-width-dx)/2, y = 170-height;
  const top = wire || open ? "none" : count > 1 ? peach : sea;
  const front = wire ? "none" : count > 1 ? "#f7b97e" : mist;
  const vertical = (p: number) => path(`M${p} ${height}V0l${dx} -${dy}`, count>1 ? "#885126":rust);
  const cuts = cube ? count : parts>=2 && parts<=10 ? parts : 1;
  const name = cube?"正方体":"长方体";
  const title = count>1?"表面涂色与分割":immersed?"浸入水中的物体":wire?"棱长与框架":open?"敞口容器":cuts>1?"沿长度方向切分":name;
  const notes = [ratio && "长 ∶ 宽 ∶ 高 = " + ratio.slice(1).join(" ∶ "), depth && "水深 " + depth, immersed && edge && "浸入物棱长 "+edge, count>1&&"仅标外表面"].filter(Boolean);
  return picture(cube?"cube":"cuboid", title, <>
    <g transform={`translate(${x} ${y})`}>
      {path(`M0 0h${width}v${height}H0Z`,blue,front)}
      {path(`M${width} 0l${dx} -${dy}v${height}l-${dx} ${dy}Z`,blue,wire?"none":count>1?"#de9465":"#a6d5d9")}
      {path(`M0 0l${dx} -${dy}h${width}l-${dx} ${dy}Z`,blue,top)}
      {open && path(`M1 0l${dx} -${dy-2}h${width-3}L${width-2} 0Z`,"none", paper)}
      {path(`M0 ${height}l${dx} -${dy}h${width}M${dx} -${dy}v${height}`,blue,"none","5 4")}
      {(depth || immersed) && <g opacity={0.75}>
        {path(`M0 26h${width}v${height-26}H0Z`,"none","#8fd5ef")}
        {path(`M0 26l${dx} -${dy}h${width}l-${dx} ${dy}Z`,blue,"#b7e9f2")}
      </g>}
      {immersed && <g transform={`translate(77 ${height-42})`}>{path("M0 0h30v30H0Z",rust,peach)}{path("M0 0l13 -8h30v30l-13 8V0l13 -8",rust,peach)}</g>}
      {repeat(cuts-1,i=>vertical((i+1)*width/cuts))}
      {repeat(count-1,i=>{
        const f = (i+1)/count;
        return path(`M0 ${height*f}h${width}l${dx} -${dy}M${dx*f} -${dy*f}h${width}v${height}`,"#885126");
      })}
      {horizontal(0,width,height+20,cube ? edge||"棱长" : l||"长")}
      {!cube && <>{label(width+dx/2+16,height-dy/2+15,w||"宽")}
        {!depth&&!immersed&&label(width+dx+27,height/2-dy,h||"高")}</>}
    </g>
  </>, [title, ...notes].join(" · "), 218);
}
