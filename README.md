# Namecheck

Namecheck generates a target name from a prompt, then verifies whether a candidate name refers to the same identity.

The generator and verifier are intentionally isolated: the verifier only ever sees the final name string — never the generation prompt, model history, or generator logic.

## Live demo

**[https://namecheck-sigma.vercel.app](https://namecheck-sigma.vercel.app)**

## Source

**[https://github.com/MohammadAlMasalmeh/namecheck](https://github.com/MohammadAlMasalmeh/namecheck)**

---

## Prerequisites

- **Node.js** 20 or newer
- An **OpenAI API key** for generation and ambiguous verification cases

---

## Quick start

```bash
# 1. Install dependencies
npm install

# 2. Create your local env file
cp .env.example .env

# 3. Edit .env and set your API key
#    OPENAI_API_KEY=sk-...

# 4. Start the app (Vite UI + Express API together)
npm run dev
```

Then open **[http://127.0.0.1:5173](http://127.0.0.1:5173)**.

That single command starts:

| Process | Role | Port |
| --- | --- | --- |
| Vite (web) | React UI | `5173` |
| Express (api) | Generation + verification | `8787` |

The Vite dev server proxies `/api/*` to the Express server, so the browser only talks to port `5173`.

### Environment variables

Copy `.env.example` to `.env`. Only the API key is required:

| Variable | Required | Default | Notes |
| --- | --- | --- | --- |
| `OPENAI_API_KEY` | Yes | — | Read only by the server. Never use a `VITE_` prefix. |
| `OPENAI_MODEL` | No | `gpt-4.1-mini` | Must support JSON-schema structured outputs. |
| `PORT` | No | `8787` | API listen port. Keep this aligned with the Vite proxy. |

### Useful scripts

```bash
npm run dev        # UI + API together (typical local workflow)
npm run dev:web    # UI only
npm run dev:api    # API only
npm start          # API without file watching
npm test           # Unit tests
npm run lint       # Lint
npm run build      # Typecheck + production client build
```

---

## How the app works

1. **Generate** — Enter a prompt (for example, “Arabic-sounding name with Al and ibn”). The UI calls `POST /api/generate` and stores the returned name as the latest target.
2. **Verify** — Enter a candidate name. The UI calls `POST /api/verify` with only `{ targetName, candidateName }`.
3. **Result** — The response says match / no match, with a confidence score and a short reason. The UI also shows whether the decision came from deterministic rules or an LLM review.

---

## Architecture

```
┌─────────────────────┐         ┌──────────────────────────────────────┐
│  React UI (Vite)    │  /api   │  Express API (server/)               │
│  src/App.tsx        │ ──────► │  /api/generate  → generator.ts       │
│  src/api/nameApi.ts │         │  /api/verify    → verifier.ts        │
└─────────────────────┘         │                      │               │
                                │         ┌────────────▼────────────┐  │
                                │         │ Deterministic rules     │  │
                                │         │ src/verifier/           │  │
                                │         │ nameVerifier.ts         │  │
                                │         └────────────┬────────────┘  │
                                │                      │ ambiguous?    │
                                │                      ▼               │
                                │         ┌────────────────────────┐   │
                                │         │ Independent LLM        │   │
                                │         │ adjudicator (no gen)   │   │
                                │         └────────────────────────┘   │
                                └──────────────────────────────────────┘
```

### Project layout

```
src/
  App.tsx                 # UI: prompt → target → candidate → result
  api/nameApi.ts          # Thin fetch wrappers for /api/generate and /api/verify
  verifier/nameVerifier.ts # Shared deterministic matching rules

server/
  index.ts                # Express app, request validation, error handling
  llm.ts                  # OpenAI JSON-schema completer (shared transport)
  generator.ts            # Target-name generation (stateless per request)
  verifier.ts             # Hybrid verifier: rules first, LLM only if needed
```

### Generator

`server/generator.ts` makes a **fresh, schema-constrained** OpenAI request for each prompt.

- Input: the user’s generation prompt only
- Output: a single Latin-script human name (`{ name }`)
- No conversation history is kept between requests
- Cultural / spelling instructions are honored when possible, but output is always A–Z Latin letters

### Verifier (hybrid)

Verification is a two-stage pipeline. The important design rule: **the verifier never imports or calls the generator**, and never receives the generation prompt.

**Stage 1 — Deterministic rules** (`src/verifier/nameVerifier.ts`)

Decides immediately when possible:

- Identical after normalizing case, spacing, diacritics, and punctuation → **match**
- Same tokens in a different order (e.g. first/last swapped) → **no match**
- Only a minor adjacent-letter transposition → **match**
- Missing target or empty candidate → clear error result

**Stage 2 — LLM adjudication** (`server/verifier.ts`)

Only runs when Stage 1 is inconclusive. The LLM receives:

- `targetName`
- `candidateName`
- compact deterministic evidence (normalized forms, similarity, token counts)

It does **not** receive the generation prompt, generator system instructions, or any shared session state. Temperature is `0` so judgments stay stable.

### Isolation guarantees

| Boundary | What is shared | What is not shared |
| --- | --- | --- |
| UI → verifier | Latest target string + candidate | Generation prompt, history |
| Generator ↔ verifier | Nothing directly | Code, prompts, OpenAI messages |
| LLM calls | Separate system prompts per role | No shared conversation |

`server/architecture.test.ts` asserts that `verifier.ts` does not import or invoke the generator.

### API surface

| Method | Path | Body | Success response |
| --- | --- | --- | --- |
| `GET` | `/api/health` | — | `{ ok, openaiConfigured }` |
| `POST` | `/api/generate` | `{ prompt }` | `{ name }` |
| `POST` | `/api/verify` | `{ targetName, candidateName }` | `{ match, confidence, reason, source? }` |

Validation errors return `400`. A missing API key returns `503` with `OPENAI_NOT_CONFIGURED`. Upstream model failures return `502`.

---

## Troubleshooting

**UI loads but generate/verify fails with “OPENAI_API_KEY is not configured”**  
Make sure `.env` exists in the project root (not only `.env.example`) and that you restarted `npm run dev` after editing it.

**`/api` requests fail / connection refused**  
Confirm both processes started under `npm run dev`. The API should log: `Namecheck API listening on http://127.0.0.1:8787`.

**Model / schema errors**  
Set `OPENAI_MODEL` to a model that supports strict JSON-schema structured outputs.
