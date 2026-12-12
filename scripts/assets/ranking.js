// Shared by the static generator and the optional cross-page search.
const numberFormatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const integerFormatter = new Intl.NumberFormat("en-US");

const PAYMENT_LABELS = {
  "支付宝": "Alipay",
  "微信": "WeChat Pay",
  "信用卡": "Credit card",
  "对公转账": "Bank transfer",
  USDT: "USDT",
};

const PAYMENT_KEYS = {
  Alipay: "alipay",
  "WeChat Pay": "wechat",
  "Credit card": "card",
  "Bank transfer": "bank",
  USDT: "usdt",
};

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function formatPercent(value) {
  return Number.isFinite(value) ? `${numberFormatter.format(value)}%` : "—";
}

function formatLatency(value) {
  if (!Number.isFinite(value)) return "—";
  if (value >= 1000) return `${numberFormatter.format(value / 1000)} s`;
  return `${Math.round(value)} ms`;
}

function qualityClass(type, value) {
  if (!Number.isFinite(value)) return "medium";
  if (type === "uptime") {
    if (value >= 99.5) return "good";
    if (value >= 97.5) return "medium";
    return "poor";
  }
  if (value <= 5000) return "good";
  if (value <= 7500) return "medium";
  return "poor";
}

function paymentLabel(method) {
  return PAYMENT_LABELS[method] || method;
}

function sitePaymentKeys(site) {
  return site.paymentMethods.map((method) => PAYMENT_KEYS[paymentLabel(method)]).filter(Boolean);
}

function policyKeys(site) {
  const keys = [];
  if (site.supportsRefund === true) keys.push("refund");
  if (site.supportsInvoice === true) keys.push("invoice");
  return keys;
}

function policyStatus(value) {
  if (value === true) return '<span class="policy-status policy-status--yes">Yes</span>';
  if (value === false) return '<span class="policy-status policy-status--no">No</span>';
  return '<span class="policy-status policy-status--unknown">Unconfirmed</span>';
}

function renderModelTags(models) {
  if (!models.length) return '<span class="tag">No details</span>';
  const visible = models.slice(0, 3).map((model) => `<span class="tag">${escapeHtml(model)}</span>`);
  if (models.length > 3) visible.push(`<span class="tag tag--more">+${models.length - 3}</span>`);
  return visible.join("");
}

function renderPaymentTags(paymentMethods) {
  if (!paymentMethods.length) return '<span class="payment-tag">Not stated</span>';
  return paymentMethods
    .map((method) => `<span class="payment-tag">${escapeHtml(paymentLabel(method))}</span>`)
    .join("");
}

function renderRating(site) {
  if (!Number.isFinite(site.userRating)) {
    return '<div class="rating-score"><strong>—</strong><span>★</span></div><span class="rating-caption">No rating yet</span>';
  }
  const count = Number.isFinite(site.ratingCount)
    ? `${integerFormatter.format(site.ratingCount)} rating${site.ratingCount === 1 ? "" : "s"}`
    : "rating count unknown";
  return `<div class="rating-score"><strong>${site.userRating.toFixed(1)}</strong><span>★</span></div><span class="rating-caption">${escapeHtml(count)}</span>`;
}

function renderEstablishedDate(site) {
  if (!site.establishedDate) return "";
  return `<span class="site-established-date">since ${escapeHtml(site.establishedDate)}</span>`;
}

function renderRow(site, position, options = {}) {
  const url = site.url;
  const uptimeClass = qualityClass("uptime", site.uptime);
  const latencyClass = qualityClass("latency", site.latencyMs);
  const initial = Array.from(site.name.trim())[0] || "A";
  const rankClass = position <= 3 ? ` rank-number--${position}` : "";
  const uptimeWidth = Number.isFinite(site.uptime) ? Math.max(0, Math.min(100, site.uptime)) : 0;
  const models = options.excludeModel
    ? site.models.filter((model) => model !== options.excludeModel)
    : site.models;
  const identity = `<tr>
<td class="rank-cell"><span class="rank-number${rankClass}">${position}</span></td>
<th class="site-cell" scope="row"><a class="site-link" href="${escapeHtml(url)}" target="_blank" rel="nofollow noopener"><span class="site-avatar" aria-hidden="true">${escapeHtml(initial)}</span><span class="site-copy"><span class="site-name">${escapeHtml(site.name)}<span class="ext" aria-hidden="true">&#8599;</span></span>${renderEstablishedDate(site)}</span></a></th>`;
  if (!Number.isFinite(site.uptime) && !Number.isFinite(site.latencyMs) && !site.modelCount
    && !site.models.length && !Number.isFinite(site.userRating) && !site.paymentMethods.length
    && site.supportsRefund == null && site.supportsInvoice == null) {
    return `${identity}
<td colspan="5" class="listing-only">Directory entry only. No comparison data reported.</td>
</tr>`;
  }
  return `${identity}
<td class="quality-cell" data-label="Uptime / latency"><div class="quality-grid"><div class="quality-item"><span>Up</span><strong class="${uptimeClass}">${formatPercent(site.uptime)}</strong><span class="uptime-track ${uptimeClass}" aria-hidden="true"><i style="width:${uptimeWidth}%"></i></span></div><div class="quality-item"><span>Lat</span><strong class="${latencyClass}">${formatLatency(site.latencyMs)}</strong></div></div></td>
<td class="models-cell" data-label="Models"><div class="model-headline"><strong>${site.modelCount ? integerFormatter.format(site.modelCount) : "—"}</strong><span>models</span></div><div class="tag-list">${renderModelTags(models)}</div></td>
<td class="rating-cell" data-label="Rating">${renderRating(site)}</td>
<td class="payment-cell" data-label="Payments"><div class="payment-list">${renderPaymentTags(site.paymentMethods)}</div></td>
<td class="policy-cell" data-label="Refund / invoice"><div class="policy-list"><div class="policy-item"><span class="policy-label">Refund</span>${policyStatus(site.supportsRefund)}</div><div class="policy-item"><span class="policy-label">Invoice</span>${policyStatus(site.supportsInvoice)}</div></div></td>
</tr>`;
}

export { escapeHtml, formatLatency, formatPercent, integerFormatter, paymentLabel, renderRow, sitePaymentKeys, policyKeys };
