import Link from "next/link";
import { getFamilySession } from "@/server/family-session";
import { directory } from "@/lib/chinese-methods/catalogue";
import { CHINESE_READING_TOPICS } from "@/lib/chinese-reading";
import Directory from "./directory";
import s from "./methods.module.css";

export const metadata = { title: "阅读答题与写作技巧 · 聪聪学习计划" };

const standard = "https://github.com/lmm214/edui123/blob/f1adc047f1719940a1418ef6aae6e883587f59df/src/site/notes/6%20课程标准/语文课标/";
const texts = "https://github.com/weponusa/teachany-courseware/tree/1f8f8da970fcb58c099c87659d510205197f0214/reading-academy/texts/";
const references = [
  ["教育部 · 2022 年版课程方案和课程标准发布通知", "https://www.moe.gov.cn/srcsite/A26/s8001/202204/t20220420_619921.html"],
  ["语文课标公开整理本 · 课程目标（第三、第四学段）", standard + "3%20课程目标.md"],
  ["语文课标公开整理本 · 学业质量", standard + "5%20学业质量.md"],
  ["公开习作单元整理 · 点面结合、选材与详略", "https://github.com/2329408386/candy-games/blob/4cdc947cc215110bad9c457c666e5cbfead26d9e/docs/chinese/习作单元.md"],
  ["古诗文核对 · 六上《古诗词三首》《书戴嵩画牛》", texts + "六上"],
  ["古诗文核对 · 六下《两小儿辩日》《学弈》", texts + "六下"],
  ["古文核对 · 《世说新语》王戎不取道旁李", "https://github.com/insile/OpenText/blob/816415a4da4da68c40cd94434a32fea9a61e37c6/OpenText/文档/人文社科/文学/汉语诗歌/王戎不取道旁李%20·%20世说新语.md"],
];

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  if (!(await getFamilySession()).access.allowed) return null;
  const home = "/subjects/" + encodeURIComponent((await params).id);
  const base = home + "/chinese";
  return (
    <main className={s.reader}>
      <nav className={s.top}>
        <Link href={home}>← 语文首页</Link>
        <Link href={base + "/reading"}>整篇阅读训练 →</Link>
      </nav>
      <header className={s.hero}>
        <div className={s.label}>五六年级 · 初中衔接</div>
        <h1>阅读答题与写作技巧</h1>
        <p>挑一道你常卡住的题，看懂例子，再换段材料自己试。</p>
        <Link href={base + "/methods/read-prompt"}>第一次练？先学拆题 →</Link>
      </header>
      <Directory base={base} entries={directory} topics={CHINESE_READING_TOPICS.map(({ key, name }) => ({ key, name }))} />
      <details className={s.sources}>
        <summary>给家长的说明与公开资料</summary>
        <p>按五六年级的阅读与表达目标设计。辨析事实与观点、判断论据是否充分等可作初中衔接。短练供改写和自查，整篇训练沿用阅读档案。</p>
        <p>选题参考下列公开整理本，教育部链接供查阅原版。古诗文节选保留原作，标点按教学需要调整。现代文材料、题目和示范为本站编写，情境与数据供练习使用。开放题允许其他有依据的回答。</p>
        {references.map(([label, url]) => <a href={url} key={url} target="_blank" rel="noreferrer">{label} ↗</a>)}
      </details>
    </main>
  );
}
