import { createDefaultDeps, handleGenerate } from '../server/generate.js';

const deps = createDefaultDeps();

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== 'POST') {
      return Response.json({ error: 'Use POST.' }, { status: 405, headers: { Allow: 'POST' } });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return Response.json({ error: 'Invalid request.' }, { status: 400 });
    }

    // Both headers are set by Vercel's edge, not by the visitor.
    const ip =
      request.headers.get('x-real-ip') ||
      request.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
      'unknown';

    const result = await handleGenerate(body, ip, deps);
    return Response.json(result.body, { status: result.status });
  },
};
