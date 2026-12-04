// App page availability state (app.html). The live state is fixed in the HTML: <body data-app-state="…">.
// This script does two things only:
//  1. Preview: on a local copy (localhost, 127.0.0.1 or a file), app.html?state=testflight|appstore shows that state,
//     with a ribbon saying it is a preview. On happz.live the query is ignored, so nobody sees an unreleased state.
//  2. The App Store button links only to a verified apps.apple.com listing in data-app-store-url. Until that is set,
//     the button is inert and says so (it can only appear in a preview before then).
(() => {
  const body = document.body;
  const local = location.protocol === "file:" || ["localhost", "127.0.0.1"].includes(location.hostname);
  const wanted = new URLSearchParams(location.search).get("state");
  if (local && ["before", "testflight", "appstore"].includes(wanted) && wanted !== body.dataset.appState) {
    body.dataset.appState = wanted;
    const ribbon = document.getElementById("state-preview");
    const names = { before: "Before TestFlight", testflight: "Private TestFlight", appstore: "Public App Store release" };
    ribbon.textContent = `Preview of the "${names[wanted]}" state, on this computer only. happz.live shows the state set in app.html.`;
    ribbon.hidden = false;
  }
  const url = body.dataset.appStoreUrl || "";
  const verified = /^https:\/\/apps\.apple\.com\/[a-z]{2}\/app\/[\w-]+\/id\d+$/.test(url);
  document.querySelectorAll("[data-app-store-link]").forEach((a) => {
    if (verified) { a.href = url; a.rel = "noopener"; return; }
    a.removeAttribute("href");
    a.setAttribute("role", "link");
    a.setAttribute("aria-disabled", "true");
    a.title = "The App Store listing link isn't set yet";
    a.lastChild.textContent = " Download on the App Store (listing link not set yet)";
  });
})();
