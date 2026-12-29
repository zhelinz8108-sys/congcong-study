"use client";
export default function Print() {
  return (
    <button
      type="button"
      className="exam-primary"
      onClick={() => window.print()}
    >
      打印 / 存为 PDF
    </button>
  );
}
