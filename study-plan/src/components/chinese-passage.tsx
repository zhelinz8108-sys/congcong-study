import s from "./chinese-passage.module.css";

function Highlight({ text, evidence }: { text: string; evidence: string[] }) {
  const marks = evidence.map(quote => ({ start: text.indexOf(quote), quote })).sort((a, b) => a.start - b.start);
  const parts = [];
  let end = 0;
  for (const { start, quote } of marks) {
    if (start < end) continue;
    parts.push(text.slice(end, start), <mark key={start}>{quote}</mark>);
    end = start + quote.length;
  }
  return <>{parts}{text.slice(end)}</>;
}

// A table is a block of rows separated by full-width bars, introduced by a caption line.
// Keep all other text (including paragraph breaks) intact.
export function ChinesePassage({ text, evidence = [] }: { text: string; evidence?: string[] }) {
  if (!text.includes("｜")) return <Highlight text={text} evidence={evidence} />;
  const lines = text.split("\n");
  const first = lines.findIndex(line => line.split("｜").length >= 3);
  if (first < 1) return <Highlight text={text} evidence={evidence} />;
  const headers = lines[first].split("｜");
  let end = first + 1;
  while (end < lines.length && lines[end].split("｜").length === headers.length) end++;
  return <>
    {lines.slice(0, first - 1).join("\n")}
    <table className={s.table}>
      <caption>{lines[first - 1]}</caption>
      <thead><tr>{headers.map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
      <tbody>
        {lines.slice(first + 1, end).map(row => {
          const [label, ...values] = row.split("｜");
          return <tr key={label} className={evidence.includes(row) ? s.highlight : undefined}>
            <th scope="row">{label}</th>
            {values.map((value, i) => <td key={headers[i + 1]}>{value.trim()}</td>)}
          </tr>;
        })}
      </tbody>
    </table>
    {lines.slice(end).join("\n")}
  </>;
}
