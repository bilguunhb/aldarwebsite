/* Алдар Таеквондо: QPay автомат төлбөр.
   qpayCreate  (callable)  эцэг эх, тамирчин ангийн багц сонгоход QPay нэхэмжлэх үүсгэнэ
   qpayCheck   (callable)  апп төлөгдсөн эсэхийг асууна
   qpayCallback (HTTP)     QPay төлөгдмөгц энийг дуудна
   Төлөгдмөгц: хүүхэд ангид нэмэгдэж, тухайн сар(ууд)ын төлбөр "Төлсөн" болж, багшид мэдэгдэл бичигдэнэ.
   Үнийг үргэлж серверт classes/{id}-ээс уншина: хэрэглэгчийн илгээсэн дүнд итгэхгүй. */
const { onCall, onRequest, HttpsError } = require("firebase-functions/v2/https");
const { defineSecret, defineString } = require("firebase-functions/params");
const admin = require("firebase-admin");
const L = require("./logic");

admin.initializeApp();
const db = admin.firestore();
const FV = admin.firestore.FieldValue;
const REGION = "asia-east2";
const QPAY_CLIENT_ID = defineSecret("QPAY_CLIENT_ID");
const QPAY_CLIENT_SECRET = defineSecret("QPAY_CLIENT_SECRET");
const QPAY_INVOICE_CODE = defineSecret("QPAY_INVOICE_CODE");
// Туршилтад: https://merchant-sandbox.qpay.mn
const QPAY_BASE = defineString("QPAY_BASE", { default: "https://merchant.qpay.mn" });
const SECRETS = [QPAY_CLIENT_ID, QPAY_CLIENT_SECRET, QPAY_INVOICE_CODE];

let tok = null;
async function qpay(path, body) {
  const base = QPAY_BASE.value();
  if (!tok || tok.exp < Date.now() + 60000) {
    const r = await fetch(base + "/v2/auth/token", { method: "POST",
      headers: { Authorization: "Basic " + Buffer.from(QPAY_CLIENT_ID.value() + ":" + QPAY_CLIENT_SECRET.value()).toString("base64") } });
    if (!r.ok) throw new Error("QPay token " + r.status + " " + await r.text());
    const j = await r.json();
    tok = { v: j.access_token, exp: j.expires_in > 1e12 ? j.expires_in : j.expires_in > 1e9 ? j.expires_in * 1000 : Date.now() + (j.expires_in || 3600) * 1000 };
  }
  const r = await fetch(base + path, { method: "POST", headers: { Authorization: "Bearer " + tok.v, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (r.status === 401) { tok = null; }
  if (!r.ok) throw new Error("QPay " + path + " " + r.status + " " + await r.text());
  return r.json();
}

async function canPayFor(auth, athleteId) {
  if (!auth) return false;
  if (auth.token.email && (await db.doc("coaches/" + auth.token.email).get()).exists) return "coach";
  if (auth.uid === athleteId) { const a = await db.doc("athletes/" + athleteId).get(); return a.exists && a.data().status !== "pending" && "athlete"; }
  const p = await db.doc("parents/" + auth.uid).get();
  return p.exists && p.data().status === "active" && (p.data().children || []).includes(athleteId) && "parent";
}

exports.qpayCreate = onCall({ region: REGION, secrets: SECRETS }, async req => {
  const { athleteId, classId, pkg } = req.data || {};
  if (!req.auth) throw new HttpsError("unauthenticated", "Нэвтэрнэ үү");
  if (typeof athleteId !== "string" || typeof classId !== "string" || !Number.isInteger(pkg)) throw new HttpsError("invalid-argument", "Буруу хүсэлт");
  if (!await canPayFor(req.auth, athleteId)) throw new HttpsError("permission-denied", "Энэ хүүхдийн төлбөрийг төлөх эрхгүй");
  const [cs, as] = await Promise.all([db.doc("classes/" + classId).get(), db.doc("athletes/" + athleteId).get()]);
  if (!cs.exists || !as.exists) throw new HttpsError("not-found", "Анги эсвэл тамирчин олдсонгүй");
  const c = cs.data(), a = as.data(), p = (c.prices || [])[pkg];
  const member = (c.members || []).includes(athleteId);
  if (!p || !(+p.price > 0) || c.free) throw new HttpsError("failed-precondition", "Энэ багцыг төлөх боломжгүй");
  if (c.open === false && !member) throw new HttpsError("failed-precondition", "Энэ ангийн элсэлт хаалттай");
  if (!member && c.capacity && (c.members || []).length >= c.capacity) throw new HttpsError("failed-precondition", "Анги дүүрсэн");
  const ref = db.collection("invoices").doc();
  const desc = `Алдар ТКД: ${a.name} ${c.name} ${L.pkgLabel(p)}`.slice(0, 250);
  const project = process.env.GCLOUD_PROJECT;
  const inv = await qpay("/v2/invoice", {
    invoice_code: QPAY_INVOICE_CODE.value(), sender_invoice_no: ref.id, invoice_receiver_code: athleteId,
    invoice_description: desc, amount: +p.price,
    callback_url: `https://${REGION}-${project}.cloudfunctions.net/qpayCallback?inv=${ref.id}` });
  await ref.set({ athleteId, athleteName: a.name || "", classId, className: c.name || "", pkg: { unit: p.unit || "count", n: +p.n, price: +p.price },
    amount: +p.price, status: "pending", qpayInvoiceId: inv.invoice_id, createdBy: req.auth.uid, createdAt: FV.serverTimestamp() });
  return { id: ref.id, amount: +p.price, description: desc, qr_image: inv.qr_image, qr_text: inv.qr_text, shortUrl: inv.qPay_shortUrl, urls: inv.urls || [] };
});

// Ask QPay whether the invoice is paid; if so apply it once (transaction makes it safe to call many times).
async function settle(invId) {
  const ref = db.doc("invoices/" + invId), snap = await ref.get();
  if (!snap.exists) return "missing";
  const inv = snap.data(); if (inv.status === "paid") return "paid";
  const chk = await qpay("/v2/payment/check", { object_type: "INVOICE", object_id: inv.qpayInvoiceId, offset: { page_number: 1, page_limit: 100 } });
  const paid = (chk.rows || []).filter(r => r.payment_status === "PAID").reduce((s, r) => s + Number(r.payment_amount || 0), 0) || Number(chk.paid_amount || 0);
  if (paid < inv.amount) return "pending";
  return db.runTransaction(async tx => {
    const cur = await tx.get(ref); if (cur.data().status === "paid") return "paid";
    const today = L.todayMN(), ym = today.slice(0, 7), aid = inv.athleteId, P = inv.pkg;
    const n = P.unit === "month" ? P.n : 1;
    const look = Array.from({ length: n + 24 }, (_, i) => L.addMonth(ym, i));
    const docs = await Promise.all(look.map(m => tx.get(db.doc(`athletes/${aid}/payments/${m}`))));
    const paidSet = new Set(docs.filter(d => d.exists && +d.data().amount >= +d.data().expected && +d.data().amount > 0).map(d => d.id));
    const months = P.unit === "month" ? L.monthsToCover(ym, n, paidSet) : [ym];
    const parts = P.unit === "month" ? L.splitPrice(inv.amount, months.length) : [inv.amount];
    const cref = db.doc("classes/" + inv.classId), cls = await tx.get(cref);
    // all reads are done; writes below
    months.forEach((m, i) => tx.set(db.doc(`athletes/${aid}/payments/${m}`),
      { month: m, expected: parts[i], amount: parts[i], paidAt: today, method: "QPay", invoice: invId, classId: inv.classId, pkg: L.pkgLabel(P), updatedAt: today }, { merge: true }));
    if (P.unit !== "month") tx.set(db.doc(`athletes/${aid}/passes/${invId}`), { ...P, classId: inv.classId, paidAt: today, used: 0 });
    if (cls.exists) tx.update(cref, { members: FV.arrayUnion(aid), past: FV.arrayRemove(aid) });
    tx.update(ref, { status: "paid", paidAt: FV.serverTimestamp(), paidAmount: paid, months });
    tx.set(db.collection("notifications").doc(), { to: "coaches", kind: "payment", athleteId: aid, invoice: invId,
      text: `${inv.athleteName}: ${inv.className}, ${L.pkgLabel(P)} — ${inv.amount.toLocaleString("en-US")}₮ QPay-ээр төлөгдлөө`, at: FV.serverTimestamp(), read: false });
    return "paid";
  });
}

exports.qpayCheck = onCall({ region: REGION, secrets: SECRETS }, async req => {
  const id = req.data && req.data.id;
  if (!req.auth || typeof id !== "string") throw new HttpsError("unauthenticated", "Нэвтэрнэ үү");
  const s = await db.doc("invoices/" + id).get();
  if (!s.exists) throw new HttpsError("not-found", "Нэхэмжлэх олдсонгүй");
  if (s.data().createdBy !== req.auth.uid && !await canPayFor(req.auth, "__coach_only__").then(r => r === "coach"))
    throw new HttpsError("permission-denied", "Эрхгүй");
  return { status: await settle(id) };
});

exports.qpayCallback = onRequest({ region: REGION, secrets: SECRETS }, async (req, res) => {
  const id = String(req.query.inv || "");
  if (!/^[A-Za-z0-9]{10,40}$/.test(id)) { res.status(400).send("bad"); return; }
  try { await settle(id); } catch (e) { console.error(e); }
  res.status(200).send("SUCCESS");
});
