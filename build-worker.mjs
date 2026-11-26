// ডেলিভারি বিল্ডের প্রস্তুতি (npm run build-এর অংশ):
// ১) migrations/*.sql মিলিয়ে functions/lib/schema_sql.ts (প্রথম-রান স্কিমা) + full-schema.sql
// ২) functions/** স্ক্যান করে worker-routes.ts (Pages-স্টাইল রাউট টেবিল)
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const root = process.cwd();

// ── ১) স্কিমা ──
const migDir = join(root, 'migrations');
const migFiles = readdirSync(migDir).filter((f) => f.endsWith('.sql')).sort();
// কোনো প্রজেক্টে হাতে-রক্ষা করা বেস স্কিমা থাকলে (schema-base.sql) সেটাই ভিত্তি —
// migrations ফোল্ডার তার ওপরের প্যাচ মাত্র। schema-extra.sql থাকলে শেষে যোগ হয়।
import { existsSync } from 'node:fs';
let rawSchema;
if (existsSync(join(root, 'schema-base.sql'))) {
  rawSchema = readFileSync(join(root, 'schema-base.sql'), 'utf8');
  if (existsSync(join(root, 'schema-extra.sql'))) {
    rawSchema += '\n' + readFileSync(join(root, 'schema-extra.sql'), 'utf8');
  }
} else {
  rawSchema = migFiles.map((f) => readFileSync(join(migDir, f), 'utf8').trim()).join('\n\n') + '\n';
}
// ডেলিভারি = একদম ফাঁকা সাইট: ডেমো কন্টেন্টের INSERT (প্রোডাক্ট/ক্যাটাগরি/রিভিউ/FAQ/পেজ)
// বাদ — শুধু settings-এর জেনেরিক ডিফল্ট থাকে। ডেমো ছবির রেফারেন্সও খালি করা হলো।
const kept = rawSchema
  .split(/;\s*(?:\r?\n|$)/)
  .map((s) => s.trim())
  .filter((s) => s.length > 0)
  .filter((s) => !(/^\s*(--.*\n\s*)*INSERT/i.test(s) && !/INTO\s+settings/i.test(s)));
let schema = kept.join(';\n') + ';\n';
schema = schema
  .replaceAll('/img/demo/hero-banner.jpg', '')
  .replaceAll('/img/demo/hero-banner-2.jpg', '')
  .replaceAll('/img/demo/offer-banner.jpg', '');
writeFileSync(join(root, 'full-schema.sql'), schema);
writeFileSync(
  join(root, 'functions', 'lib', 'schema_sql.ts'),
  '// স্বয়ংক্রিয়ভাবে তৈরি (build-worker.mjs) — migrations/*.sql-এর সম্মিলিত স্কিমা।\n' +
    '// ফাঁকা ডাটাবেসে প্রথম-রান বুটস্ট্র্যাপ (lib/bootstrap.ts) এটি চালায়। হাতে বদলাবেন না।\n' +
    'export const SCHEMA_SQL = ' + JSON.stringify(schema) + ';\n'
);

// ── ২) রাউট টেবিল ──
function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (name.endsWith('.ts')) out.push(full);
  }
  return out;
}

const fnDir = join(root, 'functions');
const routeFiles = walk(fnDir).filter((f) => {
  const rel = relative(fnDir, f).split(sep).join('/');
  return !rel.startsWith('lib/') && rel !== '_middleware.ts';
});

function patternOf(rel) {
  let p = '/' + rel.replace(/\.ts$/, '');
  // [id] → :id
  const keys = [];
  p = p.replace(/\[([^\]]+)\]/g, (_, k) => {
    keys.push(k);
    return ':' + k;
  });
  return { pattern: p, keys };
}

const entries = routeFiles.map((f) => {
  const rel = relative(root, f).split(sep).join('/');
  const fnRel = relative(fnDir, f).split(sep).join('/');
  const { pattern, keys } = patternOf(fnRel);
  const escSeg = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex =
    '^' +
    pattern
      .split('/')
      .map((seg) => (seg.startsWith(':') ? '([^/]+)' : escSeg(seg)))
      .join('/') +
    '/?$';
  const statics = pattern.split('/').filter((s) => s && !s.startsWith(':')).length;
  return { rel, pattern, keys, regex, statics, len: pattern.length };
});
// Pages-এর অগ্রাধিকার: স্ট্যাটিক সেগমেন্ট বেশি + লম্বা প্যাটার্ন আগে
entries.sort((a, b) => b.statics - a.statics || b.len - a.len);

const lines = ['// স্বয়ংক্রিয়ভাবে তৈরি (build-worker.mjs) — হাতে বদলাবেন না।'];
entries.forEach((e, i) => lines.push(`import * as r${i} from './${e.rel.replace(/\.ts$/, '')}';`));
lines.push('');
lines.push('export const routes = [');
entries.forEach((e, i) => {
  lines.push(
    `  { pattern: ${JSON.stringify(e.pattern)}, keys: ${JSON.stringify(e.keys)}, regex: new RegExp(${JSON.stringify(e.regex)}), mod: r${i} },`
  );
});
lines.push('];');
writeFileSync(join(root, 'worker-routes.ts'), lines.join('\n') + '\n');

console.log(`build-worker: schema from ${migFiles.length} migrations, ${entries.length} routes`);
