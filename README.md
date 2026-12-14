# ChaosPilot — Autonomous Web QA & Chaos-Testing Swarm

Built for the **Zyrelyx Global AI Hackathon** by **Wajdan Ali** ([wajdan.is-a.dev](https://wajdan.is-a.dev)).

## Architecture

ChaosPilot orchestrates **4 specialized autonomous agents** over a streaming Server-Sent Events (SSE) pipeline with strict Zod schema validation and production resilience guardrails:

1. **Scout Agent** (`src/lib/agents/orchestrator.ts`) — Performs live HTTP/DOM/header reconnaissance on any target URL with retry + timeout guardrails.
2. **Chaos Agent** — Runs parallel fault-injection probes (404 boundary handling, 3x concurrent burst stability, HTTP security header posture, accessibility & viewport checks).
3. **Critic Agent** — Triages telemetry into severity-ranked findings (`P0`–`P3`) with optional **Gemini 2.5 Flash** root-cause enrichment protected by a `CircuitBreaker` (`src/lib/agents/guardrails.ts`).
4. **Synthesizer Agent** — Generates a runnable **Playwright `.spec.ts` regression test suite** tailored to the target URL.

## Mission Control UI

- **3D WebGL Swarm Topology** (`src/components/SwarmCanvas3D.tsx`) — Instanced particle flow (single draw call), DPR capped at 2, pauses when tab is hidden, full GPU resource disposal.
- **Live Trace Stream & JSON Exporter** — Inspect every agent transition, tool call, retry, and latency in real time.

## Run Locally

```bash
npm install
npm run dev
```

Optional: set `GEMINI_API_KEY` in `.env.local` to enable Gemini 2.5 Flash root-cause enrichment (deterministic triage runs automatically as a fallback if unset or rate-limited).
