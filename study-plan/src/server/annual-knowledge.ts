import "server-only";
import { brotliDecompressSync } from "node:zlib";
import editions from "@/data/annual-knowledge-editions.json";
import type { AnnualBook, AnnualSubject } from "@/lib/annual-knowledge";
import { readReviewFile } from "./grade-six-reviews";

const books = new Map<AnnualSubject, Promise<AnnualBook>>();

export function readAnnualBook(subject: AnnualSubject): Promise<AnnualBook> {
  const cached = books.get(subject);
  if (cached) return cached;
  const edition = editions[subject];
  const pending = readReviewFile(edition).then(bytes => {
    const json = brotliDecompressSync(bytes, { maxOutputLength: 4 * 1024 * 1024 });
    const book: AnnualBook = JSON.parse(json.toString("utf8"));
    if (book.subject !== subject || book.sections.length !== edition.sections ||
        new Set(book.sections.map(section => section.slug)).size !== edition.sections) {
      throw new Error("Annual knowledge sections do not match the published edition");
    }
    return book;
  }).catch(error => {
    books.delete(subject);
    throw error;
  });
  books.set(subject, pending);
  return pending;
}

export async function getEnglishChapters() {
  const { sections } = await readAnnualBook("english");
  return sections.map(({ slug, title, subtitle, group, terms }) => ({ slug, title, subtitle, group, terms }));
}
