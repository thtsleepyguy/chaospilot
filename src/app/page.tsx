'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { CheckCircle2, Copy, Download, Terminal } from 'lucide-react';
import { SwarmCanvas3D } from '@/components/SwarmCanvas3D';
import type { AgentId, SwarmRunResult, TraceEvent } from '@/lib/agents/schemas';

const AGENTS: { id: AgentId; label: string; tasks: string[] }[] = [
  { id: 'scout', label: 'SCOUT', tasks: ['DOM Reconnaissance', 'Header Fingerprinting', 'Route Discovery', 'Viewport Inspection'] },
  { id: 'chaos', label: 'CHAOS', tasks: ['404 Boundary Probe', 'Concurrent Burst Test', 'Security Header Audit', 'Accessibility Checks'] },
  { id: 'critic', label: 'CRITIC', tasks: ['Root-Cause Triage', 'Severity Scoring', 'Circuit Breaker Guard', 'Gemini Enrichment'] },
  { id: 'synthesizer', label: 'SYNTH', tasks: ['Playwright Spec Gen', 'Assertion Mapping', 'Trace JSON Export', 'Regression Handoff'] },
];

const PRESETS = ['https://wajdan.is-a.dev', 'https://example.com', 'https://news.ycombinator.com'];
const EASE = [0.22, 1, 0.36, 1] as const;

export default function ChaosPilotPage() {
  const [url, setUrl] = useState('https://wajdan.is-a.dev');
  const [running, setRunning] = useState(false);
  const [activeAgent, setActiveAgent] = useState<AgentId | null>(null);
  const [traces, setTraces] = useState<TraceEvent[]>([]);
  const [result, setResult] = useState<SwarmRunResult | null>(null);
  const [history, setHistory] = useState<SwarmRunResult[]>([]);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('chaospilot_history_v1');
      if (saved) setHistory(JSON.parse(saved) as SwarmRunResult[]);
    } catch {}
  }, []);

  async function launchSwarm(targetUrl: string) {
    setRunning(true);
    setError('');
    setResult(null);
    setTraces([]);
    setActiveAgent('scout');

    try {
      const res = await fetch('/api/swarm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: targetUrl }),
      });
      if (!res.ok || !res.body) throw new Error(`Swarm API returned HTTP ${res.status}`);

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const frames = buffer.split('\n\n');
        buffer = frames.pop() ?? '';

        for (const frame of frames) {
          const eventMatch = frame.match(/^event:\s*(.+)$/m);
          const dataMatch = frame.match(/^data:\s*(.+)$/m);
          if (!eventMatch || !dataMatch) continue;
          const eventName = eventMatch[1].trim();
          const payload = JSON.parse(dataMatch[1]);

          if (eventName === 'trace') {
            const ev = payload as TraceEvent;
            setActiveAgent(ev.agent);
            setTraces((prev) => [...prev, ev]);
          } else if (eventName === 'result') {
            const finalRun = payload as SwarmRunResult;
            setResult(finalRun);
            setActiveAgent(null);
            setHistory((prev) => {
              const next = [finalRun, ...prev.filter((r) => r.runId !== finalRun.runId)].slice(0, 8);
              try { localStorage.setItem('chaospilot_history_v1', JSON.stringify(next)); } catch {}
              return next;
            });
          } else if (eventName === 'error') {
            setError(payload.message || 'Swarm execution failed');
            setActiveAgent(null);
          }
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach ChaosPilot swarm');
      setActiveAgent(null);
    } finally {
      setRunning(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!url.trim() || running) return;
    void launchSwarm(url);
  }

  function copySpec() {
    if (!result) return;
    void navigator.clipboard.writeText(result.playwrightSpec);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  function downloadTrace() {
    if (!result) return;
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${result.runId}-trace.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#050506] text-[#f4f4f5] flex flex-col">
        {/* Minimal Monochrome Top Bar */}
        <header className="px-6 sm:px-12 py-6 flex items-center justify-between text-[11px] font-mono tracking-[0.16em] uppercase text-white/45">
          <span className="text-white/90 font-semibold">CHAOSPILOT</span>
          <div className="flex items-center gap-5">
            {AGENTS.map((a) => (
              <span
                key={a.id}
                className={`hidden sm:inline transition-colors duration-300 ${
                  activeAgent === a.id ? 'text-white' : 'text-white/30'
                }`}
              >
                {a.label}
              </span>
            ))}
            <span className="text-white/70">{running ? 'RUNNING' : 'STANDBY'}</span>
          </div>
        </header>

        {/* Full-bleed Monochrome 3D Point-Cloud Stage */}
        <section className="relative w-full overflow-hidden">
          <SwarmCanvas3D activeAgent={activeAgent} running={running} />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#050506] to-transparent"
          />
        </section>

        {/* Reference-matched Editorial Statement + Stark White CTA */}
        <main className="max-w-5xl w-full mx-auto px-6 sm:px-10 pb-16 space-y-16 flex-1">
          <motion.section
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: EASE }}
            className="grid grid-cols-1 md:grid-cols-12 gap-8 items-end -mt-6 relative z-10"
          >
            <div className="md:col-span-7">
              <h1 className="text-3xl sm:text-5xl font-normal tracking-[-0.03em] leading-[1.12] text-[#66666b]">
                Give your <span className="text-white">live apps</span>
                <br />
                the autonomous QA
                <br />
                they need
              </h1>
            </div>

            <div className="md:col-span-5 space-y-3">
              <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://your-site.com"
                  aria-label="Target URL"
                  className="flex-1 bg-transparent border-b border-white/25 focus:border-white px-1 py-2.5 text-sm font-mono text-white placeholder:text-white/30 focus:outline-none transition-colors"
                />
                <motion.button
                  type="submit"
                  disabled={running}
                  whileTap={{ scale: 0.97 }}
                  className="bg-white hover:bg-white/90 disabled:opacity-40 text-[#050506] px-6 py-2.5 text-xs font-medium tracking-wide cursor-pointer transition-colors whitespace-nowrap"
                >
                  {running ? 'Running swarm…' : 'Launch swarm'}
                </motion.button>
              </form>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono text-white/35">
                {PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    disabled={running}
                    onClick={() => {
                      setUrl(preset);
                      void launchSwarm(preset);
                    }}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    {preset.replace('https://', '')}
                  </button>
                ))}
              </div>
            </div>
          </motion.section>

          <AnimatePresence>
            {error && (
              <motion.div
                role="alert"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="border-t border-b border-white/20 py-3 text-xs font-mono text-white/80"
              >
                ERROR — {error}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Live Monochrome Trace & Output */}
          {(traces.length > 0 || result) && (
            <motion.section
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: EASE }}
              className="border-t border-white/[0.1] pt-10 grid grid-cols-1 lg:grid-cols-12 gap-10"
            >
              {/* Trace Log */}
              <div className="lg:col-span-5 space-y-4">
                <div className="flex items-center justify-between text-[10px] font-mono tracking-[0.16em] uppercase text-white/45">
                  <span className="flex items-center gap-2">
                    <Terminal size={12} /> EXECUTION TRACE
                  </span>
                  {result && (
                    <button
                      type="button"
                      onClick={downloadTrace}
                      className="hover:text-white flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Download size={11} /> JSON
                    </button>
                  )}
                </div>

                <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1 font-mono text-[11px]">
                  <AnimatePresence initial={false}>
                    {traces.map((t) => (
                      <motion.div
                        key={t.id}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3, ease: EASE }}
                        className="border-l border-white/25 pl-3 py-1"
                      >
                        <div className="flex items-center justify-between text-[10px] text-white/40 uppercase">
                          <span className="text-white/80">{t.agent} · {t.phase}</span>
                          {t.latencyMs != null && <span>{t.latencyMs}ms</span>}
                        </div>
                        <p className="text-white/65 mt-0.5 leading-relaxed">{t.message}</p>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              </div>

              {/* Findings & Playwright Suite */}
              <div className="lg:col-span-7 space-y-10">
                {result && (
                  <>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 border-b border-white/[0.08] pb-8">
                      <div>
                        <div className="text-[10px] font-mono tracking-[0.14em] uppercase text-white/40">Health</div>
                        <div className="text-2xl font-light tracking-tight text-white mt-1">{result.healthScore}/100</div>
                      </div>
                      <div>
                        <div className="text-[10px] font-mono tracking-[0.14em] uppercase text-white/40">Findings</div>
                        <div className="text-2xl font-light tracking-tight text-white mt-1">{result.findings.length}</div>
                      </div>
                      <div>
                        <div className="text-[10px] font-mono tracking-[0.14em] uppercase text-white/40">Origin</div>
                        <div className="text-2xl font-light tracking-tight text-white mt-1">{result.scout.latencyMs}ms</div>
                      </div>
                      <div>
                        <div className="text-[10px] font-mono tracking-[0.14em] uppercase text-white/40">Swarm</div>
                        <div className="text-2xl font-light tracking-tight text-white mt-1">{(result.durationMs / 1000).toFixed(2)}s</div>
                      </div>
                    </div>

                    {result.crawledRoutes.length > 0 && (
                      <div className="space-y-2.5">
                        <h2 className="text-[10px] font-mono tracking-[0.16em] uppercase text-white/45">
                          Deep-Crawled Internal Routes
                        </h2>
                        <div className="flex flex-wrap gap-2 font-mono text-[11px]">
                          {result.crawledRoutes.map((r) => (
                            <span key={r.path} className="px-2.5 py-1 border border-white/[0.12] text-white/80">
                              {r.path} · HTTP {r.status || 'ERR'} · {r.latencyMs}ms
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="space-y-4">
                      <h2 className="text-[10px] font-mono tracking-[0.16em] uppercase text-white/45">
                        Triaged Findings
                      </h2>
                      {result.findings.length === 0 ? (
                        <p className="text-sm text-white/80 flex items-center gap-2">
                          <CheckCircle2 size={15} /> All resilience and security probes passed cleanly.
                        </p>
                      ) : (
                        <div className="divide-y divide-white/[0.08] border-t border-b border-white/[0.08]">
                          {result.findings.map((f) => (
                            <div key={f.id} className="py-4 space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-sm text-white font-medium">{f.title}</span>
                                <span className="font-mono text-[10px] px-2 py-0.5 bg-white text-[#050506] font-semibold">
                                  {f.severity}
                                </span>
                              </div>
                              <p className="text-xs text-white/60 leading-relaxed">{f.rootCause}</p>
                              <p className="text-[11px] font-mono text-white/40">{f.evidence}</p>
                              <p className="text-xs text-white/85 pt-0.5">Fix: {f.recommendation}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h2 className="text-[10px] font-mono tracking-[0.16em] uppercase text-white/45">
                          Playwright Regression Suite
                        </h2>
                        <button
                          type="button"
                          onClick={copySpec}
                          className="text-[11px] font-mono text-white/70 hover:text-white flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <Copy size={11} /> {copied ? 'Copied' : 'Copy spec'}
                        </button>
                      </div>
                      <pre className="p-4 bg-[#0a0a0c] border border-white/[0.08] text-[11px] font-mono text-white/75 overflow-x-auto leading-relaxed">
                        {result.playwrightSpec}
                      </pre>
                    </div>
                  </>
                )}
              </div>
            </motion.section>
          )}

          {/* Recent Runs History Strip */}
          {history.length > 0 && (
            <section className="border-t border-white/[0.08] pt-8 space-y-3">
              <div className="text-[10px] font-mono tracking-[0.16em] uppercase text-white/40">
                Recent Runs (Click to Inspect)
              </div>
              <div className="flex flex-wrap gap-2">
                {history.map((run) => (
                  <button
                    key={run.runId}
                    type="button"
                    onClick={() => {
                      setResult(run);
                      setTraces(run.traces);
                      setUrl(run.targetUrl);
                    }}
                    className={`px-3 py-1.5 border font-mono text-[11px] cursor-pointer transition-colors ${
                      result?.runId === run.runId
                        ? 'border-white text-white bg-white/[0.06]'
                        : 'border-white/[0.12] text-white/55 hover:text-white'
                    }`}
                  >
                    {run.targetUrl.replace(/^https?:\/\//, '').replace(/\/$/, '')} · {run.healthScore}/100
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Reference-matched 4-Column Minimal System Directory */}
          <section className="pt-8 grid grid-cols-2 sm:grid-cols-4 gap-8 text-xs">
            {AGENTS.map((a) => (
              <div key={a.id} className="space-y-3">
                <div className="text-[10px] font-mono tracking-[0.16em] uppercase text-white/35">
                  {a.label}
                </div>
                <ul className="space-y-2 text-white/70">
                  {a.tasks.map((task) => (
                    <li key={task}>{task}</li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        </main>

        {/* Minimal Footer */}
        <footer className="max-w-5xl w-full mx-auto px-6 sm:px-10 py-8 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-4 text-[10px] font-mono tracking-[0.14em] uppercase text-white/35">
          <span>© 2026 CHAOSPILOT · WAJDAN ALI</span>
          <span>ZYRELYX GLOBAL AI HACKATHON</span>
        </footer>
      </div>
    </MotionConfig>
  );
}
