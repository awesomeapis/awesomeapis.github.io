// Single source of truth for outbound hvoyai.com links on this English site.
//
// hvoyai.com is language-prefixed throughout (ADDENDUM3 CORRECTION,
// 2026-12-08): /sites/<slug>/ is Chinese, /en/sites/<slug>/ is English,
// /ru/sites/<slug>/ Russian, /es/sites/<slug>/ Spanish. A satellite site
// must link in its own language, so every data.json URL
// (https://www.hvoyai.com/sites/<slug>/) is rewritten here to
//      https://www.hvoyai.com/en/sites/<slug>/
// and brand-level links resolve to https://www.hvoyai.com/en/.
//
// Anything already language-prefixed, or on another host, is returned
// unchanged, so the helper is safe to apply more than once (idempotent).

const HVOYAI_HOSTS = new Set(["www.hvoyai.com", "hvoyai.com"]);
const LANGUAGE_PREFIXES = new Set([
  "en", "ru", "es", "zh", "ja", "ko", "fr", "de", "pt", "it",
  "ar", "hi", "id", "th", "vi", "tr", "pl", "nl", "uk", "fa",
]);
export const HVOYAI_EN_ORIGIN = "https://www.hvoyai.com/en/";

export function englishHvoyaiUrl(value) {
  let url;
  try {
    url = new URL(String(value ?? ""));
  } catch {
    return null;
  }
  if (!["http:", "https:"].includes(url.protocol)) return null;
  if (!HVOYAI_HOSTS.has(url.hostname)) return url.href;

  const hadTrailingSlash = url.pathname.endsWith("/");
  const segments = url.pathname.split("/").filter(Boolean);
  const isPrefixed = segments.length > 1 && LANGUAGE_PREFIXES.has(segments[0]);

  if (!isPrefixed && segments.length) {
    url.pathname = `/en/${segments.join("/")}${hadTrailingSlash ? "/" : ""}`;
  } else if (!segments.length) {
    url.pathname = "/en/";
  }
  return url.href;
}

// Same contract as the old safeUrl(): "#" for anything not http(s).
export function stationUrl(value) {
  return englishHvoyaiUrl(value) ?? "#";
}
