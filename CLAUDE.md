# Алдар Таеквондо Клуб — club website

Handoff from the claude.ai project chat "HB taekwondo system", 2026-12-06. From now on this repository (GitHub `bilguunhb/aldarwebsite`) is the single source of truth for the site. Make every site change here; do not also edit it in the chat.

## Talking to the owner
- Owner: Bilguun (Х.Билгүүн), head coach. He writes Mongolian, often in Latin transliteration. Answer in Mongolian (Cyrillic), short and practical.
- Spelling rules: "Таеквондо" (never "Тхэквондо"), a bout is "тулаан" (never "барилдаан"), poomsae is "Пүмсэ".
- He is not a programmer: say what changed for the user, not how the code works.

## What is where
- Live site (since 2026-12-07): **Cloudflare Pages** project `aldar-taekwondo` → https://aldar-taekwondo.pages.dev, built from GitHub `main`, output directory `site`, no build command (Cloudflare account bilguunhb777@gmail.com, free plan: unlimited bandwidth, 500 builds per month). Every push to `main` deploys automatically.
- Custom domain: `www.aldartkd.mn` is on the Pages project (Датаком record `CNAME www → aldar-taekwondo.pages.dev`, TTL 7200). On 2026-12-07 07:37 the owner confirmed the new site shows, and a check of both https://aldartkd.mn and https://www.aldartkd.mn found the new version ("☰ Цэс" menu, no Netlify badge). Still to confirm in Cloudflare (Pages → aldar-taekwondo → Custom domains) that www is Active. The apex `aldartkd.mn` (A 75.2.60.5) still answers from Netlify with the old 2026-12-02 copy (rechecked 2026-12-07 afternoon: `server: Netlify`, no redirect, also on /exam/); the Netlify API token saved in this environment is rejected (401), so the redirect deploy has to be dragged in by the owner or done with a new token.
- Old host, being retired: Netlify site `aldar-taekwondo` (https://aldar-taekwondo.netlify.app, id `878ab794-5321-4554-8342-71c5b5ca79b5`). It still serves the 2026-12-02 version; do not deploy to it any more.
- Domain: **aldartkd.mn**, registrar **Датаком** (manage.datacom.mn), nameservers ns1-4.dns.mn.
- `site/` holds the deployed files, fetched 2026-12-06 with `node fetch-live-site.mjs` (all 17 match the live deploy; `_headers` is not served publicly and was rebuilt to the same SHA-1).
- `netlify.toml`: left over from Netlify; Cloudflare ignores it.
- Two services, two jobs: **Cloudflare Pages** serves the pages (what you see at aldartkd.mn); **Firebase** `aldar-taekwondo-club` holds the data (sign-in, athletes, bouts, attendance, payments, mental questionnaires). The belt-exam app uses its own Firebase project `aldar-belt-test`. Netlify is no longer used.
- Limits: Cloudflare free = 500 deploys/month, unlimited visitors, no credits. Firebase is on the free Spark plan (about 50 000 reads and 20 000 writes per day), enough for the club now; Blaze is only needed for QPay/Cloud Functions.
- `firestore.rules`: the rules currently published in Firebase project `aldar-taekwondo-club` (verified identical on 2026-12-06).

## Files in site/
| Path | What |
|---|---|
| `index.html` | The whole club app: one file of HTML+CSS+JS (~280 KB), Firebase JS SDK 10.12.2 from gstatic, hash router. |
| `exam/index.html`, `exam/config.js` | Separate belt-exam judging app, own Firebase project `aldar-belt-test`. Access (2026-12-07): anyone signs in with Google → `requests/{uid}`; the owner (email in the rules) or an admin approves in Тохиргоо → `staff/{uid}` {email,name,role judge|admin}. Rules: `exam-firestore.rules` (placeholders, repo is public). Published to aldar-belt-test on 2026-12-07 14:10 with OWNER_EMAIL = the owner's Gmail and an extra `isLegacy()` list of the two judge emails from the old rules (they keep judge access without a request). aldar-belt-test Auth authorized domains now include aldartkd.mn, www.aldartkd.mn, aldar-taekwondo.pages.dev. Results to the club site (2026-12-07): admin → Дүнгийн хүснэгт → "Клубын сайтад оруулах" signs into aldar-taekwondo-club as a coach (second Firebase app 'club' in the exam page), auto-matches exam athletes to club athletes by name/birth year (remembered as roster `mainId`), and writes `athletes/{id}/exams/x-{examId}-{athId}` {date,toBelt,ageDiv,sections[{name,v,max}],total,max,passMark,pass,src:'exam',examId}. The club app's exam tab and parent overview show `sections` when present. Parents see only their own children (club rules: isParentOf). Judges' link: https://www.aldartkd.mn/exam/ (the apex still serves the old Netlify copy until the redirect). |
| `manifest.webmanifest`, `sw.js`, `icon-*.png`, `apple-touch-icon.png` | Home-screen install support (the in-page "install app" banner was removed on purpose, keep it removed). |
| `_headers` | Headers (Cloudflare Pages reads the same format): manifest content type, sw.js no-cache. |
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
- Match record (`athletes/{id}/matches`): date, competition, bout, corner (Хөх/Улаан, required), opponent, oppClub, weightCat, video, yt, events[] (YouTube tagging: t, r, who me|opp, k, tac, leg, rt, d far|mid|close, z c|me|op = center / I am at the edge / I pushed the opponent to the edge), tech{punch,body,head,tbody,thead}, techAg{…}, rounds as [{m,o}] (Firestore rejects nested arrays; read via `rnds()`), gjMine, gjOpp, gjWhy{…}, initPts, counter, frontLeg, backLeg, att, self{…}, good, improve, lossWhy, preHr, preAnx, preConf, result, checked, coachNote, by.
- Athletes may only create/delete matches (rules), so "Засах" and "Нэгтгэх" (merge duplicates with the same opponent in one competition) are done as add-new + delete-old for athletes, and as update for coaches.
- Mental questionnaire (`mental`) has context from MCTX ("Бэлтгэлийн үе", "Тэмцээний өмнө", "N-р тулааны дараа", "Тэмцээний дараа"), competition, compKey.
- Heart rate (`hr/{YYYY-MM-DD}`): morning, pre, post, post1 (1 min after), note; 7-measurement morning baseline, warning at +7 bpm.

### Other features already live
Exam result delete buttons; "Алдар түвшин" yearly points levels (0/30/80/160/280/450, reset on 1 January) and monthly leaderboard; YouTube event tagging, match report (scoreboard, timeline linked to the video, body map); "Сургалт" page (`courses/{c}/lessons/{l}`, YouTube lessons in sets, athletes mark lessons as seen in `athletes/{id}/meta/learn`).

## Анги, Ирц, Төлбөр, QPay (published to `main` 2026-12-06)
- `CONFIG.hidePrices: true` (owner, 2026-12-06): prices and payment amounts are hidden from athletes, parents and guests (menus #fees #pfees #qpay hidden and redirected; overview shows payment status only). Coaches see everything. Set false to show prices again.
- `CONFIG.serverReady: false`: Cloud Functions are not deployed yet, so the QPay pay page stays hidden and coach announcements are written straight to `announcements` (rules allow coach create) without phone push. Set true after `firebase deploy --only functions`.
- `#classes` (coach): classes/{id} {name, desc, coaches, hall, type, durationMin, capacity, sessions, startDate, endDate, days{mon..sun:"hh:mm"}, prices[{unit month|count|day, n, price}], free, qpay, showPrice, open, members[], past[], offDays[{date,note}], order}.
- `CONFIG.trackAttendance/trackPayments` are now true. Ирц tabs follow the classes meeting that weekday; Төлбөр expected = child's class "1 сар" price, else belt fee; grouped by class.
- Owner decision: **payments only by QPay, no bank transfers.** `#qpay` (athlete, parent): pick class + package -> `qpayCreate` -> QR + bank app links, polls `qpayCheck`. On payment the server adds the child to the class, writes `athletes/{id}/payments/{YYYY-MM}` (method QPay; an "N сар" package covers N unpaid months from this month), `passes/{inv}` for count/day packages, and a `notifications` doc shown to coaches on Төлбөр.
- Server: `functions/` (Firebase Functions v2, region asia-east2): qpayCreate, qpayCheck, qpayCallback. Price is always read from classes/{id} on the server. QPay API v2 (`/v2/auth/token`, `/v2/invoice`, `/v2/payment/check`). `npm test` in functions/ checks the month logic. Demo mode simulates the server in `demoPayApi()`.
- To go live the owner must: (1) get a QPay merchant contract with API from his bank: client_id, client_secret, invoice_code; (2) switch Firebase to the Blaze plan (set a budget alert); (3) set secrets `QPAY_CLIENT_ID`, `QPAY_CLIENT_SECRET`, `QPAY_INVOICE_CODE` (`firebase functions:secrets:set ...`); (4) `firebase deploy --only functions,firestore:rules`. For a sandbox test set param `QPAY_BASE=https://merchant-sandbox.qpay.mn`.
- Notifications: `#news` (all roles). Coach sends to everyone or one class via callable `sendNotice` (saved in `announcements`, pushed by FCM to `tokens/{fcmToken}` of the athletes and their parents). Off-day form can notify the class. Payment pushes go to coaches and the payer; `payReminder` runs daily 10:00 Ulaanbaatar and reminds unpaid class members on the 1st and 5th. `site/sw.js` shows the pushes. To go live: create a Web Push key pair (Firebase → Project settings → Cloud Messaging) and put the public key in `CONFIG.push.vapidKey`. iPhone gets pushes only from the Home Screen app (iOS 16.4+).
- Phone app: see "## iPhone / Android app" below.

## iPhone / Android app (app/, started 2026-12-07)
- Owner wants it in the App Store first, then Google Play. He has a Windows PC (no Mac), so iOS builds run on GitHub Actions `macos-15` (`.github/workflows/ios.yml`, free because the repo is public). Every push touching `app/**` builds; without Apple secrets it only builds for the simulator (first run 2026-12-07: BUILD SUCCEEDED).
- Capacitor 7, `app/capacitor.config.json`: appId `mn.aldartkd.app`, name "Алдар Таеквондо" (home-screen label "Алдар"), `server.url` = https://www.aldartkd.mn, so the app always shows the live site and site pushes update the app without a new release. `app/www/offline.html` is the no-internet page.
- Google sign-in in the app: Google blocks OAuth inside WebViews, so `auth.signIn` in site/index.html uses the native plugin `@capacitor-firebase/authentication` (`signInWithGoogle({skipNativeAuth:true})` then `signInWithCredential`) when `Capacitor.isNativePlatform()`. Firebase iOS app "Aldar iOS" (App ID 1:219105183098:ios:7b8f31da837fa29257c2c3) registered 2026-12-07; `ios/App/App/GoogleService-Info.plist` was written by hand from the iOS API key + iOS OAuth client (Cloud console Credentials) and is in the Xcode Resources; Info.plist has the REVERSED_CLIENT_ID URL scheme. Podfile adds `CapacitorFirebaseAuthentication/Google`.
- App look (site/index.html): when running in the app or as a home-screen PWA (`IS_APP`), `body.app` gives a blue (#1593E6) header with centred name + role and a bell → #news, and a bottom tab bar (`APP_TABS` per role + "Цэс" opening the full menu as a sheet with "Гарах"). Modelled on the Clubi app the club pays for now.
- Icons/splash: `app/assets/` → `npx capacitor-assets generate --ios` (logo is only 512 px; ask the owner for a high-resolution logo).
- To ship to TestFlight the owner must: (1) join the Apple Developer Program ($99/yr); (2) register bundle ID `mn.aldartkd.app` (with Sign in with Apple) and create the app in App Store Connect; (3) create an App Store Connect API key (App Manager) and add GitHub Actions secrets ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8 (contents of the .p8), APPLE_TEAM_ID himself; then the workflow archives and uploads to TestFlight.
- Before App Store review: add Sign in with Apple (guideline 4.8; plugin `signInWithApple`, enable Apple provider in Firebase), a demo reviewer account, privacy policy URL, screenshots, and native extras (push via @capacitor-firebase/messaging) so it is not rejected as a plain website (4.2). Android: `npx cap add android`, register an Android app in Firebase (SHA-1), Play Console $25.

## Deploying
- Push to `main` → Cloudflare Pages builds and publishes `site/` in about a minute. No credits; the free plan allows 500 builds a month, so there is no need to batch anymore, but avoid pushing broken work to `main` (use a branch: Cloudflare gives every other branch its own preview URL).
- Firestore rules are not deployed by Cloudflare: when `firestore.rules` changes, publish it in the Firebase console (Firestore → Rules) or with `firebase deploy --only firestore:rules` for project `aldar-taekwondo-club`. The rules in this repo were published on 2026-12-07 (classes, invoices, notifications, tokens, announcements).
- Firebase Authentication → Authorized domains include `aldar-taekwondo.pages.dev`, `aldartkd.mn`, `www.aldartkd.mn`, `aldar-taekwondo.netlify.app`.

## Next tasks (agreed with the owner, in order)
1. ~~Bring the files in~~ done 2026-12-06.
2. (2026-12-07 08:00) Датаком zone is clean again: A @ 75.2.60.5, CNAME www → aldar-taekwondo.pages.dev, NS ns1-4.dns.mn. Do NOT use Датаком "Domain Forwarding": it forwards www too and adds A records 162.215.226.3 for @ and www (owner activated it once by mistake; records and forwarding were deleted). Plan for the apex: owner drags `netlify-redirect.zip` (`_redirects`: `/* https://www.aldartkd.mn/:splat 301!`) into the Netlify site's Deploys so aldartkd.mn redirects to www.
   aldartkd.mn on Cloudflare: www CNAME changed at Датаком and the new site shows on both aldartkd.mn and www (2026-12-07). Remaining: confirm in Cloudflare that www.aldartkd.mn is Active; if the apex still goes through Netlify, either set a Датаком URL redirect aldartkd.mn → https://www.aldartkd.mn or move the nameservers to Cloudflare and add `aldartkd.mn` to the Pages project. Then, after a few days without problems, delete the Netlify site (and its CORS `_headers` rule).
3. QPay payments: owner wants parents to pay monthly fees by QPay instead of the 150 000₮/month app he uses now. He may use a personal bank merchant account (bank QPay merchant contract). Start with showing his merchant QR + payment reference and a coach "Төлсөн" button; full automatic confirmation needs QPay's API (invoice + callback) and a server function.
4. Messages to parents (announcements, payment reminders): web push or SMS gateway, not started.
5. Fight-style analysis: owner chose the FREE way (2026-12-06), no paid AI. The coach tags the YouTube video (tactic, distance, mat position for both fighters); `styleStats/stylePanel/styleInsights` show initiate vs counter %, points by distance and by mat position, with text advice, in each bout report, each competition and the club page (branch `claude/classes`). Paid automatic AI analysis (Claude vision, ~4 500₮ per bout) is not approved; do not build it unless he asks.
6. Owner will add the Кибон 1–4 lesson links himself in "Сургалт".
