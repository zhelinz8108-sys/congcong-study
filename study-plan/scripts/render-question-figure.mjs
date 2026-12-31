import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve, dirname } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import { appRoot } from "./holiday-math-test-utils.mjs";
const require = createRequire(import.meta.url);
const modules = new Map();
const read = file => readFileSync(resolve(appRoot,file), "utf8");
function component(file) {
  if (modules.has(file)) return modules.get(file);
  const exports = {};
  const code = ts.transpileModule(read(file), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  new Function("exports","require",code)(exports, name=>{
    if (name.endsWith(".css")) return { default: {figure:"figure"} };
    if (!name.startsWith(".")) return require(name);
    const base = resolve(appRoot, dirname(file), name);
    return component(base+(existsSync(base+".tsx")?".tsx":".ts"));
  });
  modules.set(file,exports);
  return exports;
}
const {QuestionFigure} = component("src/components/question-figure.tsx");
export const renderQuestionFigure = props => renderToStaticMarkup(createElement(QuestionFigure,props));
