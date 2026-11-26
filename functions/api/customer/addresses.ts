// /api/customer/addresses — সেভ করা ডেলিভারি ঠিকানা (একাধিক), ডিফল্ট সেট, মুছে ফেলা
import { json, err, readJson, normalizePhone, isValidBdPhone } from '../../lib/http';
import { requireCustomer } from '../../lib/customer';
import type { Env } from '../../lib/types';

interface AddrRow {
  id: number; label: string; name: string; phone: string; address: string;
  district: string; thana: string; is_default: number; created_at: string;
}

function pub(a: AddrRow) {
  return {
    id: a.id, label: a.label, name: a.name, phone: a.phone, address: a.address,
    district: a.district, thana: a.thana, isDefault: a.is_default === 1, createdAt: a.created_at,
  };
}

async function list(env: Env, customerId: number) {
  const res = await env.DB.prepare(
    'SELECT * FROM customer_addresses WHERE customer_id = ? ORDER BY is_default DESC, id DESC'
  ).bind(customerId).all<AddrRow>();
  return (res.results ?? []).map(pub);
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireCustomer(env, request);
  if ('response' in auth) return auth.response;
  return json({ ok: true, addresses: await list(env, auth.customer.id) });
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireCustomer(env, request);
  if ('response' in auth) return auth.response;
  const cid = auth.customer.id;
  const body = await readJson<{ op?: unknown; id?: unknown; label?: unknown; name?: unknown; phone?: unknown; address?: unknown; district?: unknown; thana?: unknown; isDefault?: unknown }>(request);
  const op = String(body?.op ?? 'upsert');

  if (op === 'delete' || op === 'default') {
    const id = Number(body?.id ?? 0);
    const own = await env.DB.prepare('SELECT id FROM customer_addresses WHERE id = ? AND customer_id = ?').bind(id, cid).first<{ id: number }>();
    if (!own) return err(404, 'not_found', 'Address not found.');
    if (op === 'delete') {
      await env.DB.prepare('DELETE FROM customer_addresses WHERE id = ?').bind(id).run();
    } else {
      await env.DB.batch([
        env.DB.prepare('UPDATE customer_addresses SET is_default = 0 WHERE customer_id = ?').bind(cid),
        env.DB.prepare('UPDATE customer_addresses SET is_default = 1 WHERE id = ?').bind(id),
      ]);
    }
    return json({ ok: true, addresses: await list(env, cid) });
  }

  const label = String(body?.label ?? 'Home').trim().slice(0, 30) || 'Home';
  const name = String(body?.name ?? '').trim();
  const phone = normalizePhone(body?.phone);
  const address = String(body?.address ?? '').trim();
  const district = String(body?.district ?? '').trim();
  const thana = String(body?.thana ?? '').trim();
  const isDefault = body?.isDefault ? 1 : 0;
  const id = Number(body?.id ?? 0);
  if (name.length < 3) return err(400, 'invalid_name', 'Please enter the full name for this address.');
  if (!isValidBdPhone(phone)) return err(400, 'invalid_phone', 'Please enter a valid mobile number (01XXXXXXXXX).');
  if (address.length < 8) return err(400, 'invalid_address', 'Please enter the full address.');
  if (!district) return err(400, 'invalid_district', 'Please select a district.');
  if (!thana) return err(400, 'invalid_thana', 'Please select a thana.');

  if (id > 0) {
    const own = await env.DB.prepare('SELECT id FROM customer_addresses WHERE id = ? AND customer_id = ?').bind(id, cid).first<{ id: number }>();
    if (!own) return err(404, 'not_found', 'Address not found.');
    if (isDefault) await env.DB.prepare('UPDATE customer_addresses SET is_default = 0 WHERE customer_id = ?').bind(cid).run();
    await env.DB.prepare('UPDATE customer_addresses SET label = ?, name = ?, phone = ?, address = ?, district = ?, thana = ?, is_default = ? WHERE id = ?')
      .bind(label, name, phone, address, district, thana, isDefault, id).run();
  } else {
    const count = await env.DB.prepare('SELECT COUNT(*) AS n FROM customer_addresses WHERE customer_id = ?').bind(cid).first<{ n: number }>();
    const makeDefault = isDefault || (count?.n ?? 0) === 0 ? 1 : 0;
    if (makeDefault) await env.DB.prepare('UPDATE customer_addresses SET is_default = 0 WHERE customer_id = ?').bind(cid).run();
    await env.DB.prepare('INSERT INTO customer_addresses (customer_id, label, name, phone, address, district, thana, is_default) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(cid, label, name, phone, address, district, thana, makeDefault).run();
  }
  return json({ ok: true, addresses: await list(env, cid) });
};
