// GET /api/admin/license — লাইসেন্সের বর্তমান অবস্থা (অ্যাডমিন)
import { json } from '../../lib/http';
import { requireAdmin } from '../../lib/admin';
import { getSettings } from '../../lib/settings';
import { verifyStoredReceipt } from '../../lib/license';
import type { Env } from '../../lib/types';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAdmin(env, request);
  if ('response' in auth) return auth.response;
  const s = await getSettings(env, ['license_key', 'license_domain', 'license_signature', 'license_buyer', 'license_activated_at']);
  const valid = await verifyStoredReceipt(s.license_key || '', s.license_domain || '', s.license_signature || '');
  const currentDomain = new URL(request.url).hostname.replace(/^www\./, '');
  return json({
    ok: true,
    license: {
      key: s.license_key || '',
      domain: s.license_domain || '',
      buyer: s.license_buyer || '',
      activatedAt: s.license_activated_at || '',
      valid,
      currentDomain,
      domainMatch: !!s.license_domain && s.license_domain.replace(/^www\./, '') === currentDomain,
    },
  });
};
