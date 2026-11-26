// ক্রিপ্টো হেল্পার — WebCrypto (Workers রানটাইম)
export async function sha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function randomBytes(n: number): Uint8Array {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return a;
}

export function randomToken(bytes = 32): string {
  return Array.from(randomBytes(bytes))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/** অর্ডার নম্বর — ORD-XXXXXX */
export function randomOrderNo(): string {
  const a = randomBytes(4);
  const n = ((a[0] << 24) | (a[1] << 16) | (a[2] << 8) | a[3]) >>> 0;
  return `ORD-${100000 + (n % 900000)}`;
}
