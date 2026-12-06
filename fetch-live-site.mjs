// Download the live aldar-taekwondo.netlify.app files into ./site, exactly as deployed.
// Run from the repo root:  node fetch-live-site.mjs
// Needs Node 18+ (built-in fetch). Checks every file against the SHA-1 Netlify reports.
import { mkdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";

const BASE = "https://aldar-taekwondo.netlify.app";
// path -> first 8 hex chars of the SHA-1 Netlify holds for the live deploy 6b10185be28c7e753fe0a5e9 (2026-12-02)
const FILES = {
  "/index.html": "2512ff0b",
  "/manifest.webmanifest": "cf9209aa",
  "/sw.js": "aa1fd323",
  "/_headers": "86d0c4f8",
  "/icon-192.png": "4e5810b6",
  "/icon-512.png": "d915d2dd",
  "/apple-touch-icon.png": "8a4425a0",
  "/img/logo.webp": "1e86433c",
  "/img/coach-erdenebaatar.webp": "de15c218",
  "/img/coach-bilguun.webp": "2eec64b7",
  "/img/coach-uuriintsolmon.webp": "755e2727",
  "/exam/index.html": "4e61bdc5",
  "/exam/config.js": "f3747b70",
  "/exam/manifest.webmanifest": "8c610ed5",
  "/exam/icon-192.png": "f9cc2639",
  "/exam/icon-512.png": "b251ddfd",
  "/exam/apple-touch-icon.png": "58d5d342",
};

// Netlify injects a comment and a HUD script into served HTML; they are not part of the source.
const strip = (s) =>
  s.replace(/<!-- This site is hosted on Netlify[\s\S]*?-->\n?/, "")
   .replace(/<script async src="\/\.netlify\/scripts\/hud[^>]*><\/script>\n?/, "");

let bad = 0;
for (const [p, want] of Object.entries(FILES)) {
  const r = await fetch(BASE + p + "?nocache=" + Date.now(), { cache: "no-store" });
  if (!r.ok) { console.log("FAIL", p, r.status); bad++; continue; }
  let buf = Buffer.from(await r.arrayBuffer());
  if (p.endsWith(".html")) buf = Buffer.from(strip(buf.toString("utf8")), "utf8");
  const got = createHash("sha1").update(buf).digest("hex");
  const out = join("site", p);
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, buf);
  const ok = got.startsWith(want);
  if (!ok) bad++;
  console.log(ok ? "ok  " : "SHA?", p, got.slice(0, 8), ok ? "" : "(want " + want + ")");
}
console.log(bad ? `\n${bad} file(s) need a look` : "\nAll 17 files match the live site.");
