// /api/admin/offers — GET: সব পণ্য + অফার অবস্থা • POST: অফার বসানো / তোলা / বন্ধ-চালু (অ্যাডমিন)
// কৌশল: অফার বসালে আসল price/old_price offer_backup-এ জমা থাকে; price = ছাড়ের দাম, old_price = আগের দাম।
// স্টোরফ্রন্ট এমনিতেই price/old_price দেখে ছাড় দেখায় — তাই আলাদা স্টোরফ্রন্ট বদল লাগে না।
// অফার তুললে backup থেকে price/old_price হুবহু ফেরত আসে।
// অফার বন্ধ (pause) করলেও দাম backup থেকে ফেরত আসে, কিন্তু offerPrice/type/value backup-এ থেকে যায় —
// আবার চালু (resume) করলে হুবহু একই ছাড়ের দাম ফিরে আসে।
import { json, err, readJson } from '../../lib/http';
import { requireAdmin } from '../../lib/admin';
import type { Env } from '../../lib/types';

interface OfferRow {
  id: string;
  name: string;
  price: number;
  old_price: number | null;
  stock: number;
  images: string;
  active: number;
  offer_backup: string | null;
}

interface Backup {
  price: number;
  oldPrice: number | null;
  offerPrice: number | null;
  type: 'percent' | 'flat' | null;
  value: number | null;
  off: boolean;
}

function parseBackup(raw: string | null): Backup | null {
  if (!raw) return null;
  try {
    const b = JSON.parse(raw) as {
      price?: unknown;
      oldPrice?: unknown;
      offerPrice?: unknown;
      type?: unknown;
      value?: unknown;
      off?: unknown;
    };
    const price = Math.floor(Number(b.price) || 0);
    if (!price) return null;
    const op = b.oldPrice === null || b.oldPrice === undefined || b.oldPrice === '' ? null : Math.floor(Number(b.oldPrice)) || null;
    const offerPrice = b.offerPrice === null || b.offerPrice === undefined || b.offerPrice === '' ? null : Math.floor(Number(b.offerPrice)) || null;
    const type = b.type === 'percent' || b.type === 'flat' ? b.type : null;
    const value = b.value === null || b.value === undefined || b.value === '' ? null : Math.floor(Number(b.value)) || null;
    return { price, oldPrice: op, offerPrice, type, value, off: b.off === true };
  } catch {
    return null;
  }
}

// পুরনো backup ({price, oldPrice} শুধু) থেকে অফারের বিবরণ বের করা — currentPrice = এখনকার (ছাড়ের) দাম
function deriveOffer(b: Backup, currentPrice: number): { offerPrice: number; type: 'percent' | 'flat'; value: number } {
  const offerPrice = b.offerPrice !== null ? b.offerPrice : currentPrice;
  if (b.type && b.value) return { offerPrice, type: b.type, value: b.value };
  const delta = Math.max(0, b.price - offerPrice);
  const pct = b.price > 0 ? Math.round((delta / b.price) * 100) : 0;
  if (pct >= 1) return { offerPrice, type: 'percent', value: pct };
  return { offerPrice, type: 'flat', value: delta };
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ('response' in auth) return auth.response;
  const res = await env.DB.prepare(
    'SELECT id, name, price, old_price, stock, images, active, offer_backup FROM products ORDER BY sort_order ASC, created_at DESC'
  ).all<OfferRow>();
  const products = (res.results ?? []).map((p) => {
    const backup = parseBackup(p.offer_backup);
    let images: string[] = [];
    try {
      const parsed = JSON.parse(p.images) as unknown;
      if (Array.isArray(parsed)) images = parsed.map((x) => String(x)).filter(Boolean);
    } catch {
      images = [];
    }
    let offerPrice: number | null = null;
    let offType: 'percent' | 'flat' | null = null;
    let offValue: number | null = null;
    let offPct = 0;
    if (backup) {
      const d = deriveOffer(backup, p.price);
      offerPrice = backup.off ? d.offerPrice : p.price;
      offType = d.type;
      offValue = d.value;
      offPct = backup.price > offerPrice ? Math.round(((backup.price - offerPrice) / backup.price) * 100) : 0;
    }
    return {
      id: p.id,
      name: p.name,
      price: p.price,
      oldPrice: p.old_price,
      stock: p.stock,
      image: images[0] || '',
      active: !!p.active,
      onOffer: !!backup && !backup.off,
      offerOff: !!backup && backup.off,
      backupPrice: backup ? backup.price : null,
      offerPrice,
      offType,
      offValue,
      offPct,
    };
  });
  return json({ ok: true, products });
};

interface OffersBody {
  op?: unknown;
  ids?: unknown;
  type?: unknown;
  amount?: unknown;
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ('response' in auth) return auth.response;
  const body = await readJson<OffersBody>(request);
  if (!body) return err(400, 'bad_json', 'Invalid request data.');
  const op = String(body.op || '');
  const ids = Array.isArray(body.ids) ? body.ids.map((x) => String(x)).filter(Boolean).slice(0, 500) : [];
  if (!ids.length) return err(400, 'no_products', 'Select at least one product.');
  const db = env.DB;

  if (op === 'apply') {
    const type = String(body.type || '');
    const amount = Math.floor(Number(body.amount) || 0);
    if (type !== 'percent' && type !== 'flat') return err(400, 'bad_type', 'Choose a discount type: percent or flat.');
    if (type === 'percent' && (amount < 1 || amount > 99)) return err(400, 'bad_percent', 'Percent discount must be between 1 and 99.');
    if (type === 'flat' && amount < 1) return err(400, 'bad_flat', 'Flat discount must be at least ৳1.');
    const applied: string[] = [];
    const skipped: { id: string; name: string; reason: string }[] = [];
    for (const id of ids) {
      const row = await db.prepare('SELECT * FROM products WHERE id = ?').bind(id).first<OfferRow>();
      if (!row) {
        skipped.push({ id, name: id, reason: 'Product not found.' });
        continue;
      }
      const backup = parseBackup(row.offer_backup);
      const base = backup ? backup.price : row.price;
      let newPrice: number;
      if (type === 'percent') {
        newPrice = Math.round(base * (1 - amount / 100));
        if (newPrice < 1) {
          skipped.push({ id, name: row.name, reason: 'Discounted price would be below ৳1.' });
          continue;
        }
      } else {
        if (amount >= base) {
          skipped.push({ id, name: row.name, reason: 'Flat discount must be less than the product price (৳' + base + ').' });
          continue;
        }
        newPrice = base - amount;
      }
      const nb: Backup = {
        price: base,
        oldPrice: backup ? backup.oldPrice : row.old_price,
        offerPrice: newPrice,
        type,
        value: amount,
        off: false,
      };
      await db
        .prepare('UPDATE products SET price = ?, old_price = ?, offer_backup = ? WHERE id = ?')
        .bind(newPrice, base, JSON.stringify(nb), id)
        .run();
      applied.push(id);
    }
    return json({ ok: true, applied, skipped });
  }

  if (op === 'remove') {
    const removed: string[] = [];
    for (const id of ids) {
      const row = await db.prepare('SELECT * FROM products WHERE id = ?').bind(id).first<OfferRow>();
      if (!row) continue;
      const backup = parseBackup(row.offer_backup);
      if (!backup) continue;
      await db
        .prepare('UPDATE products SET price = ?, old_price = ?, offer_backup = NULL WHERE id = ?')
        .bind(backup.price, backup.oldPrice, id)
        .run();
      removed.push(id);
    }
    return json({ ok: true, removed });
  }

  if (op === 'pause') {
    const paused: string[] = [];
    for (const id of ids) {
      const row = await db.prepare('SELECT * FROM products WHERE id = ?').bind(id).first<OfferRow>();
      if (!row) continue;
      const backup = parseBackup(row.offer_backup);
      if (!backup || backup.off) continue;
      const d = deriveOffer(backup, row.price);
      const nb: Backup = {
        price: backup.price,
        oldPrice: backup.oldPrice,
        offerPrice: d.offerPrice,
        type: d.type,
        value: d.value,
        off: true,
      };
      await db
        .prepare('UPDATE products SET price = ?, old_price = ?, offer_backup = ? WHERE id = ?')
        .bind(backup.price, backup.oldPrice, JSON.stringify(nb), id)
        .run();
      paused.push(id);
    }
    return json({ ok: true, paused });
  }

  if (op === 'resume') {
    const resumed: string[] = [];
    const skipped: { id: string; name: string; reason: string }[] = [];
    for (const id of ids) {
      const row = await db.prepare('SELECT * FROM products WHERE id = ?').bind(id).first<OfferRow>();
      if (!row) continue;
      const backup = parseBackup(row.offer_backup);
      if (!backup || !backup.off) continue;
      let offerPrice = backup.offerPrice;
      if (offerPrice === null && backup.type && backup.value) {
        offerPrice =
          backup.type === 'percent'
            ? Math.round(backup.price * (1 - backup.value / 100))
            : backup.price - backup.value;
      }
      if (offerPrice === null || offerPrice < 1) {
        skipped.push({ id, name: row.name, reason: 'Saved offer price is missing.' });
        continue;
      }
      const nb: Backup = { ...backup, offerPrice, off: false };
      await db
        .prepare('UPDATE products SET price = ?, old_price = ?, offer_backup = ? WHERE id = ?')
        .bind(offerPrice, backup.price, JSON.stringify(nb), id)
        .run();
      resumed.push(id);
    }
    return json({ ok: true, resumed, skipped });
  }

  return err(400, 'bad_op', 'Unknown operation.');
};
