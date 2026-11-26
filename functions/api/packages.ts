// GET /api/packages — সক্রিয় প্যাকেজ/কম্বোর তালিকা (ল্যান্ডিং পেজ)
import { json } from '../lib/http';
import { safeJson } from '../lib/settings';
import type { Env } from '../lib/types';

export interface PackageRow {
  id: string;
  name: string;
  contents: string;
  kg: number;
  price: number;
  old_price: number | null;
  badge: string;
  description: string;
  image: string;
  items: string;
  active: number;
  sort_order: number;
}

export function pubPackage(p: PackageRow) {
  return {
    id: p.id,
    name: p.name,
    contents: p.contents || '',
    kg: p.kg || 0,
    price: p.price,
    oldPrice: p.old_price,
    badge: p.badge || '',
    desc: p.description || '',
    image: p.image || '',
    items: safeJson<{ id: string; kg: number }[]>(p.items, []),
    active: !!p.active,
    order: p.sort_order,
  };
}

export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  const res = await env.DB.prepare('SELECT * FROM packages WHERE active = 1 ORDER BY sort_order ASC, created_at ASC').all<PackageRow>();
  return json({ ok: true, packages: (res.results ?? []).map(pubPackage) });
};
