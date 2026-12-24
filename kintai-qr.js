/* QRコードを作る（バイト形式・誤り訂正M・型番1〜10）。戻り値は true/false の2次元配列。 */
window.makeQR = (text) => {
  const ECC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26], BLK = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
  const data = [...new TextEncoder().encode(text)];
  const raw = (v) => { let r = (16 * v + 128) * v + 64; if (v >= 2) { const a = Math.floor(v / 7) + 2; r -= (25 * a - 10) * a - 55; if (v >= 7) r -= 36; } return r; };
  const cap = (v) => Math.floor(raw(v) / 8) - ECC[v] * BLK[v];
  let v = 1; while (v <= 10 && 4 + (v < 10 ? 8 : 16) + data.length * 8 > cap(v) * 8) v++;
  if (v > 10) throw Error("QR: 長すぎます");
  const bits = [], put = (x, n) => { for (let i = n - 1; i >= 0; i--) bits.push((x >>> i) & 1); };
  put(4, 4); put(data.length, v < 10 ? 8 : 16); data.forEach((b) => put(b, 8));
  const full = cap(v) * 8; put(0, Math.min(4, full - bits.length)); put(0, (8 - bits.length % 8) % 8);
  for (let p = 0xEC; bits.length < full; p ^= 0xEC ^ 0x11) put(p, 8);
  const cw = []; for (let i = 0; i < bits.length; i += 8) cw.push(parseInt(bits.slice(i, i + 8).join(""), 2));
  const mul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; } return z; };
  const gen = Array(ECC[v]).fill(0); gen[gen.length - 1] = 1; let root = 1;
  for (let i = 0; i < gen.length; i++) { for (let j = 0; j < gen.length; j++) { gen[j] = mul(gen[j], root); if (j + 1 < gen.length) gen[j] ^= gen[j + 1]; } root = mul(root, 2); }
  const rem = (d) => { const r = Array(gen.length).fill(0); for (const b of d) { const f = b ^ r.shift(); r.push(0); gen.forEach((g, i) => (r[i] ^= mul(g, f))); } return r; };
  const total = Math.floor(raw(v) / 8), nb = BLK[v], short = nb - total % nb, len = Math.floor(total / nb), blocks = []; let k = 0;
  for (let i = 0; i < nb; i++) { const d = cw.slice(k, k + len - ECC[v] + (i < short ? 0 : 1)); k += d.length; const e = rem(d); if (i < short) d.push(null); blocks.push(d.concat(e)); }
  const out = []; for (let i = 0; i < blocks[0].length; i++) for (const b of blocks) if (b[i] !== null) out.push(b[i]);
  const n = v * 4 + 17, m = Array.from({ length: n }, () => Array(n).fill(false)), f = Array.from({ length: n }, () => Array(n).fill(false));
  const set = (x, y, d) => { m[y][x] = !!d; f[y][x] = true; };
  for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  const finder = (cx, cy) => { for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = Math.max(Math.abs(x), Math.abs(y)), X = cx + x, Y = cy + y; if (X >= 0 && X < n && Y >= 0 && Y < n) set(X, Y, d !== 2 && d !== 4); } };
  finder(3, 3); finder(n - 4, 3); finder(3, n - 4);
  const al = []; if (v > 1) { const a = Math.floor(v / 7) + 2, st = Math.floor((v * 8 + a * 3 + 5) / (a * 4 - 4)) * 2; for (let p = n - 7; al.length < a - 1; p -= st) al.unshift(p); al.unshift(6); }
  al.forEach((x, i) => al.forEach((y, j) => { if ((i === 0 && j === 0) || (i === 0 && j === al.length - 1) || (i === al.length - 1 && j === 0)) return; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }));
  const fmt = (mask) => { const d = mask; let r = d; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537); const b = ((d << 10) | r) ^ 0x5412, g = (i) => (b >>> i) & 1;
    for (let i = 0; i <= 5; i++) set(8, i, g(i)); set(8, 7, g(6)); set(8, 8, g(7)); set(7, 8, g(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, g(i));
    for (let i = 0; i < 8; i++) set(n - 1 - i, 8, g(i)); for (let i = 8; i < 15; i++) set(8, n - 15 + i, g(i)); set(8, n - 8, 1); };
  fmt(0);
  if (v >= 7) { let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1F25); const b = (v << 12) | r; for (let i = 0; i < 18; i++) { const d = (b >>> i) & 1, a = n - 11 + i % 3, c = Math.floor(i / 3); set(a, c, d); set(c, a, d); } }
  let i = 0; for (let right = n - 1; right >= 1; right -= 2) { if (right === 6) right = 5; for (let t = 0; t < n; t++) for (let j = 0; j < 2; j++) { const x = right - j, y = ((right + 1) & 2) === 0 ? n - 1 - t : t; if (!f[y][x] && i < out.length * 8) { m[y][x] = ((out[i >>> 3] >>> (7 - (i & 7))) & 1) === 1; i++; } } }
  const F = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];
  const flip = (k) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!f[y][x] && F[k](x, y) === 0) m[y][x] = !m[y][x]; };
  const cost = () => { let c = 0, dark = 0; const line = (g) => { let run = 1; for (let a = 1; a <= n; a++) { if (a < n && g(a) === g(a - 1)) run++; else { if (run >= 5) c += run - 2; run = 1; } } };
    for (let y = 0; y < n; y++) { line((a) => m[y][a]); line((a) => m[a][y]); for (let x = 0; x < n; x++) { if (m[y][x]) dark++; if (x < n - 1 && y < n - 1 && m[y][x] === m[y][x + 1] && m[y][x] === m[y + 1][x] && m[y][x] === m[y + 1][x + 1]) c += 3; } }
    return c + Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10; };
  let best = 0, low = 1e9; for (let k = 0; k < 8; k++) { flip(k); fmt(k); const c = cost(); if (c < low) { low = c; best = k; } flip(k); }
  flip(best); fmt(best); return m;
};
