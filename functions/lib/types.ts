// Cloudflare Pages Functions-এর পরিবেশ
export interface Env {
  DB: D1Database;
}

export interface AdminRow {
  id: number;
  username: string;
  password_hash: string;
  created_at: string;
}
