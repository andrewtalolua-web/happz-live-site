// HAPPZ AI page: the guided journey drives the same Ask HAPPZ demo (js/ask-demo.js) by its own controls,
// so the page shows exactly what the demo does, with no second copy of the matching logic.
const $ = (id) => document.getElementById(id);
const wait = () => new Promise((r) => setTimeout(r, 60));
const submit = (formId, inputId, text) => { $(inputId).value = text; $(formId).requestSubmit(); };

const steps = {
  async ask() { submit("askbar", "ask-q", "What’s free for the kids near Newtown this weekend?"); },
  async refine() {
    if ($("refine").hidden) { await steps.ask(); await wait(); }
    submit("refine", "refine-q", "Saturday only");
  },
  async open() {
    if (!document.querySelector("#result-cards .ec-open")) { await steps.ask(); await wait(); }
    document.querySelector("#result-cards .ec-open").click();
  },
  async access() { submit("askbar", "ask-q", "Step-free things to do this weekend"); },
};
document.querySelectorAll("[data-guide]").forEach((b) => b.addEventListener("click", async () => {
  document.querySelectorAll("[data-guide]").forEach((x) => x.removeAttribute("aria-current"));
  b.setAttribute("aria-current", "step");
  await steps[b.dataset.guide]();
}));

// "Try Ask HAPPZ" goes straight to something usable: the demo's search box.
document.querySelectorAll('a[href="#try"]').forEach((a) => a.addEventListener("click", (e) => {
  e.preventDefault();
  $("try").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  $("ask-q").focus({ preventScroll: true });
  history.replaceState(null, "", "#try");
}));
