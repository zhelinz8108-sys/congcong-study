import "server-only";
import type { Series } from "@/lib/six-lower";
import { halfChoicePaper } from "../math-final-choices";
import { getBook, getLegacyBook, getPriorBook } from "./books";
import { readRecord, type Location } from "./records";
import updates from "./edition-v3.json";

type Edition = Location["edition"];

// A practice attempt covers one exercise. An exam attempt covers the entire paper.
const revisedItems = new Set(updates.map(({ series, book, item }) =>
  [series, book, series === "practice" ? item : 0].join(":"),
));
export function revised(series: Series, book: number, item: number) {
  return revisedItems.has([series, book, item].join(":"));
}

export function bookAt(edition: Edition, series: Series, book: number, item: number) {
  if (edition === 4) {
    if (series !== "final" || book < 7) throw new Error("Unknown final edition");
    return halfChoicePaper(getBook(series, book, item), book);
  }
  const get = edition === 1 ? getLegacyBook : edition === 2 ? getPriorBook : getBook;
  return get(series, book, item);
}

export async function resumeBook(
  location: Omit<Location, "edition">,
  requested?: Edition,
) {
  const { series, book, item } = location;
  const changed = requested !== 1 && revised(series, book, item);
  const load = async (edition: Edition) => {
    const paper = bookAt(edition, series, book, item);
    const initial = await readRecord({ ...location, edition }, paper);
    const started = !!initial.submittedAt || Object.keys(initial.values).length > 0;
    return { edition, paper, initial, started, changed };
  };
  if (series === "final" && book >= 7 && requested !== 1) {
    const [previous, third, current] = await Promise.all([
      load(2), changed ? load(3) : undefined, load(4),
    ]);
    const historical = previous.started ? previous : third ?? previous;
    const selected = requested === 2 ? previous : requested === 3 ? third ?? previous :
      requested === 4 || current.started || !historical.started ? current : historical;
    const history = [previous, third].filter(v => v?.started).map(v=>v!.edition);
    return {...selected, changed:false, alternate:false, history, choices:true};
  }
  if (!changed) return { ...await load(requested === 1 ? 1 : 2), alternate: false };
  const [prior, current] = await Promise.all([load(2), load(3)]);
  const usePrior = requested === 2 || (requested === undefined && prior.started);
  return {
    ...(usePrior ? prior : current),
    alternate: usePrior ? current.started : prior.started,
  };
}
