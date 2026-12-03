export function makeHighlighter(keyword: string, className = "text-yellow-400 font-bold") {
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp("(" + escaped + ")", "gi");
  return (text = "") => keyword ? text.split(pattern).map((part, index) =>
    index % 2 === 1 ? <span className={className} key={index}>{part}</span> : part
  ) : text;
}

export function searchExcerpt(text: string, query: string) {
  if (!query) return "";
  const index = text.toLowerCase().indexOf(query.toLowerCase());
  if (index === -1) return text.slice(0, 200) + (text.length > 200 ? "..." : "");
  const start = Math.max(0, index - 10);
  const end = Math.min(text.length, index + query.length + 120);
  return (start > 0 ? "..." : "") + text.slice(start, end) + (end < text.length ? "..." : "");
}
