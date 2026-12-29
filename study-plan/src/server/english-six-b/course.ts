import "server-only";
import type { Group, Item, Lesson } from "./types";
import type { SixPaper, SixQuestion } from "@/lib/english-six";
import type { EnglishSixKnowledgeBlock, EnglishSixKnowledgeUnit } from "@/lib/english-six-knowledge";
import { normalizeSixBankAnswer } from "@/lib/english-six-bank";
import { createHash } from "node:crypto";
import u1 from "./u1";
import u2 from "./u2";
import u3 from "./u3";
import u4 from "./u4";
import u5 from "./u5";
import u6 from "./u6";
import u7 from "./u7";
import u8 from "./u8";
import p1 from "./p1";
import p2 from "./p2";
import midterm from "./midterm";
import finals from "./finals";
import listening from "./listening";
import { pictures } from "./pictures";
import { tips, sounds } from "./guide";

const lessons: Lesson[] = [u1,u2,u3,u4,u5,u6,u7,u8,p1,p2];
const pages = [6,16,26,36,48,58,68,78,46,88];
export const directory = lessons.map(({title, subtitle, words, phrases, sections}, i) => ({
  number: i + 1, title, subtitle, page: pages[i], label: i < 8 ? `Unit ${i+1}` : `Project ${i-7}`,
  words: words.length, phrases: phrases.length, headings: sections.map(s => s.title),
}));
const runs = (text: string) => [{ text }];
export function knowledge(number: number): EnglishSixKnowledgeUnit {
  const {title, words, phrases, sections} = lessons[number-1];
  const table = (headers: string[], rows: string[][]): EnglishSixKnowledgeBlock => ({
    kind: "table", headers: headers.map(runs), rows: rows.map(row => row.map(runs)),
  });
  return { number, title, sections: [
    {title:"核心词汇与用法", blocks:[{
      kind:"table" as const, headers:["英文","中文","用法与例句"].map(runs),
      rows:words.map(([en,cn,use])=>[
        sounds[en] ? [{text:en},{text:`  /${sounds[en]}/`,ipa:true}] : runs(en), runs(cn), runs(use),
      ]),
    }]},
    {title:"重点短语与搭配", blocks:[table(["英文","中文"], phrases)]},
    ...sections.map(({title,rows}) => ({
      title, blocks: rows.flatMap(([point,note,example]): EnglishSixKnowledgeBlock[] => [
        { kind:"heading", level:3, text:point },
        { kind:"paragraph", runs:runs(note) },
        ...(example ? [{ kind:"callout" as const, paragraphs:[runs(example)] }] : []),
      ]),
    })),
    ...(tips[number-1] ? [{title:"Learning tips · 学习方法",blocks:[{kind:"paragraph" as const,runs:runs(tips[number-1])}]}] : []),
  ].map((section,i) => ({...section,id:`spring-${number}-s${i+1}`})) };
}

// Stable order across devices. Scope the seed to the material, independent of lesson ordering.
const hash = (value: string) => createHash("sha256").update(value).digest("hex").slice(0,16);
function shuffled(values: string[], seed: string) {
  return values.map(text => ({ text, order: hash(seed+text) }))
    .sort((a,b) => a.order < b.order ? -1 : a.order > b.order ? 1 : 0).map(row => row.text);
}
const seenDrills = new Set<string>();
function drills(lesson: Lesson) {
  const groups: Group[] = [], recall: Group[] = [];
  for (const [name, list] of [["词汇",lesson.words],["短语",lesson.phrases]] as const) {
    const recognize: Item[] = [], spell: Item[] = [];
    for(const [en,cn,note] of list) {
      const explain = `${en} 表示“${cn}”。${note ?? ""}`;
      const distractors = shuffled([...new Set(list.map(row => row[1]))].filter(other => other !== cn), en);
      recognize.push([`选择与 “${en}” 相符的中文意思。`,cn,explain,distractors.slice(0,3)]);
      if (en.includes("...") || en.includes("…")) continue;
      // Show the position and length to distinguish synonyms. Only mark the missing word.
      const words = en.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g) ?? [];
      const key = [...words].sort((a,b) => b.length-a.length)[0];
      if (!key) continue;
      const prompt = en.replace(key,"___");
      const hint = `${key[0]} 开头，${key.replace(/[^a-z]/gi,"").length} 个字母`;
      spell.push([`看中文补全${name}（${hint}）。${cn}   ${prompt}`, key, explain]);
    }
    const unique = ([prompt]:Item) => {
      if (seenDrills.has(prompt)) return false;
      seenDrills.add(prompt);
      return true;
    };
    groups.push({topic:`${name}辨义`,items:recognize.filter(unique)});
    recall.push({topic:`${name}拼写 · 只写完整的缺失词`,items:spell.filter(unique)});
  }
  return {groups,recall};
}

type Mark = { expected: string[]; explanation: string; open: boolean; options: string[] };
const marks = new Map<string,Mark>();
const papers = new Map<string,SixPaper>();
function add(number:number, slug:string, title:string, groups:Group[]) {
  const sourceId = `${number}-${slug}`;
  const questions = groups.flatMap(({topic,context="",items}) => items.map(([prompt,answer,explanation,other]): SixQuestion => {
    const id = sourceId + "-" + hash(JSON.stringify([context,prompt]));
    if(marks.has(id)) throw new Error("Duplicate question " + id);
    const expected = Array.isArray(answer) ? answer : [answer];
    const options = Array.isArray(other) ? shuffled([expected[0],...other],id).map((text,i) => ({text,id:String.fromCharCode(65+i)})) : [];
    const open = other === "open";
    marks.set(id, {expected: options.length ? [options.find(o => o.text === expected[0])!.id] : expected,
      explanation, open, options: options.map(o => o.id)});
    return {id,topic,context,prompt,options,kind:options.length ? "choice" : open ? "writing" : "fill",
      grading:open ? "reference" : "exact",inputCount:1};
  }));
  papers.set(sourceId,{sourceId,unit:number,title,questions});
}
lessons.forEach((lesson,i) => {
  const n = i+1;
  const {groups,recall} = drills(lesson);
  if(i<8) {
    add(n,"picture","看图练 5 题",[{topic:"看图理解与表达",items:pictures[i]}]);
    add(n,"listen","听力理解",listening[i]);
  }
  add(n,"meaning","词句辨义",groups);
  add(n,"spell","拼写巩固",recall);
  add(n,"practice","基础练习",lesson.practice);
  add(n,"test",i<8 ? "单元测评" : "项目测评",lesson.test);
  add(n,"advanced","提优拓展",lesson.advanced);
});
[...midterm,...finals].forEach((groups,i) => {
  add(11,["mid-a","mid-b","final-a","final-b"][i],
    `${i<2?"期中":"期末"}模拟卷 ${i%2?"B":"A"}`,[...listening[i+8],...groups]);
});
export const catalogue = [...papers.values()].map(({sourceId,unit,title,questions}) => ({
  slug:sourceId.slice(sourceId.indexOf("-")+1), unit,title,ids:questions.map(q=>q.id),
  topics:[...new Set(questions.map(q=>q.topic))],
}));
export const springPaper = (number:number,slug:string) => papers.get(`${number}-${slug}`);

export function gradeSpring(id:string,response:string) {
  const mark = marks.get(id);
  if(!mark || !response.trim() || (mark.options.length && !mark.options.includes(response))) throw new Error("无效题目或选项");
  const correct = mark.open ? null : mark.expected.some(value=>normalizeSixBankAnswer(value) === normalizeSixBankAnswer(response));
  return {correct, answer:mark.expected.join(" / "), explanation:mark.explanation};
}
