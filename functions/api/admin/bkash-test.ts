// /api/admin/bkash-test — বিকাশ ক্রেডেনশিয়াল যাচাই (grant token) (অ্যাডমিন)
import { json, err, readJson } from '../../lib/http';
import { requireAdmin } from '../../lib/admin';
import { getSettings } from '../../lib/settings';
import { bkashCfgFrom, bkashRequestToken } from '../../lib/bkash';
import type { Env } from '../../lib/types';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ('response' in auth) return auth.response;
  const body = (await readJson<Record<string, unknown>>(request)) || {};
  const saved = await getSettings(env);
  // ফর্মে যা লেখা আছে তাই যাচাই হয়; খালি থাকলে সেভ করা মান
  const cfg = bkashCfgFrom({
    bkash_username: String(body.username ?? saved.bkash_username ?? ''),
    bkash_password: String(body.password ?? saved.bkash_password ?? ''),
    bkash_app_key: String(body.appKey ?? saved.bkash_app_key ?? ''),
    bkash_app_secret: String(body.appSecret ?? saved.bkash_app_secret ?? ''),
    bkash_env: String(body.env ?? saved.bkash_env ?? 'sandbox'),
    bkash_base_override: saved.bkash_base_override || '',
  });
  if (!cfg) return err(400, 'missing_credentials', 'Fill in all four credentials first (Username, Password, App Key, App Secret).');
  try {
    await bkashRequestToken(cfg);
    return json({ ok: true, message: 'Connection successful — bKash accepted these credentials.' });
  } catch (e) {
    return err(400, 'bkash_rejected', e instanceof Error ? e.message : 'bKash rejected the credentials.');
  }
};
