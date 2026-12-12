import { NextRequest, NextResponse } from "next/server";
import { boundedBody, RequestTooLarge } from "@/server/bounded-body";
import { parseWords } from "@/server/parse-word-list";
import { importWords, MAX_WORD_ROWS, parseImportRows } from "@/server/word-import";

// Leave room for multipart overhead below Next Proxy's 10 MiB buffer.
const maxBytes = 9 * 1024 * 1024;
function tooLarge() {
  return NextResponse.json({ error: "单次导入最多 9 MB、10,000 个单词，请拆分后重试。" }, { status: 413 });
}

async function extractTextFromPDF(buffer: ArrayBuffer): Promise<string> {
  const { extractText } = await import("unpdf");
  const result = await extractText(new Uint8Array(buffer));
  const text = result.text;
  return Array.isArray(text) ? text.join("\n") : (text || "");
}

export async function POST(req: NextRequest) {
  let formData: FormData;
  try {
    const body = boundedBody(req, maxBytes + 64 * 1024);
    formData = await new Response(body, { headers: req.headers }).formData();
  } catch (error) {
    if (error instanceof RequestTooLarge) return tooLarge();
    return NextResponse.json({ error: "请提交文件或单词列表" }, { status: 400 });
  }
  const file = formData.get("file");
  if (formData.get("mode") === "import") {
    const subjectId = formData.get("subject_id");
    const json = formData.get("words");
    if (typeof subjectId !== "string" || !subjectId || typeof json !== "string") {
      return NextResponse.json({ error: "请提供学科和单词列表" }, { status: 400 });
    }
    let input;
    if (Buffer.byteLength(json) > maxBytes) return tooLarge();
    try {
      input = parseImportRows(json);
    } catch (error) {
      if (error instanceof RequestTooLarge) return tooLarge();
      input = null;
    }
    if (!input) return NextResponse.json({ error: "请检查单词列表格式" }, { status: 400 });

    try {
      const result = await importWords(subjectId, input);
      if (!result) return NextResponse.json({ error: "未找到学科" }, { status: 404 });
      return NextResponse.json(result);
    } catch {
      return NextResponse.json({ error: "导入失败，请稍后重试" }, { status: 500 });
    }
  }

  if (!file || typeof file === "string") {
    return NextResponse.json({ error: "请上传文件" }, { status: 400 });
  }

  if (file.size > maxBytes) return tooLarge();
  let text = "";
  const name = file.name.toLowerCase();

  try {
    if (file.type === "application/pdf" || name.endsWith(".pdf")) {
      const buffer = await file.arrayBuffer();
      text = await extractTextFromPDF(buffer);
    } else {
      text = await file.text();
    }
  } catch {
    return NextResponse.json({ error: "文件解析失败，请检查文件格式" }, { status: 500 });
  }

  if (Buffer.byteLength(text) > maxBytes) return tooLarge();
  const parsedWords = parseWords(text, name);
  if (parsedWords.length > MAX_WORD_ROWS || Buffer.byteLength(JSON.stringify(parsedWords)) > maxBytes) {
    return tooLarge();
  }

  return NextResponse.json({
    parsed: parsedWords.length,
    preview: parsedWords,
    filename: file.name,
  });
}
