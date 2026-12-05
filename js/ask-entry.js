// Which Ask HAPPZ the page runs: the labelled demo (sample events, nothing leaves the page) or live search against
// HAPPZ's real listings. Live only when the page says so: <body data-ask-api="https://…"> on the published site (the
// founder's public-release switch, docs/PUBLIC_SEARCH_SWITCH.md), or ?live=<http://localhost:port> on a local preview.
const local = ["localhost", "127.0.0.1"].includes(location.hostname);
const fromQuery = local ? new URLSearchParams(location.search).get("live") : null;
const set = document.body.dataset.askApi || "";
const api = fromQuery && /^http:\/\/localhost:\d+$/.test(fromQuery) ? fromQuery : /^https:\/\/[a-z0-9.-]+$/.test(set) ? set : null;
if (api) (await import("./ask-live.js")).start(api);
else await import("./ask-demo.js");
