// Leave the static rows and links untouched until a filter or sort is used.
import index, { aliases } from "./search-index.js";
import { integerFormatter, paymentLabel, policyKeys, renderRow, sitePaymentKeys } from "./ranking.js";

const body = document.querySelector("#ranking-body");
const search = document.querySelector("#search-input");
const sort = document.querySelector("#sort-select");
const payment = document.querySelector("#payment-filter");
const policy = document.querySelector("#policy-filter");
const summary = document.querySelector("#result-summary");
const results = document.querySelector("#ranking-results");
const empty = document.querySelector("#empty-state");
const pagers = document.querySelectorAll(".pagination");
const pageFacts = document.querySelector("#page-facts");
const pageLabel = document.querySelector("#page-label");
const heading = document.querySelector("#ranking-title");
const pageSize = Number(summary.dataset.pageSize);
const original = { rows: Array.from(body.rows), summary: summary.textContent, heading: heading.textContent };
const fmt = integerFormatter.format;

const sites = index.map(([name, url, establishedDate, modelCount, models, uptime, latencyMs,
  userRating, ratingCount, paymentMethods, supportsRefund, supportsInvoice], i) => ({
  rank: i + 1, name, url, establishedDate, modelCount, models, uptime, latencyMs,
  userRating, ratingCount, paymentMethods, supportsRefund, supportsInvoice,
  keywords: [name, ...models, ...models.map(model => aliases[model]), ...paymentMethods.map(paymentLabel)]
    .join(" ").toLowerCase(),
}));

// Filtered views are transient; only the default directory has crawlable page URLs.
const filteredPagers = Array.from(pagers, pager => {
  const nav = document.createElement("nav");
  nav.className = "pagination";
  nav.setAttribute("aria-label", "Search results pages");
  nav.hidden = true;
  pager.after(nav);
  return nav;
});

function showMatches(matches, page) {
  const start = (page - 1) * pageSize;
  const slice = matches.slice(start, start + pageSize);
  const pages = Math.ceil(matches.length / pageSize);
  // Same escaped markup and original rank as the pre-rendered directory.
  body.innerHTML = slice.map(site => renderRow(site, site.rank)).join("\n");
  empty.hidden = matches.length !== 0;
  summary.textContent = matches.length
    ? `Showing ${fmt(start + 1)}–${fmt(start + slice.length)} of ${fmt(matches.length)} matches across ${fmt(sites.length)} relays`
    : `No matches across ${fmt(sites.length)} relays`;
  for (const nav of filteredPagers) {
    nav.hidden = pages <= 1;
    nav.replaceChildren();
    if (nav.hidden) continue;
    for (const [label, target] of [["Previous", page - 1], ["Next", page + 1]]) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.disabled = target < 1 || target > pages;
      button.onclick = () => {
        showMatches(matches, target);
        results.focus({ preventScroll: true });
        results.scrollIntoView({ behavior: "instant" });
      };
      nav.append(button);
      if (target < page) nav.append(`Page ${page} of ${pages}`);
    }
  }
}

function apply() {
  const query = search.value.trim().toLowerCase();
  const active = Boolean(query || sort.value !== "rank" || payment.value !== "all" || policy.value !== "all");
  for (const nav of pagers) nav.hidden = active;
  pageLabel.hidden = active;
  if (pageFacts) pageFacts.hidden = active;
  heading.textContent = active ? "All relay search results" : original.heading;
  if (!active) {
    for (const nav of filteredPagers) nav.hidden = true;
    empty.hidden = true;
    summary.textContent = original.summary;
    body.replaceChildren(...original.rows);
    return;
  }

  const matches = sites.filter(site => (!query || site.keywords.includes(query))
    && (payment.value === "all" || sitePaymentKeys(site).includes(payment.value))
    && (policy.value === "all" || policyKeys(site).includes(policy.value)));
  const key = { uptime: "uptime", latency: "latencyMs", models: "modelCount", rating: "userRating" }[sort.value];
  if (key) {
    matches.sort((a, b) => {
      if (a[key] == null || b[key] == null) return Number(a[key] == null) - Number(b[key] == null);
      return key === "latencyMs" ? a[key] - b[key] : b[key] - a[key];
    });
  }
  showMatches(matches, 1);
}

let timer;
search.addEventListener("input", () => {
  clearTimeout(timer);
  timer = setTimeout(apply, 120);
});
for (const select of [sort, payment, policy]) select.addEventListener("change", apply);
document.querySelector("#reset-button").addEventListener("click", () => {
  search.value = "";
  sort.value = "rank";
  payment.value = policy.value = "all";
  apply();
});
document.querySelector("#ranking-controls").hidden = false;
