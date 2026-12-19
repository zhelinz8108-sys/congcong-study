"use client";

import { positionForPrompt, promptText } from "../lib/math-position-prompt";
import type { BankNativeContent } from "../lib/grade6-bank-native-types";
import type { PositionDiagram } from "../lib/position-diagrams";
import { FigureFrame, PositionFigure } from "./position-figure";
import { construction } from "./math-diagrams/constructions";
import { solids } from "./math-diagrams/solids";
import { roundShapes } from "./math-diagrams/round";
import { flatShapes, journeys, scaleDrawing, transforms } from "./math-diagrams/plane";
import { quantities } from "./math-diagrams/quantities";

function nativeStem(content: BankNativeContent) {
  return content.blocks.flatMap(block=>block.type==="paragraph" ?
    block.content.map(part=>part.type==="text"?part.value:"□").join("") : []).filter(line=>!/^\s*[A-F][．.、]/.test(line)).join(" ");
}

type Props = { stem: string; id?: string; native?: BankNativeContent; position?: PositionDiagram };

export function QuestionFigure({ stem, id, native, position }: Props) {
  if (position) return <PositionFigure diagram={position}/>;
  if (native?.blocks.some(block=>block.type==="diagram" || block.type==="drawing")) return null;
  const t = promptText(native ? nativeStem(native) : stem).replace(/小圆家/g,"家").replace(/\$?\\frac\{(\d+)\}\{(\d+)\}\$?/g,"$1/$2");
  if (/自编一道|列出.{0,20}最容易混淆/.test(t)) return null;
  const exact = construction(id);
  if (exact) return <FigureFrame {...exact}/>;
  if (/[南北]偏|[东西]偏|数对|坐标|格点|观测点|方位|偏角|方向角|[向往朝沿正][东西南北]|方向.{0,8}距离|距离.{0,8}方向/.test(t)) {
    const map = positionForPrompt(t);
    if (map) return <PositionFigure diagram={map}/>;
  }
  const plot = solids(t) ?? roundShapes(t) ?? scaleDrawing(t) ?? flatShapes(t) ?? transforms(t) ?? journeys(t) ?? quantities(t);
  if (plot) return <FigureFrame {...plot}/>;
  return <PositionFigure diagram={positionForPrompt(t)}/>;
}
