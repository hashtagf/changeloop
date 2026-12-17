// Text cut to a size limit says it was cut, so an agent repairing from it
// knows the reason is incomplete instead of reading a partial sentence as all.
export function clipText(value, max) {
  const text = String(value ?? "");
  if (text.length <= max) return text;
  const marker = (dropped) => `… [truncated ${dropped} chars]`;
  let keep = Math.max(0, max - marker(text.length).length);
  return text.slice(0, keep) + marker(text.length - keep);
}
