// Chapter metadata uses the original theme IDs. Keep those IDs stable as the palette changes.
export const NATIONAL_DAY_MATH_PALETTES = {
  blue: { id: "blue", accent: "#b44719", soft: "#fff9f2", tint: "#fff0df", border: "#eed9c7", marker: "#e98e55", practiceSoft: "#fff8e8", practiceAccent: "#855108", practiceBorder: "#efd9a2" },
  violet: { id: "violet", accent: "#97384b", soft: "#fff7f7", tint: "#ffedef", border: "#efc9c5", marker: "#d8818d", practiceSoft: "#fff5e9", practiceAccent: "#924617", practiceBorder: "#f0dac6" },
  apricot: { id: "apricot", accent: "#855108", soft: "#fffbf2", tint: "#fff4d9", border: "#efd9a2", marker: "#ecb450", practiceSoft: "#fff4ef", practiceAccent: "#983d2d", practiceBorder: "#efccbe" },
  mint: { id: "mint", accent: "#74432e", soft: "#fffbf6", tint: "#faebde", border: "#e6c6a9", marker: "#d59869", practiceSoft: "#fff4f4", practiceAccent: "#97384b", practiceBorder: "#efc9c5" },
  rose: { id: "rose", accent: "#9c402f", soft: "#fff7f2", tint: "#ffece3", border: "#efccbe", marker: "#e48b71", practiceSoft: "#fff8e8", practiceAccent: "#855108", practiceBorder: "#efd9a2" },
  indigo: { id: "indigo", accent: "#804915", soft: "#fffbf7", tint: "#ffefd5", border: "#edd0b2", marker: "#e9ad76", practiceSoft: "#fff4f4", practiceAccent: "#97384b", practiceBorder: "#efc9c5" },
} as const;

export const NATIONAL_DAY_MATH_SECTION_COLORS = {
  overview: "blue", plan: "apricot", prerequisite: "violet", diagnostic: "mint",
  day1: "apricot", u1: "blue", u2: "violet", segmented: "apricot", u3: "mint", binary: "rose",
  day2: "mint", u4: "apricot", golden: "rose", u5: "violet", sports: "mint",
  day3: "rose", u6: "rose", u7: "blue", comprehensive: "indigo", review: "mint", checklist: "apricot",
} as const satisfies Record<string, keyof typeof NATIONAL_DAY_MATH_PALETTES>;

export function getNationalDayMathPalette(sectionId: string) {
  const name = NATIONAL_DAY_MATH_SECTION_COLORS[sectionId as keyof typeof NATIONAL_DAY_MATH_SECTION_COLORS] ?? "blue";
  return NATIONAL_DAY_MATH_PALETTES[name];
}
