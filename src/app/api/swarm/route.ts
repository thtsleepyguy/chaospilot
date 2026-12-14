import { NextRequest } from 'next/server';
import { runChaosSwarm } from '@/lib/agents/orchestrator';

export const runtime = 'nodejs';
export const maxDuration = 30;

export async function POST(req: NextRequest) {
  let url = '';
  try {
    const body = (await req.json()) as { url?: string };
    url = body.url ?? '';
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON body' }), { status: 400 });
  }

  if (!url.trim()) {
    return new Response(JSON.stringify({ error: 'Target URL is required' }), { status: 400 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (type: string, data: unknown) => {
        controller.enqueue(encoder.encode(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`));
      };
      try {
        const result = await runChaosSwarm(url, (trace) => send('trace', trace));
        send('result', result);
      } catch (err) {
        send('error', { message: err instanceof Error ? err.message : 'Swarm execution failed' });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
