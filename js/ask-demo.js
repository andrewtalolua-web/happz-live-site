// Ask HAPPZ, interactive demo on happz.live. Sample events only, searched in this page; nothing is sent anywhere.
// Questions are read by HAPPZ's own reader (ask-rules.js, built from the pilot's interpret.ts), so the demo
// understands a question the same way the pilot does. The pilot then searches real, approved listings on HAPPZ's servers.
import { interpretRules, localToday } from "./ask-rules.js";
import { SUBURB_NEIGHBOURS } from "./suburb-neighbours.js";

// ── The demo week: always read as if today were a Friday (this week's, or next week's at the weekend), so
// "tonight", "this weekend" and "Saturday" always have sample events. The page says so.
const addDays = (d, n) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const dow = (d) => new Date(`${d}T12:00:00Z`).getUTCDay();
const today = localToday(new Date());
const FRI = addDays(today, (5 - dow(today) + 7) % 7);
const NOW = new Date(`${FRI}T02:00:00Z`); // midday in Sydney on the demo Friday
const SUBURBS = ["Newtown", "Enmore", "Marrickville", "Petersham", "Dulwich Hill", "Leichhardt", "Stanmore", "Erskineville"];

// day: days after the demo Friday (0 Fri, 1 Sat, 2 Sun, 5 Wed). price: per person, 0 is free.
const RAW = [
  { id: "park", t: "Family Fun in the Park", day: 1, time: "10:00", sub: "Newtown", price: 0, cat: "Family", family: true, img: "img/demo-family-fun.jpg", about: "Parachute games, face painting and food trucks on the park lawn. Bring a picnic rug." },
  { id: "story", t: "Saturday Storytime and Songs", day: 1, time: "11:30", sub: "Newtown", price: 0, cat: "Family", family: true, about: "Picture books, songs and a craft table for under-sevens at the local library.", access: ["Step-free entry"] },
  { id: "lantern", t: "Kids’ Lantern Workshop", day: 1, time: "14:00", sub: "Newtown", price: 10, cat: "Classes & workshops", family: true, img: "img/demo-lantern-workshop.jpg", about: "Paint and build a paper lantern to take home. Materials included. $10 per child." },
  { id: "cricket", t: "Kids’ Cricket Come-and-Try", day: 2, time: "09:00", sub: "Newtown", price: 0, cat: "Sport & games", family: true, about: "Batting and bowling games for ages 5 to 12. Equipment provided." },
  { id: "market", t: "Twilight Makers Market", day: 1, time: "17:00", sub: "Marrickville", price: 0, cat: "Markets", family: true, img: "img/demo-twilight-market.jpg", about: "Local makers, street food and string lights in a laneway market. Free entry." },
  { id: "footy", t: "Kids’ Footy Clinic", day: 1, time: "09:00", sub: "Leichhardt", price: 0, cat: "Sport & games", family: true, about: "Skills and games for ages 6 to 12 with local coaches." },
  { id: "jazz", t: "Laneway Jazz Night", day: 0, time: "20:00", sub: "Enmore", price: 15, cat: "Live music", family: false, about: "A four-piece jazz band in a small laneway bar. 18+." },
  { id: "comedy", t: "Comedy Cellar Open Mic", day: 0, time: "19:00", sub: "Petersham", price: 12, cat: "Comedy", family: false, about: "Ten new acts, five minutes each, in a basement room. 18+." },
  { id: "yoga", t: "Riverside Morning Yoga", day: 2, time: "08:00", sub: "Dulwich Hill", price: 0, cat: "Health & wellbeing", family: false, about: "An easy all-levels class on the grass. Bring a mat.", access: ["Step-free entry"] },
  { id: "cinema", t: "Outdoor Cinema in the Square", day: 2, time: "18:30", sub: "Enmore", price: 12, cat: "Theatre & film", family: true, about: "A family film on the big screen. Bring a cushion; popcorn on sale." },
  { id: "choir", t: "Community Choir Afternoon", day: 2, time: "15:00", sub: "Stanmore", price: 5, cat: "Community", family: true, about: "Sing along with the local choir. No experience needed.", access: ["Step-free entry", "Hearing loop"] },
  { id: "trivia", t: "Roasters Trivia Night", day: 5, time: "19:00", sub: "Marrickville", price: 0, cat: "Trivia", family: false, about: "Teams of up to six. Prizes for the top three." },
];
const E = RAW.map((e) => ({ ...e, date: addDays(FRI, e.day) })).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));

// ── Words ───────────────────────────────────────────────────────────────────────────────────────────────────────────
const WD = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MON = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const dayName = (d) => WD[dow(d)];
const dateLong = (d) => `${dayName(d)} ${Number(d.slice(8))} ${MON[Number(d.slice(5, 7)) - 1]}`;
const dateShort = (d) => `${dayName(d).slice(0, 3)} ${Number(d.slice(8))} ${MON[Number(d.slice(5, 7)) - 1].slice(0, 3)}`;
const clock = (t) => { const h = Number(t.slice(0, 2)), m = t.slice(3); return `${h % 12 || 12}${m === "00" ? "" : ":" + m} ${h < 12 ? "am" : "pm"}`; };
const part = (t) => (t < "12:00" ? "morning" : t < "17:00" ? "afternoon" : "evening");
const priceText = (e) => (e.price === 0 ? "Free" : `$${e.price}`);
const KIND = { "Live music": "live music", Comedy: "comedy", Trivia: "trivia", Markets: "market", "Sport & games": "sport", Family: "family", "Classes & workshops": "workshop", "Theatre & film": "film", "Health & wellbeing": "wellbeing", Community: "community", Arts: "arts", Festivals: "festival", "Food & drink": "food and drink" };

// ── Search state ────────────────────────────────────────────────────────────────────────────────────────────────────
let f = null; // the active filters (HAPPZ's AskFilters shape), or null before the first question
const blank = () => interpretRules("", NOW, SUBURBS);
const kinds = (x) => x.categories.filter((c) => c !== "Family");
function active(x) {
  const l = [];
  if (x.free) l.push(["free", "Free"]);
  if (x.maxPerPerson != null) l.push(["max", `Up to $${x.maxPerPerson} each`]);
  if (x.budgetTotal != null) l.push(["budget", `$${x.budgetTotal} in total`]);
  if (x.family) l.push(["family", "Family-friendly"]);
  if (x.dateFrom) l.push(["date", x.dateLabel === "tonight" ? "Tonight" : x.dateLabel === "this weekend" ? "This weekend" : x.dateFrom === x.dateTo ? dayName(x.dateFrom) : x.dateLabel || "These dates"]);
  if (x.timeFrom && x.dateLabel !== "tonight") l.push(["time", x.timeFrom >= "17:00" ? "Evening" : x.timeFrom >= "12:00" ? "Afternoon" : "Morning"]);
  for (const s of x.suburbs) l.push(["sub:" + s, x.near ? `In or next to ${s}` : `In ${s}`]);
  for (const c of kinds(x)) l.push(["cat:" + c, c]);
  for (const a of x.accessibility) l.push(["acc:" + a, a]);
  return l;
}
function without(x, key) {
  const y = structuredClone(x);
  if (key === "free") y.free = false;
  else if (key === "max") y.maxPerPerson = null;
  else if (key === "budget") y.budgetTotal = null;
  else if (key === "family") { y.family = false; y.categories = y.categories.filter((c) => c !== "Family"); }
  else if (key === "date") Object.assign(y, { dateFrom: null, dateTo: null, dateLabel: null, timeFrom: y.dateLabel === "tonight" ? null : y.timeFrom });
  else if (key === "time") Object.assign(y, { timeFrom: null, timeTo: null });
  else if (key.startsWith("sub:")) { y.suburbs = y.suburbs.filter((s) => s !== key.slice(4)); if (!y.suburbs.length) y.near = false; }
  else if (key.startsWith("cat:")) y.categories = y.categories.filter((c) => c !== key.slice(4));
  else if (key.startsWith("acc:")) y.accessibility = y.accessibility.filter((a) => a !== key.slice(4));
  return y;
}
function matches(e, x) {
  if (x.dateFrom && (e.date < x.dateFrom || e.date > x.dateTo)) return false;
  if (x.timeFrom && e.time < x.timeFrom) return false;
  if (x.timeTo && e.time >= x.timeTo) return false;
  if (x.suburbs.length && !x.suburbs.includes(e.sub) && !(x.near && nextDoor(e, x))) return false;
  const k = kinds(x);
  if (k.length && !k.includes(e.cat)) return false;
  if (x.free && e.price !== 0) return false;
  if (x.maxPerPerson != null && e.price > x.maxPerPerson) return false;
  if (x.budgetTotal != null && e.price * (x.groupSize || 1) > x.budgetTotal) return false;
  if (x.family && !e.family) return false;
  if (x.accessibility.some((a) => !(e.access || []).includes(a))) return false;
  return true;
}
const hasFilters = (x) => active(x).length > 0;
// "Near Newtown": the suburbs sharing its border, from the official boundaries (as in the pilot).
const nextDoor = (e, x) => x.suburbs.find((s) => (SUBURB_NEIGHBOURS[s] || []).includes(e.sub)) || null;

// A follow-up ("Saturday only", "under $15", "what about Enmore?") changes only what it mentions.
const FOLLOW = /^\s*(only|just|and|also|but|what about|how about|make it|instead|cheaper|under|on|in|near|at)\b|\bonly\b|\binstead\b/i;
function merge(base, n) {
  const y = structuredClone(base);
  if (n.dateFrom) Object.assign(y, { dateFrom: n.dateFrom, dateTo: n.dateTo, dateLabel: n.dateLabel, timeFrom: n.timeFrom, timeTo: n.timeTo });
  else if (n.timeFrom) Object.assign(y, { timeFrom: n.timeFrom, timeTo: n.timeTo });
  if (n.suburbs.length) Object.assign(y, { suburbs: n.suburbs, near: n.near });
  else if (n.near) y.near = true;
  if (kinds(n).length) y.categories = [...n.categories];
  if (n.free) y.free = true;
  if (n.maxPerPerson != null) Object.assign(y, { maxPerPerson: n.maxPerPerson, free: false });
  if (n.budgetTotal != null) y.budgetTotal = n.budgetTotal;
  if (n.groupSize) y.groupSize = n.groupSize;
  if (n.family) { y.family = true; if (!y.categories.includes("Family")) y.categories.push("Family"); }
  if (n.accessibility.length) y.accessibility = [...new Set([...y.accessibility, ...n.accessibility])];
  return y;
}

// ── Headings and reasons ────────────────────────────────────────────────────────────────────────────────────────────
function heading(x) {
  if (!hasFilters(x)) return "Coming up this week";
  const k = kinds(x)[0];
  let what = k ? (KIND[k] || k.toLowerCase()) + (["live music", "comedy", "trivia", "food and drink"].includes(KIND[k]) ? "" : " events") : "events";
  if (x.family && !(k && KIND[k] === "family")) what = "family " + what;
  if (x.free) what = "free " + what;
  if (!x.free && x.maxPerPerson != null) what += ` up to $${x.maxPerPerson}`;
  let h = what[0].toUpperCase() + what.slice(1);
  if (x.suburbs.length) h += ` near ${x.suburbs.join(" or ")}`;
  if (x.dateLabel === "tonight") h += " tonight";
  else if (!x.suburbs.length && !k && !x.free && !x.family && x.dateLabel === "this weekend") h = "What’s on this weekend";
  return h;
}
function whenLine(x) {
  if (!x.dateFrom) return `${dateLong(E[0].date)} to ${dateLong(E[E.length - 1].date)}`;
  const d = x.dateFrom === x.dateTo ? dateLong(x.dateFrom) : `${dateLong(x.dateFrom)} and ${dateLong(x.dateTo)}`;
  return x.timeFrom ? `${d}, ${x.timeFrom >= "17:00" ? "from 5 pm" : x.timeFrom >= "12:00" ? "afternoon" : "morning"}` : d;
}
function reasons(e, x) {
  const r = [];
  if (x.free) r.push("Free");
  else if (x.maxPerPerson != null || x.budgetTotal != null) r.push(`${priceText(e)}, within budget`);
  if (x.family) r.push("Family-friendly");
  if (x.dateFrom) r.push(`${dayName(e.date)} ${part(e.time)}`);
  else if (x.timeFrom) r.push(`${part(e.time)[0].toUpperCase()}${part(e.time).slice(1)}`);
  if (x.suburbs.length) r.push(x.suburbs.includes(e.sub) ? `In ${e.sub}` : `In ${e.sub}, next door to ${nextDoor(e, x)}`);
  if (kinds(x).length) r.push(e.cat);
  for (const a of x.accessibility) r.push(`${a} (as stated by the organiser)`);
  return r;
}

// ── Rendering ───────────────────────────────────────────────────────────────────────────────────────────────────────
const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const ICON = { "Live music": "i-mic", Comedy: "i-mic", Trivia: "i-chat", "Sport & games": "i-users", "Health & wellbeing": "i-heart", "Theatre & film": "i-ticket", Community: "i-users", Family: "i-heart", "Classes & workshops": "i-wand", Markets: "i-gift" };
function media(e, cls) {
  if (e.img) { const i = el("img", cls); i.src = e.img; i.alt = ""; i.loading = "lazy"; i.width = 484; i.height = 272; return i; }
  const d = el("div", `${cls} art art-${(KIND[e.cat] || "event").replace(/\W+/g, "-")}`);
  d.setAttribute("aria-hidden", "true");
  d.innerHTML = `<svg class="icon"><use href="#${ICON[e.cat] || "i-cal"}"/></svg>`;
  d.append(el("span", null, e.cat));
  return d;
}
function card(e, x) {
  const a = el("article", "ecard");
  a.append(media(e, "ec-media"));
  const b = el("div", "ec-body");
  b.append(el("h3", null, e.t));
  const meta = el("p", "ec-meta");
  meta.append(el("span", null, `${dateShort(e.date)} · ${clock(e.time)}`), el("span", null, e.sub), el("b", null, priceText(e)));
  b.append(meta);
  const r = hasFilters(x) ? reasons(e, x) : [];
  b.append(el("p", "ec-why", r.length ? "Matched: " + r.join(" · ") : e.about));
  b.append(el("p", "ec-src", "Source: sample listing, made up for this demo"));
  const v = el("button", "ec-open", "View event");
  v.type = "button";
  v.setAttribute("aria-label", `View event: ${e.t}`);
  v.addEventListener("click", () => openEvent(e, x, v));
  b.append(v);
  a.append(b);
  return a;
}
function openEvent(e, x, from) {
  const dlg = $("event-dlg");
  $("dlg-media").replaceChildren(media(e, "dlg-img"));
  $("dlg-title").textContent = e.t;
  $("dlg-meta").textContent = `${dateLong(e.date)} · ${clock(e.time)} · ${e.sub} · ${e.price === 0 ? "Free" : `$${e.price} per person`}`;
  $("dlg-about").textContent = e.about;
  const why = hasFilters(x) ? reasons(e, x) : ["Coming up in the demo week"];
  $("dlg-why").replaceChildren(...why.map((w) => { const li = el("li"); li.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-check"/></svg>'; li.append(document.createTextNode(w)); return li; }));
  dlg.addEventListener("close", () => from.focus(), { once: true });
  dlg.showModal();
}
function button(text, cls, onClick) { const b = el("button", cls, text); b.type = "button"; b.addEventListener("click", onClick); return b; }

function render(x, opts = {}) {
  const und = $("understood"), grid = $("result-cards"), more = $("results-more");
  // Near a suburb: its own events first, then next door (as the pilot does).
  const hits = E.filter((e) => matches(e, x)).sort((a, b) => Number(x.near && !x.suburbs.includes(a.sub)) - Number(x.near && !x.suburbs.includes(b.sub)));
  $("results-h").textContent = opts.outside ? "That’s outside this demo" : heading(x);
  $("results-when").textContent = opts.outside ? "" : whenLine(x);
  und.replaceChildren();
  grid.replaceChildren();
  more.replaceChildren();
  $("refine").hidden = !(opts.outside || active(x).length);

  if (opts.outside) {
    const p = el("p", "und-msg");
    p.append(`The demo can find sample Inner West events by day, time, suburb, price, type and family-friendly. It can’t answer “${opts.outside}” yet. Try: `);
    und.append(p, button("Live music in Enmore tonight", "und-try", () => ask("Live music in Enmore tonight")), button("Free things to do this weekend", "und-try", () => ask("Free things to do this weekend")));
    return;
  }
  const l = active(x);
  if (l.length) {
    und.append(el("span", "und-label", "HAPPZ understood"));
    for (const [key, label] of l) {
      const c = button("", "und-chip", () => run(without(x, key)));
      c.setAttribute("aria-label", `Remove ${label}`);
      c.innerHTML = '<span></span><svg class="icon" aria-hidden="true"><use href="#i-x"/></svg>';
      c.firstChild.textContent = label;
      und.append(c);
    }
    und.append(button("Clear", "und-clear", () => { $("ask-q").value = ""; run(blank()); $("ask-q").focus(); }));
  }
  if (x.accessibility.length) {
    const silent = E.filter((e) => matches(e, { ...x, accessibility: [] }) && x.accessibility.some((a) => !(e.access || []).includes(a))).length;
    if (silent) und.append(el("p", "und-msg", `${silent} other sample ${silent === 1 ? "event doesn\u2019t" : "events don\u2019t"} say whether ${silent === 1 ? "it has" : "they have"} ${x.accessibility.join(" or ").toLowerCase()}, so HAPPZ doesn\u2019t count ${silent === 1 ? "it" : "them"} as a match. It never guesses.`));
  }
  if (hits.length) {
    const list = l.length ? hits : [...hits].sort((a, b) => !!b.img - !!a.img);
    const shown = l.length || opts.all ? list : list.slice(0, 3);
    shown.forEach((e) => grid.append(card(e, x)));
    if (shown.length < list.length) more.append(button(`See all ${list.length} sample events`, "see-all", () => { render(x, { all: true }); grid.children[3]?.querySelector(".ec-open")?.focus(); }));
    if (l.length) {
      const next = [];
      if (!x.dateFrom || x.dateFrom !== x.dateTo) next.push(x.dateFrom ? "Saturday only" : "this weekend");
      if (!x.free && x.maxPerPerson == null) next.push("under $15");
      next.push(x.suburbs.includes("Enmore") ? "what about Marrickville?" : x.suburbs.length ? "what about Enmore?" : "in Enmore");
      und.append(el("p", "und-msg", `${hits.length} sample ${hits.length === 1 ? "event matches" : "events match"}. Ask a follow-up, such as ${next.slice(0, 2).map((t) => `“${t}”`).join(" or ")}.`));
    }
  } else {
    // Honest empty result, with the nearest ways to widen it (each shows how many it would find).
    const p = el("p", "und-msg", "No sample events match all of that.");
    const count = (y) => E.filter((e) => matches(e, y)).length;
    let opts2 = l.map(([key, label]) => [`Without “${label}”`, without(x, key)]);
    if (!opts2.some(([, y]) => count(y) > 0)) {
      // Dropping one filter isn't enough: offer each filter on its own instead.
      opts2 = l.map(([key, label]) => [`Just “${label}”`, l.filter(([k]) => k !== key).reduce((y, [k]) => without(y, k), x)]);
    }
    opts2 = opts2.map(([label, y]) => [label, y, count(y)]).filter((o) => o[2] > 0).sort((a, b) => b[2] - a[2]).slice(0, 3);
    und.append(p);
    if (opts2.length) {
      p.append(" Try widening it:");
      for (const [label, y, n] of opts2) und.append(button(`${label} (${n})`, "und-try", () => run(y)));
    }
  }
}

function run(x, opts) { f = x; render(x, opts); syncQuick(); }
function show() {
  const r = $("results");
  // On the HAPPZ AI page the demo sits in its own panel, so it only scrolls as far as needed.
  r.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: r.dataset.inline ? "nearest" : "start" });
  r.focus({ preventScroll: true });
}
function ask(text, quick = null, refine = false) {
  const q = text.trim() || $("ask-q").placeholder;
  const n = interpretRules(q, NOW, SUBURBS);
  activeQuick = quick;
  if (!hasFilters(n)) {
    // Nothing HAPPZ can filter on: look for the words in the sample events, else say it's outside the demo.
    const words = n.terms.filter((w) => w !== "only" && w !== "demo");
    const hit = words.length && E.some((e) => words.some((w) => `${e.t} ${e.about} ${e.cat}`.toLowerCase().includes(w)));
    if (!hit && words.length) { run(blank(), { outside: q }); show(); return; }
    if (!words.length) { run(f && FOLLOW.test(q) ? f : blank()); show(); return; }
  }
  const follow = f && hasFilters(f) && !quick && (refine || FOLLOW.test(q) || q.split(/\s+/).length <= 3);
  run(follow ? merge(f, n) : merge(blank(), n));
  if (!refine) show();
}

// ── Quick searches: one tap runs the search; the active one is marked. ──────────────────────────────────────────────
let activeQuick = null;
function syncQuick() {
  document.querySelectorAll(".quick-btn").forEach((b) => b.setAttribute("aria-pressed", String(b === activeQuick)));
}
document.querySelectorAll(".quick-btn").forEach((b) => b.addEventListener("click", () => {
  if (activeQuick === b) { activeQuick = null; $("ask-q").value = ""; run(blank()); return; }
  $("ask-q").value = b.dataset.q;
  ask(b.dataset.q, b);
}));
$("askbar").addEventListener("submit", (e) => { e.preventDefault(); ask($("ask-q").value); });
// Refine your search, beside the results: always a follow-up, so earlier filters stay.
$("refine").addEventListener("submit", (e) => {
  e.preventDefault();
  const box = $("refine-q");
  if (!box.value.trim()) { box.focus(); return; }
  ask(box.value, null, true);
  box.value = "";
  $("results-h").scrollIntoView({ block: "nearest" });
});
$("ask-q").addEventListener("input", () => { if (activeQuick) { activeQuick = null; syncQuick(); } });
$("demo-week").textContent = `Sample events and photos, not real listings. The demo reads your question with HAPPZ’s own rules, as if today were ${dateLong(FRI)}. Nothing you type leaves this page.`;
// On phones the full example doesn't fit in the box; a shorter one says the same thing.
const qBox = $("ask-q"), longExample = qBox.placeholder, narrow = matchMedia("(max-width: 620px)");
const fitExample = () => { qBox.placeholder = narrow.matches ? "Free for kids near Newtown this weekend?" : longExample; };
narrow.addEventListener("change", fitExample);
fitExample();
// A page can open the demo on a question (the HAPPZ AI page does), so the first results match what the box shows.
const startQ = document.body.dataset.demoStart;
if (startQ) { qBox.value = startQ; run(merge(blank(), interpretRules(startQ, NOW, SUBURBS))); } else run(blank());

// ── The HAPPZ AI section's example: the demo's own question, filters and card, built from the same code. ───────────
(function example() {
  const box = $("ai-example");
  if (!box) return;
  const Q = "What’s free for the kids near Newtown this weekend?";
  const x1 = merge(blank(), interpretRules(Q, NOW, SUBURBS));
  const x2 = merge(x1, interpretRules("Saturday only", NOW, SUBURBS));
  const q = (text) => { const d = el("div", "ex-q"); d.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-search"/></svg>'; d.append(el("span", null, text)); return d; };
  const chips = (x, prev) => { const d = el("div", "ex-chips"); const before = prev ? active(prev).map((c) => c[1]) : null; for (const [, label] of active(x)) d.append(el("span", before && !before.includes(label) ? "changed" : null, label)); return d; };
  const hits1 = E.filter((e) => matches(e, x1)), hits2 = E.filter((e) => matches(e, x2));
  box.append(
    el("p", "ex-step", "1 · You ask"), q(Q),
    el("p", "ex-step", "2 · HAPPZ understood"), chips(x1),
    el("p", "ex-step", `3 · ${hits1.length} sample events match, each with its reason`), card(hits1[0], x1),
    el("p", "ex-step", "4 · You refine"), q("Saturday only"), chips(x2, x1),
    el("p", "ex-count", `Price, audience and suburb stay; only the day changes. ${hits2.length} events now match.`),
    el("figcaption", "ex-cap", "Built from the demo above: sample events, read by HAPPZ’s own rules."),
  );
})();
