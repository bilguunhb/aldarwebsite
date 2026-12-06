// Pure helpers, no Firebase: tested by test.js
const TZ = "Asia/Ulaanbaatar";
const todayMN = (d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
const addMonth = (ym, k) => { const [y, m] = ym.split("-").map(Number); const t = y * 12 + (m - 1) + k; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, "0")}`; };
const UNIT = { month: "сар", count: "удаа", day: "өдөр" };
const pkgLabel = p => `${p.n} ${UNIT[p.unit || "count"] || "удаа"}`;

// Which months a paid "N сар" package covers: starting this month, skipping months already fully paid.
function monthsToCover(startYm, n, paidMonths) {
  const out = []; let ym = startYm, guard = 0;
  while (out.length < n && guard++ < 60) { if (!paidMonths.has(ym)) out.push(ym); ym = addMonth(ym, 1); }
  return out;
}
// Split a package price over its months so the parts add up exactly.
function splitPrice(total, n) {
  const base = Math.floor(total / n / 100) * 100, arr = Array(n).fill(base);
  arr[0] += total - base * n; return arr;
}
module.exports = { todayMN, addMonth, pkgLabel, monthsToCover, splitPrice };
