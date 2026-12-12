import Image from "next/image";
import { scenes } from "@/lib/english-knowledge-guide";
import styles from "./english-knowledge-guide.module.css";

export function KnowledgePicture({ scene, eager = false }: { scene: number; eager?: boolean }) {
  return <Image src={`/english-knowledge/${scene}.webp`} alt={scenes[scene].alt}
    width={762} height={506} unoptimized loading={eager ? "eager" : "lazy"} />;
}

export function PicturePrompt({ scene }: { scene: number }) {
  const { question, model, meaning } = scenes[scene];
  return <figure className={styles.prompt} data-picture-prompt={scene}>
    <KnowledgePicture scene={scene} eager />
    <figcaption>
      <strong>看图说一说</strong>
      <p lang="en">{question}</p>
      <details>
        <summary>看看参考表达</summary>
        <p lang="en">{model}</p>
        <span>{meaning}</span>
      </details>
    </figcaption>
  </figure>;
}

const pictureWords: Record<number, [string, string, string]> = {
  1: ["跑鞋和奖牌", "running shoes · a medal", "She put on her running shoes and won a medal."],
  2: ["钱包和钥匙", "a wallet · a key", "I found a wallet and a key under the tree."],
  3: ["显微镜和树叶", "a microscope · a leaf", "We looked at a leaf under a microscope."],
  4: ["灯笼和饺子", "a lantern · dumplings", "We hung up a red lantern and made dumplings."],
  5: ["回收箱和塑料瓶", "a recycling bin · a plastic bottle", "Put the empty plastic bottle in the recycling bin."],
  6: ["自行车和风力发电机", "a bicycle · a wind turbine", "I rode my bicycle past a wind turbine."],
  7: ["铁罐和画笔", "a tin can · a paintbrush", "Use a paintbrush to paint flowers on the tin can."],
  8: ["相机和照片", "a camera · photos", "My grandpa took these photos with his old camera."],
};

export function PictureWords({ unit }: { unit: number }) {
  const [meaning, words, example] = pictureWords[unit];
  return <figure className={`${styles.prompt} ${styles.words}`} data-picture-words={unit}>
    <Image src={`/english-knowledge/word-${unit}.webp`} alt={meaning} width={512} height={384} unoptimized />
    <figcaption>
      <strong>看图认词</strong>
      <p>{meaning}，用英语怎么说？</p>
      <details>
        <summary>核对单词和例句</summary>
        <p lang="en">{words}</p>
        <span lang="en">{example}</span>
      </details>
    </figcaption>
  </figure>;
}
