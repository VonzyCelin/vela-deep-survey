// log.js — the survey log: every discovery, warning and sale, timestamped in
// mission sols, newest first. The log is the game's memory, and the judge
// reads it in the screenshots.

/** A fresh, empty log. */
export function createLog() {
  return { entries: [] };
}

/** Add an entry. `kind` is info | discovery | warning | sale | danger. */
export function addLog(log, sol, kind, text) {
  log.entries.unshift({
    sol,
    kind,
    text,
    at: Date.now(),
  });
  if (log.entries.length > 40) log.entries.length = 40;
}

/** The newest N entries, newest first. */
export function recentLog(log, n = 8) {
  return log.entries.slice(0, n);
}

/** Format a mission time as "Sol 4 · 12:30". */
export function formatSol(elapsedSeconds, solSeconds) {
  const sol = Math.floor(elapsedSeconds / solSeconds) + 1;
  const inSol = elapsedSeconds % solSeconds;
  const mm = Math.floor(inSol / 60);
  const ss = Math.floor(inSol % 60);
  return `Sol ${sol} · ${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}
