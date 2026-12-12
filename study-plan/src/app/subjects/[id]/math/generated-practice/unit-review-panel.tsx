import { memo } from "react";
import Image from "next/image";
import { MathText } from "@/components/math-text";
import type { MathGeneratedUnit } from "@/lib/math-generated-practice";
import {
  buildChecklistSpeechText,
  buildSectionSpeechText,
  buildUnitReviewSpeechSegments,
  type SpeechPayload,
} from "@/lib/math-review-speech";
import { useReviewSpeech } from "./use-review-speech";

const GENERATED_MATH_AUDIO_BASE = "/generated-audio/math";

const mathAudioSrc = (speechId: string) => `${GENERATED_MATH_AUDIO_BASE}/${speechId}.mp3`;

function SpeechButton({
  speechId,
  text,
  label,
  audioSrc,
  playingSpeechId,
  speechAvailable,
  onPlay,
}: {
  speechId: string;
  text: SpeechPayload;
  label: string;
  audioSrc?: string;
  playingSpeechId: string | null;
  speechAvailable: boolean;
  onPlay: (speechId: string, text: SpeechPayload, audioSrc?: string) => void;
}) {
  const isPlaying = playingSpeechId === speechId;

  return (
    <button
      type="button"
      disabled={!speechAvailable && !audioSrc}
      onClick={() => onPlay(speechId, text, audioSrc)}
      className={`w-fit rounded-full border px-3 py-1.5 text-xs font-black transition ${
        isPlaying
          ? "border-neutral-900 bg-neutral-950 text-white"
          : "border-amber-200 bg-white text-amber-700 hover:border-amber-300 hover:bg-amber-50"
      } disabled:cursor-not-allowed disabled:opacity-40`}
    >
      {isPlaying ? "停止" : label}
    </button>
  );
}

// Question selection and drafts are owned by the session, never the review.
export const UnitReviewPanel = memo(function UnitReviewPanel({
  unit,
  compact = false,
}: {
  unit: MathGeneratedUnit;
  compact?: boolean;
}) {
  const { playingSpeechId, speechAvailable, onPlaySpeech } = useReviewSpeech();
  const fullSpeechId = `${unit.id}-review-full`;

  return (
    <section
      className={`rounded-2xl border border-amber-100 bg-amber-50/70 ${
        compact ? "p-4" : "p-5"
      }`}
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.18em] text-amber-700">
            课前复习
          </p>
          <h3 className="mt-2 text-lg font-black tracking-tight text-neutral-950">
            {unit.shortTitle}知识总结
          </h3>
        </div>
        <span className="w-fit rounded-full bg-white px-3 py-1 text-xs font-bold text-amber-700">
          先复习，再做题
        </span>
        <SpeechButton
          speechId={fullSpeechId}
          text={buildUnitReviewSpeechSegments(unit)}
          label="听完整讲解"
          audioSrc={mathAudioSrc(fullSpeechId)}
          playingSpeechId={playingSpeechId}
          speechAvailable={speechAvailable}
          onPlay={onPlaySpeech}
        />
      </div>

      {unit.reviewImages?.length ? (
        <div className="mt-5 grid gap-4">
          {unit.reviewImages.map((image) => (
            <figure
              key={image.src}
              className="overflow-hidden rounded-2xl border border-white bg-white shadow-sm"
            >
              <Image
                src={image.src}
                alt={image.alt}
                width={1200}
                height={1800}
                sizes={compact ? "(max-width: 768px) 100vw, 900px" : "(max-width: 1280px) 100vw, 1120px"}
                className="h-auto w-full"
              />
              <figcaption className="border-t border-amber-50 px-4 py-3 text-xs font-bold leading-5 text-amber-800">
                {image.caption}
              </figcaption>
            </figure>
          ))}
        </div>
      ) : (
        <figure className="mt-5 overflow-hidden rounded-2xl border border-white bg-white shadow-sm">
          <div className={`relative w-full ${compact ? "aspect-[16/7]" : "aspect-video"}`}>
            <Image
              src={unit.visual.src}
              alt={unit.visual.alt}
              fill
              sizes={compact ? "(max-width: 768px) 100vw, 900px" : "(max-width: 1024px) 100vw, 960px"}
              className="object-cover"
            />
          </div>
          <figcaption className="border-t border-amber-50 px-4 py-3 text-xs font-bold leading-5 text-amber-800">
            {unit.visual.caption}
          </figcaption>
        </figure>
      )}

      <div className="mt-4 rounded-2xl bg-white/70 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <p className="max-w-4xl text-sm leading-7 text-neutral-700">
            <MathText text={unit.review.overview} />
          </p>
          <SpeechButton
            speechId={`${unit.id}-review-overview`}
            text={`单元概览。${unit.review.overview}`}
            label="听概览"
            audioSrc={mathAudioSrc(`${unit.id}-review-overview`)}
            playingSpeechId={playingSpeechId}
            speechAvailable={speechAvailable}
            onPlay={onPlaySpeech}
          />
        </div>
      </div>

      <div className="mt-5 grid gap-4">
        <div className="rounded-2xl bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h4 className="text-sm font-black text-neutral-950">核心知识点</h4>
            <SpeechButton
              speechId={`${unit.id}-review-knowledge-all`}
              text={[
                "核心知识点。",
                ...unit.review.knowledge.map((section) => buildSectionSpeechText("知识点", section)),
              ].join(" ")}
              label="听知识点"
              audioSrc={mathAudioSrc(`${unit.id}-review-knowledge-all`)}
              playingSpeechId={playingSpeechId}
              speechAvailable={speechAvailable}
              onPlay={onPlaySpeech}
            />
          </div>
          <div className="mt-3 space-y-4">
            {unit.review.knowledge.map((section, index) => (
              <div key={section.title}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-bold text-blue-700">{section.title}</p>
                  <SpeechButton
                    speechId={`${unit.id}-review-knowledge-${index + 1}`}
                    text={buildSectionSpeechText("知识点", section)}
                    label="听本段"
                    audioSrc={mathAudioSrc(`${unit.id}-review-knowledge-${index + 1}`)}
                    playingSpeechId={playingSpeechId}
                    speechAvailable={speechAvailable}
                    onPlay={onPlaySpeech}
                  />
                </div>
                <ul className="mt-2 space-y-2 text-sm leading-6 text-neutral-700">
                  {section.items.map((item) => (
                    <li key={item} className="flex gap-2">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500" />
                      <span>
                        <MathText text={item} />
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h4 className="text-sm font-black text-neutral-950">解题思路</h4>
              <SpeechButton
                speechId={`${unit.id}-review-strategies-all`}
                text={[
                  "解题思路。",
                ...unit.review.strategies.map((section) => buildSectionSpeechText("解题思路", section)),
              ].join(" ")}
              label="听思路"
              audioSrc={mathAudioSrc(`${unit.id}-review-strategies-all`)}
              playingSpeechId={playingSpeechId}
              speechAvailable={speechAvailable}
              onPlay={onPlaySpeech}
            />
          </div>
          <div className="mt-3 space-y-4">
              {unit.review.strategies.map((section, index) => (
                <div key={section.title}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-bold text-emerald-700">{section.title}</p>
                    <SpeechButton
                      speechId={`${unit.id}-review-strategy-${index + 1}`}
                      text={buildSectionSpeechText("解题思路", section)}
                      label="听本段"
                      audioSrc={mathAudioSrc(`${unit.id}-review-strategy-${index + 1}`)}
                      playingSpeechId={playingSpeechId}
                      speechAvailable={speechAvailable}
                      onPlay={onPlaySpeech}
                    />
                  </div>
                  <ul className="mt-2 space-y-2 text-sm leading-6 text-neutral-700">
                    {section.items.map((item) => (
                      <li key={item} className="flex gap-2">
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                        <span>
                          <MathText text={item} />
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-4">
            <div className="rounded-2xl bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h4 className="text-sm font-black text-rose-700">易错提醒</h4>
                <SpeechButton
                  speechId={`${unit.id}-review-mistakes`}
                  text={buildChecklistSpeechText("易错提醒", unit.review.commonMistakes)}
                  label="听易错"
                  audioSrc={mathAudioSrc(`${unit.id}-review-mistakes`)}
                  playingSpeechId={playingSpeechId}
                  speechAvailable={speechAvailable}
                  onPlay={onPlaySpeech}
                />
              </div>
              <ul className="mt-3 space-y-2 text-sm leading-6 text-neutral-700">
                {unit.review.commonMistakes.map((item) => (
                  <li key={item} className="flex gap-2">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500" />
                    <span>
                      <MathText text={item} />
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h4 className="text-sm font-black text-amber-700">做题前检查</h4>
                <SpeechButton
                  speechId={`${unit.id}-review-checklist`}
                  text={buildChecklistSpeechText("做题前检查", unit.review.beforePractice)}
                  label="听检查"
                  audioSrc={mathAudioSrc(`${unit.id}-review-checklist`)}
                  playingSpeechId={playingSpeechId}
                  speechAvailable={speechAvailable}
                  onPlay={onPlaySpeech}
                />
              </div>
              <ol className="mt-3 space-y-2 text-sm leading-6 text-neutral-700">
                {unit.review.beforePractice.map((item, index) => (
                  <li key={item} className="flex gap-2">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-100 text-xs font-black text-amber-700">
                      {index + 1}
                    </span>
                    <span>
                      <MathText text={item} />
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
});
