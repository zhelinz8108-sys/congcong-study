import index from "@/data/chinese-six-index.json";
import { plans } from "./units";

function lookup(id: string) {
  const item = index.items.find(entry => entry.id === id);
  if (!item) throw new Error("Missing Chinese course item " + id);
  return { id, title: item.title };
}

const pad = (n: number) => String(n).padStart(2, "0");
const skills = index.skills.map(({ number, title }) => ({ id: "skill-" + pad(number), title }));
export const sentences = index.items.filter(i => i.module === "sentences").map(({ id, title }) => ({ id, title }));

export const units = plans.map(({ recall, skill, ...unit }) => {
  const reading = index.items.filter(item => item.module === "reading").slice((unit.id - 1) * 5, unit.id * 5);
  const writing = index.items.filter(item => item.module === "writing" && item.unit === unit.id);
  return {
    ...unit,
    passages: recall.map(([n, question, answer]) => ({
      ...lookup(n === "garden" ? "garden-" + unit.id : "lesson-" + pad(n)), question, answer,
    })),
    skill: skills[skill - 1],
    reading: reading.map(item => lookup(item.id)),
    writingTopic: writing[0].group,
    models: writing.map(item => lookup(item.id)),
  };
});

export type Unit = (typeof units)[number];

export const sections = [
  { label: "课文与园地", groups: units.map(u => ({ title: u.title, items: u.passages, unit: u.id })) },
  { label: "句子专项", groups: [{ title: "句子专项", items: sentences }] },
  { label: "阅读方法", groups: [{ title: "阅读方法", items: skills }] },
  { label: "阅读训练", groups: units.map(u => ({ title: u.title, items: u.reading, unit: u.id })) },
  { label: "拓展习作", groups: units.map(u => ({ title: u.writingTopic, items: u.models, unit: u.id })) },
].map(section => ({
  label: section.label,
  groups: section.groups.map(group => ({
    title: group.title,
    unit: "unit" in group ? group.unit : undefined,
    items: group.items.map(({ id, title }) => ({ id, title })),
  })),
}));

export type Section = (typeof sections)[number];
