import { blue, circle, dot, gold, horizontal, ink, label, measure, mist, paper, path, peach, picture, polar, ratioOf, repeat, rust, sea, sector } from "./marks";

const radial = (x: number, y: number, radius: number, a: number) => path(`M${x} ${y}L${polar(x,y,radius,a)}`, blue);

export function dial(n: number, numbered = false, start = -90, divisions = false) {
  return <>{circle(180,105,78)}
    {repeat(n, i=>{
      const angle = start+360*i/n;
      const [x,y] = polar(180,105,78,angle);
      const [a,b] = polar(180,105,numbered?92:60,angle);
      return <>{divisions ? radial(180,105,78,angle) : dot(x,y,blue)}
        {numbered && label(a,b,i+1,ink,13)}</>;
    })}{dot(180,105)}</>;
}

function rearrange() {
  const r = 53, step = 2*r*Math.sin(Math.PI/16);
  return picture("rearrange", "扇形分割与交错重排", <>
    {repeat(16,i=>sector(73,93,r,22.5*i,22.5,i%2 ? peach:mist,blue))}
    {path("M137 93h24m-7 -7 7 7 -7 7",rust)}
    {repeat(8,i=><>
      {sector(184+i*step,119,r,-101.25,22.5,mist,blue)}
      {sector(184+(i+.5)*step,119-r*Math.cos(Math.PI/16),r,78.75,22.5,peach,blue)}
    </>)}
    {label(73,172,"等分")}{label(257,172,"交错拼接")}
  </>);
}

export function roundShapes(t: string) {
  if (!/圆(?!珠笔|梦|明园|满|通)|周率|直径|半径|扇形|扇环|车轮|轮胎|摩天轮|滚动|转盘|铁环|钟面|时针长|分针长|跑道|弯道|弧长|环形|绕一端/.test(t)) return;
  const radius = measure(t,"半径"), diameter = measure(t,"直径"), rim = measure(t,"周长");
  const known = radius || diameter;
  const note = [radius && "半径 "+radius, diameter && "直径 "+diameter, !known&&rim&&"周长 "+rim].filter(Boolean).join(" · ");
  const caption = (title: string) => note ? title+" · "+note : title;
  if (/环形跑道|圆形跑道|圆形的跑道/.test(t)) {
    const two = /甲|两人/.test(t);
    const opposite = /相反|反向|相向/.test(t);
    const across = /直径的两端/.test(t);
    return picture("circuit","环形跑道",<>
      {circle(180,105,78,mist,blue)}{circle(180,105,60,paper,blue)}
      {across && path("M111 105H249",gold,"none","4 4")}
      {dot(111,105)}{label(75,105,two?"甲":"起点",rust)}
      {two&&label(across?285:75,across?105:129,"乙",blue)}
      {two && <>{path("M111 101a69 69 0 0 1 32 -54m-9 0h9v9",rust)}
        {across ? path("M249 101a69 69 0 0 0 -32 -54m9 0h-9v9") :
          opposite ? path("M111 109a69 69 0 0 0 32 54m-9 0h9v-9") :
          path("M122 101a58 58 0 0 1 27 -44m-9 0h9v9")}</>}
      {known&&label(180,105,known)}
    </>,caption("跑道示意"));
  }
  if (t.includes("百米跑道")) return picture("lane","直跑道",<>{path("M30 60H330V150H30Z",blue,mist)}{path("M30 105H330",gold,"none","5 4")}{horizontal(30,330,178,"100米")}</>);
  if (/跑道|弯道|运动场/.test(t)) {
    const outer = /外道|内道|向外|两条|两跑道|外圈/.test(t);
    return picture("track","直道与弯道",<>
      {outer && path("M106 23H254a77 77 0 1 1 0 154H106a77 77 0 1 1 0 -154Z",rust,peach)}
      {path("M106 40H254a60 60 0 1 1 0 120H106a60 60 0 1 1 0 -120Z",blue,mist)}
      {path("M106 40V160M254 40V160",gold,"none","5 5")}
      {path("M106 40H254M106 160H254",rust)}
      {label(180,60,"直道",rust)}{label(71,100,"弯道",blue)}{label(289,100,"弯道",blue)}
      {horizontal(106,254,126,measure(t,"(?:直道|直线段)(?:每段|各)?长?|长")||"直道长")}
    </>, "跑道示意 · 虚线为直道与弯道分界");
  }
  if (/拼成|拼接|交错|拼近似|推导圆|近似长方形/.test(t) && /等分|扇形|细分|转化|近似|剪开|若干份/.test(t)) return rearrange();
  if (/圆环|扇环|环形|同心|外圆|内圆|内半径|外半径|外.{0,6}(步道|小路|铺|宽)|周围.{0,5}(修|铺)|一圈等宽|花坛.{0,16}一圈.{0,10}路/.test(t)) {
    const inner = measure(t, "内(?:圆的?)?半径"), outer = measure(t, "外(?:圆的?)?半径");
    const band = measure(t,"路宽|宽");
    const half = t.includes("半圆环");
    const ratio = ratioOf(inner,outer,band && radius ? 1/(1+ratioOf(band,radius,.4)):.6);
    const r = Math.max(20, Math.min(74, ratio*84));
    const y = half?137:104;
    const annulus = (size: number, fill: string) => half ?
      sector(180,y,size,180,180,fill,blue) : circle(180,y,size,fill);
    const title = half ? "半圆环" : "内圆与外圆";
    return picture("ring",title, <>
      {annulus(84,peach)}{annulus(r,paper)}
      {t.includes("三个同心")&&circle(180,y,r/2,mist)}
      {path(`M${180-r} ${y}H180V${y-84}`,rust)}{dot(180,y)}
      {label(180-r/2,y-14,"r",rust)}{label(195,y-52,"R",rust)}
      {band&&horizontal(180+r,264,y+22,band)}
    </>,[title, inner && "内半径 "+inner, outer && "外半径 "+outer, !inner&&!outer&&note,band&&"宽 "+band].filter(Boolean).join(" · "));
  }
  if (/车轮|轮胎|滚动|滚铁环/.test(t)) return picture("wheel","车轮与滚动方向", <>
    {circle(110,90,67,sea)}{circle(110,90,57,paper)}
    {repeat(8,i=>radial(110,90,57,i*45))}
    {path(diameter?"M43 90H177":"M110 90H177",rust)}
    {dot(110,90)}{path("M23 158H335",gold)}
    {path("M210 90H319m-9 -7 9 7 -9 7",rust)}
    {t.includes("最高点")&&dot(110,23)}
    {horizontal(43,177,182,diameter||"直径")}
  </>,caption("车轮滚动示意"));
  if (/时针长|分针长|钟面|时针.{0,8}分针|分针.{0,8}转/.test(t)) return picture("clock","钟面与指针",<>
    {dial(12,true,-60)}{path("M180 105V29",rust)}{path("M180 105L139 81",blue)}{dot(180,105)}
  </>,"钟面示意 · 指针只示意长短");
  if (/相同圆外切|两个.{0,4}圆.*(?:外切|相切)/.test(t)) return picture("tangent","两圆相切",<>
    {circle(112,103,68)}{circle(248,103,68)}
    {path("M112 103H248",gold,"none","5 4")}{dot(112,103)}{dot(248,103)}
    {t.includes("绳")&&path("M112 35H248a68 68 0 0 1 0 136H112a68 68 0 0 1 0 -136Z",rust)}
  </>,caption("相切示意"));
  if (/正方形|长方形|矩形|长.{1,8}宽.{1,9}纸/.test(t)) {
    const square = t.includes("正方形")&&!t.includes("长方形");
    const side = measure(t,"边长"), length = measure(t,"(?<![边周])长"), width = measure(t,"宽");
    const inscribed = /圆内画.{0,8}正方形|圆形纸片折成.{0,8}正方形|圆内和圆外/.test(t);
    if (inscribed) return picture("inscribed-square","圆内的正方形",<>
      {t.includes("圆外") && path("M98 23H262V187H98Z",blue,mist)}
      {circle(180,105,82,paper)}
      {path("M122 47H238V163H122Z",rust,peach)}{path("M122 47L238 163",blue,"none","5 4")}{dot(180,105)}
    </>,caption("圆内接正方形"));
    if (/铁丝|绳子|围成|周长相等|周长一样|分别围|篱笆|占正方形|周长相同/.test(t)) {
      return picture("comparison","方形与圆",<>
        {path(square?"M31 49H143V161H31Z":"M18 64H156V146H18Z",blue,sea)}
        {circle(260,105,70,peach,rust)}
        {label(86,105,side||length||(square?"正方形":"长方形"))}
      </>,"形状对比 · 示意图不作量取");
    }
    const w = square?158:Math.min(228, 154*ratioOf(length,width,1.5)), h = square?w:Math.min(154,w/ratioOf(length,width,1.5));
    const x = 180-w/2, y = 95-h/2;
    const packing = /圆片|圆纸片|多个圆|圆形纸片|多少个|几个|若干/.test(t) && !/最大/.test(t);
    const r = Math.min(w,h)/2;
    return picture("inscribed","纸面与圆",<>
      {path(`M${x} ${y}h${w}v${h}h-${w}Z`,blue,sea)}
      {packing ? <>{circle(x+19,y+19,17,paper,rust)}{circle(x+55,y+19,17,paper,rust)}{label(195,y+19,"…")}</>
        : t.includes("半圆") ? sector(180,y+h,Math.min(w/2,h),180,180,paper,rust)
        : <>{circle(180,95,r,paper,rust)}{path(`M180 ${95-r}v${2*r}`,gold,"none","5 4")}{dot(180,95)}</>}
      {horizontal(x,360-x,192,side||length||(square?"边长":"长"))}
      {!square && label(x+w+30,95,width||"宽")}
    </>,packing?"排列示意 · 只画局部":(square?"正方形":"长方形")+"与圆");
  }
  if (/半圆/.test(t) && !/半圆形.*(两端|两侧)/.test(t)) {
    const wall = /靠墙|与墙|面墙/.test(t)&&!t.includes("不靠墙");
    const split = /两个.*半圆|切成.*半圆|分成.*半圆/.test(t);
    if (split) return picture("halves","沿直径分开",<>
      {sector(96,106,71,180,180,peach)}{sector(264,106,71,0,180,sea,blue)}
      {path("M25 106H167M193 106H335",rust)}
    </>,caption("两个半圆"));
    return picture("semicircle","半圆",<>
      {sector(180,149,122,180,180,mist,blue)}{path("M58 149H302",rust)}
      {wall&&path(t.includes("中间")?"M126 155H234":"M58 155H302",gold)}
      {dot(180,149)}
      {label(180,177,wall?"墙":diameter||"直径",rust)}
      {radius&&<>{path("M180 149V27",gold,"none","4 4")}{label(214,91,radius)}</>}
    </>,caption("半圆"));
  }
  if (/四分之一圆|四分之三圆|扇形|弧长|旋转\d|分成\d+等份|圆心角|绕一端/.test(t)) {
    const angle = Number(t.match(/(\d+(?:\.\d+)?)(?:°|度)/)?.[1]);
    const parts = Number(t.match(/(?:平均分成|等分成)(\d+)(?:个|份)/)?.[1]);
    if (parts>=2 && parts<=32) return picture("sectors","圆的等分",dial(parts,false,-90,true),caption("等分示意"));
    const span = /四分之三圆/.test(t)?270:/四分之一圆/.test(t)?90: angle>0 && angle<360 ? angle : 72;
    return picture("sector","扇形",<>
      {circle(180,105,83,paper,"#d8bd9c")}
      {sector(180,105,83,-90,span)}
      {dot(180,105)}
      {angle===span&&label(180,105,angle+"°")}
    </>,caption(angle===span?"圆心角 "+angle+"°":"扇形示意 · 阴影表示扇形"));
  }
  if (/两个圆|两个大小不同的圆|两个半径|两圆|大圆|小圆|甲.{0,3}乙.{0,2}圆|半径.{0,8}(?:扩大|缩小|增加|改为|增为|变为)|圆.{0,8}(?:放大|缩小)/.test(t)) return picture("circles","两圆比较",<>
    {circle(89,104,48)}{circle(253,104,76,peach,rust)}
    {path("M89 104h48M253 104h76",gold)}{dot(89,104)}{dot(253,104)}
  </>,"两圆对比 · 示意图不作量取");
  const symmetry = /对称/.test(t);
  const d = diameter || (!radius && t.includes("直径") && !t.includes("半径"));
  return picture("circle","圆",<>
    {circle(180,104,84,/面积|占地/.test(t)?sea:mist,/周长|绕|一圈/.test(t)?rust:blue)}
    {symmetry && path("M180 10V198",gold,"none","5 5")}
    {path(d?"M96 104H264":"M180 104H264",rust)}
    {dot(180,104)}{label(165,121,"O")}
    {label(d?180:223,88,known||(d?"d":"r"),rust)}
  </>,caption(symmetry?"圆与对称轴示意":"圆的示意图"));
}
