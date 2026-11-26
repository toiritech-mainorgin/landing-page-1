// POST /api/customer/logout — সেশন মুছে কুকি পরিষ্কার
import { json } from '../../lib/http';
import { destroyCustomerSession, clearCustomerCookieHeader } from '../../lib/customer';
import type { Env } from '../../lib/types';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  await destroyCustomerSession(env, request);
  return json({ ok: true }, 200, { 'set-cookie': clearCustomerCookieHeader() });
};
