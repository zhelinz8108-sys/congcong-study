import { useEffect, useMemo, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import type { Word, Material } from "@/lib/types";
import type { VocabularyUnit } from "./vocabulary";
import { cleanMeaning, getWordUsageExamples, type SentenceInfo } from "./word-usage";
import { useSentenceAudio } from "./use-sentence-audio";
import type { WordUsageExample } from "./examples";
import s from "./sentence-content.module.css";

const EditWordForm = dynamic(() => import("./word-forms").then(module => module.EditWordForm));
const CUSTOM_PAGE_SIZE = 30;

type UnitContent = { words: Word[]; materials: Material[]; sentenceText: SentenceInfo | null };

export default function SentenceContent({ unit, onDeleteWord }: { unit: VocabularyUnit; onDeleteWord: () => void }) {
  const [content, setContent] = useState<UnitContent | null>(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);

  const endpoint = unit.custom
    ? `/api/words?subject_id=${encodeURIComponent(unit.subject_id)}&unassigned=1`
    : `/api/units/${encodeURIComponent(unit.id)}/content`;

  useEffect(() => {
    if (content) return;
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      try {
        const res = await fetch(endpoint, { signal });
        if (!res.ok) throw new Error();
        const data: UnitContent = await res.json();
        if (!Array.isArray(data.words)) throw new Error();
        if (!signal.aborted) setContent(unit.custom
          ? { words: data.words.filter(word => word.unit_id === null), materials: [], sentenceText: null }
          : data);
      } catch {
        if (!signal.aborted) setError(true);
      }
    }
    void load();
    return () => controller.abort();
  }, [content, retry, endpoint, unit.custom]);

  return (
    <div className={s.paper}>
      {content ? (
        <WordList content={content} unit={unit} onDeleteWord={onDeleteWord} />
      ) : error ? (
        <p role="alert" className={s.error}>
          单词加载失败。<button onClick={() => { setError(false); setRetry(n => n + 1); }}>重试</button>
        </p>
      ) : <p role="status" className={s.empty}>正在加载单词…</p>}
    </div>
  );
}

const paths = {
  sound: "M3 9h4l5-4v14l-5-4H3z M16 8a6 6 0 0 1 0 8 M19 5a10 10 0 0 1 0 14",
  stop: "M6 6h12v12H6z",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  edit: "M4 16 16 4c2-2 6 2 4 4L8 20l-5 1z M14 6l4 4 M13 21h8",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6",
  down: "m6 9 6 6 6-6",
  repeat: "M5 7h12l-3-3 M19 17H7l3 3 M17 7l-3 3 M7 17l3-3",
  trash: "M4 6h16 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7",
};

function Icon({ name }: { name: keyof typeof paths }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18"
    fill={name === "stop" ? "currentColor" : "none"} stroke="currentColor"
    strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}

function useCover(language: string) {
  const [active, setActive] = useState(false);
  const [shown, setShown] = useState(new Set<string>());
  function toggle() {
    setActive(!active);
    setShown(new Set());
  }
  function forItem(id: string) {
    return {
      active, language,
      hidden: active && !shown.has(id),
      flip() {
        setShown(previous => {
          const next = new Set(previous);
          if (next.has(id)) next.delete(id);
          else next.add(id);
          return next;
        });
      },
    };
  }
  return { language, active, toggle, forItem };
}

type Cover = { language: string; active: boolean; hidden: boolean; flip: () => void };
type Audio = ReturnType<typeof useSentenceAudio>;

function Reveal({ cover, children }: { cover: Cover; children: ReactNode }) {
  if (!cover.active) return children;
  return <button type="button" className={s.reveal} onClick={cover.flip} aria-expanded={!cover.hidden}
    title={cover.hidden ? "点开" + cover.language : "再次遮住" + cover.language}>
    {cover.hidden ? <><Icon name="eye" />点开{cover.language}</> : children}
  </button>;
}

function Speak({ audio, id, text, label, rate }: {
  audio: Audio; id: string; text: string; label: string; rate: number;
}) {
  const playing = audio.playing === id;
  const action = playing ? "停止朗读" : label;
  return <button className={s.speaker} type="button" onClick={() => audio.speak(text, id, rate)}
    title={action} aria-label={action} aria-pressed={playing}>
    <Icon name={playing ? "stop" : "sound"} />
  </button>;
}

const normalize = (word: string) => word.trim().toLowerCase().replace(/’/g, "'");

// A translation or saved meaning can contain the English answer too.
function translationCover(text: string, en: Cover, zh: Cover) {
  return en.hidden && /[a-z]/i.test(text) ? en : zh;
}

function Sentence({ info, audioSrc, audio: { audioRef, onPlay, speak, toggleSentence, playing: playingId }, words, en, zh }: {
  info: SentenceInfo | null; audioSrc?: string | null; audio: Audio; words: Word[]; en: Cover; zh: Cover;
}) {
  const indexed = useMemo(() => new Map(words.map(word => [normalize(word.word), word])), [words]);
  if (!info?.english && !audioSrc) return null;
  const playing = playingId === "sentence";
  return <section className={s.sentence} aria-label="整句跟读">
    {info?.english && <p className={s.line}>
      <Reveal cover={en}>
        <span lang="en">{en.active ? info.english : info.english.split(/([a-z]+(?:['’-][a-z]+)*)/i).map((part, index) => {
          const match = indexed.get(normalize(part));
          if (!match || !part.trim()) return part;
          return <button type="button" key={index} className={s.token} aria-pressed={playingId === match.id}
            onClick={() => speak(match.word, match.id, 0.85)}>{part}</button>;
        })}</span>
      </Reveal>
    </p>}
    {info?.chinese && <p className={s.translation}>
      <Reveal cover={translationCover(info.chinese, en, zh)}>{info.chinese}</Reveal>
    </p>}
    <div className={s.sentenceControls}>
      <button type="button" className={s.play} aria-pressed={playing}
        onClick={() => audioSrc ? toggleSentence() : info && speak(info.english, "sentence", .85)}>
        <Icon name={playing ? "stop" : "sound"} />{playing ? "停止整句" : "播放整句"}
      </button>
      {audioSrc && <details className={s.player}>
        <summary>播放进度<Icon name="down" /></summary>
        <audio ref={audioRef} controls preload="metadata" src={audioSrc}
          data-sentence-card-audio="true" onPlay={onPlay} />
      </details>}
    </div>
  </section>;
}

function wordExamples(word: Word, group: string, sentence: SentenceInfo | null, meaning: string) {
  const usages = getWordUsageExamples(word, group, sentence, meaning);
  // The sentence already appears above the list. Put its context last.
  const examples = usages.filter(item => item.label !== "原句应用");
  examples.push(...usages.filter(item => item.label === "原句应用"));
  const saved = word.example?.trim();
  if (saved) {
    const pair = /^([^\p{Script=Han}]+[.!?])\s*(\p{Script=Han}[\s\S]*)$/u.exec(saved);
    const phrase = pair?.[1] ?? saved;
    const chinese = pair?.[2] ?? "";
    const repeated = usages.some(item =>
      item.phrase === phrase && (!chinese || item.chinese.replace(/^原句：/, "") === chinese)
    );
    if (!repeated) examples.unshift({ phrase, chinese, label: "例句" });
  }
  return examples;
}

function Examples({ id, examples, en, zh, audio }: {
  id: string; examples: WordUsageExample[]; en: Cover; zh: Cover; audio: Audio;
}) {
  const [index, setIndex] = useState(0);
  const item = examples[index];
  const key = id + "-usage-" + index;
  // A saved example can contain both languages in a single unstructured field.
  const mixed = /\p{Script=Han}/u.test(item.phrase);
  const cover = mixed && zh.hidden ? zh : en;
  return <div className={s.examples}>
    <div className={s.exampleHead}>
      <span>{zh.hidden ? "用法" : item.label || "常用搭配"}</span>
      {examples.length > 1 && <button type="button" onClick={() => {
        if (audio.playing === key) audio.speak(item.phrase, key, .82);
        setIndex((index + 1) % examples.length);
      }}>
        {index + 1}/{examples.length} <Icon name="repeat" />换一个
      </button>}
    </div>
    <div className={s.usage} aria-live="polite">
      <Speak audio={audio} id={key} text={item.phrase} rate={.82}
        label={cover.hidden ? "播放用法" : "播放短语 " + item.phrase} />
      <div>
        <p><Reveal cover={cover}><span lang={mixed ? undefined : "en"}>{item.phrase}</span></Reveal></p>
        {item.chinese && <p className={s.translation}>
          <Reveal cover={translationCover(item.chinese, en, zh)}>{item.chinese.replace(/^原句：/, "")}</Reveal>
        </p>}
        {item.note && !zh.hidden && !en.hidden && <p className={s.note}>{item.note}</p>}
      </div>
    </div>
  </div>;
}

function WordList({ content, unit, onDeleteWord }: { content: UnitContent; unit: VocabularyUnit; onDeleteWord: () => void }) {
  const [words, setWords] = useState(content.words ?? []);
  const sentenceInfo = content.sentenceText;
  const audioSrc = content.materials?.find(material => material.file_type === "audio")?.file_path;
  const audio = useSentenceAudio();
  const [managing, setManaging] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const chinese = useCover("中文");
  const english = useCover("英文");

  const handleDelete = async (wordId: string) => {
    setDeleting(true);
    setDeleteError(false);
    try {
      const res = await fetch(`/api/words/${encodeURIComponent(wordId)}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      setWords(prev => prev.filter(w => w.id !== wordId));
      onDeleteWord();
    } catch {
      setDeleteError(true);
    } finally {
      setDeleteConfirm(null);
      setDeleting(false);
    }
  };

  const filtered = useMemo(() => {
    if (!unit.custom) return [...words].sort((a, b) => a.sort_order - b.sort_order);
    const query = search.trim().toLocaleLowerCase();
    return query ? words.filter(w => `${w.word} ${w.meaning}`.toLocaleLowerCase().includes(query)) : words;
  }, [words, search, unit.custom]);
  const lastPage = Math.max(0, Math.ceil(filtered.length / CUSTOM_PAGE_SIZE) - 1);
  const currentPage = Math.min(page, lastPage);
  const offset = unit.custom ? currentPage * CUSTOM_PAGE_SIZE : 0;
  const rows = useMemo(() => {
    const visible = unit.custom ? filtered.slice(offset, offset + CUSTOM_PAGE_SIZE) : filtered;
    return visible.map(w => {
      const cleaned = cleanMeaning(w.meaning);
      const examples = wordExamples(w, unit.group_name, sentenceInfo, cleaned);
      return { w, meaning: cleaned || w.meaning || "", examples };
    });
  }, [filtered, offset, unit.custom, unit.group_name, sentenceInfo]);

  function changePage(value: number) {
    setPage(value);
    setDeleteConfirm(null);
    setExpanded(null);
  }

  return (
    <>
      {unit.custom ? <label className={s.search}>
        <Icon name="search" />
        <input type="search" aria-label="搜索自定义单词" placeholder="搜索单词或释义" value={search}
          disabled={deleting || !!editing}
          onChange={event => { setSearch(event.target.value); changePage(0); }} />
      </label> :
        <Sentence info={sentenceInfo} words={words} audio={audio} audioSrc={audioSrc}
          en={english.forItem("@sentence")} zh={chinese.forItem("@sentence")} />}
      {audio.error && <p role="alert" className={s.error}>{audio.error}</p>}
      {deleteError && <p role="alert" className={s.error}>删除失败，请重试。</p>}
      {!!words.length && <div className={s.toolbar} role="group" aria-label="单词工具">
        {[chinese, english].map(cover => <button key={cover.language} type="button" onClick={cover.toggle}
          className={s.hide} aria-pressed={cover.active} disabled={!!editing || deleting}>
          <Icon name="eye" />遮住{cover.language}
        </button>)}
        <button type="button" className={s.manage} aria-pressed={managing} disabled={!!editing || deleting}
          onClick={() => { setManaging(!managing); setDeleteConfirm(null); setExpanded(null); }}>
          <Icon name="edit" />{managing ? "完成" : "管理"}
        </button>
      </div>}
      {unit.custom && lastPage > 0 && (
        <div className={s.pages}>
          <button type="button" disabled={!offset || !!editing || deleting} onClick={() => changePage(currentPage - 1)}>上一页</button>
          <span>{currentPage + 1} / {lastPage + 1} 页 · {filtered.length} 词</span>
          <button type="button" disabled={currentPage === lastPage || !!editing || deleting} onClick={() => changePage(currentPage + 1)}>下一页</button>
        </div>
      )}
      <ol className={s.list} start={offset + 1}>
        {rows.map(({ w, meaning, examples }, idx) => {
          const en = english.forItem(w.id);
          const zh = chinese.forItem(w.id);
          const index = offset + idx + 1;
          const open = expanded === w.id;
          if (editing === w.id) {
            return <li key={w.id}><EditWordForm
              initial={w} onCancel={() => setEditing(null)} onSave={fields => {
                setWords(list => list.map(item => item.id === w.id ? { ...item, ...fields } : item));
                setEditing(null);
                if (search) setPage(0);
              }}
            /></li>;
          }
          return <li key={w.id} className={s.row} data-playing={audio.playing === w.id}>
            <div className={s.wordLine}>
              <span className={s.number} aria-hidden="true">{String(index).padStart(2, "0")}</span>
              <Speak audio={audio} id={w.id} text={w.word} rate={.85}
                label={en.hidden ? `播放第 ${index} 个单词` : "播放 " + w.word} />
              <div className={s.definition}>
                <div className={s.word}>
                  <Reveal cover={en}>
                    <span lang="en">{w.word}</span>
                    {w.phonetic && <span lang="en-fonipa" className={s.ipa}>{w.phonetic}</span>}
                  </Reveal>
                </div>
                <div className={s.meaning}><Reveal cover={translationCover(meaning, en, zh)}>{meaning}</Reveal></div>
              </div>
              {!managing && examples.length > 0 && <button className={s.more} type="button" aria-expanded={open}
                onClick={() => setExpanded(open ? null : w.id)}>
                用法<Icon name="down" />
              </button>}
            </div>
            {open && examples.length > 0 && <Examples id={w.id} examples={examples} audio={audio} en={en} zh={zh} />}
            {managing && <div className={s.actions}>
              {deleteConfirm === w.id ? <>
                <span>确定删除{en.hidden ? `第 ${index} 个词` : `「${w.word}」`}？</span>
                <button type="button" disabled={deleting} className={s.danger} onClick={() => handleDelete(w.id)}>确认</button>
                <button type="button" disabled={deleting} onClick={() => setDeleteConfirm(null)}>取消</button>
              </> : <>
                {unit.custom && <button type="button" disabled={!!editing || !!deleteConfirm || deleting}
                  onClick={() => setEditing(w.id)}><Icon name="edit" />编辑</button>}
                <button type="button" title="删除单词" disabled={!!editing || !!deleteConfirm || deleting}
                  onClick={() => setDeleteConfirm(w.id)}><Icon name="trash" />删除</button>
              </>}
            </div>}
          </li>;
        })}
      </ol>
      {rows.length === 0 && <p className={s.empty}>{search ? "没有匹配的单词" : "暂无单词"}</p>}
    </>
  );
}
