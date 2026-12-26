import "server-only";
import { story } from "./story";
import { information } from "./information";
import { classics } from "./classics";
import { writing } from "./writing";
import { language } from "./language";
import { groups, type Group, type Method, type MethodLink } from "./model";

export const lessons: Record<Group, Method[]> = { story, information, classics, language, writing };
export const directory: MethodLink[] = (Object.keys(groups) as Group[]).flatMap(group =>
  lessons[group].map(({ id, title, cue, topic }) => ({ id, title, cue, topic, group }))
);
