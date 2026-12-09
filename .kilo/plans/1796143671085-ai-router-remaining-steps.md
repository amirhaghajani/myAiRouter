# AI Router — Review, Bug Fixes, UI/UX and Search Improvements

## Status / how to use
Steps 1–11 and chat enhancements are implemented. Steps 12–13 from the previous docs are out of scope.
Implement **one step at a time**, run its tests and manual checks, then stop for `step R<n> was good`.

Priority agreed: correctness/security and search first, then UI/UX.

## Review findings (evidence)

### P0 correctness / billing
- `packages/core/src/completion.ts:33` estimates prompt tokens with `content.length`; for vision/tool messages `content` is an array/null, so image/tool/search context is badly under-estimated. The reserve can be far too small, then settlement can overdraw.
- `packages/core/src/completion.ts:45` reserves only `costOut` for a possible two-call tool round and settles only the final call’s usage. The first tool-decision call is not fully accounted to user or provider.
- Tool branch (`completion.ts:244`, `:633`) always tries `routable[0]`; there is no per-provider-model `supports_tools` capability.
- Only `web_search` calls are answered; if the model emits another tool call, the second request can contain unanswered tool calls.
- Non-stream tool result does not rewrite upstream `model` to the client model name (normal branch does at `completion.ts:319`).
- If the tool round errors after the user hold, the flow falls through to the normal loop; accounting/error semantics need explicit tests.

### P0 safety / operations
- `packages/core/src/upstream.ts:59` and `:91` log full prompts/responses (3000 chars) by default. This can leak prompts, image data URLs, and secrets into production logs.
- `search.ts`, `upstream.ts`, and generated-image download have no timeout/abort. Hung providers/search can hold requests and budget reservations until stale recovery.
- Generated-image URL fetch in `packages/core/src/images.ts` has no SSRF/size/timeout guard beyond provider trust.
- Search snippets are untrusted text and are injected both as tool JSON and as a system message. This creates prompt-injection risk and duplicate, oversized context.

### Search quality
- SearXNG returns homepage/generic snippets for broad queries; `webSearch` only filters by content length and slices 10 (`search.ts:65`).
- Language is detected from the model-generated query (`completion.ts:93`), not the user’s original language. English model queries can therefore search `en` for a Persian user.
- Multiple tool calls run sequentially though independent; duplicate queries are not deduped.
- Empty/error search silently becomes `[]`; the model then says it has no internet instead of a controlled “search unavailable” answer.

### UI/UX
- Chat uses many `alert()`/`prompt()` calls (`apps/user/src/ui.ts:625`, `:720`, `:901`) and `onclick` on `<li>`/cards (`ui.ts:617`, top-up cards).
- Most client `fetch` paths do not check `res.ok`/content type before `.json()` (conversations, messages, profile), so session expiry or server errors can silently break the page.
- Custom markdown is fragile: ordered/unordered lists share one wrapper, headings are inside `<p>`, links use raw `c.url` without protocol validation or `rel="noopener"` (`ui.ts:796`).
- Streaming bubbles need `aria-live`polite/off handling, focus management, and a text alternative for charts.
- Dashboard charts depend on the Chart.js CDN; if blocked/slow, canvases stay blank with no error/empty state.

## Decisions
- Hybrid search: offer `web_search` to tool-capable providers; if the user explicitly asks to search, or the model/provider cannot call tools, run one server-side SearXNG search and inject results as clearly delimited evidence.
- If search is unavailable/empty, tell the model it has no usable results and must not invent live news or claim real-time access.
- Free search only: self-hosted SearXNG (no Tavily). Keep it on localhost/private network.
- Charge **both** LLM calls. Reserve enough before the tool decision call and top up/adjust before the second call if needed.
- Default production logs must not contain prompts, responses, verification codes, or image data URLs.

## Step R1 — Correctness, timeouts, logging (P0)
**Build**
- Remove/gate `[llm]` and `[search]` verbose logs behind `DEBUG_LLM_LOGS=false` by default; redact image data URLs long strings and secrets. Never log verification codes outside local dev.
- Add `AbortSignal.timeout` (configurable) to upstream, stream, image-generation/download, and SearXNG fetches; propagate client abort to upstream where possible.
- Fix prompt estimation for string/array/null/tool messages, including image parts and injected search context.
- Account for every LLM call: parse and sum usage for tool-decision + final calls for user and provider; make the estimate reserve cover worst-case extra call or reserve a second hold before call 2.
- Answer every tool call or filter to supported calls before call 2; validate tool arguments/query.
- Rewrite tool-branch non-stream response `model` to client model name; store correct provider timing fields.
**Tests:** fake upstream with two `tool_calls`, unknown tool, invalid args, timeout/abort, image-message estimate, production log default off/redacted.
**You verify:** one search chat shows correct tokens/cost for both calls; logs in production contain no prompt/code/image payloads.
**Gate:** `step R1 was good`.

## Step R2 — Search reliability and result quality
**Build**
- Add `supports_tools` at provider-model level and route tool rounds only to supported models; fall back to next provider.
- Hybrid trigger: explicit user search intent OR model `tool_calls`; direct server search only as fallback.
- Parallelize independent searches, dedupe/canonicalize results, cap domain repetition, score by query overlap, content length, recency (`publishedDate` when present), language, and penalize root/homepage URLs.
- Use user language for SearXNG `language`; use `time_range=day` only for clearly current queries and news category only when news intent is detected.
- Add a short in-memory/disk cache keyed by normalized query+language+time range, TTL 2–5 minutes.
- Inject one delimited evidence block once (not duplicate tool JSON + system copy); instruct: use only evidence, cite `[n]`, say unavailable when empty.
- Optional phase 2 only if snippets remain poor: fetch top 1–3 article pages with timeout/size/SSRF guards.
**Tests:** mocked SearXNG fixtures for Persian/English queries, duplicates, homepage filtering, empty/403/timeout, explicit-search fallback, tool-capable routing.
**You verify:** “آخرین اخبار چیست؟” returns dated, specific headlines with citations; invented “no internet” no longer appears when results exist.
**Gate:** `step R2 was good`.

## Step R3 — Frontend resilience and accessibility
**Build**
- Introduce one client `apiFetch` wrapper: checks status/content-type, handles 401/session expiry, parses FastAPI-style errors, and surfaces inline errors.
- Replace `alert/prompt` in chat/keys with inline editors/toasts; preserve input on failure.
- Replace `li/div onclick` selection with `<button>`/radio semantics, keyboard support, `:focus-visible`, and `aria-expanded` where menus toggle.
- Add `aria-live="polite"` to streaming status (throttled), labels for icon controls, 44px touch targets, and chart text summaries/tables.
- Make Chart.js resilient: loading/error/empty states; consider bundling/self-hosting instead of CDN.
**Tests:** expired-session fetch, server 500/HTML error, keyboard navigation, copy/edit/regenerate, chart empty/error states.
**You verify:** expire session and use chat; no blank/broken UI; keyboard-only chat message flow works.
**Gate:** `step R3 was good`.

## Step R4 — Markdown, layout, mobile polish
**Build**
- Replace hand-rolled regex markdown with a maintained renderer + sanitizer (bundled, CSP-safe), supporting tables, tasks, nested lists, links, and fenced code correctly.
- Validate external links (`https/http` only), add `rel="noopener noreferrer"`, and force code blocks LTR while prose follows detected direction.
- Fix ordered lists, heading nesting, inline-code wrapping, and long-word overflow.
- Mobile: `100dvh` chat height, safe-area padding, composer above keyboard, sidebar overlay focus trap/Escape, no horizontal scroll from tables.
- Dashboard: accessible chart summaries, period filter as segmented control with `aria-pressed`, skeleton/empty states.
**Tests:** XSS payloads in model/search/file names, malformed markdown, link protocols, 360px layout, keyboard/focus checks.
**You verify:** code sample script/steps render as formatted blocks/list; no raw markdown or broken layout on mobile.
**Gate:** `step R4 was good`.

## Step R5 — Ops, docs, regression suite
**Build**
- Document SearXNG engines/settings (`security`, limiter, JSON format), health check, and expected reachability from the app host.
- Add structured metrics/logs (status, latency, result count; no prompts/content), admin diagnostics for “search unavailable” vs empty.
- Add CI-style full regression: unit + integration for tool accounting, timeouts, search ranking/fallback, XSS/markdown, auth expiry.
- Resolve legacy capability columns (`provider_models.supports_*` vs `client_models`) with a documented source of truth and migration/backfill check; do not drop columns until verified unused.
**You verify:** fresh `pnpm test`; production-like SearXNG smoke query; logs contain no sensitive payloads.
**Gate:** `step R5 was good` (review complete).

## Out of scope
- Paid search providers (Tavily/etc.), provider-native browsing guarantees.
- Replacing the whole completion engine with LangChain (user deferred LangChain).
- Google OAuth (Step 12) and Privacy/NER (Step 13), still deferred.

## Validation
- After each step: `pnpm test`; run dev sites; exercise the listed scenario.
- Search regression fixtures must cover Persian and English, explicit/implicit intent, empty/403/timeout, duplicate tool calls, and multi-provider tool support.