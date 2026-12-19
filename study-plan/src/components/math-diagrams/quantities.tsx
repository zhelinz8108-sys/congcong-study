import { blue, dot, gold, horizontal, label, mist, paper, path, peach, picture, repeat, rust, sea } from "./marks";

type Series = { ticks: string[]; lines: (number | null)[][] };

function chartData(t: string): Series | undefined {
  if (t.includes("4月为") && t.includes("6月为") && t.includes("5月")) {
    const endpoints = t.match(/4月为(\d+).{0,5}6月为(\d+)/);
    if (endpoints) return {ticks:["4月","5月","6月"], lines:[[+endpoints[1], null, +endpoints[2]]]};
  }
  const dates = [...t.matchAll(/(周[一二三四五六日]|\d{1,2}月)(\d{1,4}|\?)/g)];
  if (dates.length>=3 && dates.length<=14) {
    const ticks = [...new Set(dates.map(m=>m[1]))];
    if (ticks.length < 3 || ticks.length > 7 || ![1,2].includes(dates.length/ticks.length)) return;
    const lines = [dates.slice(0,ticks.length),dates.slice(ticks.length)].filter(row=>row.length)
      .map(row=>row.map(m=>m[2]==="?"?null:+m[2]));
    return {ticks,lines};
  }
  if (/口算正确题数|周一到周五跳绳|周一到周五气温|6个月记录用水量/.test(t)) {
    const values = t.replaceAll("°C","").match(/\d+(?:、\d+){4,5}/)?.[0].split("、").map(Number);
    if (values) return { ticks: values.map((_,i)=>t.includes("周一")?"周"+"一二三四五"[i]:String(i+1)), lines:[values] };
  }
  if (/三次测试成绩分别为甲/.test(t)) {
    const lines = [...t.matchAll(/[甲乙](\d+、\d+、\d+)/g)].map(m=>m[1].split("、").map(Number));
    if (lines.length===2) return {ticks:["第一次","第二次","第三次"],lines};
  }
  const trend = t.match(/折线从(\d+)上升到(\d+).*下降到(\d+)/);
  if (trend) return {ticks:["1","2","3"],lines:[trend.slice(1).map(Number)]};
}

export function quantities(t: string) {
  const series = chartData(t);
  if (series) {
    const {ticks,lines}=series;
    const values = lines.flat().filter(v=>v!==null);
    const min = Math.floor(Math.min(...values)/10)*10;
    const step = Math.max(1,Math.ceil((Math.max(...values)-min)/4));
    const x = (i:number)=>54+i*276/(ticks.length-1);
    const y = (v:number)=>171-(v-min)*34/step;
    return picture("trend","折线统计图",<>
      {repeat(5,i=><>{path(`M42 ${171-i*34}H343`,"#e0d6c6")}{label(20,171-i*34,min+i*step,blue,13)}</>)}
      {path("M42 22V176H344",gold)}
      {repeat(ticks.length,i=>label(x(i),209,ticks[i],blue,14))}
      {repeat(lines.length,s=>{
        const row=lines[s], color=s?rust:blue;
        return repeat(row.length,i=>{
          const v=row[i], prev=row[i-1], other=lines[1-s]?.[i];
          if (v===null) return <>{path(`M${x(i)} 30V171`,gold,"none","5 4")}{label(x(i),104,"?",rust)}</>;
          const same = v===other;
          return <>
            {prev!=null&&path(`M${x(i-1)} ${y(prev)}L${x(i)} ${y(v)}`,color)}
            {s ? <rect x={x(i)-3.5} y={y(v)-3.5} width={7} height={7} fill={same?paper:color} stroke={color}/> : dot(x(i),y(v),color)}
            {(!same||!s) && label(x(i),y(v)+(other!=null && v<other && y(v)<=171?15:-15),v,color,13)}
          </>;
        });
      })}
    </>,lines.length===2?"蓝色圆点为甲，橙色方点为乙":values.length<ticks.length?"虚线处的数据待求":"折线统计图 · 标出题中数据",232);
  }
  const parts = t.match(/(?:其中|草坪占|占地面积的|占整条的|完成(?:了|总数的)?|修(?:了|全长的)?|用去(?:全长的)?|占(?:全程|全长|总数)(?:的)?|走完一条路线的|吃了|取出(?:总数的)?|上午完成|看了全书的|第一次用去)(\d+)\/(\d+)(?![\d米千克时分吨升元])/);
  if (parts && +parts[1]>0 && +parts[1]<+parts[2] && +parts[2]<=24) {
    const n=+parts[2], size=296/n;
    return picture("fraction","部分与整体",<>
      {repeat(n,i=>path(`M${32+i*size} 55h${size}v36h-${size}Z`,blue,i<+parts[1]?sea:mist))}
      {horizontal(32,328,117,"整体")}{label(180,29,"已知部分 "+parts[1]+"/"+n,blue)}
    </>,"按已知分率等分",147);
  }
  if (/单败淘汰|淘汰赛/.test(t)) return picture("tournament","淘汰赛局部",<>
    {repeat(4,i=>path(`M54 ${32+i*40}h89v${i%2?-20:20}h50`,blue))}
    {path("M193 52h29v80h-29M222 92h85",rust)}
    {repeat(4,i=>dot(54,32+i*40,blue))}{dot(307,92)}
  </>,"仅示一组晋级关系",187);

  if (/单循环/.test(t)) return picture("round-robin","两两比赛示意",<>
    {repeat(3,i=>path(`M80 83L280 ${28+i*55}`,i%2?rust:blue))}
    {dot(80,83)}{repeat(3,i=>dot(280,28+i*55))}
    {label(47,83,"一队")}{repeat(3,i=>label(312,28+i*55,"对手"))}
  </>,"仅画部分对阵关系",169);
  const ratio = t.match(/(\d+)[:∶](\d+)(?:[:∶](\d+))?/);
  if (ratio && /分配|按.{0,14}分成|面积比|面积的比|占地|种植|公顷土地/.test(t) && !/图上|模型|地图|比例尺|小时|圆|半径/.test(t)) {
    const values = ratio.slice(1).filter(Boolean).map(Number);
    if (values.some(n=>!n || n>99)) return;
    const length = 300/values.reduce((a,b)=>a+b);
    return picture("proportion","按比分配",<>
      {repeat(values.length,i=>{
        const x=30+length*values.slice(0,i).reduce((a,b)=>a+b,0);
        return <>{path(`M${x} 59h${length*values[i]}v45h-${length*values[i]}Z`,blue,[mist,peach,sea][i])}</>;
      })}
      {label(180,32,values.join(" ∶ "))}{horizontal(30,330,129,"整体")}
    </>,"各部分的份数",154);
  }
}
