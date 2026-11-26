// /api/admin/packages/:id — PUT: আপডেট • DELETE: মুছে ফেলা (অ্যাডমিন)
import { json, err, readJson } from '../../../lib/http';
import { requireAdmin } from '../../../lib/admin';
import { pubPackage, type PackageRow } from '../../packages';
import { parsePackageInput, type PackageInput } from '../packages';
import type { Env } from '../../../lib/types';

export const onRequestPut: PagesFunction<Env> = async ({ request, env, params }) => {
  const auth = await requireAdmin(env, request);
  if ('response' in auth) return auth.response;
  const id = String(params.id);
  const existing = await env.DB.prepare('SELECT * FROM packages WHERE id = ?').bind(id).first<PackageRow>();
  if (!existing) return err(404, 'not_found', 'Package not found.');
  const body = await readJson<PackageInput>(request);
  if (!body) return err(400, 'bad_json', 'Invalid request data.');
  const parsed = parsePackageInput(body, existing);
  if (!parsed.values) return err(400, 'invalid_package', parsed.error || 'Invalid data.');
  const v = parsed.values;
  await env.DB.prepare(
    'UPDATE packages SET name = ?, contents = ?, kg = ?, price = ?, old_price = ?, badge = ?, description = ?, image = ?, items = ?, active = ?, sort_order = ? WHERE id = ?'
  )
    .bind(v.name, v.contents, v.kg, v.price, v.old_price, v.badge, v.description, v.image, v.items, v.active, v.sort_order, id)
    .run();
  const row = await env.DB.prepare('SELECT * FROM packages WHERE id = ?').bind(id).first<PackageRow>();
  return json({ ok: true, package: row ? pubPackage(row) : null });
};

export const onRequestDelete: PagesFunction<Env> = async ({ request, env, params }) => {
  const auth = await requireAdmin(env, request);
  if ('response' in auth) return auth.response;
  const id = String(params.id);
  const existing = await env.DB.prepare('SELECT id FROM packages WHERE id = ?').bind(id).first();
  if (!existing) return err(404, 'not_found', 'Package not found.');
  await env.DB.prepare('DELETE FROM packages WHERE id = ?').bind(id).run();
  return json({ ok: true });
};
