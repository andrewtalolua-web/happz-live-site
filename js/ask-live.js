// Ask HAPPZ, live: the same ask → refine → open journey as the demo, answered by HAPPZ's real search
// (GET <api>/api/v1/public/ask). Real, approved listings only; each result says when, where, the price, where the
// listing came from and why it matched, and opens the event's page on HAPPZ (bookings go to the organiser's site).
// Only the question and what HAPPZ understood last time are sent; no cookies, no account. Used only when ask-entry.js
// finds the page switched to live.
const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const button = (text, cls, onClick) => { const b = el("button", cls, text); b.type = "button"; b.addEventListener("click", onClick); return b; };
const CHIP = {
  date: (f) => f.dateLabel ? f.dateLabel[0].toUpperCase() + f.dateLabel.slice(1) : f.dateFrom === f.dateTo ? f.dateFrom : `${f.dateFrom} to ${f.dateTo}`,
  time: (f) => (f.timeFrom >= "17:00" ? "Evening" : f.timeFrom >= "12:00" ? "Afternoon" : "Morning"),
  suburbs: (f) => `${f.near ? "In or next to" : "In"} ${f.suburbs.join(" or ")}`,
  budget: (f) => (f.free ? "Free" : f.budgetTotal != null ? `$${f.budgetTotal} in total${f.groupSize ? ` for ${f.groupSize}` : ""}` : `Up to $${f.maxPerPerson} each`),
  accessibility: (f) => f.accessibility.join(", "),
  family: () => "Suits children",
  categories: (f) => f.categories.filter((c) => c !== "Family").join(" or ") || "Family",
};
const has = { date: (f) => !!f.dateFrom, time: (f) => !!f.timeFrom && f.dateLabel !== "tonight", suburbs: (f) => f.suburbs.length > 0, budget: (f) => f.free || f.maxPerPerson != null || f.budgetTotal != null, accessibility: (f) => f.accessibility.length > 0, family: (f) => f.family, categories: (f) => f.categories.length > 0 };

export function start(api) {
  let base = null; // what HAPPZ understood last time: a follow-up changes only what it mentions
  let last = { q: "", drop: [] };
  for (const n of document.querySelectorAll(".demo-label")) n.textContent = "Live · Real listings";
  const tag = document.querySelector(".dlg-tag");
  if (tag) tag.textContent = "Event";
  $("demo-week").textContent = "Live search of events listed on HAPPZ by approved organisers. Only your question is sent; it isn’t stored with who asked.";
  const ex = $("ai-example");
  if (ex) ex.closest("figure, .ai-example, section")?.setAttribute("hidden", "");

  async function search(q, { follow = false, drop = [] } = {}) {
    const p = new URLSearchParams({ q });
    if (follow && base) p.set("base", JSON.stringify(base));
    if (drop.length) p.set("drop", drop.join(","));
    $("results-h").textContent = "Searching…";
    let r;
    try {
      const res = await fetch(`${api}/api/v1/public/ask?${p}`, { credentials: "omit" });
      r = res.ok ? await res.json() : { error: res.status === 429 ? "busy" : "down" };
    } catch {
      r = { error: "down" };
    }
    last = { q, drop };
    render(r);
  }

  function render(r) {
    const und = $("understood"), grid = $("result-cards"), more = $("results-more");
    und.replaceChildren(); grid.replaceChildren(); more.replaceChildren();
    if (r.error) {
      $("results-h").textContent = r.error === "busy" ? "Too many searches just now" : "Search isn’t available right now";
      $("results-when").textContent = "Please try again in a minute.";
      return;
    }
    const f = r.interpreted;
    base = f;
    $("refine").hidden = false;
    const n = r.matches.length;
    $("results-h").textContent = n ? `${n} event${n === 1 ? "" : "s"} match` : r.possible.length ? "Check these first" : "Nothing matches yet";
    $("results-when").textContent = r.followUp ? "Refined: everything else from your earlier question still applies." : "";
    const parts = Object.keys(CHIP).filter((k) => has[k](f));
    if (parts.length) {
      und.append(el("span", "und-label", "HAPPZ understood"));
      for (const k of parts) {
        const c = button("", "und-chip", () => search(last.q, { follow: true, drop: [...last.drop, k] }));
        c.setAttribute("aria-label", `Remove ${CHIP[k](f)}`);
        c.innerHTML = '<span></span><svg class="icon" aria-hidden="true"><use href="#i-x"/></svg>';
        c.firstChild.textContent = CHIP[k](f);
        und.append(c);
      }
    }
    if (r.accessUnconfirmed) und.append(el("p", "und-msg", `${r.accessUnconfirmed} more ${r.accessUnconfirmed === 1 ? "event fits" : "events fit"} everything else, but the listing doesn’t say ${f.accessibility.join(" or ").toLowerCase()}. HAPPZ only counts what organisers state.`));
    if (r.question) und.append(el("p", "und-msg", r.question));
    for (const x of r.matches) grid.append(card(x, false));
    for (const x of r.possible) grid.append(card(x, true));
    if (!n && !r.possible.length) {
      const p = el("p", "und-msg", r.note || "Nothing listed on HAPPZ matches all of that.");
      und.append(p);
      for (const x of r.relax || []) und.append(button(`Try ${x.label} (${x.count})`, "und-try", () => search(last.q, { follow: true, drop: [...last.drop, x.drop] })));
    }
  }

  function card(x, unsure) {
    const a = el("article", "ecard");
    const b = el("div", "ec-body");
    b.append(el("h3", null, x.title));
    const meta = el("p", "ec-meta");
    meta.append(el("span", null, x.when), el("span", null, x.where), el("b", null, x.price));
    b.append(meta);
    b.append(el("p", "ec-why", "Matched: " + x.why.join(" · ")));
    if (x.check.length) b.append(el("p", "ec-why", (unsure ? "Check first: " : "Note: ") + x.check.join(" · ")));
    b.append(el("p", "ec-src", `Source: ${x.source.label}, details checked ${new Date(x.source.lastVerifiedAt).toLocaleDateString("en-AU", { day: "numeric", month: "short" })}`));
    const open = el("a", "ec-open", "View event");
    open.href = `${api}/events/${encodeURIComponent(x.id)}`;
    open.setAttribute("aria-label", `View event: ${x.title}`);
    b.append(open);
    if (x.bookingUrl) {
      const book = el("a", "ec-open", `Book on ${x.bookingHost}`);
      book.href = x.bookingUrl;
      book.rel = "noopener";
      b.append(book);
    }
    a.append(b);
    return a;
  }

  $("askbar").addEventListener("submit", (e) => { e.preventDefault(); const q = $("ask-q").value.trim() || $("ask-q").placeholder; base = null; search(q); $("results").scrollIntoView({ block: "nearest" }); });
  $("refine").addEventListener("submit", (e) => {
    e.preventDefault();
    const box = $("refine-q");
    if (!box.value.trim()) { box.focus(); return; }
    search(box.value.trim(), { follow: true });
    box.value = "";
  });
  document.querySelectorAll(".quick-btn").forEach((b) => b.addEventListener("click", () => { $("ask-q").value = b.dataset.q; base = null; search(b.dataset.q); }));
  const startQ = document.body.dataset.demoStart;
  if (startQ) { $("ask-q").value = startQ; search(startQ); }
}
