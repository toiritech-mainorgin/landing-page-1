// ডাটা Export/Import-এর কনফিগ — কোন টেবিল, কোন কী দিয়ে ডুপ্লিকেট চেনা যাবে,
// আর কোন কলাম ছবি/মিডিয়া বলে CSV-তে যাবে না (ইউজারের সিদ্ধান্ত: শুধু ডাটা, ছবি নয়)।
import type { Env } from './types';

export interface DataTypeCfg {
  table: string;
  key: string; // ডুপ্লিকেট-চেকের কলাম
  exclude: string[]; // CSV থেকে বাদ (ছবি/মিডিয়া কলাম)
  skipOnImport: string[]; // CSV-তে থাকলেও ইম্পোর্টে নেওয়া হবে না (সার্ভার নিজে বসায়)
  orderBy: string;
}

export const DATA_TYPES: Record<string, DataTypeCfg> = {
  products: { table: 'products', key: 'id', exclude: ['images', 'video'], skipOnImport: [], orderBy: 'rowid' },
  customers: { table: 'customers', key: 'phone', exclude: ['avatar'], skipOnImport: [], orderBy: 'id' },
  orders: { table: 'orders', key: 'order_no', exclude: [], skipOnImport: ['id', 'imported', 'stock_applied'], orderBy: 'id' },
  packages: { table: 'packages', key: 'id', exclude: ['image'], skipOnImport: [], orderBy: 'rowid' },
};

export interface ColInfo {
  name: string;
  type: string;
  notnull: number;
  pk: number;
}

// টেবিলের আসল কলাম তালিকা (PRAGMA) — প্রজেক্টভেদে স্কিমা আলাদা হলেও কোড একই থাকে।
export async function tableColumns(env: Env, table: string): Promise<ColInfo[]> {
  const res = await env.DB.prepare(`PRAGMA table_info(${table})`).all<{ name: string; type: string; notnull: number; pk: number }>();
  return (res.results ?? []).map((r) => ({ name: r.name, type: r.type || '', notnull: r.notnull, pk: r.pk }));
}
