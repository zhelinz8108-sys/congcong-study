import { useMemo, useState } from "react";
import type { Unit } from "@/lib/types";
import { AddUnit } from "./add-unit";
import { groupUnits } from "./library-data";
import { UnitCard } from "./unit-card";
import { useWordPlayback } from "./use-word-playback";

type Props = { subjectId: string; color: string; initialUnits: Unit[] };

export default function UnitLibrary({ subjectId, color, initialUnits }: Props) {
  const [units, setUnits] = useState(initialUnits);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const sections = useMemo(() => groupUnits(units), [units]);
  const playback = useWordPlayback();

  function toggle(key: string) {
    setExpanded(previous => {
      const next = new Set(previous);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  return <>
    {sections.map(({ title, groups }) => {
      // Unnamed sections/groups have no toggle. They must always remain visible.
      const sectionKey = "section:" + title;
      const open = !title || expanded.has(sectionKey);
      return <div key={sectionKey}>
        {title && <h2>
          <button
            className="w-full mt-6 mb-3 px-3 py-3 bg-white rounded-2xl border border-stone-300 shadow-sm cursor-pointer hover:bg-stone-50 transition-colors flex items-center justify-between"
            onClick={() => toggle(sectionKey)}
            aria-expanded={open}
          >
            <span className="text-lg font-bold text-stone-700">{title}</span>
            <span className="flex items-center gap-2">
              <span className="text-sm text-stone-400">{groups.reduce((n, group) => n + group.items.length, 0)} 课</span>
              <span className="text-stone-400 text-sm">{open ? "▲" : "▼"}</span>
            </span>
          </button>
        </h2>}
        {open && groups.map(({ name, label, items }) => {
          const key = "group:" + name;
          const visible = !label || expanded.has(key);
          return <div key={key}>
            {label && <button
              id={`book-${name}`}
              aria-expanded={visible}
              onClick={event => {
                toggle(key);
                if (!visible) {
                  const target = event.currentTarget;
                  requestAnimationFrame(() => target.scrollIntoView({ behavior: "smooth", block: "start" }));
                }
              }}
              className={`w-full text-left mb-3 rounded-2xl border px-4 py-3 flex items-center justify-between hover:bg-stone-50 transition-colors cursor-pointer ${
                visible ? "bg-gradient-to-r from-blue-50 to-white border-blue-300 shadow-sm" : "bg-white border-stone-200"
              }`}
              style={{ borderLeftWidth: 4, borderLeftColor: color }}
            >
              <span className="flex flex-col gap-0.5">
                <span className="font-bold text-base">{label}</span>
                <span className="text-xs text-stone-400">{items.length} 个知识点</span>
              </span>
              <span className="text-stone-400 text-sm">{visible ? "▲" : "▼"}</span>
            </button>}
            {visible && <div className="space-y-5">
              {items.map(unit => <UnitCard key={unit.id} unit={unit} setUnits={setUnits} playback={playback} />)}
            </div>}
          </div>;
        })}
      </div>;
    })}
    <AddUnit subjectId={subjectId} empty={!units.length} onAdded={unit => setUnits(previous => [...previous, unit])} />
  </>;
}
