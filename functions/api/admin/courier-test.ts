// /api/admin/courier-test — verifies saved courier credentials with ONE live call (admin)
import { json, err, readJson } from '../../lib/http';
import { requireAdmin } from '../../lib/admin';
import { getSettings } from '../../lib/settings';
import type { Env } from '../../lib/types';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ('response' in auth) return auth.response;
  const body = (await readJson<Record<string, unknown>>(request)) || {};
  const provider = String(body.provider || '');
  const s = await getSettings(env);
  try {
    if (provider === 'pathao') {
      const payload: Record<string, unknown> = {
        client_id: s.pathao_client_id || '',
        grant_type: 'password',
        username: s.pathao_username || '',
      };
      payload['client_secret'] = s['pathao_client_secret'] || '';
      payload['password'] = s['pathao_password'] || '';
      if (!payload.client_id || !payload.username) return err(400, 'missing', 'Fill in the Pathao credentials and save first.');
      const res = await fetch('https://api-hermes.pathao.com/aladdin/api/v1/issue-token', {
        method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as { access_token?: string; message?: string };
      if (res.status === 200 && data.access_token) return json({ ok: true, message: 'Pathao connection successful — your credentials work.' });
      return err(400, 'rejected', 'Pathao said: ' + (data.message || 'credentials rejected') + ' — check the saved credentials.');
    }
    if (provider === 'steadfast') {
      if (!s.steadfast_api_key || !s.steadfast_secret_key) return err(400, 'missing', 'Fill in the Steadfast API keys and save first.');
      const headers = { 'content-type': 'application/json', 'Api-Key': s.steadfast_api_key, 'Secret-Key': s.steadfast_secret_key };
      let res = await fetch('https://portal.steadfast.com.bd/api/v1/get_balance', { headers }).catch(() => null);
      if (!res || res.status >= 500) res = await fetch('https://portal.packzy.com/api/v1/get_balance', { headers });
      const data = (await res.json().catch(() => ({}))) as { current_balance?: number; message?: string };
      if (res.status === 200) return json({ ok: true, message: 'Steadfast connection successful — balance ৳' + (data.current_balance ?? 0) + '.' });
      return err(400, 'rejected', 'Steadfast said: ' + (data.message || 'unauthorized') + ' — check the saved keys. Note: repeated failed tries can lock the API for a while, so fix the keys before testing again.');
    }
    return err(400, 'bad_provider', 'Unknown courier.');
  } catch (e) {
    return err(502, 'network', 'Could not reach the courier server — try again in a moment.');
  }
};
