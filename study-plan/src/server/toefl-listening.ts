import path from 'node:path';
import data from '@/data/toefl-listening-6-6.json';
import { toeflClipAsset } from '@/lib/toefl-listening';

const assets = new Map<string, { filename: string; type: string }>([
  ...data.clips.map(clip => [toeflClipAsset(clip.id), { filename: `${toeflClipAsset(clip.id)}.m4a`, type: 'audio/mp4' }] as const),
  ...data.questions.map(question => [question.id, { filename: `${question.id}.png`, type: 'image/png' }] as const),
  ['continuous', { filename: 'continuous.m4a', type: 'audio/mp4' }] as const,
]);

export function toeflAsset(asset: string) {
  const entry = assets.get(asset);
  if (!entry) return null;
  const root = process.env.TOEFL_LISTENING_ROOT || path.join(process.cwd(), 'content/toefl-listening/6.6');
  return { ...entry, file: path.join(root, entry.filename) };
}
