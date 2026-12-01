// When a person, not the harness or the agent, held a change: an authority
// request until its recorded answer, and the agent's last turn until the next
// verified human message from an ingested host transcript. Overlaps merge, so
// the total is elapsed wait. Shared by metrics and outcomes.
export function authorityWaitSpans(operations) {
  const spans = [];
  for (let index = 0; index < operations.length; index += 1) {
    if (operations[index].operation !== "authority-request") continue;
    const answered = operations.slice(index + 1)
      .find((row) => row.operation === "authority-record");
    if (!answered) continue;
    const from = Date.parse(operations[index].finishedAt);
    const to = Date.parse(answered.startedAt);
    if (Number.isFinite(from) && Number.isFinite(to) && to > from)
      spans.push({
        from: operations[index].finishedAt, to: answered.startedAt,
        ms: to - from, sources: ["authority"]
      });
  }
  return spans;
}

export function transcriptWaitSpans(events, userTransitions) {
  const spans = [];
  for (const transition of userTransitions) {
    // v1 transitions did not distinguish real user input from Claude tool
    // results, so they cannot support a truthful human-wait measurement.
    if (transition.kind !== "human-message") continue;
    const to = Date.parse(transition.timestamp);
    const preceding = events
      .filter((event) => event.agentId === "orchestrator" &&
        event.sessionId && event.sessionId === transition.sessionId &&
        Number.isFinite(Date.parse(event.timestamp)) && Date.parse(event.timestamp) < to)
      .sort((left, right) => Date.parse(right.timestamp) - Date.parse(left.timestamp))[0];
    if (!preceding || !Number.isFinite(to)) continue;
    const from = Date.parse(preceding.timestamp);
    spans.push({
      from: preceding.timestamp, to: transition.timestamp,
      ms: to - from, sources: ["transcript"]
    });
  }
  return spans;
}

export function mergeWaitSpans(spans) {
  return spans.sort((left, right) => Date.parse(left.from) - Date.parse(right.from))
    .reduce((merged, span) => {
      const previous = merged.at(-1);
      const spanFrom = Date.parse(span.from);
      const spanTo = Date.parse(span.to);
      if (!previous || spanFrom > Date.parse(previous.to)) {
        merged.push({ ...span });
        return merged;
      }
      if (spanTo > Date.parse(previous.to)) previous.to = span.to;
      previous.ms = Date.parse(previous.to) - Date.parse(previous.from);
      previous.sources = [...new Set([...previous.sources, ...span.sources])];
      return merged;
    }, []);
}

/** Every human-wait span of a change from its logs. */
export function humanWaitSpansOf(operations, events, userTransitions) {
  return mergeWaitSpans([...authorityWaitSpans(operations), ...transcriptWaitSpans(events, userTransitions)]);
}
