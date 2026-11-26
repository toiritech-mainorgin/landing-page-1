// /api/admin/nagad-test — verifies Nagad credentials + RSA keys by running a real Initialize call (admin)
import { json, err, readJson } from '../../lib/http';
import { requireAdmin } from '../../lib/admin';
import { getSettings } from '../../lib/settings';
import { nagadCfgFrom, nagadInitialize } from '../../lib/nagad';
import type { Env } from '../../lib/types';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ('response' in auth) return auth.response;
  const body = (await readJson<Record<string, unknown>>(request)) || {};
  const saved = await getSettings(env);
  const pick = (formVal: unknown, savedVal: string | undefined) => String(formVal ?? savedVal ?? '');
  const values: Record<string, string> = { nagad_pay_mode: 'gateway' };
  values['nagad_merchant_id'] = pick(body.merchantId, saved.nagad_merchant_id);
  values['nagad_merchant_number'] = pick(body.merchantNumber, saved.nagad_merchant_number);
  values['nagad_private_key'] = pick(body.privateKey, saved.nagad_private_key);
  values['nagad_public_key'] = pick(body.publicKey, saved.nagad_public_key);
  values['nagad_env'] = pick(body.env, saved.nagad_env || 'sandbox');
  values['nagad_base_override'] = saved.nagad_base_override || '';
  const cfg = nagadCfgFrom(values);
  if (!cfg) return err(400, 'missing_credentials', 'Fill in the Merchant ID and both RSA keys first — and make sure the keys are complete and valid.');
  try {
    const ip = request.headers.get('CF-Connecting-IP') || '';
    await nagadInitialize(cfg, 'TEST-' + Date.now(), ip);
    return json({ ok: true, message: 'Connection successful — Nagad accepted your Merchant ID and RSA keys.' });
  } catch (e) {
    return err(400, 'nagad_rejected', e instanceof Error ? e.message : 'Nagad rejected the credentials.');
  }
};
