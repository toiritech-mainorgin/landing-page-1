// /api/admin/packages — GET: সব প্যাকেজ • POST: নতুন প্যাকেজ (অ্যাডমিন)
import { json, err, readJson } from '../../lib/http';
import { requireAdmin } from '../../lib/admin';
import { pubPackage, type PackageRow } from '../packages';
import type { Env } from '../../lib/types';

export interface PackageInput {
  name?: unknown;
  contents?: unknown;
  kg?: unknown;
  price?: unknown;
  oldPrice?: unknown;
  badge?: unknown;
  description?: unknown;
  image?: unknown;
  items?: unknown;
  active?: unknown;
  order?: unknown;
}

export function parsePackageInput(body: PackageInput, existing?: PackageRow) {
  const name = String(body.name ?? existing?.name ?? '').trim();
  if (name.length < 2) return { error: 'Please enter the package name (at least 2 characters).' };
  const price = Math.floor(Number(body.price ?? existing?.price ?? 0));
  if (!price || price < 1) return { error: 'Please enter a valid price.' };
  const oldRaw = body.oldPrice === undefined ? existing?.old_price ?? null : body.oldPrice;
  const oldPrice = oldRaw === null || oldRaw === '' ? null : Math.floor(Number(oldRaw)) || null;
  let items = existing?.items ?? '[]';
  if (Array.isArray(body.items)) {
    items = JSON.stringify(
      body.items
        .map((x) => {
          const o = (x ?? {}) as { id?: unknown; kg?: unknown };
          return { id: String(o.id ?? '').slice(0, 60), kg: Math.max(0, Number(o.kg) || 0) };
        })
        .filter((x) => x.id)
        .slice(0, 12)
    );
  }
  return {
    values: {
      name,
      contents: String(body.contents ?? existing?.contents ?? '').slice(0, 200),
      kg: Math.max(0, Number(body.kg ?? existing?.kg ?? 0)),
      price,
      old_price: oldPrice,
      badge: String(body.badge ?? existing?.badge ?? '').slice(0, 60),
      description: String(body.description ?? existing?.description ?? '').slice(0, 1000),
      image: String(body.image ?? existing?.image ?? '').slice(0, 300),
      items,
      active: body.active === undefined ? existing?.active ?? 1 : body.active ? 1 : 0,
      sort_order: Math.floor(Number(body.order ?? existing?.sort_order ?? 0)),
    },
  };
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ('response' in auth) return auth.response;
  const res = await env.DB.prepare('SELECT * FROM packages ORDER BY sort_order ASC, created_at ASC').all<PackageRow>();
  return json({ ok: true, packages: (res.results ?? []).map(pubPackage) });
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ('response' in auth) return auth.response;
  const body = await readJson<PackageInput & { id?: unknown }>(request);
  if (!body) return err(400, 'bad_json', 'Invalid request data.');
  const parsed = parsePackageInput(body);
  if (!parsed.values) return err(400, 'invalid_package', parsed.error || 'Invalid data.');
  const v = parsed.values;
  let id = String(body.id ?? '').trim().toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
  if (!id) id = 'pkg-' + Date.now().toString(36);
  const dup = await env.DB.prepare('SELECT id FROM packages WHERE id = ?').bind(id).first();
  if (dup) return err(409, 'duplicate', 'A package with this ID already exists — use another ID.');
  await env.DB.prepare(
    'INSERT INTO packages (id, name, contents, kg, price, old_price, badge, description, image, items, active, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  )
    .bind(id, v.name, v.contents, v.kg, v.price, v.old_price, v.badge, v.description, v.image, v.items, v.active, v.sort_order)
    .run();
  const row = await env.DB.prepare('SELECT * FROM packages WHERE id = ?').bind(id).first<PackageRow>();
  return json({ ok: true, package: row ? pubPackage(row) : null });
};
