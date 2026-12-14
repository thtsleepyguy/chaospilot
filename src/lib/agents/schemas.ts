import { z } from 'zod';

export const AgentIdSchema = z.enum(['scout', 'chaos', 'critic', 'synthesizer']);
export type AgentId = z.infer<typeof AgentIdSchema>;

export const SeveritySchema = z.enum(['P0', 'P1', 'P2', 'P3']);
export type Severity = z.infer<typeof SeveritySchema>;

export const ScoutReportSchema = z.object({
  url: z.string().url(),
  finalUrl: z.string(),
  status: z.number(),
  latencyMs: z.number(),
  title: z.string(),
  interactiveCount: z.number(),
  formCount: z.number(),
  imageCount: z.number(),
  missingAltCount: z.number(),
  missingSecurityHeaders: z.array(z.string()),
  sampleLinks: z.array(z.string()),
  hasViewportMeta: z.boolean(),
});
export type ScoutReport = z.infer<typeof ScoutReportSchema>;

export const ChaosProbeSchema = z.object({
  id: z.string(),
  name: z.string(),
  category: z.enum(['resilience', 'accessibility', 'security', 'performance', 'ux']),
  passed: z.boolean(),
  evidence: z.string(),
  latencyMs: z.number(),
});
export type ChaosProbe = z.infer<typeof ChaosProbeSchema>;

export const TriageFindingSchema = z.object({
  id: z.string(),
  title: z.string(),
  severity: SeveritySchema,
  category: z.enum(['resilience', 'accessibility', 'security', 'performance', 'ux']),
  rootCause: z.string(),
  evidence: z.string(),
  recommendation: z.string(),
});
export type TriageFinding = z.infer<typeof TriageFindingSchema>;

export const TraceEventSchema = z.object({
  id: z.string(),
  timestamp: z.string(),
  agent: AgentIdSchema,
  phase: z.enum(['started', 'tool_call', 'retry', 'completed', 'error']),
  message: z.string(),
  latencyMs: z.number().optional(),
  metadata: z.record(z.unknown()).optional(),
});
export type TraceEvent = z.infer<typeof TraceEventSchema>;

export const CrawledRouteSchema = z.object({
  path: z.string(),
  status: z.number(),
  latencyMs: z.number(),
});
export type CrawledRoute = z.infer<typeof CrawledRouteSchema>;

export const SwarmRunResultSchema = z.object({
  runId: z.string(),
  targetUrl: z.string(),
  startedAt: z.string(),
  completedAt: z.string(),
  durationMs: z.number(),
  llmEnhanced: z.boolean(),
  scout: ScoutReportSchema,
  crawledRoutes: z.array(CrawledRouteSchema),
  probes: z.array(ChaosProbeSchema),
  findings: z.array(TriageFindingSchema),
  playwrightSpec: z.string(),
  traces: z.array(TraceEventSchema),
  healthScore: z.number().min(0).max(100),
});
export type SwarmRunResult = z.infer<typeof SwarmRunResultSchema>;
