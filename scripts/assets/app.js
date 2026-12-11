// Progressive enhancement only: every row and every number already exists in the
// static HTML. This script only filters/sorts what the browser already has.
(() => {
  const body = document.querySelector("#ranking-body");
  if (!body) return;

  const searchInput = document.querySelector("#search-input");
  const sortSelect = document.querySelector("#sort-select");
  const paymentSelect = document.querySelector("#payment-filter");
  const policySelect = document.querySelector("#policy-filter");
  const resetButton = document.querySelector("#reset-button");
  const resultSummary = document.querySelector("#result-summary");
  const emptyState = document.querySelector("#empty-state");

  if (!searchInput || !sortSelect || !resultSummary) return;

  const originalRows = Array.from(body.querySelectorAll("tr"));
  const total = originalRows.length;
  const numberFmt = new Intl.NumberFormat("en-US");

  const textOf = (row) => (row.dataset.search || row.textContent || "").toLowerCase();

  const valueOf = (row, key, fallback) => {
    const raw = row.dataset[key];
    if (raw === undefined || raw === "") return fallback;
    const number = Number(raw);
    return Number.isFinite(number) ? number : fallback;
  };

  function apply() {
    const query = searchInput.value.trim().toLowerCase();
    const payment = paymentSelect ? paymentSelect.value : "all";
    const policy = policySelect ? policySelect.value : "all";

    const visible = originalRows.filter((row) => {
      if (query && !textOf(row).includes(query)) return false;
      if (payment !== "all" && !(row.dataset.payments || "").split(",").includes(payment)) return false;
      if (policy !== "all" && !(row.dataset.policy || "").split(",").includes(policy)) return false;
      return true;
    });

    const sortBy = sortSelect.value;
    const key = {
      rank: ["rank", 1],
      uptime: ["uptime", 0],
      latency: ["latency", Infinity],
      models: ["models", 0],
      rating: ["rating", 0],
    }[sortBy] || ["rank", 1];

    visible.sort((a, b) => {
      const av = valueOf(a, key[0], key[1]);
      const bv = valueOf(b, key[0], key[1]);
      if (sortBy === "rank" || sortBy === "latency") return av - bv;
      return bv - av;
    });

    const hidden = originalRows.filter((row) => !visible.includes(row));
    for (const row of hidden) row.hidden = true;

    visible.forEach((row, index) => {
      body.append(row);
      row.hidden = false;
      const rank = row.querySelector(".rank-number");
      if (rank) rank.textContent = String(index + 1);
    });

    for (const row of hidden) body.append(row);

    resultSummary.textContent = `Showing ${numberFmt.format(visible.length)} / ${numberFmt.format(total)} relays`;
    if (emptyState) emptyState.hidden = visible.length !== 0;
  }

  let timer = 0;
  searchInput.addEventListener("input", () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(apply, 120);
  });
  sortSelect.addEventListener("change", apply);
  if (paymentSelect) paymentSelect.addEventListener("change", apply);
  if (policySelect) policySelect.addEventListener("change", apply);
  if (resetButton) {
    resetButton.addEventListener("click", () => {
      searchInput.value = "";
      sortSelect.value = "rank";
      if (paymentSelect) paymentSelect.value = "all";
      if (policySelect) policySelect.value = "all";
      apply();
    });
  }

  const controls = document.querySelector("#ranking-controls");
  if (controls) controls.hidden = false;
  apply();
})();
