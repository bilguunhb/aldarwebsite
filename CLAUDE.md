# Алдар Таеквондо Клуб — club website

Handoff from the claude.ai project chat "HB taekwondo system", 2026-12-06. From now on this repository (GitHub `bilguunhb/alsarwebsite`) is the single source of truth for the site. Make every site change here; do not also edit it in the chat.

## Talking to the owner
- Owner: Bilguun (Х.Билгүүн), head coach. He writes Mongolian, often in Latin transliteration. Answer in Mongolian (Cyrillic), short and practical.
- Spelling rules: "Таеквондо" (never "Тхэквондо"), a bout is "тулаан" (never "барилдаан"), poomsae is "Пүмсэ".
- He is not a programmer: say what changed for the user, not how the code works.

## What is where
- Live site: https://aldar-taekwondo.netlify.app (Netlify site `aldar-taekwondo`, id `878ab794-5321-4554-8342-71c5b5ca79b5`, team `bilguunhb777`, free plan).
- New domain bought by the owner: **aldartkd.mn**, registrar **Датаком** (manage.datacom.mn), not connected yet (see "Next tasks").
- `site/` holds the deployed files. They are NOT in this repo yet: run `node fetch-live-site.mjs` once from the repo root. It downloads all 17 live files, strips Netlify's injected HTML comment and HUD script, and checks each file's SHA-1. Then commit `site/`.
  - 2026-12-06: `fetch-live-site.mjs` and `firestore.rules` were not in the repo yet; the owner has to bring them over from the project chat.
- `firestore.rules`: the rules currently published in Firebase project `aldar-taekwondo-club` (verified identical on 2026-12-06).

## Files in site/
| Path | What |
|---|---|
| `index.html` | The whole club app: one file of HTML+CSS+JS (~280 KB), Firebase JS SDK 10.12.2 from gstatic, hash router. |
| `exam/index.html`, `exam/config.js` | Separate belt-exam judging app, own Firebase project `aldar-belt-test`. |
| `manifest.webmanifest`, `sw.js`, `icon-*.png`, `apple-touch-icon.png` | Home-screen install support (the in-page "install app" banner was removed on purpose, keep it removed). |
| `_headers` | Netlify headers: manifest content type, sw.js no-cache. |
| `img/` | Logo and coach photos. |

## The app (site/index.html)
- Firebase project `aldar-taekwondo-club` (config is in the file; the web apiKey is public by design). Google sign-in.
- Demo mode: when the apiKey in CONFIG is empty the app runs on localStorage (`aldar-demo-v11`) with seeded data and demo login buttons on `#login` (e.g. `#da` = athlete). Test every change this way with Playwright before deploying.
- Roles: coach (email in `coaches/{email}`), athlete (doc `athletes/{uid}`, starts `status:"pending"`, belt Цагаан), parent (`parents/{uid}`, linked children).
- Routes include `#home #login #athletes #athlete/{id}/{tab} #me/{tab} #kid/{id}/{tab} #learn #rank #club #comps #exams #report #research #fight`.
- Top menu is one "☰ <current page> ▾" button that opens a vertical list.
- Athlete tabs: overview, weights, mental (15-item questionnaire), matches, exams, results, payments, goals…

### Тулааны шинжилгээ (athlete "matches" tab), the most recently changed part
- Two sub-views: Тэмцээн, тулаан and Зүрхний цохилт.
- Bouts are grouped into competitions by compKey = normalized competition name + "|" + YYYY-MM. Each bout has `bout` (1–6). The list shows competitions plus "📊 Нийт дүгнэлт" (all-competition average). A competition page shows: pre-competition state (`precomp` subcollection), linked mental questionnaires, Дүгнэлт (averages of its bouts), loss reasons, and the bouts as "1-р тулаан, 2-р тулаан…".
- Match record (`athletes/{id}/matches`): date, competition, bout, corner (Хөх/Улаан, required), opponent, oppClub, weightCat, video, yt, events[] (YouTube tagging: t, r, who me|opp, k, tac, leg, rt), tech{punch,body,head,tbody,thead}, techAg{…}, rounds as [{m,o}] (Firestore rejects nested arrays; read via `rnds()`), gjMine, gjOpp, gjWhy{…}, initPts, counter, frontLeg, backLeg, att, self{…}, good, improve, lossWhy, preHr, preAnx, preConf, result, checked, coachNote, by.
- Athletes may only create/delete matches (rules), so "Засах" and "Нэгтгэх" (merge duplicates with the same opponent in one competition) are done as add-new + delete-old for athletes, and as update for coaches.
- Mental questionnaire (`mental`) has context from MCTX ("Бэлтгэлийн үе", "Тэмцээний өмнө", "N-р тулааны дараа", "Тэмцээний дараа"), competition, compKey.
- Heart rate (`hr/{YYYY-MM-DD}`): morning, pre, post, post1 (1 min after), note; 7-measurement morning baseline, warning at +7 bpm.

### Other features already live
Exam result delete buttons; "Алдар түвшин" yearly points levels (0/30/80/160/280/450, reset on 1 January) and monthly leaderboard; YouTube event tagging, match report (scoreboard, timeline linked to the video, body map); "Сургалт" page (`courses/{c}/lessons/{l}`, YouTube lessons in sets, athletes mark lessons as seen in `athletes/{id}/meta/learn`).

## Deploying
- Netlify free plan: 300 credits per month, a production deploy costs about 15. The period resets on the 30th. In November the credits ran out and the site could not be updated for three weeks, so **batch changes into few deploys**.
- Recommended: connect this GitHub repo to the Netlify site (Site configuration → Build & deploy → Link repository), publish directory `site`, no build command. Then a push to `main` deploys. Until then, deploy with the Netlify CLI (`netlify deploy --prod --dir site`) after the owner logs in.
- Firestore rules are not deployed by Netlify: when `firestore.rules` changes, publish it in the Firebase console (Firestore → Rules) or with `firebase deploy --only firestore:rules` for project `aldar-taekwondo-club`.

## Next tasks (agreed with the owner, in order)
1. Bring the files in: `node fetch-live-site.mjs`, commit `site/`, `firestore.rules`, this file.
2. Connect aldartkd.mn: add it in Netlify (Domain management), set the DNS records Netlify shows at the registrar (Датаком), and add `aldartkd.mn` and `www.aldartkd.mn` to Firebase → Authentication → Settings → Authorized domains, or Google sign-in breaks on the new domain. Also update any links/QR codes later.
3. QPay payments: owner wants parents to pay monthly fees by QPay instead of the 150 000₮/month app he uses now. He may use a personal bank merchant account (bank QPay merchant contract). Start with showing his merchant QR + payment reference and a coach "Төлсөн" button; full automatic confirmation needs QPay's API (invoice + callback) and a server function.
4. Messages to parents (announcements, payment reminders): web push or SMS gateway, not started.
5. Automatic YouTube fight analysis (download video, read the scoreboard with Claude vision, build the report): needs a small server and a Claude API key in the owner's name; he has not approved the monthly cost yet. Ask before starting.
6. Owner will add the Кибон 1–4 lesson links himself in "Сургалт".
