# AI Router — Chat Enhancements (Capabilities, Files, Image Gen, Web Search)

## How to use
- Implement **only the next numbered step**, then stop.
- Run the step’s tests and the **You verify** checklist on the real site.
- Reply `step N was good` to continue to step N+1, or report what’s wrong.
- Do not start the next step until confirmed.

## Context
Existing: Fastify monorepo, Postgres/Drizzle, chat with streaming + pagination, budgets, idempotency, API keys, Persian RTL UI.
Goal: add model capabilities, image input/output, web search with citations, and chat UX improvements.

## Decisions (resolved)
- Capabilities: two checkboxes on provider model — `supports_text`, `supports_image` (text / image / both).
- Image input: filesystem `uploads/` + metadata row; owner-only `/api/files/:id`; 5MB, PNG/JPEG/WebP/GIF, magic-byte + dimension validation.
- Image output: store generated image to `uploads/`, return stable `/api/files/:id` URL.
- Image generation API: OpenAI-compatible `POST /v1/images/generations` **and** image models usable in chat.
- Web search: Tavily (`TAVILY_API_KEY`), auto-trigger on time-sensitive keywords (news/today/date/latest/current/اخبار/امروز/قیمت), inject results, show citations.
- Edit: truncate conversation from that message and resend as a new request. Regenerate: new request for last answer. Stop: abort stream and settle.
- Markdown + code highlighting + copy on assistant messages.

## Data model (additions)
- `provider_models`: `supports_text` boolean default true, `supports_image` boolean default false.
- `chat_files(id, user_id, name, mime, size, path, created_at)`.
- `message_files(message_id, file_id)` (many-to-many).
- `requests`: `citations` text (JSON), `image_url` text nullable.
- Config: `TAVILY_API_KEY`, `UPLOAD_DIR` (default `uploads`).

## Steps (gated, one at a time)

### Step 1 — Model capabilities
**Build:** add `supports_text`/`supports_image` to provider_models; admin Models modal two checkboxes; show capability badge in models list; chat model dropdown groups/filters by capability.
**Tests:** create model with text/image/both; list shows badges; chat only offers compatible models.
**You verify:** create a text model, an image model, a both model; check badges and chat dropdown.
**Gate:** `step 1 was good`.

### Step 2 — Image input (vision)
**Build:** `chat_files` + `message_files`; `POST /api/files` (multipart, 5MB, type validation); owner-only `GET /api/files/:id`; chat attach button; send image + text to vision provider as OpenAI `image_url` content; store attachments; show thumbnails.
**Tests:** upload valid image; invalid type/size rejected; owner-only fetch; vision request includes image; history returns attachment.
**You verify:** attach an image to a vision model, get a description; reload history.
**Gate:** `step 2 was good`.

### Step 3 — Image generation
**Build:** `POST /v1/images/generations` (OpenAI shape) for image models; store output to uploads, return URL; chat image-only model calls it and renders image; `requests.image_url`.
**Tests:** API returns URL; file exists; owner-only; chat image model returns image.
**You verify:** call `/v1/images/generations`; generate from chat.
**Gate:** `step 3 was good`.

### Step 4 — Web search + citations
**Build:** Tavily client; auto keyword detection; inject results as system context; store `citations`; render sources under answer; per-request cost/latency note.
**Tests:** keyword triggers search (mock Tavily); non-keyword doesn't; citations stored/rendered.
**You verify:** ask “today’s news” and see sources.
**Gate:** `step 4 was good`.

### Step 5 — Chat UX (markdown, stop, regenerate, edit)
**Build:** Markdown + code highlight + copy; stop button aborts stream and settles; regenerate last; edit user message branches.
**Tests:** branch truncates; regenerate creates new request; stop settles; markdown rendered.
**You verify:** format code, stop mid-stream, regenerate, edit.
**Gate:** `step 5 was good`.

### Step 6 — Hardening
**Build:** upload validation (magic bytes, dimensions), size/type limits, path traversal guard, auth on files, rate/size config, tests.
**Tests:** malicious/oversized uploads rejected; traversal blocked.
**You verify:** upload edge cases.
**Gate:** `step 6 was good` (complete).

## Validation
- `pnpm test` (test DB auto-migrated); manual run of both sites.
- Migrations: `pnpm migrate`.

## Out of scope
- Audio/video, voice, real-time collaboration, multi-tenant orgs.
- Provider-side tool calling; only Tavily injection.
- OCR/PII redaction beyond image validation.

## Open questions
- None blocking; defaults chosen for config names and limits.