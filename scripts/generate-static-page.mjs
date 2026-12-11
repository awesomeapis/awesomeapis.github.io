#!/usr/bin/env node
// Builds the whole of dist/ for https://awesomeaiapi.github.io/ from
// reference/data.json. Nothing in dist/ is hand-maintained: running
//   node scripts/generate-static-page.mjs
// deletes and rewrites the entire output directory.
//
// ── Editing copy ────────────────────────────────────────────────────────────
// All tunable copy lives in the CONFIG blocks below: SITE, HOME and VENDORS.
// Change a title, description, intro or FAQ there and re-run — no template
// surgery needed. Per-round keyword decisions are recorded in NOTES.md.

import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { HVOYAI_EN_ORIGIN, stationUrl } from "./hvoyai-url.mjs";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(scriptDirectory, "..");
// Daily CI builds pass SITE_DATA_FILE=data/data.json (the synced copy); local
// builds keep using reference/data.json, so behaviour is unchanged.
const dataPath = process.env.SITE_DATA_FILE
  ? path.resolve(projectRoot, process.env.SITE_DATA_FILE)
  : path.join(projectRoot, "reference", "data.json");
const distDirectory = path.join(projectRoot, "dist");
const assetDirectory = path.join(scriptDirectory, "assets");

// ===========================================================================
// CONFIG — site
// ===========================================================================
const SITE = {
  origin: "https://awesomeaiapi.github.io",
  name: "Awesome AI API",
  shortName: "Awesome AI API",
  tagline: "AI API relay rankings, monitored",
  language: "en",
  locale: "en_US",
  themeColor: "#070a12",
  // The dataset's own source. Every outbound site link points here.
  dataSourceName: "hvoyai.com",
  dataSourceUrl: HVOYAI_EN_ORIGIN,
  cssVersion: "20261208-1",
};

// ===========================================================================
// CONFIG — home page copy (target: "AI API relay", "AI API relay rankings")
// ===========================================================================
const HOME = {
  title: "AI API Relay Rankings 2026 — {count} Relays Compared",
  // Filled with live numbers at build time where {x} placeholders appear.
  description:
    "AI API relay rankings for 2026: compare {count} relays on monitored uptime, latency, model coverage, billing transparency, refunds and invoices. Independent data, updated {date}.",
  keywords: [
    "AI API relay",
    "AI API relay rankings",
    "AI API relay list",
    "Claude relay",
    "GPT relay",
    "Gemini API relay",
    "DeepSeek API relay",
    "Grok API",
    "GLM API",
    "Kimi API",
    "relay pricing",
    "AI API comparison",
  ],
  kicker: "INDEPENDENT MONITORING",
  h1: "AI API Relay Rankings 2026",
  subtitle:
    "{count} AI API relays compared on uptime, latency, model coverage and billing transparency.",
  lede:
    "An AI API relay sits between your code and a model vendor's official API. This page ranks every relay in the dataset — monitored uptime, measured latency, model count, user rating, payment methods, refund and invoice policy — so you can build a shortlist before you top up a balance. Profiles and live figures are maintained on hvoyai.com.",
  // -- what a relay is
  whatTitle: "What is an AI API relay?",
  whatParagraphs: [
    "A relay is a reseller and router. Your application sends an OpenAI-, Anthropic- or Gemini-shaped request to the relay's base URL; the relay authenticates your key, checks your balance, maps the requested model name to an upstream channel, forwards the call, and bills you for the tokens that come back. In English these services are also advertised as a relay station or API proxy — the three names describe the same middle layer.",
    "Relays exist because official APIs are uneven to buy: payment rails differ by country, one vendor means one account and one bill, and some tools only speak one protocol. A relay collapses that into a single key and a single balance. The cost is an extra hop you do not control: your prompts pass through a third party, the upstream channel can change without notice, and the price you see is the vendor price plus whatever multipliers the relay applies.",
  ],
  pathTitle: "What happens to a request",
  pathRows: [
    ["1. Client", "Your app, script, CLI agent or IDE plugin sends a request", "Base URL, key and model name are configured correctly"],
    ["2. Relay auth", "The relay validates the key, quota and permissions", "The key can be limited by model, spend and IP"],
    ["3. Model routing", "The requested model name is mapped to an upstream channel", "The model version is stated, not just the family"],
    ["4. Upstream call", "The request reaches an official API, cloud reseller or account pool", "Rate limits, context window and tool support"],
    ["5. Billing", "Tokens are charged at the relay's multipliers", "Input, output, cache and failed calls are itemised"],
    ["6. Response", "The answer streams back through the relay", "Streaming, error codes and SDK compatibility"],
  ],
  // -- pricing
  pricingTitle: "How relay pricing really works",
  pricingIntro:
    "A relay's headline rate is a marketing number, not a price. What you actually pay is the vendor's token price passed through several multipliers, and each one can be set per model, per channel or per account tier. Read the price list as a formula, then check it against a real per-request bill.",
  pricingRows: [
    ["Official token price", "The vendor's per-million input, output and cache rates", "Comparing input price only — output tokens usually cost more"],
    ["Top-up conversion", "How much platform credit a unit of local currency buys", "Reading '1 = 1' as a currency conversion rather than a credit ratio"],
    ["Model multiplier", "An extra factor applied to a specific model", "A low headline multiplier that only applies to one channel"],
    ["Group multiplier", "Different rates for standard, stable or high-concurrency pools", "Being moved to a pricier group without noticing"],
    ["Cache pricing", "Separate rates for cache writes and cache reads", "Long agent sessions where cache misses dominate the bill"],
    ["Minimum top-up", "The smallest balance you can buy", "Large prepayments that lock money into one operator"],
  ],
  pricingFormula:
    "effective cost ≈ official token cost × model multiplier × group multiplier ÷ top-up conversion",
  pricingNote:
    "Every relay defines credit, multipliers and cache rates differently, so the formula is only a reading guide — the per-request bill is the only number worth trusting. A relay that cannot show you input, output, cache and failed-request lines separately is not auditable, whatever its rate card says.",
  // -- choosing
  chooseTitle: "How to choose an AI API relay",
  chooseIntro:
    "Rankings compress many signals into one number. When you shortlist, weigh the criteria in this order — the first two decide whether the relay is usable at all, the rest decide whether it stays usable.",
  criteria: [
    ["Uptime first", "A relay that is down mid-session costs more than a slow one. Look for a long monitoring window and a high share of samples online, not a single fast test. In this dataset only the relays with monitoring history carry an uptime figure; missing values are left blank rather than guessed."],
    ["Latency and variance", "Average latency hides the tail. A 4-second mean with 30-second spikes breaks agent loops. Check time-to-first-token and full-response time at peak hours, and prefer stable over fast."],
    ["Model authenticity", "A cheap listing for an expensive model can mean an older snapshot, a quantised variant or a different model behind the same name. Verify version strings and behaviour with a fixed test set — tool calls, long context, structured output — instead of trusting the model picker."],
    ["Itemised billing", "You should be able to reconcile one request: model, input tokens, output tokens, cache reads and writes, multiplier, final charge. If the dashboard only shows a shrinking balance, cost control is impossible."],
    ["Balance risk", "Relays reprice, rotate upstreams and sometimes disappear. Top up what you will spend in a month, keep a second provider configured, and treat long prepaid plans as credit risk rather than a discount."],
    ["Service policy", "Refund rules and invoices matter for teams. The table marks a relay as supporting refunds or invoices only when the policy is explicit; 'unknown' is not a no, but it is not a yes either."],
  ],
  // -- FAQ (numbers injected from data)
  faq: [
    {
      q: "How many AI API relays are ranked here?",
      a: "The dataset currently lists {count} relays, last updated {date}. {uptimeCount} have monitored uptime, {latencyCount} have latency samples and {ratingCount} carry user ratings; the rest are listed with basic information and blank metrics, and are never scored as zero.",
    },
    {
      q: "How is this AI API relay ranking built?",
      a: "Ranking combines independent monitoring of each relay's endpoint with model-authenticity checks and the service information each relay publishes. There is no paid placement: a relay cannot buy a position. The full profiles and the live ranking are on hvoyai.com.",
    },
    {
      q: "Is a relay faster or slower than the official API?",
      a: "A relay adds one network hop, so it can never be faster than the same upstream — but the difference is usually small next to model latency. The bigger variance comes from which upstream channel the relay uses and whether it keeps your prompt cache warm. Median measured latency across relays with samples is {medianLatency}; only {highUptimeCount} relays stay at or above 99.5% uptime.",
    },
    {
      q: "Should I use an AI API relay or the official API?",
      a: "Use the official API when you need the strongest privacy and stability guarantees and can pay the vendor directly. Use a relay when you need one key across several vendors, local payment methods, or a fallback route. Anything sensitive should stay on the official API — a relay sees your prompts.",
    },
    {
      q: "What should I check before topping up a balance?",
      a: "Run a five-minute test: pay the minimum, call the model you actually use, reconcile one full bill, send 10–20 requests in a row, and test streaming plus tool calls with your real SDK. Then set a per-key spend limit. {refundCount} relays in the list explicitly support refunds and {invoiceCount} issue invoices; confirm both before a corporate purchase.",
    },
    {
      q: "Which payment methods do relays accept?",
      a: "The common options in this dataset are Alipay ({alipayCount} relays), WeChat Pay ({wechatCount}), bank transfer ({bankCount}), USDT ({usdtCount}) and credit cards ({cardCount}). Card and invoice support are the usual blockers for Western teams; filter the table by payment method to see who clears them.",
    },
    {
      q: "Does a high rank mean a relay is right for me?",
      a: "No. Rank is a composite. If you only run Claude Code, a relay with a narrow catalogue but a stable Anthropic channel can beat the overall leader. Use the model-family pages and the filters to re-sort by what you actually depend on.",
    },
  ],
  disclaimer:
    "Uptime, latency and ratings are periodic samples, not continuous guarantees, and they vary by region, carrier and upstream state. Prices, policies and model catalogues change without notice — confirm on the relay's own site before paying. This list is a selection aid, not an endorsement.",
};

// ===========================================================================
// CONFIG — per-family landing pages (12 families present in data.json).
// Each `intro`/`pitfalls` set is written for that family; titles and H1s lead
// with the English query forms "<Model> API" and "<Model> relay".
// ===========================================================================
const VENDORS = [
  {
    key: "Anthropic",
    slug: "claude-code",
    label: "Claude / Claude Code",
    model: "Claude",
    api: "Claude API",
    relay: "Claude relay",
    titleLead: "Claude API Relay Rankings 2026",
    description:
      "{count} Claude API relays compared for 2026: uptime, latency, Claude Code compatibility, model authenticity, cache billing and refund policy. Updated {date}.",
    lede:
      "Claude is the most token-hungry of the major families, so a Claude API relay is judged less by peak speed than by whether it keeps a long coding session alive. This page ranks the {count} relays that list Anthropic support, and explains what separates a Claude relay that survives Claude Code from one that only passes a chat request.",
    intro: [
      "Claude Code resends a large context on every turn. While that context is cached, a session is cheap; the moment the relay rotates upstream accounts, the cache misses and the same tokens are billed again as fresh input. A Claude relay that looks inexpensive per token can therefore cost more than its rate card suggests over a working day.",
      "Tool use is the other fault line. Claude Code depends on tool_use and tool_result blocks and on streaming events; some relays only forward plain chat messages, so the connection succeeds and then the agent stops executing tools or returns truncated turns. Test with a real tool-calling session before you move a workflow across.",
    ],
    pitfalls: [
      "Model aliasing: a request for the newest Opus model quietly served by an older Sonnet-class model. Read the model string in the response, not the picker label.",
      "Cache billing: cache writes charged as ordinary input, or cache reads given no discount at all.",
      "Mid-session channel changes: the relay rotates upstreams and the prompt cache is silently lost.",
      "Short read timeouts on long agent runs, which surface in Claude Code as generic network errors.",
    ],
    tip: "Supporting Claude is not the same as supporting Claude Code. Ask for a tool-calling test on your own workload before committing.",
    faq: [
      {
        q: "Which Claude API relays are usable with Claude Code?",
        a: "Look for a relay that forwards the Anthropic Messages API with streaming and tool use intact, and that states which Claude model versions it serves. This page lists {count} relays with Anthropic support; the Claude Code-compatible subset is the ones whose channels pass a real tool-calling session, so test before you switch.",
      },
      {
        q: "Is a Claude relay cheaper than the official API?",
        a: "Only sometimes, and rarely for long agent sessions. Relays add multipliers but can also resell discounted or pooled quota. Because Claude Code reuses a large cached context, cache handling matters more than the headline rate: a relay with proper cache pricing usually beats a nominally cheaper one without it.",
      },
    ],
  },
  {
    key: "OpenAI",
    slug: "openai-gpt",
    label: "OpenAI GPT",
    model: "GPT",
    api: "GPT API",
    relay: "GPT relay",
    titleLead: "GPT API Relay Rankings 2026",
    description:
      "{count} GPT API relays compared in depth for 2026: uptime, latency, Responses API and tool-call support, snapshot drift, rate limits, billing and refunds. Updated {date}.",
    lede:
      "A GPT relay is usually the first relay anyone tries, because OpenAI's API shape became the common protocol of the market — which makes a GPT API listing the most over-claimed line in any catalogue. This page ranks the {count} relays listing OpenAI/GPT support, with the extra checks that separate a first-party key from resold quota; each GPT relay is judged on endpoints, not on claims.",
    intro: [
      "Three different products hide behind a GPT-compatible endpoint: a direct OpenAI key, a cloud platform reselling the same models, and a relay reselling someone else's quota. All three answer to the same model name; they differ in rate limits, version freshness, error behaviour and what happens to your request when the upstream is throttled.",
      "Protocol coverage matters as much as model access. Chat Completions is table stakes. The Responses API, structured outputs, reasoning-effort parameters and streaming tool-call deltas are where relays diverge — and a 200 on a simple chat request tells you almost nothing about whether your stack will work.",
    ],
    pitfalls: [
      "Snapshot drift: generic model aliases served by whatever snapshot the relay happens to hold, with no version note.",
      "Silent downgrades under load — common on reasoning models, where the answer arrives but the model is not the one you asked for.",
      "Incomplete streaming: no usage block in the final chunk, or missing tool-call deltas that break agent frameworks.",
      "Flattened errors: rate limits returned as generic 500s, so your client cannot tell whether retrying will help.",
    ],
    tip: "Evaluate a GPT relay on the endpoints you actually call. A passing chat completion is not evidence that Responses, tools or structured output work.",
    // Extra editorial depth, unique to this page (the reference's GPT page is its weakest).
    deepSections: [
      {
        id: "gpt-evaluation",
        title: "A ten-minute evaluation for a GPT relay",
        paragraphs: [
          "Most relay comparisons stop at 'it connected'. That is the cheapest test to pass. Run these six checks in order and keep the outputs; they take about ten minutes and they expose almost every difference that matters later.",
        ],
        steps: [
          ["Authenticate", "Call the model-list endpoint, then one chat completion with a short prompt.", "A key that works on chat but not on the model list is usually a shared or resold key."],
          ["Pin the snapshot", "Send a prompt that exposes the model name and date, and compare with the official release notes.", "An alias that answers with a different snapshot than advertised means quiet version lag."],
          ["Exercise tools", "Run a two-step tool call and check that arguments stream and the result is echoed back.", "Broken tool deltas are the most common reason agent frameworks fail on relays."],
          ["Check structured output", "Request a JSON schema and validate the response strictly.", "Relays that proxy an older API version silently drop schema enforcement."],
          ["Provoke a limit", "Fire a short burst and inspect the error code and retry headers.", "A relay that returns 500 instead of 429 hides whether waiting will help."],
          ["Reconcile a bill", "Compare one request's token counts against the vendor's own numbers.", "Mismatched prompt tokens usually mean the relay is rewriting or trimming context."],
        ],
      },
      {
        id: "gpt-vs-official",
        title: "GPT relay or official OpenAI API?",
        paragraphs: [
          "Both are reasonable; the decision is about what you are optimising. The comparison below is the one we use when a team asks which route to standardise on.",
        ],
        compareRows: [
          ["Billing", "One vendor invoice, card or regional payment", "One balance across several vendors, local payment rails"],
          ["Model access", "Every new model and snapshot on release day", "Whatever the relay has onboarded, sometimes weeks later"],
          ["Rate limits", "Your own tier, raised by spend", "Shared or resold quota, often the real bottleneck"],
          ["Features", "Responses API, batch, files, realtime, fine-tuning", "Usually chat, tools and embeddings; rarely the long tail"],
          ["Privacy", "Request goes vendor-direct", "Request passes a third party and may be logged"],
          ["Best for", "Production systems with sensitive data", "Prototyping, aggregation across vendors, regional payment"],
        ],
        closing:
          "A common pattern is both: official API for production traffic, one GPT relay as a configured fallback with the same SDK settings. That keeps failover cheap without putting production prompts through a reseller.",
      },
    ],
    faq: [
      {
        q: "Which GPT API models can I expect through a GPT relay?",
        a: "Expect the current chat, reasoning and embedding families, and expect the exact snapshots to vary by relay. Ask for the model list before you buy and pin explicit versions in your code rather than aliases; a relay that only offers floating aliases gives you no way to reproduce a result later.",
      },
      {
        q: "Why is GPT relay quality so inconsistent?",
        a: "Because 'GPT-compatible' describes an interface, not a supply chain. A first-party key, a cloud reseller and a twice-resold quota all return the same JSON shape. The differences show up in rate limits, latency variance, snapshot freshness and how the relay behaves when the upstream throttles you — which is why this page ranks on monitored behaviour rather than on claims.",
      },
      {
        q: "Is a GPT relay good enough for production?",
        a: "For non-sensitive workloads, with a fallback configured, often yes. For anything involving customer data, regulated content or hard uptime targets, keep production on the official API and treat the relay as overflow capacity. Whatever you choose, put the base URL and key behind configuration so switching is a deploy, not a rewrite.",
      },
    ],
  },
  {
    key: "Google",
    slug: "gemini",
    label: "Google Gemini",
    model: "Gemini",
    api: "Gemini API",
    relay: "Gemini relay",
    titleLead: "Gemini API Relay Rankings 2026",
    description:
      "{count} Gemini API relays compared for 2026: long-context behaviour, multimodal input, latency, uptime, model versions and billing. Updated {date}.",
    lede:
      "Gemini's draw is long context and native multimodal input, and both put more strain on the relay layer than a text chat endpoint does. This page ranks the {count} relays that list Google support and shows how a Gemini API relay behaves when payload size, not prompt wording, is the hard part — every Gemini relay here is filtered by what actually passes through.",
    intro: [
      "A Gemini request can carry a whole PDF or several images. That makes request size the first thing to test: some relays cap inline payloads well below the official limit, others buffer the body and add seconds before the upstream call even starts. A relay that handles short chats perfectly can still fail on the workload you bought it for.",
      "Long context also exposes truncation. If a relay trims the middle of a long prompt to fit an internal limit, the answer still looks plausible — which is worse than an error. Compare answers to the same long document through the relay and through the official API before you trust summarisation or extraction.",
    ],
    pitfalls: [
      "Inline image and file size caps lower than the official API, returning errors only on large multimodal requests.",
      "Silent trimming of long prompts instead of a clear context-length error.",
      "Safety settings ignored or overridden by the relay's own filters.",
      "Reasoning or thinking tokens billed but missing from the response body.",
    ],
    tip: "Test with the real document length and image size you plan to send. A one-line prompt proves nothing about a Gemini relay.",
    faq: [
      {
        q: "Which relays offer a Gemini API endpoint with long context?",
        a: "This page lists {count} relays with Google/Gemini support, but only some preserve the full context window and multimodal input. Check the model list for context variants, then send a document near your real maximum length and confirm the relay does not truncate it.",
      },
      {
        q: "Why do Gemini relays time out on long documents?",
        a: "Long inputs take longer to upload and to prefill, and many relay gateways use a fixed read timeout tuned for chat. When generation outlives that timeout the connection drops mid-answer. Prefer relays that stream, so output starts before the timeout window closes, and test at peak hours.",
      },
    ],
  },
  {
    key: "DeepSeek",
    slug: "deepseek",
    label: "DeepSeek",
    model: "DeepSeek",
    api: "DeepSeek API",
    relay: "DeepSeek relay",
    titleLead: "DeepSeek API Relay Rankings 2026",
    description:
      "{count} DeepSeek API relays compared for 2026: uptime, latency, cache pricing, model versions and whether a relay beats the official endpoint. Updated {date}.",
    lede:
      "DeepSeek's official API is inexpensive and, for many buyers, straightforward to pay for, so a DeepSeek API relay rarely wins on access alone. It wins on aggregation: one key and one balance across vendors, plus a fallback when the official endpoint is busy. This page ranks the {count} relays that list DeepSeek support and flags where a DeepSeek relay costs more than going direct.",
    intro: [
      "The economics of DeepSeek are unusually dependent on cache hits. Repeated context is billed at a much lower cached rate, and a relay that loses cache affinity between requests — because it rotates upstream accounts — can multiply your effective cost while showing a competitive headline price.",
      "Model naming is the second trap. DeepSeek ships chat and reasoning variants with distinct behaviour, and relays sometimes label an older checkpoint with the current family name. Pin the exact model string and check that reasoning output is returned and billed as such.",
    ],
    pitfalls: [
      "Cache hit rate collapsing after the relay switches upstream accounts.",
      "Reasoning tokens charged while the reasoning content is stripped from the response.",
      "Older checkpoints served under a current model label.",
      "A relay priced above the official API without offering anything the official route lacks.",
    ],
    tip: "If DeepSeek is the only model you use, the official API is usually cheaper and more stable. A relay earns its margin when it also covers other families.",
    faq: [
      {
        q: "Do I need a DeepSeek API relay at all?",
        a: "Only if you want one key across several vendors or a backup path when the official endpoint is busy. For DeepSeek-only workloads the official API is typically cheaper, because relays add multipliers on top of the same token prices and can break the cache affinity that keeps DeepSeek costs low.",
      },
      {
        q: "How can I tell whether a DeepSeek relay keeps prompt caching?",
        a: "Send the same long prefix twice in a row and compare the billed input tokens. A working cache shows a large drop on the second call. If the second call costs the same as the first, either caching is off or the relay moved you to a different upstream account between requests.",
      },
    ],
  },
  {
    key: "智谱",
    slug: "zhipu-glm",
    label: "Zhipu GLM",
    model: "GLM",
    api: "GLM API",
    relay: "GLM relay",
    titleLead: "GLM API Relay Rankings 2026",
    description:
      "{count} GLM API relays compared for 2026: uptime, latency, invoice and refund support, model versions and enterprise procurement notes. Updated {date}.",
    lede:
      "GLM relays are mostly bought by teams that need an invoice, a contract and a corporate payment route, not by individuals chasing the lowest token price. That makes a GLM API relay a procurement decision as much as a technical one, so this page lists the {count} relays with Zhipu support and marks the invoice and refund status of every GLM relay in the table.",
    intro: [
      "For a GLM buyer the decisive question is often who issues the invoice and under which entity. A relay may brand itself as a platform while invoicing through an unrelated company, which can stall procurement after the technical evaluation is already done. Confirm the invoicing entity, the invoice type and the payment route before you test performance.",
      "On the technical side, GLM model families differ in context length and multimodal support, and relays lag official releases by varying amounts. If your application depends on a specific GLM generation, check the version string rather than the marketing name.",
    ],
    pitfalls: [
      "Invoicing entity different from the brand, or consumer-grade invoices only.",
      "GLM versions lagging the official release, with no version note in the catalogue.",
      "Subscription-style coding plans that do not map onto relay API keys.",
      "Regional latency differences that make a cheap relay slower in practice.",
    ],
    tip: "For enterprise purchase, confirm invoice type and issuer first; technical metrics are easier to replace than a procurement blocker.",
    faq: [
      {
        q: "Which GLM API relays support invoices and refunds?",
        a: "The table on this page marks refund and invoice support per relay; {refundCount} of the {count} GLM relays explicitly support refunds and {invoiceCount} issue invoices. Treat a blank as unconfirmed, not as a refusal, and ask the vendor for the invoicing entity before a corporate top-up.",
      },
      {
        q: "Is a GLM relay suitable for company use?",
        a: "It can be, provided the invoicing and data-handling questions are settled first. Request the entity name, the invoice type, a service agreement and a statement on request logging. If any of those cannot be produced, the relay is a prototyping tool rather than a procurement option.",
      },
    ],
  },
  {
    key: "月之暗面",
    slug: "kimi",
    label: "Moonshot Kimi",
    model: "Kimi",
    api: "Kimi API",
    relay: "Kimi relay",
    titleLead: "Kimi API Relay Rankings 2026",
    description:
      "{count} Kimi API relays compared for 2026: long-context behaviour, gateway timeouts, cache billing, uptime and latency. Updated {date}.",
    lede:
      "Kimi is chosen for very long context: whole contracts, codebases and research folders in one request. That makes a Kimi API relay less a speed contest than a test of gateway timeouts and context handling, and this page ranks the {count} relays that list Moonshot support on exactly that basis. A Kimi relay that cannot finish a full-length file is not a working option.",
    intro: [
      "Long-context generation is slow by nature, and many relay gateways use a read timeout tuned for short chats. The request is accepted, the upstream starts working, and the connection dies before the answer finishes — which looks like a Kimi failure but is a relay configuration limit.",
      "Cost behaves differently at this scale too. A single long prompt is expensive, and a relay that does not pass through cache pricing charges full input price every time you resend the same document. For repeat analysis of the same corpus, that difference dominates the monthly bill.",
    ],
    pitfalls: [
      "Fixed gateway timeouts that cut long generations before they finish.",
      "No cache pass-through, so repeated long documents are billed at full input price.",
      "Context caps below the official window, without a clear error.",
      "Truncated inputs that still produce a confident-sounding answer.",
    ],
    tip: "Test with a document at the length you actually process. Short prompts do not reveal timeout or context-cap problems.",
    faq: [
      {
        q: "Which Kimi API relays handle long documents without timing out?",
        a: "The {count} relays on this page all list Kimi support, but only some are configured for long generations. Look for streaming support and a documented timeout above your expected generation time, then verify with a real document — a summarisation task on a full-length file is the fastest way to see the difference.",
      },
      {
        q: "Why is my Kimi relay bill higher than expected?",
        a: "Long-context requests are billed per input token, and resending the same document without cache reuse pays for it again every time. Compare the billed input tokens across two identical calls; if they do not fall on the second, the relay is not passing cache pricing through.",
      },
    ],
  },
  {
    key: "xAI",
    slug: "xai-grok",
    label: "xAI Grok",
    model: "Grok",
    api: "Grok API",
    relay: "Grok relay",
    titleLead: "Grok API Relay Rankings 2026",
    description:
      "{count} Grok API relays compared for 2026: uptime, latency, model versions, image understanding and fallback options. Updated {date}.",
    lede:
      "Grok has the thinnest relay coverage of the major Western families, so finding a good Grok API relay is less about the perfect match than about a stable one that also covers your other models. This page ranks the {count} relays that list xAI support; with so few candidates, every Grok relay is also judged on its fallback value.",
    intro: [
      "With a small pool, a single unreliable relay can take the whole option set offline. That argues for a multi-vendor relay: if the Grok channel degrades you can switch models without re-onboarding a new vendor, re-verifying payment and rebuilding your configuration.",
      "Version naming deserves attention. Grok families have moved quickly, and relay catalogues often mix current and retired names, sometimes mapping both to the same upstream. Check the version string and the image-input behaviour, because vision support is not uniform across the family.",
    ],
    pitfalls: [
      "Retired model names still listed, mapped to a different upstream model.",
      "Image understanding advertised but not forwarded by the relay.",
      "Live-search or tool features that only exist on the vendor's own platform.",
      "A single small relay becoming your only Grok path with no fallback.",
    ],
    tip: "With few Grok options, prefer a Grok relay that also carries other families, so an outage is a model switch, not a vendor migration.",
    faq: [
      {
        q: "Which Grok API relays are available?",
        a: "Only {count} relays in the dataset list xAI/Grok support, far fewer than for Claude or GPT. Every extra Grok relay is a meaningful expansion of your options, so treat coverage itself as the first filter: shortlist relays with monitoring history and a refund policy, then confirm the Grok model versions they actually serve.",
      },
      {
        q: "Why is Grok so hard to find through relays?",
        a: "Relay catalogues follow demand, and Grok demand is smaller than for Claude, GPT or Gemini, so fewer operators onboard it. The practical consequence is less price competition and fewer fallbacks: a Grok relay that is also your Claude or GPT provider is worth more than a specialist with a single upstream.",
      },
    ],
  },
  {
    key: "MiniMax",
    slug: "minimax",
    label: "MiniMax",
    model: "MiniMax",
    api: "MiniMax API",
    relay: "MiniMax relay",
    titleLead: "MiniMax API Relay Rankings 2026",
    description:
      "{count} MiniMax API relays compared for 2026: text, speech and multimodal endpoint coverage, uptime, latency and billing. Updated {date}.",
    lede:
      "Most MiniMax relays are bought for speech and multimodal endpoints — text to speech, voice cloning, video — yet most relays forward only text chat. That gap is the first thing to check in any MiniMax API relay, and this page lists the {count} relays that claim support, with a note on what each MiniMax relay is actually likely to forward.",
    intro: [
      "A relay that says 'supports MiniMax' usually means one chat-completions endpoint. Audio synthesis, voice cloning and asynchronous media jobs are separate APIs with their own paths, file handling and polling, and they are frequently not proxied at all. Confirm each endpoint you need individually.",
      "Asynchronous media jobs also behave badly behind short timeouts: the task is accepted, then the relay drops the polling connection before the result is ready. If your workflow depends on generated audio or video, test the full submit-poll-download cycle rather than a text prompt.",
    ],
    pitfalls: [
      "Only text chat proxied; speech and media endpoints absent.",
      "Async job polling cut off by short timeouts.",
      "File upload limits lower than the official API.",
      "Voice or model identifiers that do not match the official documentation.",
    ],
    tip: "List the exact MiniMax endpoints you need and ask the vendor to confirm each one. 'Supports MiniMax' on a landing page means almost nothing.",
    faq: [
      {
        q: "Do MiniMax API relays support speech and voice endpoints?",
        a: "Often not. Of the {count} relays listing MiniMax, most proxy text chat only; speech synthesis and voice cloning need separate confirmation. Ask for a working example against each endpoint you plan to call, and check that asynchronous job polling survives longer than a chat timeout.",
      },
      {
        q: "What should I test on a MiniMax relay first?",
        a: "The endpoint you actually need, end to end: submit, poll, download. Chat connectivity is the least informative test because it is the one every relay passes. If you need voice, generate one short clip and check format, sample rate and latency before committing a balance.",
      },
    ],
  },
  {
    key: "阿里云",
    slug: "alibaba-qwen",
    label: "Alibaba Qwen",
    model: "Qwen",
    api: "Qwen API",
    relay: "Qwen relay",
    titleLead: "Qwen API Relay Rankings 2026",
    description:
      "{count} Qwen API relays compared for 2026: model variants, context windows, multimodal support, uptime, latency and billing. Updated {date}.",
    lede:
      "Qwen is easy to buy officially, so a Qwen API relay is rarely about access. It is about one key and one interface across vendors — usually an OpenAI-compatible endpoint in front of a family with several size and context variants. This page ranks the {count} relays that list Alibaba support, and a Qwen relay earns its place only when that consolidation is worth the extra hop.",
    intro: [
      "The Qwen family spans small, fast models and large long-context ones, plus vision variants. Relays often onboard a subset and label it with the family name, so a model picker showing 'Qwen' tells you nothing about which variant will answer. Pin the exact identifier your workload needs.",
      "If your stack already lives inside Alibaba's cloud, the official route is usually the better default: fewer hops, clearer billing, no third-party visibility into prompts. The relay case is a team standardising on one key across several vendors, or needing a payment method the official platform does not offer.",
    ],
    pitfalls: [
      "Only one or two Qwen variants offered under a family label.",
      "Vision models listed but image input not actually forwarded.",
      "Long-context variants replaced by shorter-context ones without notice.",
      "Relay pricing above the official platform for no added capability.",
    ],
    tip: "If you already use Alibaba's official platform, the relay mainly buys you interface uniformity, not price.",
    faq: [
      {
        q: "Which Qwen API models are available through relays?",
        a: "It varies by relay and is usually a subset of the official catalogue. Of the {count} relays listing Alibaba/Qwen support, most carry the mainstream chat models and fewer carry vision or the longest context variants. Check the model list and pin exact identifiers in your code.",
      },
      {
        q: "Is a Qwen relay cheaper than the official API?",
        a: "Rarely. The official platform already prices aggressively, and a relay adds multipliers on top. The relay's value is consolidation — one key, one bill, one SDK configuration across vendors — plus local payment options where the official route is awkward.",
      },
    ],
  },
  {
    key: "ByteDance",
    slug: "bytedance-doubao",
    label: "ByteDance Doubao",
    model: "Doubao",
    api: "Doubao API",
    relay: "Doubao relay",
    titleLead: "Doubao API Relay Rankings 2026",
    description:
      "{count} Doubao API relays compared for 2026: coverage, uptime, latency, model versions and why official access may be the better route. Updated {date}.",
    lede:
      "Doubao relay coverage is very thin: only a handful of relays in the dataset list ByteDance support, so a Doubao API relay is a fallback plan more than a market. This page lists the {count} relays that claim support and explains when the official platform is simply the better route; a Doubao relay has to prove itself before you trust it with a balance.",
    intro: [
      "With coverage this narrow, per-family statistics carry little weight — a single relay's outage changes the whole picture. Judge the relay on its overall reliability and its other channels rather than on Doubao-specific numbers.",
      "Model naming is inconsistent across the few relays that offer it, and the official platform's endpoint conventions differ from the OpenAI-compatible shape many relays assume. Expect to verify the exact model identifier and request format before your code works unchanged.",
    ],
    pitfalls: [
      "Model identifiers that do not match the official platform.",
      "Endpoint format differences from the OpenAI-compatible shape.",
      "Very small relay sites with limited operating history.",
      "Claims of Doubao support that cannot be exercised with a real request.",
    ],
    tip: "With only a handful of options, confirm the model works before paying — and keep the official route configured as the default.",
    faq: [
      {
        q: "Are there reliable Doubao API relays?",
        a: "Few: {count} relays in the dataset list ByteDance support, which is not enough to compare on Doubao-specific metrics. Use overall uptime and the relay's other channels as the signal, and confirm Doubao works with a test request before committing a balance.",
      },
      {
        q: "Should I use a Doubao relay or the official platform?",
        a: "For Doubao-only workloads, the official platform is the safer default: direct support, clear billing, no extra hop. A relay is worth it when one key across vendors matters more than Doubao-specific performance, and when the relay has enough operating history to judge.",
      },
    ],
  },
  {
    key: "小米",
    slug: "xiaomi",
    label: "Xiaomi MiMo",
    model: "MiMo",
    api: "MiMo API",
    relay: "MiMo relay",
    titleLead: "MiMo API Relay Rankings 2026",
    description:
      "{count} MiMo API relays compared for 2026: limited coverage, uptime, latency and how to judge a relay when the sample is small. Updated {date}.",
    lede:
      "MiMo is one of the narrowest families in the catalogue. With few relays listing it, per-family statistics are thin, so a MiMo API relay should be judged on the operator's overall reliability rather than on its MiMo claim. This page lists the {count} relays that do, and explains how to read the numbers when a MiMo relay has only a short monitoring history.",
    intro: [
      "Small samples mislead. A relay can look excellent on one family because it has only been monitored there for a short period, or because almost nobody uses that channel. The broader uptime record and the behaviour of the relay's other models tell you more than a MiMo-specific average.",
      "Because the family is new and changing, also check that the version served matches what the relay advertises. Where a catalogue lists a single MiMo entry, ask what it maps to upstream and whether the mapping will change as the model family moves.",
    ],
    pitfalls: [
      "Tiny monitoring samples presented as stable performance.",
      "A single MiMo entry with no upstream version detail.",
      "Relay sites with short operating histories.",
      "Claims that cannot be verified with a public model list.",
    ],
    tip: "Judge the relay, not the family: overall uptime, refund policy and other channels matter more when coverage is this thin.",
    faq: [
      {
        q: "Which relays offer a MiMo API endpoint?",
        a: "Only {count} in the dataset, so a MiMo relay cannot be ranked on MiMo-specific numbers. Shortlist on overall reliability — monitored uptime, operating history, refund policy — then verify the MiMo model identifier with a direct request before you rely on that relay.",
      },
      {
        q: "Why is MiMo coverage so limited?",
        a: "Relay catalogues follow demand, and a new or niche family is onboarded slowly. The practical effect is fewer price options and thinner monitoring. Plan for limited choice and keep the official route available as the fallback.",
      },
    ],
  },
  {
    key: "腾讯",
    slug: "tencent-hunyuan",
    label: "Tencent Hunyuan",
    model: "Hunyuan",
    api: "Hunyuan API",
    relay: "Hunyuan relay",
    titleLead: "Hunyuan API Relay Rankings 2026",
    description:
      "{count} Hunyuan API relays compared for 2026: enterprise billing, invoice support, model versions, uptime and latency. Updated {date}.",
    lede:
      "Hunyuan relays are an enterprise story: invoicing, procurement and a domestic endpoint that fits existing cloud contracts. A Hunyuan API relay therefore has to justify itself on service policy and consolidation, not on access, and this page lists the {count} relays with Tencent support plus the invoice evidence for each Hunyuan relay.",
    intro: [
      "Tencent's own platform already serves enterprise buyers with contracts and invoices, so a Hunyuan relay has to justify itself on consolidation — one key and one interface alongside other vendors — rather than on access. Where procurement is involved, check who invoices and whether the relay can produce the documents your finance team requires.",
      "On the technical side, the official compatible-mode API and the relay's OpenAI-shaped endpoint are not identical: parameters, model identifiers and error formats differ. Validate your client against the relay's documentation instead of assuming the official examples will run unmodified.",
    ],
    pitfalls: [
      "Invoicing entity or invoice type that does not match procurement requirements.",
      "Model identifiers that differ from the official compatible-mode API.",
      "Older Hunyuan versions served under a current label.",
      "Enterprise support promised on the landing page but absent from the contract.",
    ],
    tip: "Settle invoicing, contract and data-handling questions before benchmarking; for enterprise use they decide the outcome.",
    faq: [
      {
        q: "Which Hunyuan API relays support invoicing?",
        a: "The table marks invoice and refund support per relay: {invoiceCount} of the {count} Hunyuan relays issue invoices and {refundCount} explicitly support refunds. Confirm the invoicing entity and invoice type directly — a marketplace listing is not a procurement document.",
      },
      {
        q: "Is a Hunyuan relay better than Tencent's official API?",
        a: "Not on access or support, since Tencent sells directly to enterprises. A relay is better only when one key across vendors or a simpler payment route saves more than the extra hop costs. For regulated or contract-bound workloads, the official platform is the safer choice.",
      },
    ],
  },
];

// ===========================================================================
// Presentation helpers
// ===========================================================================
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

function normalizeBoolean(value) {
  if (value === true || value === "yes" || value === 1) return true;
  if (value === false || value === "no" || value === 0) return false;
  return null;
}

function toFiniteNumber(value) {
  if (value === null || value === undefined || value === "") return NaN;
  const number = Number(value);
  return Number.isFinite(number) ? number : NaN;
}

function normalizeSite(site, index) {
  const models = Array.isArray(site.models) ? site.models.filter(Boolean).map(String) : [];
  const paymentMethods = Array.isArray(site.paymentMethods)
    ? site.paymentMethods.filter(Boolean).map(String)
    : [];
  const modelCount = Number(site.modelCount ?? models.length);

  return {
    rank: Number(site.rank) || index + 1,
    name: String(site.name || "Unnamed relay"),
    url: String(site.url || "#"),
    establishedDate: String(site.establishedDate || "").trim(),
    models,
    modelCount: Number.isFinite(modelCount) ? modelCount : models.length,
    uptime: toFiniteNumber(site.uptime),
    latencyMs: toFiniteNumber(site.latencyMs),
    userRating: toFiniteNumber(site.userRating),
    ratingCount: toFiniteNumber(site.ratingCount),
    paymentMethods,
    supportsRefund: normalizeBoolean(site.supportsRefund),
    supportsInvoice: normalizeBoolean(site.supportsInvoice),
  };
}

function formatPercent(value) {
  return Number.isFinite(value) ? `${numberFormatter.format(value)}%` : "—";
}

function formatLatency(value) {
  if (!Number.isFinite(value)) return "—";
  if (value >= 1000) return `${numberFormatter.format(value / 1000)} s`;
  return `${Math.round(value)} ms`;
}

function formatDate(updatedDate) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(updatedDate || "")) return updatedDate || "latest snapshot";
  const [year, month, day] = updatedDate.split("-").map(Number);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${months[month - 1]} ${day}, ${year}`;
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
  return site.paymentMethods.map((method) => PAYMENT_KEYS[paymentLabel(method)]).filter(Boolean).join(",");
}

function policyKeys(site) {
  const keys = [];
  if (site.supportsRefund === true) keys.push("refund");
  if (site.supportsInvoice === true) keys.push("invoice");
  return keys.join(",");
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
  const url = stationUrl(site.url);
  const uptimeClass = qualityClass("uptime", site.uptime);
  const latencyClass = qualityClass("latency", site.latencyMs);
  const initial = Array.from(site.name.trim())[0] || "A";
  const rankClass = position <= 3 ? ` rank-number--${position}` : "";
  const uptimeWidth = Number.isFinite(site.uptime) ? Math.max(0, Math.min(100, site.uptime)) : 0;
  const models = options.excludeModel
    ? site.models.filter((model) => model !== options.excludeModel)
    : site.models;
  // Only the home table is enhanced by app.js, so only it carries sort/filter data.
  const data = options.enhance === false
    ? ""
    : ` data-rank="${position}" data-uptime="${Number.isFinite(site.uptime) ? site.uptime : ""}"`
      + ` data-latency="${Number.isFinite(site.latencyMs) ? site.latencyMs : ""}"`
      + ` data-models="${site.modelCount}"`
      + ` data-rating="${Number.isFinite(site.userRating) ? site.userRating.toFixed(1) : ""}"`
      + ` data-payments="${escapeHtml(sitePaymentKeys(site))}" data-policy="${policyKeys(site)}"`;

  return `<tr${data}>
<td class="rank-cell"><span class="rank-number${rankClass}">${position}</span></td>
<th class="site-cell" scope="row"><a class="site-link" href="${escapeHtml(url)}" target="_blank" rel="nofollow noopener"><span class="site-avatar">${escapeHtml(initial)}</span><span class="site-copy"><span class="site-name">${escapeHtml(site.name)}<span class="ext" aria-hidden="true">&#8599;</span></span>${renderEstablishedDate(site)}</span></a></th>
<td class="quality-cell" data-label="Uptime / latency"><div class="quality-grid"><div class="quality-item"><span>Up</span><strong class="${uptimeClass}">${formatPercent(site.uptime)}</strong><span class="uptime-track ${uptimeClass}" aria-hidden="true"><i style="width:${uptimeWidth}%"></i></span></div><div class="quality-item"><span>Lat</span><strong class="${latencyClass}">${formatLatency(site.latencyMs)}</strong></div></div></td>
<td class="models-cell" data-label="Models"><div class="model-headline"><strong>${integerFormatter.format(site.modelCount)}</strong><span>models</span></div><div class="tag-list">${renderModelTags(models)}</div></td>
<td class="rating-cell" data-label="Rating">${renderRating(site)}</td>
<td class="payment-cell" data-label="Payments"><div class="payment-list">${renderPaymentTags(site.paymentMethods)}</div></td>
<td class="policy-cell" data-label="Refund / invoice"><div class="policy-list"><div class="policy-item"><span class="policy-label">Refund</span>${policyStatus(site.supportsRefund)}</div><div class="policy-item"><span class="policy-label">Invoice</span>${policyStatus(site.supportsInvoice)}</div></div></td>
</tr>`;
}

function renderTableHeader(indent = "              ") {
  return `${indent}<thead>
${indent}  <tr>
${indent}    <th class="rank-column" scope="col">Rank</th>
${indent}    <th class="site-column" scope="col">Relay</th>
${indent}    <th scope="col">Uptime / latency</th>
${indent}    <th scope="col">Models</th>
${indent}    <th scope="col">Rating</th>
${indent}    <th scope="col">Payments</th>
${indent}    <th scope="col">Refund / invoice</th>
${indent}  </tr>
${indent}</thead>`;
}

function buildCoverage(sites) {
  const measured = (key) => sites.filter((site) => Number.isFinite(site[key])).length;
  const uptimes = sites.map((site) => site.uptime).filter(Number.isFinite);
  const latencies = sites.map((site) => site.latencyMs).filter(Number.isFinite).sort((a, b) => a - b);
  const paymentCount = (label) => sites.filter((site) => site.paymentMethods.some((m) => paymentLabel(m) === label)).length;

  return {
    total: sites.length,
    uptimeMeasured: measured("uptime"),
    latencyMeasured: measured("latencyMs"),
    ratingMeasured: measured("userRating"),
    highUptime: uptimes.filter((value) => value >= 99.5).length,
    medianLatency: latencies.length ? latencies[Math.floor(latencies.length / 2)] : NaN,
    refundYes: sites.filter((site) => site.supportsRefund === true).length,
    invoiceYes: sites.filter((site) => site.supportsInvoice === true).length,
    alipay: paymentCount("Alipay"),
    wechat: paymentCount("WeChat Pay"),
    bank: paymentCount("Bank transfer"),
    usdt: paymentCount("USDT"),
    card: paymentCount("Credit card"),
  };
}

function buildFamilyStats(matches) {
  const uptimes = matches.map((site) => site.uptime).filter(Number.isFinite);
  const latencies = matches.map((site) => site.latencyMs).filter(Number.isFinite).sort((a, b) => a - b);
  return {
    count: matches.length,
    measuredUptime: uptimes.length,
    averageUptime: uptimes.length ? uptimes.reduce((sum, value) => sum + value, 0) / uptimes.length : NaN,
    highUptime: uptimes.filter((value) => value >= 99.5).length,
    medianLatency: latencies.length ? latencies[Math.floor(latencies.length / 2)] : NaN,
    fastest: latencies.length ? latencies[0] : NaN,
    refundYes: matches.filter((site) => site.supportsRefund === true).length,
    invoiceYes: matches.filter((site) => site.supportsInvoice === true).length,
    rated: matches.filter((site) => Number.isFinite(site.userRating)).length,
  };
}

function fillTemplate(text, values) {
  return text.replace(/\{(\w+)\}/g, (match, key) => (key in values ? String(values[key]) : match));
}

function structuredDataScript(graph) {
  const json = JSON.stringify(graph, null, 2).replaceAll("<", "\\u003c");
  return `    <script type="application/ld+json">\n${json.split("\n").map((line) => `      ${line}`).join("\n")}\n    </script>`;
}

// ===========================================================================
// Shared page furniture
// ===========================================================================
function renderHead({ title, description, canonical, keywords, jsonLd, depth }) {
  const prefix = depth === 0 ? "." : "../..";
  return `    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}" />
    <meta name="keywords" content="${escapeHtml(keywords)}" />
    <meta name="author" content="${SITE.name}" />
    <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />
    <meta name="googlebot" content="index, follow, max-image-preview:large, max-snippet:-1" />
    <meta name="bingbot" content="index, follow, max-image-preview:large, max-snippet:-1" />
    <meta name="theme-color" content="${SITE.themeColor}" />
    <meta property="og:type" content="website" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:url" content="${canonical}" />
    <meta property="og:site_name" content="${SITE.name}" />
    <meta property="og:locale" content="${SITE.locale}" />
    <meta property="og:image" content="${SITE.origin}/og-image.svg" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(title)}" />
    <meta name="twitter:description" content="${escapeHtml(description)}" />
    <meta name="twitter:image" content="${SITE.origin}/og-image.svg" />
    <link rel="canonical" href="${canonical}" />
    <link rel="alternate" hreflang="en" href="${canonical}" />
    <link rel="alternate" hreflang="x-default" href="${canonical}" />
    <link rel="sitemap" type="application/xml" href="${prefix}/sitemap.xml" />
    <link rel="icon" href="${prefix}/favicon.svg" type="image/svg+xml" />
    <link rel="stylesheet" href="${prefix}/styles.css?v=${SITE.cssVersion}" />
${jsonLd}`;
}

function renderHeader(depth) {
  const prefix = depth === 0 ? "." : "../..";
  return `    <a class="skip-link" href="#main">Skip to content</a>
    <header class="site-header">
      <div class="shell header-inner">
        <a class="brand" href="${prefix}/" aria-label="${SITE.name} home">
          <span class="brand-mark" aria-hidden="true"><span></span><span></span><span></span></span>
          <span><strong>${SITE.name}</strong><small>RELAY RANKINGS / 2026</small></span>
        </a>
        <nav class="site-nav" aria-label="Main navigation">
          <a href="${depth === 0 ? "./#ranking" : "../../#ranking"}">Ranking</a>
          <a href="${SITE.dataSourceUrl}" target="_blank" rel="noopener">Live data ↗</a>
        </nav>
      </div>
    </header>`;
}

function renderFooter(depth, updatedDate) {
  const prefix = depth === 0 ? "." : "../..";
  return `    <footer class="site-footer">
      <div class="shell footer-inner">
        <div>
          <a class="brand brand--footer" href="${prefix}/">
            <span class="brand-mark" aria-hidden="true"><span></span><span></span><span></span></span>
            <span><strong>${SITE.name}</strong><small>RELAY RANKINGS / 2026</small></span>
          </a>
          <p>Compare first, top up small, keep a fallback configured.</p>
        </div>
        <div class="footer-meta">
          <p>Dataset and live profiles: <a href="${SITE.dataSourceUrl}" target="_blank" rel="noopener">hvoyai.com</a></p>
          <p>Snapshot ${escapeHtml(formatDate(updatedDate))}. A selection aid, not an endorsement.</p>
        </div>
      </div>
    </footer>
    <script src="${prefix}/app.js" defer></script>`;
}

function renderFaq(items, indent = "            ") {
  return items.map((item) => `${indent}<details class="faq-item">
${indent}  <summary>${escapeHtml(item.q)}</summary>
${indent}  <p>${escapeHtml(item.a)}</p>
${indent}</details>`).join("\n");
}

// ===========================================================================
// Home page
// ===========================================================================
function renderHome(sites, data) {
  const updatedDate = (data.updatedDate || "").slice(0, 10);
  const coverage = buildCoverage(sites);
  const vendorFamilies = new Set(sites.flatMap((site) => site.models)).size;
  const dateText = formatDate(updatedDate);
  const values = {
    ...coverage,
    count: integerFormatter.format(coverage.total),
    date: dateText,
    medianLatency: formatLatency(coverage.medianLatency),
    highUptimeCount: coverage.highUptime,
    refundCount: coverage.refundYes,
    invoiceCount: coverage.invoiceYes,
    alipayCount: coverage.alipay,
    wechatCount: coverage.wechat,
    bankCount: coverage.bank,
    usdtCount: coverage.usdt,
    cardCount: coverage.card,
    uptimeCount: coverage.uptimeMeasured,
    latencyCount: coverage.latencyMeasured,
    ratingCount: coverage.ratingMeasured,
  };

  const title = fillTemplate(HOME.title, values);
  const description = fillTemplate(HOME.description, values);
  const canonical = `${SITE.origin}/`;
  const faq = HOME.faq.map((item) => ({
    q: fillTemplate(item.q, values),
    a: fillTemplate(item.a, values),
  }));
  const averageUptime = coverage.uptimeMeasured
    ? sites.map((site) => site.uptime).filter(Number.isFinite).reduce((a, b) => a + b, 0) / coverage.uptimeMeasured
    : NaN;
  const snapshotYear = /^\d{4}/.test(updatedDate) ? updatedDate.slice(0, 4) : "";

  const jsonLd = structuredDataScript({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${SITE.origin}/#website`,
        url: `${SITE.origin}/`,
        name: `${SITE.name} — AI API Relay Rankings`,
        description: fillTemplate(HOME.description, values),
        inLanguage: "en",
      },
      {
        "@type": "CollectionPage",
        "@id": `${SITE.origin}/#webpage`,
        url: `${SITE.origin}/`,
        name: title,
        isPartOf: { "@id": `${SITE.origin}/#website` },
        dateModified: updatedDate || data.generatedAt,
        description: fillTemplate(HOME.description, values),
        mainEntity: { "@id": `${SITE.origin}/#ranking-list` },
        inLanguage: "en",
      },
      {
        "@type": "ItemList",
        "@id": `${SITE.origin}/#ranking-list`,
        name: "AI API relay rankings",
        numberOfItems: sites.length,
        itemListOrder: "https://schema.org/ItemListOrderAscending",
        // Position = place in the rank-sorted list (1..n), matching the visible
        // table. Identical to upstream \`rank\` while it is contiguous, and still
        // sequential if upstream ever has gaps or ties.
        itemListElement: sites.map((site, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: site.name,
          url: stationUrl(site.url),
        })),
      },
      {
        "@type": "FAQPage",
        "@id": `${SITE.origin}/#faq`,
        isPartOf: { "@id": `${SITE.origin}/#webpage` },
        inLanguage: "en",
        mainEntity: faq.map((item) => ({
          "@type": "Question",
          name: item.q,
          acceptedAnswer: { "@type": "Answer", text: item.a },
        })),
      },
    ],
  });

  // Only link families that get a page: main() skips a family with no relays.
  const vendorLinks = VENDORS.map((vendor) => ({
    vendor,
    count: sites.filter((site) => site.models.includes(vendor.key)).length,
  }))
    .filter(({ count }) => count > 0)
    .map(({ vendor, count }) => `            <a href="./vendor/${vendor.slug}/">${escapeHtml(vendor.label)} <span>${count}</span></a>`)
    .join("\n");

  const pathRows = HOME.pathRows.map(([stage, happens, check]) => `                <tr><td>${escapeHtml(stage)}</td><td>${escapeHtml(happens)}</td><td>${escapeHtml(check)}</td></tr>`).join("\n");
  const pricingRows = HOME.pricingRows.map(([param, meaning, mistake]) => `                <tr><td>${escapeHtml(param)}</td><td>${escapeHtml(meaning)}</td><td>${escapeHtml(mistake)}</td></tr>`).join("\n");
  const criteria = HOME.criteria.map(([heading, body]) => `            <li><strong>${escapeHtml(heading)}.</strong> ${escapeHtml(body)}</li>`).join("\n");

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="msvalidate.01" content="3F3A2BFC1FA1ACE91A81E2952DF2CA97" />
${renderHead({ title, description, canonical, keywords: HOME.keywords.join(", "), jsonLd, depth: 0 })}
    <script data-analytics="baidu-tongji">
    var _hmt = _hmt || [];
    (function() {
      var hm = document.createElement("script");
      hm.src = "https://hm.baidu.com/hm.js?811cf5d8935d1c46c0dbbf888b6c3b27";
      var s = document.getElementsByTagName("script")[0];
      s.parentNode.insertBefore(hm, s);
    })();
    </script>
  </head>
  <body>
${renderHeader(0)}

    <main id="main">
      <section class="hero shell" aria-labelledby="page-title">
        <div class="hero-copy">
          <p class="kicker">${escapeHtml(HOME.kicker)} <span>· UPDATED ${escapeHtml(dateText.toUpperCase())}</span></p>
          <h1 id="page-title">${escapeHtml(fillTemplate(HOME.h1, values))}</h1>
          <p class="hero-subtitle">${escapeHtml(fillTemplate(HOME.subtitle, values))}</p>
          <p class="hero-description">${escapeHtml(fillTemplate(HOME.lede, values))}</p>
          <div class="hero-actions">
            <a class="primary-action" href="${SITE.dataSourceUrl}" target="_blank" rel="noopener">Live full ranking on hvoyai.com ↗</a>
            <a class="text-action" href="#ranking">Jump to the table</a>
          </div>
        </div>
        <aside class="snapshot-card" aria-label="Dataset snapshot">
          <div class="snapshot-card__top">
            <span class="kicker">Snapshot</span>
            <span class="status-pill"><i></i> Monitored</span>
          </div>
          <dl class="snapshot-grid">
            <div><dt>Relays</dt><dd>${integerFormatter.format(coverage.total)}</dd></div>
            <div><dt>Avg uptime</dt><dd>${formatPercent(averageUptime)}</dd></div>
            <div><dt>Median latency</dt><dd>${formatLatency(coverage.medianLatency)}</dd></div>
            <div><dt>Model families</dt><dd>${vendorFamilies}</dd></div>
          </dl>
          <div class="snapshot-card__footer"><span>Data updated</span><strong>${escapeHtml(updatedDate || "unknown")}</strong></div>
        </aside>
      </section>

      <section class="ranking-section shell" id="ranking" aria-labelledby="ranking-title">
        <div class="section-heading">
          <div>
            <p class="section-index">01 / Ranking</p>
            <h2 id="ranking-title">AI API relay ranking${snapshotYear ? `, ${snapshotYear}` : ""}</h2>
          </div>
          <p id="result-summary" aria-live="polite">Showing ${integerFormatter.format(coverage.total)} / ${integerFormatter.format(coverage.total)} relays</p>
        </div>

        <div class="seo-ranking-summary">
          <h3>${escapeHtml(dateText)} — what this list compares</h3>
          <p>${integerFormatter.format(coverage.total)} AI API relays, ${coverage.uptimeMeasured} of them with monitored uptime (average ${formatPercent(averageUptime)}, ${coverage.highUptime} at or above 99.5%), median latency ${formatLatency(coverage.medianLatency)}, ${coverage.ratingMeasured} with user ratings, ${coverage.refundYes} with an explicit refund policy and ${coverage.invoiceYes} that issue invoices.</p>
          <p>Leaders on the composite score: ${sites.slice(0, 3).map((site) => `<a href="${escapeHtml(stationUrl(site.url))}" rel="nofollow noopener" target="_blank">${escapeHtml(site.name)}</a>`).join(", ")}. Full profiles, live checks and pricing are maintained on <a href="${SITE.dataSourceUrl}" target="_blank" rel="noopener">hvoyai.com</a>.</p>
        </div>

        <div class="control-panel" id="ranking-controls" hidden>
          <label><span class="control-label">Search</span><input id="search-input" type="search" placeholder="Relay, model or payment" autocomplete="off" /></label>
          <label><span class="control-label">Sort</span><select id="sort-select">
            <option value="rank">Rank</option>
            <option value="uptime">Uptime</option>
            <option value="latency">Latency</option>
            <option value="models">Model count</option>
            <option value="rating">Rating</option>
          </select></label>
          <label><span class="control-label">Payment</span><select id="payment-filter">
            <option value="all">Any</option>
            <option value="alipay">Alipay</option>
            <option value="wechat">WeChat Pay</option>
            <option value="card">Credit card</option>
            <option value="bank">Bank transfer</option>
            <option value="usdt">USDT</option>
          </select></label>
          <label><span class="control-label">Policy</span><select id="policy-filter">
            <option value="all">Any</option>
            <option value="refund">Refund</option>
            <option value="invoice">Invoice</option>
          </select></label>
          <button class="reset-button" id="reset-button" type="button">Reset</button>
        </div>
        <div class="table-state" id="empty-state" hidden>No relay matches those filters. <button class="reset-button" type="button" onclick="document.getElementById('reset-button').click()">Reset</button></div>

        <div class="table-shell">
          <div class="table-scroll">
            <table>
              <caption class="table-caption">AI API relay ranking — uptime, latency, model count, user rating, payment methods and refund/invoice policy. Data updated ${escapeHtml(updatedDate)}; ${integerFormatter.format(coverage.total)} relays.</caption>
${renderTableHeader()}
              <tbody id="ranking-body">
${sites.map((site, index) => renderRow(site, index + 1)).join("\n")}
              </tbody>
            </table>
          </div>
        </div>

        <p class="data-note">Rank follows the composite order in the dataset; uptime and latency are periodic third-party samples and differ from what you will see from your own network. Blank metrics mean no monitoring data was available — they are not scored as zero. Updated ${escapeHtml(updatedDate)}.</p>

        <div class="source-banner">
          <p><strong>This table is a snapshot.</strong> The live ranking, per-relay profiles, pricing notes and fresh monitoring runs are on hvoyai.com, the source of this dataset.</p>
          <a class="primary-action" href="${SITE.dataSourceUrl}" target="_blank" rel="noopener">Open the live ranking ↗</a>
        </div>
      </section>

      <section class="explainer-section shell" id="what-is" aria-labelledby="what-title">
        <div class="section-heading">
          <div>
            <p class="section-index">02 / Background</p>
            <h2 id="what-title">${escapeHtml(HOME.whatTitle)}</h2>
          </div>
        </div>
        <div class="explainer-grid">
          <article class="panel">
            ${HOME.whatParagraphs.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join("\n            ")}
          </article>
          <article class="panel">
            <h3>${escapeHtml(HOME.pathTitle)}</h3>
            <table>
              <caption class="table-caption">The six stages of an AI API relay request, and what to verify at each stage.</caption>
              <thead><tr><th scope="col">Stage</th><th scope="col">What happens</th><th scope="col">What to check</th></tr></thead>
              <tbody>
${pathRows}
              </tbody>
            </table>
          </article>
        </div>
      </section>

      <section class="explainer-section shell" id="pricing" aria-labelledby="pricing-title">
        <div class="section-heading">
          <div>
            <p class="section-index">03 / Pricing</p>
            <h2 id="pricing-title">${escapeHtml(HOME.pricingTitle)}</h2>
          </div>
        </div>
        <div class="explainer-grid">
          <article class="panel panel--wide">
            <p>${escapeHtml(HOME.pricingIntro)}</p>
            <table>
              <caption class="table-caption">Relay pricing parameters, what each one means, and the mistake each one invites.</caption>
              <thead><tr><th scope="col">Price parameter</th><th scope="col">What it means</th><th scope="col">Common mistake</th></tr></thead>
              <tbody>
${pricingRows}
              </tbody>
            </table>
            <code class="code-line">${escapeHtml(HOME.pricingFormula)}</code>
            <p>${escapeHtml(HOME.pricingNote)}</p>
          </article>
        </div>
      </section>

      <section class="explainer-section shell" id="how-to-choose" aria-labelledby="choose-title">
        <div class="section-heading">
          <div>
            <p class="section-index">04 / Selection</p>
            <h2 id="choose-title">${escapeHtml(HOME.chooseTitle)}</h2>
          </div>
        </div>
        <p class="hero-description">${escapeHtml(HOME.chooseIntro)}</p>
        <ol class="criteria">
${criteria}
        </ol>

        <div class="vendor-links">
          <h3>Browse by model family</h3>
          <p>Each family page ranks only the relays that serve it, with the family-specific pitfalls that matter when you actually use that model.</p>
          <div class="vendor-link-list">
${vendorLinks}
          </div>
        </div>
      </section>

      <section class="guide-section shell" aria-labelledby="faq-title">
        <div class="section-heading">
          <div>
            <p class="section-index">05 / FAQ</p>
            <h2 id="faq-title">AI API relay questions</h2>
          </div>
        </div>
        <div class="faq-block">
          <div class="faq-list">
${renderFaq(faq)}
          </div>
        </div>
        <p class="data-note">${escapeHtml(HOME.disclaimer)}</p>
      </section>
    </main>

${renderFooter(0, updatedDate)}
  </body>
</html>
`;
}

// ===========================================================================
// Vendor pages
// ===========================================================================
function renderVendorPage(vendor, matches, data, totalSites) {
  const updatedDate = (data.updatedDate || "").slice(0, 10);
  const dateText = formatDate(updatedDate);
  const stats = buildFamilyStats(matches);
  const canonical = `${SITE.origin}/vendor/${vendor.slug}/`;
  const values = {
    count: stats.count,
    date: dateText,
    refundCount: stats.refundYes,
    invoiceCount: stats.invoiceYes,
    totalSites,
  };

  const baseTitle = `${fillTemplate(vendor.titleLead, values)} — ${stats.count} ${vendor.model} ${stats.count === 1 ? "relay" : "relays"} compared`;
  const title = baseTitle.length <= 75 ? baseTitle : `${fillTemplate(vendor.titleLead, values)} — ${stats.count} compared`;
  const description = fillTemplate(vendor.description, values);
  const lede = fillTemplate(vendor.lede, values);
  const h1 = `${fillTemplate(vendor.titleLead, values).replace(/ 2026$/, "")}: ${stats.count} ${vendor.model} Relay Options Compared`;
  const top = matches.slice(0, 3);
  const topText = top.map((site) => `${site.name} (uptime ${formatPercent(site.uptime)}, latency ${formatLatency(site.latencyMs)})`).join(", ");

  // Hand-written FAQ first (family-specific), then three data-driven entries.
  const faq = [
    ...vendor.faq.map((item) => ({
      q: fillTemplate(item.q, values),
      a: fillTemplate(item.a, values),
    })),
    {
      q: `Which relays offer ${vendor.api} access?`,
      a: `${stats.count} relays in this dataset list ${vendor.label} support, and they appear in the table above in composite-rank order. ${stats.measuredUptime} of them carry uptime samples, averaging ${formatPercent(stats.averageUptime)}, and the fastest measured relay responds in ${formatLatency(stats.fastest)}. Uptime and latency are periodic samples, so confirm with a small top-up before you depend on one.`,
    },
    {
      q: `How stable is a typical ${vendor.relay}?`,
      a: `Among the ${stats.count} relays listed here, ${stats.highUptime} stay at or above 99.5% uptime and the median measured latency is ${formatLatency(stats.medianLatency)}. That spread matters more than the average: a relay with a good mean and long tail failures breaks agent workflows. ${stats.rated} of these relays have enough user ratings to judge, and ${stats.refundYes} offer an explicit refund route.`,
    },
    {
      q: `What should I verify before paying for a ${vendor.relay}?`,
      a: `Run the endpoint you actually use, not a demo prompt: pin the model version, reconcile one full bill, then test streaming and any tool or media call your stack depends on. Of the ${stats.count} relays here, ${stats.invoiceYes} issue invoices — check the invoicing entity before a corporate purchase. Requests pass through a third party, so keep sensitive data on the official API.`,
    },
  ];

  const jsonLdGraph = [
    {
      "@type": "CollectionPage",
      "@id": `${canonical}#webpage`,
      url: canonical,
      name: title,
      description,
      inLanguage: "en",
      ...(updatedDate ? { dateModified: updatedDate } : {}),
      isPartOf: { "@id": `${SITE.origin}/#website` },
      breadcrumb: { "@id": `${canonical}#breadcrumb` },
      mainEntity: { "@id": `${canonical}#list` },
    },
    {
      "@type": "BreadcrumbList",
      "@id": `${canonical}#breadcrumb`,
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "AI API relay rankings", item: `${SITE.origin}/` },
        { "@type": "ListItem", position: 2, name: `${vendor.model} relays`, item: canonical },
      ],
    },
    {
      "@type": "ItemList",
      "@id": `${canonical}#list`,
      name: `${vendor.api} relays`,
      numberOfItems: matches.length,
      itemListOrder: "https://schema.org/ItemListOrderAscending",
      itemListElement: matches.map((site, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: site.name,
        url: stationUrl(site.url),
      })),
    },
    {
      "@type": "FAQPage",
      "@id": `${canonical}#faq`,
      inLanguage: "en",
      mainEntity: faq.map((item) => ({
        "@type": "Question",
        name: item.q,
        acceptedAnswer: { "@type": "Answer", text: item.a },
      })),
    },
  ];

  const otherVendorLinks = VENDORS
    .filter((item) => item.slug !== vendor.slug && (totalSites.byVendor.get(item.key) || 0) > 0)
    .map((item) => {
      const count = totalSites.byVendor.get(item.key) || 0;
      return `            <a href="../${item.slug}/">${escapeHtml(item.label)} <span>${count}</span></a>`;
    })
    .join("\n");

  const deepSections = (vendor.deepSections || []).map((section) => {
    const body = section.paragraphs.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join("\n            ");
    const steps = section.steps
      ? `<table>
              <caption class="table-caption">Checks to run before paying for a ${escapeHtml(vendor.relay)}, and what each check exposes.</caption>
              <thead><tr><th scope="col">Check</th><th scope="col">Do this</th><th scope="col">What it exposes</th></tr></thead>
              <tbody>
${section.steps.map(([name, action, exposes]) => `                <tr><td>${escapeHtml(name)}</td><td>${escapeHtml(action)}</td><td>${escapeHtml(exposes)}</td></tr>`).join("\n")}
              </tbody>
            </table>`
      : "";
    const compare = section.compareRows
      ? `<table>
              <caption class="table-caption">Official ${escapeHtml(vendor.api)} versus a ${escapeHtml(vendor.relay)}, by dimension.</caption>
              <thead><tr><th scope="col">Dimension</th><th scope="col">Official API</th><th scope="col">${escapeHtml(vendor.relay)}</th></tr></thead>
              <tbody>
${section.compareRows.map(([dimension, official, relay]) => `                <tr><td>${escapeHtml(dimension)}</td><td>${escapeHtml(official)}</td><td>${escapeHtml(relay)}</td></tr>`).join("\n")}
              </tbody>
            </table>`
      : "";
    return `      <section class="explainer-section shell" id="${section.id}" aria-labelledby="${section.id}-title">
        <div class="section-heading">
          <div>
            <p class="section-index">DEEP DIVE</p>
            <h2 id="${section.id}-title">${escapeHtml(section.title)}</h2>
          </div>
        </div>
        <article class="panel panel--wide">
            ${body}
            ${steps}
            ${compare}
            ${section.closing ? `<p>${escapeHtml(section.closing)}</p>` : ""}
        </article>
      </section>`;
  }).join("\n");

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
${renderHead({ title, description, canonical, keywords: vendorKeywords(vendor), jsonLd: structuredDataScript({ "@context": "https://schema.org", "@graph": jsonLdGraph }), depth: 1 })}
    <script data-analytics="baidu-tongji">
    var _hmt = _hmt || [];
    (function() {
      var hm = document.createElement("script");
      hm.src = "https://hm.baidu.com/hm.js?811cf5d8935d1c46c0dbbf888b6c3b27";
      var s = document.getElementsByTagName("script")[0];
      s.parentNode.insertBefore(hm, s);
    })();
    </script>
  </head>
  <body>
${renderHeader(1)}

    <main id="main">
      <section class="hero shell vendor-hero" aria-labelledby="page-title">
        <div class="hero-copy">
          <nav class="breadcrumb" aria-label="Breadcrumb">
            <a href="../../">AI API relay rankings</a> <span aria-hidden="true">/</span> <span>${escapeHtml(vendor.label)}</span>
          </nav>
          <h1 id="page-title">${escapeHtml(h1)}</h1>
          <p class="hero-description">${escapeHtml(lede)}</p>
          <div class="hero-actions">
            <a class="primary-action" href="${SITE.dataSourceUrl}" target="_blank" rel="noopener">Live ${escapeHtml(vendor.model)} relays on hvoyai.com ↗</a>
            <a class="text-action" href="#list-title">See the table</a>
          </div>
        </div>
        <aside class="snapshot-card" aria-label="${escapeHtml(vendor.model)} relay snapshot">
          <div class="snapshot-card__top">
            <span class="kicker">Snapshot</span>
            <span class="status-pill"><i></i> Monitored</span>
          </div>
          <dl class="snapshot-grid">
            <div><dt>Relays</dt><dd>${stats.count}</dd></div>
            <div><dt>Avg uptime</dt><dd>${formatPercent(stats.averageUptime)}</dd></div>
            <div><dt>Median latency</dt><dd>${formatLatency(stats.medianLatency)}</dd></div>
            <div><dt>At 99.5%+</dt><dd>${stats.highUptime}</dd></div>
          </dl>
          <div class="snapshot-card__footer"><span>Data updated</span><strong>${escapeHtml(updatedDate || "unknown")}</strong></div>
        </aside>
      </section>

      <section class="vendor-section shell" aria-labelledby="list-title">
        <div class="section-heading">
          <div>
            <p class="section-index">01 / ${escapeHtml(vendor.slug.toUpperCase())}</p>
            <h2 id="list-title">${escapeHtml(vendor.api)} relays in this ranking</h2>
          </div>
          <p>${stats.count} relays</p>
        </div>

        <div class="seo-ranking-summary">
          <h3>${escapeHtml(vendor.model)} relay snapshot</h3>
          <p>${stats.count} relays list ${escapeHtml(vendor.label)} support. ${stats.measuredUptime} carry uptime samples, averaging ${formatPercent(stats.averageUptime)}, with ${stats.highUptime} at or above 99.5%; median latency is ${formatLatency(stats.medianLatency)} and the fastest measured relay is at ${formatLatency(stats.fastest)}. ${stats.rated} relays have user ratings. Top of the composite order: ${escapeHtml(topText)}. Data updated ${escapeHtml(updatedDate)}.</p>
          <p>On service policy: ${stats.refundYes} of ${stats.count} explicitly support refunds and ${stats.invoiceYes} issue invoices. The table below orders by overall rank and keeps every relay's own hvoyai.com profile one click away.</p>
        </div>

        <div class="table-shell">
          <div class="table-scroll">
            <table>
              <caption class="table-caption">${escapeHtml(vendor.api)} relays — ${stats.count} relays ranked with uptime, latency, model count, user rating, payment methods and refund/invoice policy. Data updated ${escapeHtml(updatedDate)}.</caption>
${renderTableHeader()}
              <tbody id="ranking-body">
${matches.map((site, index) => renderRow(site, index + 1, { excludeModel: vendor.key, enhance: false })).join("\n")}
              </tbody>
            </table>
          </div>
        </div>

        <p class="data-note">Ranks reuse the composite order from the main ranking after filtering to relays that list ${escapeHtml(vendor.label)}. Uptime and latency are periodic third-party samples; test with a small top-up before moving production traffic. Updated ${escapeHtml(updatedDate)}.</p>
      </section>

      <section class="vendor-section shell" aria-labelledby="intro-title">
        <div class="section-heading">
          <div>
            <p class="section-index">02 / Notes</p>
            <h2 id="intro-title">Choosing a ${escapeHtml(vendor.model)} relay</h2>
          </div>
        </div>
        <div class="vendor-intro">
          ${vendor.intro.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join("\n          ")}
          <ul class="pitfall-list">
${vendor.pitfalls.map((item) => `            <li>${escapeHtml(item)}</li>`).join("\n")}
          </ul>
          <p class="vendor-tip"><strong>Rule of thumb</strong>${escapeHtml(vendor.tip)}</p>
        </div>
      </section>
${deepSections ? `\n${deepSections}\n` : ""}
      <section class="vendor-section shell" aria-labelledby="faq-title">
        <div class="section-heading">
          <div>
            <p class="section-index">03 / FAQ</p>
            <h2 id="faq-title">${escapeHtml(vendor.api)} and ${escapeHtml(vendor.relay)} questions</h2>
          </div>
        </div>
        <div class="faq-block">
          <div class="faq-list">
${renderFaq(faq, "            ")}
          </div>
        </div>

        <div class="vendor-links">
          <h2>Other model families</h2>
          <div class="vendor-link-list">
            <a href="../../">All ${totalSites.count} relays <span>${totalSites.count}</span></a>
${otherVendorLinks}
          </div>
        </div>
      </section>
    </main>

${renderFooter(1, updatedDate)}
  </body>
</html>
`;
}

function vendorKeywords(vendor) {
  return [
    vendor.api,
    vendor.relay,
    `${vendor.model} API relay`,
    `${vendor.model} relay rankings`,
    `${vendor.api} relay list`,
    `${vendor.model} API price`,
  ].join(", ");
}

// ===========================================================================
// Static files
// ===========================================================================
function buildSitemap(vendorSlugs, updatedDate) {
  const lastmod = /^\d{4}-\d{2}-\d{2}$/.test(updatedDate) ? updatedDate : "";
  const entry = (loc, priority, changefreq) => [
    "  <url>",
    `    <loc>${loc}</loc>`,
    ...(lastmod ? [`    <lastmod>${lastmod}</lastmod>`] : []),
    `    <changefreq>${changefreq}</changefreq>`,
    `    <priority>${priority}</priority>`,
    "  </url>",
  ].join("\n");

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    entry(`${SITE.origin}/`, "1.0", "daily"),
    ...vendorSlugs.map((slug) => entry(`${SITE.origin}/vendor/${slug}/`, "0.8", "daily")),
    "</urlset>",
    "",
  ].join("\n");
}

function buildRobots() {
  // Allow-all already admits every crawler; the named groups make the policy for
  // AI answer engines explicit so a future edit cannot silently block them.
  const aiCrawlers = ["GPTBot", "ClaudeBot", "PerplexityBot", "Google-Extended", "CCBot"];
  return [
    "User-agent: *",
    "Allow: /",
    "",
    ...aiCrawlers.flatMap((bot) => [`User-agent: ${bot}`, "Allow: /", ""]),
    `Sitemap: ${SITE.origin}/sitemap.xml`,
    "",
  ].join("\n");
}

// llms.txt (GEO): a plain-markdown summary of what the site is, its key facts and
// links to every main page, so answer engines can read and cite it directly.
function buildLlmsTxt(sites, vendors, updatedDate) {
  const coverage = buildCoverage(sites);
  const top = sites.slice(0, 5).map((site) => site.name).join(", ");
  return [
    `# ${SITE.name}`,
    "",
    `> ${SITE.name} (${SITE.origin}) is an independent, static ranking of ${integerFormatter.format(coverage.total)} AI API relays, updated ${updatedDate}. It compares monitored uptime, measured latency, model coverage, user ratings, payment methods, and refund/invoice policy. Source dataset and live per-relay profiles: ${SITE.dataSourceName} (${SITE.dataSourceUrl}).`,
    "",
    "## Key facts",
    "",
    `- Relays ranked: ${integerFormatter.format(coverage.total)}`,
    `- Data updated: ${updatedDate}`,
    `- Relays with monitored uptime: ${integerFormatter.format(coverage.uptimeMeasured)} (average ${formatPercent(sites.map((s) => s.uptime).filter(Number.isFinite).reduce((a, b) => a + b, 0) / (coverage.uptimeMeasured || 1))})`,
    `- Median measured latency: ${formatLatency(coverage.medianLatency)}`,
    `- Relays at or above 99.5% uptime: ${integerFormatter.format(coverage.highUptime)}`,
    `- Relays with user ratings: ${integerFormatter.format(coverage.ratingMeasured)}`,
    `- Explicit refund policy: ${integerFormatter.format(coverage.refundYes)}; issue invoices: ${integerFormatter.format(coverage.invoiceYes)}`,
    `- Payment methods accepted: Alipay ${integerFormatter.format(coverage.alipay)}, WeChat Pay ${integerFormatter.format(coverage.wechat)}, bank transfer ${integerFormatter.format(coverage.bank)}, USDT ${integerFormatter.format(coverage.usdt)}, credit card ${integerFormatter.format(coverage.card)}`,
    `- Model families covered: ${integerFormatter.format(new Set(sites.flatMap((site) => site.models)).size)}`,
    `- Top of the composite ranking: ${top}`,
    "",
    "## Main pages",
    "",
    `- [AI API relay rankings](${SITE.origin}/): the full table of ${integerFormatter.format(coverage.total)} relays with uptime, latency, models, ratings, payments, refund and invoice policy.`,
    ...vendors.map(({ vendor, count }) =>
      `- [${vendor.label} relays](${SITE.origin}/vendor/${vendor.slug}/): ${integerFormatter.format(count)} relays that list ${vendor.label} support, ranked and compared.`),
    "",
    "## Notes",
    "",
    "- Uptime and latency are periodic third-party samples, not continuous guarantees.",
    "- Missing metrics are left blank and are never scored as zero.",
    "- Rankings are independent; there is no paid placement.",
    "- Prices, policies and catalogues change without notice — confirm on the relay's own site before paying.",
    "",
  ].join("\n");
}

function buildOgImage() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#070a12"/>
  <rect x="0" y="0" width="1200" height="6" fill="#4ade9b"/>
  <g fill="#4ade9b">
    <rect x="80" y="300" width="34" height="120" rx="8"/>
    <rect x="130" y="200" width="34" height="220" rx="8" opacity="0.85"/>
    <rect x="180" y="250" width="34" height="170" rx="8" opacity="0.7"/>
  </g>
  <text x="80" y="150" fill="#6d7a90" font-family="monospace" font-size="22" letter-spacing="6">INDEPENDENT MONITORING</text>
  <text x="80" y="480" fill="#e8edf6" font-family="sans-serif" font-weight="800" font-size="72">AI API Relay Rankings</text>
  <text x="80" y="545" fill="#a7b3c7" font-family="sans-serif" font-size="30">Uptime · latency · model coverage · billing · refunds</text>
  <text x="80" y="595" fill="#4ade9b" font-family="monospace" font-size="24">awesomeaiapi.github.io</text>
</svg>
`;
}

// ===========================================================================
// Guards — the build fails rather than shipping copy that breaks the rules.
// ===========================================================================
function assertCopyRules(pages) {
  const problems = [];
  for (const [file, html] of pages) {
    const lower = html.toLowerCase();
    if (lower.includes("ai gateway")) {
      problems.push(`${file}: contains the forbidden lead term "AI gateway"`);
    }
    const proxyCount = (lower.match(/api proxy/g) || []).length;
    const stationCount = (lower.match(/relay station/g) || []).length;
    // Both terms are allowed only as declared synonyms in the single home-page
    // sentence that introduces them. Any growth means a lead-term leak.
    if (proxyCount > 1) problems.push(`${file}: "API proxy" appears ${proxyCount} times (synonym use only, max 1)`);
    if (stationCount > 1) problems.push(`${file}: "relay station" appears ${stationCount} times (synonym use only, max 1)`);
  }
  if (problems.length) throw new Error(`Copy guard failed:\n- ${problems.join("\n- ")}`);
}

// ===========================================================================
// Build
// ===========================================================================
async function main() {
  const raw = JSON.parse(await readFile(dataPath, "utf8"));
  if (!raw || !Array.isArray(raw.sites) || !raw.sites.length) {
    throw new Error("data.json is missing a non-empty sites array");
  }

  const sites = raw.sites
    .map(normalizeSite)
    .sort((a, b) => a.rank - b.rank);
  const updatedDate = (raw.updatedDate || raw.generatedAt || "").slice(0, 10);

  const byVendor = new Map();
  for (const site of sites) {
    for (const model of site.models) byVendor.set(model, (byVendor.get(model) || 0) + 1);
  }
  const totalSites = { count: sites.length, byVendor };

  const pages = new Map();
  pages.set("index.html", renderHome(sites, raw));

  const generated = [];
  for (const vendor of VENDORS) {
    const matches = sites.filter((site) => site.models.includes(vendor.key));
    if (!matches.length) {
      process.stdout.write(`skip ${vendor.slug}: no relays list "${vendor.key}"\n`);
      continue;
    }
    const html = renderVendorPage(vendor, matches, raw, totalSites);
    pages.set(`vendor/${vendor.slug}/index.html`, html);
    generated.push({ slug: vendor.slug, count: matches.length });
  }

  const assetFiles = {
    "styles.css": await readFile(path.join(assetDirectory, "styles.css"), "utf8"),
    "app.js": await readFile(path.join(assetDirectory, "app.js"), "utf8"),
    "favicon.svg": await readFile(path.join(assetDirectory, "favicon.svg"), "utf8"),
    "og-image.svg": buildOgImage(),
  };
  for (const [file, content] of Object.entries(assetFiles)) pages.set(file, content);

  assertCopyRules(pages);

  await rm(distDirectory, { recursive: true, force: true });
  await mkdir(distDirectory, { recursive: true });

  for (const [relative, content] of pages) {
    const target = path.join(distDirectory, relative);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, content, "utf8");
  }

  await writeFile(path.join(distDirectory, "sitemap.xml"), buildSitemap(generated.map((page) => page.slug), updatedDate), "utf8");
  await writeFile(path.join(distDirectory, "robots.txt"), buildRobots(), "utf8");
  const llmsVendors = generated.map((page) => ({ vendor: VENDORS.find((vendor) => vendor.slug === page.slug), count: page.count }));
  await writeFile(path.join(distDirectory, "llms.txt"), buildLlmsTxt(sites, llmsVendors, updatedDate), "utf8");
  // GitHub Pages bypass for Jekyll; required so directories and dotfiles publish as-is.
  await writeFile(path.join(distDirectory, ".nojekyll"), "", "utf8");

  // Search-engine verification files are intentionally NOT generated.
  // TODO(deploy): add the real BingSiteAuth.xml and the Google HTML verification
  // file as extra entries in the `pages` map above (or write them here) once the
  // verification codes are issued for https://awesomeaiapi.github.io/. Never
  // invent placeholder codes — a wrong code silently fails verification.

  const bytes = [...pages.values()].reduce((sum, content) => sum + Buffer.byteLength(content), 0);
  process.stdout.write(`Generated dist/: ${sites.length} relay rows, ${generated.length} vendor pages, ${(bytes / 1024 / 1024).toFixed(2)} MB of HTML/assets.\n`);
  process.stdout.write(`Vendor pages: ${generated.map((page) => `${page.slug}(${page.count})`).join(", ")}\n`);
}

await main();
