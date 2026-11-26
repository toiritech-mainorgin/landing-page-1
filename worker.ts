// ডেলিভারি বিল্ড — Worker এন্ট্রি
// Pages Functions-স্টাইলের রাউটগুলো (functions/) এখানে dispatch হয়; স্ট্যাটিক
// ফাইল ASSETS বাইন্ডিং থেকে যায়। প্রথম-রান স্কিমা বুটস্ট্র্যাপ + লাইসেন্স গেট
// সব রিকোয়েস্টের আগে চলে — সেটআপ শেষ না হলে স্টোরফ্রন্ট/অ্যাডমিন /setup-তে আটকে থাকে।
import { onRequest as pagesMiddleware } from './functions/_middleware';
import { routes } from './worker-routes';
import { ensureSchema, gateState } from './functions/lib/bootstrap';

interface WorkerEnv {
  DB: D1Database;
  ASSETS: { fetch: (req: Request) => Promise<Response> };
  [key: string]: unknown;
}

type Ctx = {
  request: Request;
  env: WorkerEnv;
  params: Record<string, string>;
  data: Record<string, unknown>;
  waitUntil: (p: Promise<unknown>) => void;
  passThroughOnException: () => void;
  next: () => Promise<Response>;
};

type Handler = (ctx: Ctx) => Promise<Response> | Response;
type RouteModule = Record<string, Handler | undefined>;

function handlerFor(mod: RouteModule, method: string): Handler | undefined {
  const cap = method.charAt(0) + method.slice(1).toLowerCase();
  return mod['onRequest' + cap] || mod.onRequest || (method === 'HEAD' ? mod.onRequestGet : undefined);
}

function matchRoute(pathname: string): { mod: RouteModule; params: Record<string, string> } | null {
  for (const r of routes) {
    const m = r.regex.exec(pathname);
    if (m) {
      const params: Record<string, string> = {};
      r.keys.forEach((k, i) => {
        params[k] = decodeURIComponent(m[i + 1] || '');
      });
      return { mod: r.mod as RouteModule, params };
    }
  }
  return null;
}

const GATE_EXEMPT = (path: string) =>
  path === '/setup' ||
  path === '/api/setup' ||
  path === '/favicon.ico' ||
  path.startsWith('/_astro/') ||
  path.startsWith('/fonts/') ||
  path.startsWith('/img/');

export default {
  async fetch(request: Request, env: WorkerEnv, exec: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname.length > 1 ? url.pathname.replace(/\/$/, '') : url.pathname;

    // ── প্রথম-রান স্কিমা + লাইসেন্স গেট ──
    try {
      await ensureSchema(env as never);
      const gate = await gateState(env as never, url.hostname);
      if (!gate.hasAdmin) {
        if (!GATE_EXEMPT(path)) {
          if (path.startsWith('/api/')) {
            return new Response(JSON.stringify({ ok: false, error: 'setup_required', message: 'Setup is not complete yet.' }), {
              status: 403,
              headers: { 'content-type': 'application/json' },
            });
          }
          return Response.redirect(url.origin + '/setup', 302);
        }
      } else if (!gate.licensed) {
        // অ্যাডমিন আছে কিন্তু এই ডোমেইনে লাইসেন্স চালু নয় (যেমন ডোমেইন বদলের পর):
        // অ্যাডমিন ও সেটআপ (পুনঃঅ্যাক্টিভেশন) খোলা, স্টোরফ্রন্ট লক।
        const open =
          GATE_EXEMPT(path) || path === '/admin' || path.startsWith('/admin/') || path.startsWith('/api/');
        if (!open) return Response.redirect(url.origin + '/setup', 302);
      }
    } catch {
      // স্কিমা/DB যাচাই ব্যর্থ — ডেলিভারি বিল্ডে গেট fail-closed
      if (path.startsWith('/api/')) {
        return new Response(JSON.stringify({ ok: false, error: 'db_unavailable', message: 'Database is not available yet — please try again in a moment.' }), {
          status: 503,
          headers: { 'content-type': 'application/json' },
        });
      }
      if (!GATE_EXEMPT(path)) {
        return new Response('<!DOCTYPE html><html><head><meta charset="utf-8"><title>Setting up…</title></head><body style="font-family:sans-serif;text-align:center;padding:60px 20px"><h1>Setting up your site…</h1><p>Please refresh in a few seconds. If this keeps showing, check that the D1 database is bound to this deployment.</p></body></html>', {
          status: 503,
          headers: { 'content-type': 'text/html; charset=utf-8' },
        });
      }
    }

    const baseCtx = {
      request,
      env,
      data: {},
      waitUntil: (p: Promise<unknown>) => exec.waitUntil(p),
      passThroughOnException: () => {},
    };

    const dispatch = async (): Promise<Response> => {
      const hit = matchRoute(path);
      if (hit) {
        const handler = handlerFor(hit.mod, request.method.toUpperCase());
        if (handler) {
          return handler({
            ...baseCtx,
            params: hit.params,
            next: () => env.ASSETS.fetch(request),
          });
        }
        if (path.startsWith('/api/')) {
          return new Response(JSON.stringify({ ok: false, error: 'method_not_allowed' }), {
            status: 405,
            headers: { 'content-type': 'application/json' },
          });
        }
      }
      return env.ASSETS.fetch(request);
    };

    // Pages-স্টাইল মিডলওয়্যার (SEO/ট্র্যাকিং ইনজেকশন) বাইরের স্তরে
    const mwCtx: Ctx = { ...baseCtx, params: {}, next: dispatch };
    return pagesMiddleware(mwCtx as never);
  },
};
