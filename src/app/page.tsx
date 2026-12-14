'use client';

import { useState, type FormEvent } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { Activity, AlertTriangle, CheckCircle2, Copy, Download, Play, ShieldAlert, Terminal } from 'lucide-react';
import { SwarmCanvas3D } from '@/components/SwarmCanvas3D';
import type { AgentId, SwarmRunResult, TraceEvent } from '@/lib/agents/schemas';

const AGENT_META: Record<AgentId, { label: string; color: string; role: string }> = {
  scout: { label: 'Scout', color: '#f2bd61', role: 'Surface & headers' },
  chaos: { label: 'Chaos', color: '#e32222', role: 'Fault probes' },
  critic: { label: 'Critic', color: '#8bc8d9', role: 'Root-cause triage' },
  synthesizer: { label: 'Synth', color: '#9bc98d', role: 'Playwright spec' },
};

const PRESETS = ['https://wajdan.is-a.dev', 'https://example.com', 'https://news.ycombinator.com'];

const SPRING = { type: 'spring' as const, stiffness: 320, damping: 28 };

export default function ChaosPilotPage() {
  const [url, setUrl] = useState('https://wajdan.is-a.dev');
  const [running, setRunning] = useState(false);
  const [activeAgent, setActiveAgent] = useState<AgentId | null>(null);
  const [traces, setTraces] = useState<TraceEvent[]>([]);
  const [result, setResult] = useState<SwarmRunResult | null>(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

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
            setResult(payload as SwarmRunResult);
            setActiveAgent(null);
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
      <div className="min-h-screen bg-[#070709] text-[#f2f0ec] relative overflow-x-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_at_top,rgba(227,34,34,0.11),transparent_65%)]"
        />

        {/* Minimal Apple-grade Header */}
        <header className="sticky top-0 z-20 backdrop-blur-md bg-[#070709]/80 border-b border-white/[0.08] px-6 py-4">
          <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <span className="w-2 h-2 rounded-full bg-[#e32222] shadow-[0_0_10px_#e32222]" />
              <span className="font-semibold tracking-tight text-sm">ChaosPilot</span>
              <span className="text-xs text-white/40 hidden sm:inline">Autonomous QA Swarm</span>
            </div>
            <div className="flex items-center gap-2 font-mono text-[11px] text-white/60">
              <Activity size={13} className={running ? 'text-[#e32222] animate-pulse' : 'text-[#9bc98d]'} />
              <span>{running ? `${activeAgent?.toUpperCase() ?? 'SWARM'} RUNNING` : '4 AGENTS STANDBY'}</span>
            </div>
          </div>
        </header>

        <main className="relative z-10 max-w-6xl mx-auto px-6 py-12 space-y-10">
          {/* Editorial Hero */}
          <motion.section
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={SPRING}
            className="space-y-6"
          >
            <div className="space-y-3 max-w-3xl">
              <h1 className="text-4xl sm:text-6xl font-semibold tracking-[-0.035em] leading-[1.04]">
                Stress-test any live site with four autonomous agents.
              </h1>
              <p className="text-base text-white/55 leading-relaxed max-w-2xl">
                Paste a URL. Scout maps the page, Chaos runs parallel resilience and security probes, Critic isolates root causes, and Synth writes a Playwright regression suite you can run immediately.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3 max-w-3xl">
              <input
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://your-site.com"
                aria-label="Target URL"
                className="flex-1 rounded-xl bg-white/[0.04] border border-white/[0.1] px-4 py-3.5 text-sm font-mono text-[#f2f0ec] placeholder:text-white/30 focus:outline-none focus:border-[#e32222] transition-colors"
              />
              <motion.button
                type="submit"
                disabled={running}
                whileTap={{ scale: 0.97 }}
                transition={SPRING}
                className="rounded-xl px-6 py-3.5 bg-[#e32222] hover:bg-[#c81c1c] disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer shadow-[0_8px_24px_rgba(227,34,34,0.28)] transition-colors"
              >
                <Play size={15} />
                {running ? 'Running Swarm…' : 'Launch Swarm'}
              </motion.button>
            </form>

            <div className="flex flex-wrap items-center gap-2 text-xs text-white/45">
              <span>Try:</span>
              {PRESETS.map((preset) => (
                <motion.button
                  key={preset}
                  type="button"
                  disabled={running}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => {
                    setUrl(preset);
                    void launchSwarm(preset);
                  }}
                  className="rounded-full px-3 py-1 bg-white/[0.04] border border-white/[0.08] hover:border-white/25 text-white/75 font-mono text-[11px] cursor-pointer transition-colors"
                >
                  {preset.replace('https://', '')}
                </motion.button>
              ))}
            </div>

            <AnimatePresence>
              {error && (
                <motion.div
                  role="alert"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="rounded-xl p-3.5 border border-[#e32222]/50 bg-[#e32222]/10 text-xs font-mono text-[#ff9494]"
                >
                  {error}
                </motion.div>
              )}
            </AnimatePresence>
          </motion.section>

          {/* 3D Agent Swarm Topology */}
          <motion.section
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...SPRING, delay: 0.08 }}
            className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
              <span className="font-mono text-[11px] text-white/50 uppercase tracking-wider">
                Live Swarm Topology
              </span>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(AGENT_META) as AgentId[]).map((id) => {
                  const isActive = activeAgent === id;
                  return (
                    <div
                      key={id}
                      className={`relative rounded-full px-3 py-1 font-mono text-[11px] flex items-center gap-1.5 transition-colors ${
                        isActive ? 'text-white' : 'text-white/45'
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="active-agent-pill"
                          transition={SPRING}
                          className="absolute inset-0 rounded-full bg-white/[0.09] border border-white/[0.14]"
                        />
                      )}
                      <span className="relative w-1.5 h-1.5 rounded-full" style={{ background: AGENT_META[id].color }} />
                      <span className="relative">{AGENT_META[id].label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
            <SwarmCanvas3D activeAgent={activeAgent} running={running} />
          </motion.section>

          {/* Live Trace + Findings */}
          {(traces.length > 0 || result) && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Streaming Trace */}
              <section className="lg:col-span-5 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5 flex flex-col">
                <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
                  <span className="font-mono text-xs font-semibold flex items-center gap-2">
                    <Terminal size={14} className="text-[#e32222]" /> Execution Trace
                  </span>
                  {result && (
                    <button
                      type="button"
                      onClick={downloadTrace}
                      className="font-mono text-[11px] text-white/55 hover:text-white flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Download size={12} /> Export JSON
                    </button>
                  )}
                </div>
                <div className="mt-3 space-y-2 max-h-[420px] overflow-y-auto pr-1 font-mono text-[11px]">
                  <AnimatePresence initial={false}>
                    {traces.map((t) => (
                      <motion.div
                        key={t.id}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={SPRING}
                        className="rounded-lg p-2.5 bg-white/[0.03] border-l-2"
                        style={{ borderColor: AGENT_META[t.agent].color }}
                      >
                        <div className="flex items-center justify-between text-[10px] text-white/45">
                          <span style={{ color: AGENT_META[t.agent].color }} className="font-semibold uppercase">
                            {AGENT_META[t.agent].label} · {t.phase}
                          </span>
                          {t.latencyMs != null && <span>{t.latencyMs}ms</span>}
                        </div>
                        <p className="text-white/85 mt-1 leading-relaxed">{t.message}</p>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              </section>

              {/* Results */}
              <section className="lg:col-span-7 space-y-6">
                {result && (
                  <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={SPRING} className="space-y-6">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {[
                        { label: 'Health Score', value: `${result.healthScore}/100`, accent: result.healthScore >= 75 ? '#9bc98d' : '#e32222' },
                        { label: 'Findings', value: String(result.findings.length) },
                        { label: 'Origin Latency', value: `${result.scout.latencyMs}ms` },
                        { label: 'Swarm Time', value: `${(result.durationMs / 1000).toFixed(2)}s` },
                      ].map((stat) => (
                        <div key={stat.label} className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5">
                          <div className="font-mono text-[10px] text-white/45 uppercase">{stat.label}</div>
                          <div className="text-2xl font-semibold tracking-tight mt-1" style={stat.accent ? { color: stat.accent } : undefined}>
                            {stat.value}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5 space-y-3">
                      <h2 className="font-mono text-xs font-semibold uppercase tracking-wider flex items-center gap-2">
                        <ShieldAlert size={14} className="text-[#e32222]" /> Triaged Findings
                      </h2>
                      {result.findings.length === 0 ? (
                        <div className="flex items-center gap-2 text-sm text-[#9bc98d]">
                          <CheckCircle2 size={16} /> All 4 resilience and security probes passed cleanly.
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {result.findings.map((f) => (
                            <div key={f.id} className="rounded-xl p-3.5 bg-white/[0.03] border border-white/[0.06] space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-medium text-sm flex items-center gap-2">
                                  <AlertTriangle size={14} className="text-[#f2bd61]" /> {f.title}
                                </span>
                                <span className="rounded-md px-2 py-0.5 font-mono text-[10px] font-bold bg-[#e32222] text-white">
                                  {f.severity}
                                </span>
                              </div>
                              <p className="text-xs text-white/70">{f.rootCause}</p>
                              <p className="font-mono text-[11px] text-white/45">Evidence: {f.evidence}</p>
                              <p className="text-xs text-[#9bc98d]">Fix: {f.recommendation}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <h2 className="font-mono text-xs font-semibold uppercase tracking-wider">
                          Playwright Regression Suite
                        </h2>
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.95 }}
                          onClick={copySpec}
                          className="rounded-lg px-3 py-1.5 bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] font-mono text-[11px] flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <Copy size={12} /> {copied ? 'Copied' : 'Copy Spec'}
                        </motion.button>
                      </div>
                      <pre className="rounded-xl p-4 bg-[#050507] border border-white/[0.06] text-[11px] font-mono text-white/80 overflow-x-auto leading-relaxed">
                        {result.playwrightSpec}
                      </pre>
                    </div>
                  </motion.div>
                )}
              </section>
            </div>
          )}
        </main>
      </div>
    </MotionConfig>
  );
}
