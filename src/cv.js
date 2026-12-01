/* PreGrade computer-vision core. Pure JS, works on {width,height,data:RGBA} images.
   Canonical card space: 63 x 88 mm at MM px per mm. */
(function (root) {
  'use strict';
  const MM = 10, CW = 63, CH = 88, W = CW * MM, H = CH * MM, R_MM = 3;

  function mkImg(w, h) { return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }; }
  function median(a) { if (!a.length) return 0; const s = Array.from(a).sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
  function pct(a, p) { if (!a.length) return 0; const s = Array.from(a).sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.max(0, Math.round(p * (s.length - 1))))]; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function cdist(a, b) { const r = a[0] - b[0], g = a[1] - b[1], bl = a[2] - b[2]; return Math.sqrt(r * r + g * g + bl * bl); }

  // Seeded RNG so detection is repeatable for the same photo.
  function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function downscale(img, maxDim) {
    const s = Math.min(1, maxDim / Math.max(img.width, img.height));
    if (s >= 1) return { img, scale: 1 };
    const w = Math.max(1, Math.round(img.width * s)), h = Math.max(1, Math.round(img.height * s));
    const out = mkImg(w, h), d = img.data, o = out.data, iw = img.width, ih = img.height;
    const fx = iw / w, fy = ih / h;
    for (let y = 0; y < h; y++) {
      const y0 = Math.floor(y * fy), y1 = Math.min(ih, Math.max(y0 + 1, Math.floor((y + 1) * fy)));
      for (let x = 0; x < w; x++) {
        const x0 = Math.floor(x * fx), x1 = Math.min(iw, Math.max(x0 + 1, Math.floor((x + 1) * fx)));
        let r = 0, g = 0, b = 0, n = 0;
        for (let yy = y0; yy < y1; yy++) { let p = (yy * iw + x0) * 4; for (let xx = x0; xx < x1; xx++, p += 4) { r += d[p]; g += d[p + 1]; b += d[p + 2]; n++; } }
        const q = (y * w + x) * 4; o[q] = r / n; o[q + 1] = g / n; o[q + 2] = b / n; o[q + 3] = 255;
      }
    }
    return { img: out, scale: w / iw };
  }

  function sample(img, x, y, out) {
    const w = img.width, h = img.height, d = img.data;
    if (x < 0) x = 0; if (y < 0) y = 0; if (x > w - 1.001) x = w - 1.001; if (y > h - 1.001) y = h - 1.001;
    const x0 = x | 0, y0 = y | 0, ax = x - x0, ay = y - y0, p = (y0 * w + x0) * 4, q = p + w * 4;
    for (let c = 0; c < 3; c++) out[c] = (d[p + c] * (1 - ax) + d[p + 4 + c] * ax) * (1 - ay) + (d[q + c] * (1 - ax) + d[q + 4 + c] * ax) * ay;
    return out;
  }

  function solve(A, b) {
    const n = b.length, M = A.map((r, i) => r.concat([b[i]]));
    for (let c = 0; c < n; c++) {
      let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      const t = M[c]; M[c] = M[p]; M[p] = t;
      const v = M[c][c]; if (Math.abs(v) < 1e-12) return null;
      for (let r = 0; r < n; r++) { if (r === c) continue; const f = M[r][c] / v; if (f) for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
    }
    return M.map((r, i) => r[n] / r[i]);
  }
  function homography(src, dst) {
    const A = [], b = [];
    for (let i = 0; i < 4; i++) {
      const x = src[i][0], y = src[i][1], u = dst[i][0], v = dst[i][1];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
      A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
    }
    const h = solve(A, b); if (!h) return null;
    return [h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], 1];
  }
  function applyH(Hm, x, y) { const w = Hm[6] * x + Hm[7] * y + Hm[8]; return [(Hm[0] * x + Hm[1] * y + Hm[2]) / w, (Hm[3] * x + Hm[4] * y + Hm[5]) / w]; }

  // quad: [tl,tr,br,bl] in image coords (continuous). Output ow x oh image.
  function warp(img, quad, ow, oh) {
    const Hm = homography([[0, 0], [ow, 0], [ow, oh], [0, oh]], quad);
    const out = mkImg(ow, oh), o = out.data, t = [0, 0, 0];
    for (let y = 0; y < oh; y++) {
      const yy = y + 0.5;
      for (let x = 0; x < ow; x++) {
        const xx = x + 0.5, w = Hm[6] * xx + Hm[7] * yy + Hm[8];
        sample(img, (Hm[0] * xx + Hm[1] * yy + Hm[2]) / w, (Hm[3] * xx + Hm[4] * yy + Hm[5]) / w, t);
        const p = (y * ow + x) * 4; o[p] = t[0]; o[p + 1] = t[1]; o[p + 2] = t[2]; o[p + 3] = 255;
      }
    }
    return out;
  }

  function otsu(vals, maxV) {
    const bins = 256, hist = new Float64Array(bins), k = (bins - 1) / maxV;
    for (let i = 0; i < vals.length; i++) hist[Math.min(bins - 1, (vals[i] * k) | 0)]++;
    let sum = 0, tot = vals.length; for (let i = 0; i < bins; i++) sum += i * hist[i];
    let sB = 0, wB = 0, best = 0, th = 0;
    for (let i = 0; i < bins; i++) {
      wB += hist[i]; if (!wB) continue; const wF = tot - wB; if (!wF) break;
      sB += i * hist[i]; const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) * (mB - mF);
      if (v > best) { best = v; th = i; }
    }
    return th / k;
  }

  function orderPortrait(q) {
    const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const wAvg = (len(q[0], q[1]) + len(q[3], q[2])) / 2, hAvg = (len(q[0], q[3]) + len(q[1], q[2])) / 2;
    if (wAvg > hAvg) return [q[3], q[0], q[1], q[2]];
    return q;
  }

  // Rough card location on a small image: background colour from the frame ring, Otsu mask, largest blob, extreme points.
  function roughQuad(small) {
    const w = small.width, h = small.height, d = small.data;
    const ring = Math.max(2, Math.round(Math.min(w, h) * 0.03));
    const rs = [], gs = [], bs = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (x < ring || y < ring || x >= w - ring || y >= h - ring) { const p = (y * w + x) * 4; rs.push(d[p]); gs.push(d[p + 1]); bs.push(d[p + 2]); }
    }
    const bg = [median(rs), median(gs), median(bs)];
    const N = w * h, dist = new Float32Array(N);
    for (let i = 0, p = 0; i < N; i++, p += 4) { const r = d[p] - bg[0], g = d[p + 1] - bg[1], b = d[p + 2] - bg[2]; dist[i] = Math.sqrt(r * r + g * g + b * b); }
    const thr = Math.max(28, otsu(dist, 442));
    const lab = new Int32Array(N), stack = new Int32Array(N);
    let bestLab = 0, bestN = 0, cur = 0;
    for (let i = 0; i < N; i++) {
      if (lab[i] || dist[i] <= thr) continue;
      cur++; let sp = 0, n = 0; stack[sp++] = i; lab[i] = cur;
      while (sp) {
        const j = stack[--sp]; n++; const x = j % w, y = (j / w) | 0;
        if (x > 0 && !lab[j - 1] && dist[j - 1] > thr) { lab[j - 1] = cur; stack[sp++] = j - 1; }
        if (x < w - 1 && !lab[j + 1] && dist[j + 1] > thr) { lab[j + 1] = cur; stack[sp++] = j + 1; }
        if (y > 0 && !lab[j - w] && dist[j - w] > thr) { lab[j - w] = cur; stack[sp++] = j - w; }
        if (y < h - 1 && !lab[j + w] && dist[j + w] > thr) { lab[j + w] = cur; stack[sp++] = j + w; }
      }
      if (n > bestN) { bestN = n; bestLab = cur; }
    }
    if (!bestLab || bestN < N * 0.04) return null;
    let tl = null, tr = null, br = null, bl = null, a1 = Infinity, a2 = -Infinity, a3 = -Infinity, a4 = Infinity;
    let touch = 0, minX = w, maxX = 0, minY = h, maxY = 0;
    for (let i = 0; i < N; i++) {
      if (lab[i] !== bestLab) continue; const x = i % w, y = (i / w) | 0;
      if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
      const s = x + y, df = x - y;
      if (s < a1) { a1 = s; tl = [x, y]; } if (s > a3) { a3 = s; br = [x + 1, y + 1]; }
      if (df > a2) { a2 = df; tr = [x + 1, y]; } if (df < a4) { a4 = df; bl = [x, y + 1]; }
    }
    if (minX <= 1) touch++; if (minY <= 1) touch++; if (maxX >= w - 2) touch++; if (maxY >= h - 2) touch++;
    const q = orderPortrait([tl, tr, br, bl]);
    const area = polyArea(q);
    return { quad: q, fill: bestN / Math.max(1, area), touch, bg };
  }
  function polyArea(q) { let a = 0; for (let i = 0; i < 4; i++) { const p = q[i], n = q[(i + 1) % 4]; a += p[0] * n[1] - n[0] * p[1]; } return Math.abs(a) / 2; }

  function fitLine(pts, rand) {
    if (pts.length < 6) return null;
    let bestIn = null, bestN = 0; const tol = 1.5;
    for (let it = 0; it < 150; it++) {
      const a = pts[(rand() * pts.length) | 0], b = pts[(rand() * pts.length) | 0]; if (a === b) continue;
      let dx = b[0] - a[0], dy = b[1] - a[1]; const L = Math.hypot(dx, dy); if (L < 3) continue; dx /= L; dy /= L;
      const inl = []; for (const p of pts) if (Math.abs((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) < tol) inl.push(p);
      if (inl.length > bestN) { bestN = inl.length; bestIn = inl; }
    }
    if (!bestIn || bestN < 4) return null;
    let mx = 0, my = 0; for (const p of bestIn) { mx += p[0]; my += p[1]; } mx /= bestN; my /= bestN;
    let sxx = 0, sxy = 0, syy = 0; for (const p of bestIn) { const dx = p[0] - mx, dy = p[1] - my; sxx += dx * dx; sxy += dx * dy; syy += dy * dy; }
    const th = 0.5 * Math.atan2(2 * sxy, sxx - syy);
    return { x: mx, y: my, dx: Math.cos(th), dy: Math.sin(th), inl: bestN / pts.length };
  }
  function intersect(l1, l2) {
    const det = l1.dx * l2.dy - l1.dy * l2.dx; if (Math.abs(det) < 1e-9) return null;
    const t = ((l2.x - l1.x) * l2.dy - (l2.y - l1.y) * l2.dx) / det;
    return [l1.x + l1.dx * t, l1.y + l1.dy * t];
  }

  // Find the card's cut edge along one side. Picks the outermost strong colour step (card -> background).
  function sideEdge(img, p0, p1, band, nS, near) {
    const dx = p1[0] - p0[0], dy = p1[1] - p0[1], L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, nx = uy, ny = -ux;
    const steps = Math.ceil(band * 2), cols = new Float32Array((steps + 1) * 3), g = new Float32Array(steps + 1), t = [0, 0, 0];
    const pts = [], widths = [];
    for (let k = 0; k < nS; k++) {
      const tt = 0.1 + 0.8 * k / (nS - 1), bx = p0[0] + dx * tt, by = p0[1] + dy * tt;
      for (let i = 0; i <= steps; i++) {
        const s = -band + i;
        // average 3 samples along the edge direction to cut noise
        let r = 0, gg = 0, b = 0;
        for (let j = -1; j <= 1; j++) { sample(img, bx + nx * s + ux * j * 1.5, by + ny * s + uy * j * 1.5, t); r += t[0]; gg += t[1]; b += t[2]; }
        cols[i * 3] = r / 3; cols[i * 3 + 1] = gg / 3; cols[i * 3 + 2] = b / 3;
      }
      let gmax = 0;
      for (let i = 1; i < steps; i++) {
        const a = (i - 1) * 3, c = (i + 1) * 3, r = cols[c] - cols[a], gg = cols[c + 1] - cols[a + 1], b = cols[c + 2] - cols[a + 2];
        g[i] = Math.sqrt(r * r + gg * gg + b * b); if (g[i] > gmax) gmax = g[i];
      }
      g[0] = 0; g[steps] = 0;
      if (gmax < 18) continue;
      let pk = -1;
      if (near) {
        let bs = 0; for (let i = 1; i < steps; i++) { if (g[i] < g[i - 1] || g[i] < g[i + 1] || g[i] < 0.3 * gmax) continue; const s0 = (i - band) / (band * 0.6), sc = g[i] * Math.exp(-s0 * s0); if (sc > bs) { bs = sc; pk = i; } }
      } else for (let i = steps - 1; i >= 1; i--) { if (g[i] >= 0.6 * gmax && g[i] >= g[i - 1] && g[i] >= g[i + 1]) { pk = i; break; } }
      if (pk < 0) continue;
      const a = g[pk - 1], b = g[pk], c = g[pk + 1], den = a - 2 * b + c, off = den ? clamp(0.5 * (a - c) / den, -0.5, 0.5) : 0;
      const s = -band + pk + off;
      pts.push([bx + nx * s, by + ny * s]);
      // edge sharpness: width of the gradient peak at half height
      let lo = pk, hi = pk; while (lo > 0 && g[lo] > b / 2) lo--; while (hi < steps && g[hi] > b / 2) hi++;
      widths.push(hi - lo);
    }
    return { pts, width: median(widths) };
  }

  function refine(img, quad, band, rand, near) {
    const sides = [[quad[0], quad[1]], [quad[1], quad[2]], [quad[2], quad[3]], [quad[3], quad[0]]];
    const lines = [], widths = []; let cnt = 0;
    for (const [a, b] of sides) {
      const r = sideEdge(img, a, b, band, 44, near); cnt += r.pts.length;
      const ln = fitLine(r.pts, rand); if (!ln) return null; lines.push(ln); widths.push(r.width);
    }
    const q = [intersect(lines[3], lines[0]), intersect(lines[0], lines[1]), intersect(lines[1], lines[2]), intersect(lines[2], lines[3])];
    if (q.some(p => !p || !isFinite(p[0]))) return null;
    return { quad: q, inl: Math.min(...lines.map(l => l.inl)), edgeWidthPx: median(widths), samples: cnt };
  }

  function quadStats(q) {
    const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const top = len(q[0], q[1]), bot = len(q[3], q[2]), left = len(q[0], q[3]), right = len(q[1], q[2]);
    const aspect = ((top + bot) / 2) / ((left + right) / 2);
    const ang = Math.atan2(q[1][1] - q[0][1], q[1][0] - q[0][0]) * 180 / Math.PI;
    return { top, bot, left, right, aspect, keyV: top / bot, keyH: left / right, angle: ang, pxPerMm: ((left + right) / 2) / CH };
  }


  // ---- Robust finder: straight edges (Hough) scored by how well a card-shaped quad is supported by edges ----
  function gradients(img) {
    const w = img.width, h = img.height, d = img.data, N = w * h;
    const gx = new Float32Array(N), gy = new Float32Array(N), mag = new Float32Array(N);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      let best = -1, bx = 0, by = 0;
      for (let c = 0; c < 3; c++) {
        const p = (y * w + x) * 4 + c, r = w * 4;
        const sx = (d[p - r + 4] + 2 * d[p + 4] + d[p + r + 4]) - (d[p - r - 4] + 2 * d[p - 4] + d[p + r - 4]);
        const sy = (d[p + r - 4] + 2 * d[p + r] + d[p + r + 4]) - (d[p - r - 4] + 2 * d[p - r] + d[p - r + 4]);
        const m = sx * sx + sy * sy; if (m > best) { best = m; bx = sx; by = sy; }
      }
      const i = y * w + x; gx[i] = bx; gy[i] = by; mag[i] = Math.sqrt(best);
    }
    return { gx, gy, mag, w, h };
  }
  function edgePixels(G) {
    const { gx, gy, mag, w, h } = G, N = w * h, vals = [];
    for (let i = 0; i < N; i += 7) vals.push(mag[i]);
    const thr = Math.max(30, pct(vals, 0.80));
    const out = [];
    for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
      const i = y * w + x, m = mag[i]; if (m < thr) continue;
      // non-maximum suppression along the gradient
      const ax = Math.abs(gx[i]), ay = Math.abs(gy[i]);
      let a, b;
      if (ax > 2.4 * ay) { a = mag[i - 1]; b = mag[i + 1]; }
      else if (ay > 2.4 * ax) { a = mag[i - w]; b = mag[i + w]; }
      else if (gx[i] * gy[i] > 0) { a = mag[i - w - 1]; b = mag[i + w + 1]; }
      else { a = mag[i - w + 1]; b = mag[i + w - 1]; }
      if (m >= a && m >= b) out.push(i);
    }
    return { pts: out, thr };
  }
  function houghLines(G, E) {
    const { gx, gy, w } = G, D = Math.ceil(Math.hypot(G.w, G.h)), NR = 2 * D + 1, NT = 180;
    const acc = new Float32Array(NT * NR), cs = new Float32Array(NT), sn = new Float32Array(NT);
    for (let t = 0; t < NT; t++) { cs[t] = Math.cos(t * Math.PI / 180); sn[t] = Math.sin(t * Math.PI / 180); }
    const mag = G.mag, H0 = G.h;
    for (const i of E.pts) {
      const x = i % w, y = (i / w) | 0;
      // Card edges have a smooth, untextured band (the border) on one side; texture such as wood grain has none.
      const m = mag[i] || 1, ux = gx[i] / m, uy = gy[i] / m;
      let calm = 0;
      for (const sgn of [1, -1]) {
        let e = 0, n = 0;
        for (let k = 3; k <= 7; k++) { const xx = Math.round(x + sgn * ux * k), yy = Math.round(y + sgn * uy * k); if (xx < 0 || yy < 0 || xx >= w || yy >= H0) continue; e += mag[yy * w + xx]; n++; }
        if (n) calm = Math.max(calm, 1 - Math.min(1, (e / n) / (E.thr * 0.5)));
      }
      const wv = 0.25 + 0.75 * calm;
      let phi = Math.round(Math.atan2(gy[i], gx[i]) * 180 / Math.PI); phi = ((phi % 180) + 180) % 180;
      for (let dt = -5; dt <= 5; dt++) {
        const t = (phi + dt + 180) % 180, r = Math.round(x * cs[t] + y * sn[t]) + D;
        acc[t * NR + r] += wv;
      }
    }
    const peaks = [];
    for (let t = 0; t < NT; t++) for (let r = 1; r < NR - 1; r++) {
      const v = acc[t * NR + r]; if (v < 8) continue;
      let isMax = true;
      for (let dt = -3; dt <= 3 && isMax; dt++) for (let dr = -4; dr <= 4; dr++) {
        if (!dt && !dr) continue; const tt = (t + dt + 180) % 180, rr = r + dr;
        if (rr < 0 || rr >= NR) continue; const u = acc[tt * NR + rr];
        if (u > v || (u === v && (dt < 0 || (dt === 0 && dr < 0)))) { isMax = false; break; }
      }
      if (isMax) peaks.push({ t, r: r - D, v, nx: cs[t], ny: sn[t] });
    }
    peaks.sort((a, b) => b.v - a.v);
    const vert = [], hori = [];
    for (const p of peaks) {
      if ((p.t <= 35 || p.t >= 145) && vert.length < 30) vert.push(p);
      else if (p.t >= 55 && p.t <= 125 && hori.length < 30) hori.push(p);
      if (vert.length >= 30 && hori.length >= 30) break;
    }
    return { vert, hori };
  }
  function lineX(l, y) { return (l.r - y * l.ny) / l.nx; }
  function lineY(l, x) { return (l.r - x * l.nx) / l.ny; }
  function meet(a, b) { const det = a.nx * b.ny - a.ny * b.nx; if (Math.abs(det) < 1e-6) return null; return [(a.r * b.ny - b.r * a.ny) / det, (a.nx * b.r - b.nx * a.r) / det]; }
  // Fraction of points along a segment that sit on a strong edge running the same way.
  function support(G, thr, p0, p1) {
    const dx = p1[0] - p0[0], dy = p1[1] - p0[1], L = Math.hypot(dx, dy); if (L < 8) return 0;
    const nx = -dy / L, ny = dx / L, n = 40; let hit = 0;
    for (let k = 0; k < n; k++) {
      const t = 0.1 + 0.8 * k / (n - 1), bx = p0[0] + dx * t, by = p0[1] + dy * t;
      for (let o = -2; o <= 2; o++) {
        const x = Math.round(bx + nx * o), y = Math.round(by + ny * o); if (x < 1 || y < 1 || x >= G.w - 1 || y >= G.h - 1) continue;
        const i = y * G.w + x, m = G.mag[i]; if (m < thr * 0.6) continue;
        const c = Math.abs(G.gx[i] * nx + G.gy[i] * ny) / (m || 1);
        if (c > 0.85) { hit++; break; }
      }
    }
    return hit / n;
  }
  // Colour ring just inside a quad: on a real card it's the border, one colour all the way round.
  function ring(S, q, off) {
    const cx = (q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4, cy = (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4;
    const ins = [], outs = [], perSide = [];
    for (let i = 0; i < 4; i++) {
      const p0 = q[i], p1 = q[(i + 1) % 4], dx = p1[0] - p0[0], dy = p1[1] - p0[1], L = Math.hypot(dx, dy); let nx = -dy / L, ny = dx / L;
      const mx = (p0[0] + p1[0]) / 2, my = (p0[1] + p1[1]) / 2; if ((cx - mx) * nx + (cy - my) * ny < 0) { nx = -nx; ny = -ny; }
      const si = [], so = [];
      for (let k = 0; k < 20; k++) {
        const tt = 0.15 + 0.7 * k / 19, bx = p0[0] + dx * tt, by = p0[1] + dy * tt;
        si.push(sample(S, bx + nx * off, by + ny * off, [0, 0, 0]).slice()); so.push(sample(S, bx - nx * off * 1.5, by - ny * off * 1.5, [0, 0, 0]).slice());
      }
      ins.push(...si); outs.push(so); perSide.push(si);
    }
    const m = [0, 1, 2].map(c => median(ins.map(v => v[c])));
    const mad = median(ins.map(v => cdist(v, m))), p80 = pct(ins.map(v => cdist(v, m)), 0.8);
    const con = Math.min(...outs.map(so => Math.min(1, median(so.map(v => cdist(v, m))) / 50)));
    return { score: 1 - Math.min(1, (0.5 * mad + 0.5 * p80) / 45), contrast: con };
  }
  // How much a side's edge keeps going past its corners. A card edge stops; wood grain or a table edge doesn't.
  function runOn(G, thr, p0, p1) {
    const dx = p1[0] - p0[0], dy = p1[1] - p0[1], L = Math.hypot(dx, dy); if (L < 8) return 0;
    const nx = -dy / L, ny = dx / L; let hit = 0, n = 0;
    for (const [a, sgn] of [[p1, 1], [p0, -1]]) for (let k = 1; k <= 10; k++) {
      const t = 0.03 + 0.15 * k / 10, bx = a[0] + sgn * dx * t, by = a[1] + sgn * dy * t;
      if (bx < 1 || by < 1 || bx >= G.w - 1 || by >= G.h - 1) continue; n++;
      for (let o = -1; o <= 1; o++) {
        const x = Math.round(bx + nx * o), y = Math.round(by + ny * o), i = y * G.w + x, m = G.mag[i];
        if (m >= thr * 0.6 && Math.abs(G.gx[i] * nx + G.gy[i] * ny) / (m || 1) > 0.85) { hit++; break; }
      }
    }
    return n ? hit / n : 0;
  }
  // If the quad found is the card's print frame, the card's cut edge runs parallel just outside it on every side.
  // Average the outward edge strength along each whole side: a real edge gives one clear peak; background texture averages out.
  // A shadow only shows on one or two sides, so at least three sides must agree.
  function expandToCard(S, q, G) {
    const st = quadStats(q), minSide = Math.min(st.left, st.right, st.top, st.bot);
    const lo = Math.max(2, minSide * 0.02), hi = Math.max(lo + 3, minSide * 0.11), steps = Math.ceil(hi + 4);
    const cx = (q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4, cy = (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4;
    const res = [];
    for (let i = 0; i < 4; i++) {
      const p0 = q[i], p1 = q[(i + 1) % 4], dx = p1[0] - p0[0], dy = p1[1] - p0[1], L = Math.hypot(dx, dy); let nx = -dy / L, ny = dx / L;
      const mx = (p0[0] + p1[0]) / 2, my = (p0[1] + p1[1]) / 2; if ((cx - mx) * nx + (cy - my) * ny > 0) { nx = -nx; ny = -ny; }
      const prof = new Float32Array(steps + 1), N = 40;
      for (let k = 0; k < N; k++) {
        const tt = 0.18 + 0.64 * k / (N - 1), bx = p0[0] + dx * tt, by = p0[1] + dy * tt;
        for (let s2 = 0; s2 <= steps; s2++) {
          const x = Math.round(bx + nx * s2), y = Math.round(by + ny * s2); if (x < 1 || y < 1 || x >= G.w - 1 || y >= G.h - 1) continue;
          const j = y * G.w + x; prof[s2] += Math.abs(G.gx[j] * nx + G.gy[j] * ny) / N;
        }
      }
      const sm = Array.from(prof, (v, j) => (prof[Math.max(0, j - 1)] + 2 * v + prof[Math.min(steps, j + 1)]) / 4);
      const base = median(sm.slice(Math.ceil(lo)));
      let best = -1, bv = 0;
      for (let j = Math.ceil(lo); j <= Math.floor(hi); j++) if (sm[j] >= sm[j - 1] && sm[j] >= sm[j + 1] && sm[j] > bv) { bv = sm[j]; best = j; }
      const prom = best > 0 ? bv / Math.max(1, base) : 0;
      let w = best;
      if (best > 0) { const a = sm[best - 1], b = sm[best], c = sm[best + 1], den = a - 2 * b + c; if (den) w = best + Math.max(-0.5, Math.min(0.5, 0.5 * (a - c) / den)); }
      // colour of the band (between frame and candidate edge) vs just beyond the edge
      let contrast = 0;
      if (best > 0) {
        const bandC = [], outC = [];
        for (let k = 0; k < 16; k++) {
          const tt = 0.2 + 0.6 * k / 15, bx = p0[0] + dx * tt, by = p0[1] + dy * tt;
          bandC.push(sample(S, bx + nx * w * 0.5, by + ny * w * 0.5, [0, 0, 0]).slice()); outC.push(sample(S, bx + nx * (w + 3), by + ny * (w + 3), [0, 0, 0]).slice());
        }
        contrast = cdist([0, 1, 2].map(ch => median(bandC.map(v => v[ch]))), [0, 1, 2].map(ch => median(outC.map(v => v[ch]))));
      }
      res.push({ w, prom, nx, ny, contrast });
    }
    if (globalThis.__dbgExpand) console.log('expand', res.map(r => [+r.w.toFixed(1), +r.prom.toFixed(2), Math.round(r.contrast)]), 'lo/hi', lo.toFixed(1), hi.toFixed(1));
    const strong = res.filter(r => r.w > 0 && r.prom >= 2.2).length;
    if (strong < 2 || res.some(r => !(r.w > 0) || r.prom < 1.35 || r.contrast < 15)) return null;
    const ws = res.map(r => r.w); if (Math.max(...ws) / Math.min(...ws) > 2.2) return null;
    const lines = res.map((r, i) => { const p0 = q[i], p1 = q[(i + 1) % 4], L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      return { x: p0[0] + r.nx * r.w, y: p0[1] + r.ny * r.w, dx: (p1[0] - p0[0]) / L, dy: (p1[1] - p0[1]) / L }; });
    const nq = [intersect(lines[3], lines[0]), intersect(lines[0], lines[1]), intersect(lines[1], lines[2]), intersect(lines[2], lines[3])];
    if (nq.some(p => !p)) return null;
    const ns = quadStats(nq), r0 = ns.aspect > 1 ? 1 / ns.aspect : ns.aspect;
    return Math.abs(r0 - CW / CH) < 0.05 ? nq : null;
  }
  function findCardQuad(img, maxDim, opts) {
    opts = opts || {};
    const sm = downscale(img, maxDim || 480), S = sm.img, G = gradients(S), E = edgePixels(G);
    if (E.pts.length < 50) return null;
    const { vert, hori } = houghLines(G, E);
    if (vert.length < 2 || hori.length < 2) return null;
    const W0 = S.width, H0 = S.height, area0 = W0 * H0, cands = [];
    for (let a = 0; a < vert.length; a++) for (let b = a + 1; b < vert.length; b++) {
      let L = vert[a], R = vert[b];
      if (lineX(L, H0 / 2) > lineX(R, H0 / 2)) { const t = L; L = R; R = t; }
      const wmid = lineX(R, H0 / 2) - lineX(L, H0 / 2); if (wmid < W0 * 0.12) continue;
      for (let c = 0; c < hori.length; c++) for (let d = c + 1; d < hori.length; d++) {
        let T = hori[c], B = hori[d];
        if (lineY(T, W0 / 2) > lineY(B, W0 / 2)) { const t = T; T = B; B = t; }
        const q = [meet(L, T), meet(R, T), meet(R, B), meet(L, B)];
        if (q.some(p => !p || p[0] < -W0 * 0.03 || p[1] < -H0 * 0.03 || p[0] > W0 * 1.03 || p[1] > H0 * 1.03)) continue;
        const st = quadStats(q), ar = st.aspect, area = polyArea(q);
        const portrait = ar > 0.6 && ar < 0.84, landscape = ar > 1.19 && ar < 1.67;
        if (!portrait && (!landscape || opts.portrait)) continue;
        if (area < area0 * 0.05) continue;
        if (Math.max(st.keyV, 1 / st.keyV, st.keyH, 1 / st.keyH) > 1.3) continue;
        const sup = [support(G, E.thr, q[0], q[1]), support(G, E.thr, q[1], q[2]), support(G, E.thr, q[2], q[3]), support(G, E.thr, q[3], q[0])];
        const mn = Math.min(...sup), mean = (sup[0] + sup[1] + sup[2] + sup[3]) / 4;
        if (mn < 0.45) continue;
        const target = portrait ? CW / CH : CH / CW, aspPen = (1 - Math.min(0.5, Math.abs(ar - target) * 2)) * (portrait ? 1 : 0.75);
        const off = Math.max(1.5, Math.min(st.left, st.right, st.top, st.bot) * 0.016);
        const rg = ring(S, q, off);
        const run = [0, 1, 2, 3].map(i => runOn(G, E.thr, q[i], q[(i + 1) % 4])), excl = 1 - Math.max(...run) * 0.6 - (run.reduce((a, b) => a + b, 0) / 4) * 0.4;
        const score = (0.6 * mn + 0.4 * mean) * aspPen * (0.3 + 0.5 * rg.score + 0.2 * rg.contrast) * (0.4 + 0.6 * Math.max(0, excl));
        cands.push({ q, score, area, sup: mean });
      }
    }
    if (!cands.length) return null;
    cands.sort((x, y) => y.score - x.score); if (typeof globalThis !== "undefined") globalThis.__cands = { cands, sm, vert, hori };
    // The card's inner print frame is also card-shaped; prefer the largest well-supported quad (the cut edge).
    const top = cands[0].score, good = cands.filter(c => c.score >= top * 0.93);
    good.sort((x, y) => y.area - x.area);
    const pick = good[0], k = 1 / sm.scale;
    const grown = expandToCard(S, pick.q, G), fq = grown || pick.q;
    return { quad: orderPortrait(fq.map(p => [p[0] * k, p[1] * k])), score: pick.score, n: cands.length, grown: !!grown };
  }


  // Full-resolution check: is there an even band of one colour (a card border) around the quad, ending at the same kind
  // of step on all four sides within 1.2–6.5 mm? Then the quad was the print frame and the step is the card's cut edge.
  function expandFull(img, q, relaxed) {
    const st = quadStats(q), ppm = ((st.left + st.right) / 2) / (CH - 5.5);   // inner frame is ~5.5 mm shorter than the card
    const maxS = Math.ceil(8.2 * ppm), cx = (q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4, cy = (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4, t = [0, 0, 0];
    const out = [];
    for (let i = 0; i < 4; i++) {
      const p0 = q[i], p1 = q[(i + 1) % 4], dx = p1[0] - p0[0], dy = p1[1] - p0[1], L = Math.hypot(dx, dy); let nx = -dy / L, ny = dx / L;
      const mx = (p0[0] + p1[0]) / 2, my = (p0[1] + p1[1]) / 2; if ((cx - mx) * nx + (cy - my) * ny > 0) { nx = -nx; ny = -ny; }
      const prof = [], N = 30;
      for (let s2 = 0; s2 <= maxS + 4; s2++) {
        const acc = [0, 0, 0];
        for (let k = 0; k < N; k++) { const tt = 0.2 + 0.6 * k / (N - 1); sample(img, p0[0] + dx * tt + nx * s2, p0[1] + dy * tt + ny * s2, t); acc[0] += t[0] / N; acc[1] += t[1] / N; acc[2] += t[2] / N; }
        prof.push(acc);
      }
      const inside = [0, 0, 0]; for (let k = 0; k < N; k++) { const tt = 0.2 + 0.6 * k / (N - 1); sample(img, p0[0] + dx * tt - nx * 3, p0[1] + dy * tt - ny * 3, t); inside[0] += t[0] / N; inside[1] += t[1] / N; inside[2] += t[2] / N; }
      const a0 = Math.max(2, Math.round(0.15 * ppm)), a1 = Math.max(a0 + 2, Math.round(0.8 * ppm));
      const band = [0, 1, 2].map(ch => median(prof.slice(a0, a1 + 1).map(v => v[ch])));
      const noise = median(prof.slice(a0, a1 + 1).map(v => cdist(v, band)));
      const T = Math.max(7, 4 * noise + 3);
      let w = -1;
      // the edge is where the colour leaves the band and stays away for 1.1 mm (printed text in a border is shorter and returns)
      const sus = Math.max(3, Math.round(1.1 * ppm));
      for (let s2 = Math.round(1.2 * ppm); s2 <= Math.round(6.5 * ppm); s2++) {
        let away = true; for (let j = 0; j < sus; j++) if (cdist(prof[Math.min(prof.length - 1, s2 + j)], band) <= T) { away = false; break; }
        if (away) {
          const d0 = cdist(prof[s2 - 1], band), d1 = cdist(prof[s2], band), mid = T / 2 + 0.5 * (Math.min(d1, 60) - T / 2);
          w = s2 - 1 + Math.max(0, Math.min(1, (mid - d0) / Math.max(1e-3, d1 - d0))); break;
        }
      }
      out.push({ w, nx, ny, frameStep: cdist(inside, band), prof });
    }
    // A side that disagrees with the others (printed text or a shadow in its band): take the strongest step near their width.
    const okW = out.filter(o => o.w > 0).map(o => o.w);
    if (okW.length >= 3) {
      out.forEach((o, i) => {
        const others = out.filter((u, j) => j !== i && u.w > 0).map(u => u.w); if (others.length < 3) return;
        const prior = median(others);
        if (o.w > 0 && Math.abs(o.w - prior) <= 0.35 * prior) return;
        let best = -1, bv = 0; const P = o.prof;
        for (let s2 = Math.max(Math.round(1.0 * ppm), Math.round(prior - 1.2 * ppm)); s2 <= Math.min(Math.round(6.5 * ppm), Math.round(prior + 1.2 * ppm)); s2++) {
          // lasting change: mean colour of the 0.4 mm after vs the 0.4 mm before (thin printed text is only a short bump)
          const win = Math.max(3, Math.round(0.4 * ppm)), avg = (a, b) => { const r = [0, 0, 0]; let n = 0; for (let j = Math.max(0, a); j <= Math.min(P.length - 1, b); j++) { r[0] += P[j][0]; r[1] += P[j][1]; r[2] += P[j][2]; n++; } return r.map(v => v / Math.max(1, n)); };
          const v = cdist(avg(s2 + 1, s2 + win), avg(s2 - win, s2 - 1)); if (v > bv) { bv = v; best = s2; }
        }
        if (best > 0 && bv > 6) o.w = best;
      });
    }
    if (globalThis.__dbgExpand) console.log('expandFull', out.map(o => [+(o.w / ppm).toFixed(2), Math.round(o.frameStep)]), 'ppm', ppm.toFixed(1));
    if (relaxed) {
      // user asked to snap outward: sides without a clear step take the median of the sides that have one
      const found = out.filter(o => o.w > 0).map(o => o.w); if (found.length < 2) return null;
      const m = median(found); out.forEach(o => { if (!(o.w > 0)) o.w = m; });
    } else if (out.some(o => o.w < 0 || o.frameStep < 25)) return null;
    const ws = out.map(o => o.w); if (Math.max(...ws) / Math.min(...ws) > 2.5) return null;
    const lines = out.map((o, i) => { const p0 = q[i], p1 = q[(i + 1) % 4], L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      return { x: p0[0] + o.nx * o.w, y: p0[1] + o.ny * o.w, dx: (p1[0] - p0[0]) / L, dy: (p1[1] - p0[1]) / L }; });
    const nq = [intersect(lines[3], lines[0]), intersect(lines[0], lines[1]), intersect(lines[1], lines[2]), intersect(lines[2], lines[3])];
    if (nq.some(p => !p)) return null;
    const ns = quadStats(nq), r0 = ns.aspect > 1 ? 1 / ns.aspect : ns.aspect;
    return Math.abs(r0 - CW / CH) < (relaxed ? 0.08 : 0.045) ? nq : null;
  }

  // Full detection on a working image (~1600-2400px). opts.rough: quad guess in the same coords.
  function detectCard(img, opts) {
    opts = opts || {};
    const rand = rng(img.width * 7919 + img.height);
    let rq = opts.rough, info = {}, viaHough = false;
    const maxDim = Math.max(img.width, img.height);
    if (!rq) {
      const hq = findCardQuad(img);
      if (hq) { rq = hq.quad; info = hq; viaHough = true; }
      else {
        const sm = downscale(img, 420), r = roughQuad(sm.img);
        if (!r) return { ok: false, reason: 'no-card' };
        info = r; rq = r.quad.map(p => [p[0] / sm.scale, p[1] / sm.scale]);
      }
    }
    let band = opts.band || (viaHough ? Math.max(8, maxDim * 0.012) : Math.max(10, maxDim * 0.025));
    const near = viaHough || !!opts.near;
    // When snapping to the nearest edge, never search further than ~0.9 mm: the print border is always wider than that.
    if (near) band = Math.min(band, Math.max(4, 0.9 * quadStats(rq).pxPerMm));
    let res = refine(img, rq, band, rand, near);
    if (!res) return { ok: false, reason: 'edges', rough: rq };
    const res2 = refine(img, res.quad, Math.max(near ? 3 : 6, band * (near ? 0.5 : 0.35)), rand, near);
    if (res2) res = res2;
    let expanded = false;
    if (opts.expand !== false) {
      const big = expandFull(img, res.quad);
      if (big) {
        const r3 = refine(img, big, Math.max(3, 0.5 * quadStats(big).pxPerMm), rand, true);
        res = r3 && r3.inl > 0.5 ? r3 : { quad: big, inl: res.inl, edgeWidthPx: res.edgeWidthPx };
        expanded = true;
      }
    }
    const st = quadStats(res.quad);
    const aspectOk = Math.abs(st.aspect - CW / CH) < 0.07;
    return { ok: aspectOk && res.inl > 0.5, quad: res.quad, conf: res.inl, aspect: st.aspect, stats: st, edgeWidthMm: res.edgeWidthPx / st.pxPerMm, rough: rq, info, expanded, reason: aspectOk ? '' : 'aspect' };
  }

  function toCanonical(img, quad) { return warp(img, quad, W, H); }

  // --- Border (centering) measurement on canonical image ---
  function profileAt(c, side, along, i, out) {
    // pixel at depth i from the given edge, averaged across 3 px along the edge
    const d = c.data; let r = 0, g = 0, b = 0;
    for (let j = -1; j <= 1; j++) {
      let x, y;
      if (side === 0) { x = i; y = along + j; } else if (side === 1) { x = W - 1 - i; y = along + j; }
      else if (side === 2) { x = along + j; y = i; } else { x = along + j; y = H - 1 - i; }
      x = clamp(x, 0, W - 1); y = clamp(y, 0, H - 1); const p = (y * W + x) * 4; r += d[p]; g += d[p + 1]; b += d[p + 2];
    }
    out[0] = r / 3; out[1] = g / 3; out[2] = b / 3; return out;
  }
  // Largest sustained rise in an averaged distance profile (border colour -> frame).
  function meanStep(d, minD, maxD) {
    if (!d.length) return null; let best = 0, at = -1;
    for (let i = minD + 3; i < maxD - 3; i++) {
      const before = (d[i - 3] + d[i - 2] + d[i - 1]) / 3, after = (d[i + 1] + d[i + 2] + d[i + 3]) / 3, step = after - before;
      if (step > best) { best = step; at = i; }
    }
    return best > 10 ? at + 0.5 : null;
  }
  // side: 0=L 1=R 2=T 3=B
  function borderSide(c, side) {
    const n = 41, maxD = 11 * MM, minD = Math.round(1.0 * MM), res = [], bcs = [];
    const span = side < 2 ? H : W, prof = [], meanD = [];
    for (let k = 0; k < n; k++) {
      const along = Math.round(span * (0.14 + 0.72 * k / (n - 1)));
      prof.length = 0;
      for (let i = 0; i <= maxD + 3; i++) prof.push(profileAt(c, side, along, i, [0, 0, 0]));
      const s0 = Math.round(0.45 * MM), s1 = Math.round(1.1 * MM);
      const bc = [0, 1, 2].map(ch => median(prof.slice(s0, s1 + 1).map(v => v[ch])));
      const d = prof.map(v => cdist(v, bc));
      for (let i = 0; i < d.length; i++) meanD[i] = (meanD[i] || 0) + d[i] / n;
      const ds = d.map((v, i) => (d[Math.max(0, i - 1)] + v + d[Math.min(d.length - 1, i + 1)]) / 3);
      const thr = Math.max(26, 0.45 * pct(ds.slice(minD, maxD), 0.9));
      let e = -1;
      for (let i = minD; i < maxD; i++) if (ds[i] > thr && ds[i + 1] > thr && ds[i + 2] > thr) { e = i; break; }
      if (e < 0) continue;
      const base = median(ds.slice(Math.round(0.4 * MM), Math.max(Math.round(0.4 * MM) + 2, e - 2)));
      const plat = median(ds.slice(e, e + 6)), lvl = (base + plat) / 2;
      let pos = e;
      for (let i = Math.max(1, e - 4); i <= e + 3; i++) { if (ds[i - 1] <= lvl && ds[i] > lvl) { pos = i - 1 + (lvl - ds[i - 1]) / (ds[i] - ds[i - 1] || 1); break; } }
      res.push(pos + 0.5); bcs.push(bc);
    }
    const color = bcs.length ? [0, 1, 2].map(ch => median(bcs.map(v => v[ch]))) : [128, 128, 128];
    const meanPos = meanStep(meanD, minD, maxD);
    if (res.length < 6) return meanPos ? { px: meanPos, mm: meanPos / MM, conf: 0.3, spread: 0, samples: res, color, via: 'mean' } : { px: null, conf: 0, samples: res, color };
    const m = median(res), mad = median(res.map(v => Math.abs(v - m)));
    const tol = Math.max(1.5, 2.5 * mad), inl = res.filter(v => Math.abs(v - m) <= tol);
    let px = inl.reduce((a, b) => a + b, 0) / inl.length, conf = inl.length / n, via = 'lines';
    // Low agreement between scan lines: fall back to the step in the averaged profile.
    if (conf < 0.5 && meanPos) { px = meanPos; via = 'mean'; conf = Math.max(conf, 0.35); }
    return { px, mm: px / MM, conf, spread: mad / MM, samples: res, color, via };
  }
  function measureBorders(c) {
    const s = [0, 1, 2, 3].map(i => borderSide(c, i));
    return { L: s[0], R: s[1], T: s[2], B: s[3] };
  }
  function share(a, b) { return 100 * Math.max(a, b) / (a + b); }
  function centering(b) {
    const lr = share(b.L, b.R), tb = share(b.T, b.B);
    return { lr: b.L >= b.R ? [lr, 100 - lr] : [100 - lr, lr], tb: b.T >= b.B ? [tb, 100 - tb] : [100 - tb, tb], lrWorst: lr, tbWorst: tb, worst: Math.max(lr, tb) };
  }

  // --- Corners / edges whitening and border-surface anomalies ---
  function insideDist(x, y) {
    const r = R_MM * MM, px = x + 0.5, py = y + 0.5;
    const inX = px < r || px > W - r, inY = py < r || py > H - r;
    if (inX && inY) { const cx = px < r ? r : W - r, cy = py < r ? r : H - r; return r - Math.hypot(px - cx, py - cy); }
    return Math.min(px, W - px, py, H - py);
  }
  // Static geometry of the straightened card: distance inside the edge, nearest side, corner zone.
  let GEO = null;
  function geo() {
    if (GEO) return GEO;
    const N = W * H, dd = new Float32Array(N), sd = new Uint8Array(N), cr = new Int8Array(N), Z = 6 * MM;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, dl = x, dr = W - 1 - x, dt = y, db = H - 1 - y, m = Math.min(dl, dr, dt, db);
      dd[i] = insideDist(x, y); sd[i] = m === dl ? 0 : m === dr ? 1 : m === dt ? 2 : 3;
      cr[i] = (x < Z || x >= W - Z) && (y < Z || y >= H - Z) ? (y < Z ? (x < Z ? 0 : 1) : (x < Z ? 3 : 2)) : -1;
    }
    GEO = { dd, sd, cr, Z }; return GEO;
  }
  const SIDE_TO_EDGE = [3, 1, 0, 2];               // L,R,T,B -> edges listed T,R,B,L
  const CORNER_SIDES = [[0, 2], [1, 2], [1, 3], [0, 3]]; // TL,TR,BR,BL -> adjacent sides
  // Whitening = edge pixels clearly whiter than that edge's own typical colour, in clusters (holo sparkle is scattered single pixels).
  // Surface = spots in the plain border band; sides whose band has artwork or holo pattern in it are not assessed.
  function analyzeCondition(c, borders) {
    const { dd, sd, cr } = geo(), d = c.data, N = W * H;
    const SK = ['L', 'R', 'T', 'B'], bw = SK.map(k => borders[k].px || 30);
    const s0 = 0.25 * MM, s1 = 1.0 * MM, b0 = 1.3 * MM;
    const strip = [[], [], [], []], band = [[], [], [], []];
    // Local brightness along each edge in 5 mm steps, so a lighting gradient or broad glare raises its own reference
    const SEG = 5 * MM, along = (i, k) => k < 2 ? (i / W) | 0 : i % W, segL = [[], [], [], []];
    for (let i = 0; i < N; i += 2) {
      const v = dd[i]; if (v < s0 || v > s1 || cr[i] >= 0) continue; const k = sd[i], g = Math.floor(along(i, k) / SEG), p = i * 4;
      (segL[k][g] = segL[k][g] || []).push((d[p] + d[p + 1] + d[p + 2]) / 3);
    }
    // Segments inside a corner zone have no samples of their own: they borrow the nearest segment along the same edge.
    const locL = segL.map(arr => { const o = Array.from(arr, a => a && a.length > 8 ? pct(a, 0.4) : null); for (let g = 0; g < o.length; g++) if (o[g] == null) { for (let r = 1; r < o.length; r++) { const a2 = o[g - r] != null ? o[g - r] : o[g + r]; if (a2 != null) { o[g] = a2; break; } } } return o; });
    for (let i = 0; i < N; i += 3) {
      const v = dd[i]; if (v < 0) continue; const p = i * 4, col = [d[p], d[p + 1], d[p + 2]];
      if (v >= s0 && v <= s1 && cr[i] < 0) strip[sd[i]].push(col);
      else if (v > b0 && v < bw[sd[i]] - 0.6 * MM) band[sd[i]].push(col);
    }
    const med = arr => arr.length ? [0, 1, 2].map(ch => median(arr.map(v => v[ch]))) : [128, 128, 128];
    const sref = strip.map(med), bmed = band.map(med);
    const bvar = band.map((arr, k) => arr.length ? median(arr.map(v => cdist(v, bmed[k]))) : 99);
    const bp90 = band.map((arr, k) => arr.length ? pct(arr.map(v => cdist(v, bmed[k])), 0.9) : 99);
    const skip = band.map((arr, k) => arr.length < 200 || bvar[k] > 16 || bp90[k] > 38);
    const cref = CORNER_SIDES.map(([a, b2]) => [0, 1, 2].map(ch => (sref[a][ch] + sref[b2][ch]) / 2));
    const candW = new Uint8Array(N), candS = new Uint8Array(N), mask = new Uint8Array(N);
    const zt = { c: [0, 0, 0, 0], e: [0, 0, 0, 0], s: [0, 0, 0, 0] }, zw = { c: [0, 0, 0, 0], e: [0, 0, 0, 0], s: [0, 0, 0, 0] };
    let glare = 0, tot = 0; const cg = [0, 0, 0, 0];
    for (let i = 0; i < N; i++) {
      const v = dd[i]; if (v < 0) continue; tot++;
      const p = i * 4, r = d[p], g = d[p + 1], b = d[p + 2], mn = Math.min(r, g, b), mx = Math.max(r, g, b);
      const isGlare = mn > 246 && mx >= 252; if (isGlare) glare++;
      if (v >= s0 && v <= s1) {
        const ref = cr[i] >= 0 ? cref[cr[i]] : sref[sd[i]], m0 = Math.min(ref[0], ref[1], ref[2]), L0 = (ref[0] + ref[1] + ref[2]) / 3;
        const wh = (mn - m0) / (256 - m0), L = (r + g + b) / 3, k = sd[i], loc = locL[k][Math.floor(along(i, k) / SEG)];
        // Whitening is pale and grey-white (low colour), brighter than both the edge overall and its own neighbourhood.
        // Holo sparkle is colourful; glare and uneven light lift the neighbourhood too. Holo/artwork borders need a stronger signal.
        // "Off-white" test: a whitened pixel is the edge colour mixed with white, so it sits on the line from the edge colour to white.
        const holo = skip[k], vx = 255 - ref[0], vy = 255 - ref[1], vz = 255 - ref[2], ux = r - ref[0], uy = g - ref[1], uz = b - ref[2];
        const t = (ux * vx + uy * vy + uz * vz) / Math.max(1, vx * vx + vy * vy + vz * vz), off = Math.hypot(ux - t * vx, uy - t * vy, uz - t * vz);
        if (wh > (holo ? 0.42 : 0.3) && L > L0 + (holo ? 28 : 18) && mn > 140 && off < (holo ? 28 : 40) && (loc == null || L > loc + (holo ? 20 : 14))) candW[i] = 1;
        if (cr[i] >= 0) zt.c[cr[i]]++; else zt.e[SIDE_TO_EDGE[sd[i]]]++;
      } else if (v > b0 && v < bw[sd[i]] - 0.6 * MM && !skip[sd[i]]) {
        zt.s[sd[i]]++;
        if (isGlare) { mask[i] = 3; if (cr[i] >= 0) cg[cr[i]]++; }
        else if (cdist([r, g, b], bmed[sd[i]]) > 45) candS[i] = 1;
      }
    }
    // keep only clustered candidates: at least 5 of the 3x3 neighbourhood
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x; if (!candW[i] && !candS[i]) continue;
      const arr = candW[i] ? candW : candS; let n = 0;
      for (let oy = -W; oy <= W; oy += W) for (let ox = -1; ox <= 1; ox++) n += arr[i + oy + ox];
      if (n < (candW[i] ? 6 : 7)) continue;
      if (candW[i]) { mask[i] = 1; if (cr[i] >= 0) zw.c[cr[i]]++; else zw.e[SIDE_TO_EDGE[sd[i]]]++; }
      else { mask[i] = 2; zw.s[sd[i]]++; }
    }
    // Group flagged pixels into spots. Real whitening starts at the cut edge, so a whitening spot that never
    // reaches the outer 0.45 mm is dropped (holo sparkle and reflections sit further in).
    const zkey = i => mask[i] === 1 ? (cr[i] >= 0 ? 'c' + cr[i] : 'e' + SIDE_TO_EDGE[sd[i]]) : 's' + sd[i];
    const seen = new Uint8Array(N), spots = [], stack = [], touch = s0 + 0.2 * MM;
    for (let i0 = 0; i0 < N; i0++) {
      if (!mask[i0] || mask[i0] === 3 || seen[i0]) continue;
      const val = mask[i0], px = []; let minV = 1e9; stack.push(i0); seen[i0] = 1;
      while (stack.length) {
        const i = stack.pop(); px.push(i); if (dd[i] < minV) minV = dd[i];
        const x = i % W, y = (i / W) | 0;
        for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
          const xx = x + ox, yy = y + oy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
          const j = yy * W + xx; if (!seen[j] && mask[j] === val) { seen[j] = 1; stack.push(j); }
        }
      }
      if (val === 1 && minV > touch) {
        for (const i of px) { mask[i] = 0; if (cr[i] >= 0) zw.c[cr[i]]--; else zw.e[SIDE_TO_EDGE[sd[i]]]--; }
        continue;
      }
      let x0 = W, y0 = H, x1 = 0, y1 = 0, sx = 0, sy = 0;
      for (const i of px) { const x = i % W, y = (i / W) | 0; sx += x; sy += y; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (val === 1) {
        // Glare spills inward; whitening stops at the edge. Compare the plain border just inside this spot with the border overall.
        const k = sd[px[0]], bl = (bmed[k][0] + bmed[k][1] + bmed[k][2]) / 3, ex = 2 * MM; let a = 0, n = 0;
        for (let y = Math.max(0, y0 - ex); y <= Math.min(H - 1, y1 + ex); y += 2) for (let x = Math.max(0, x0 - ex); x <= Math.min(W - 1, x1 + ex); x += 2) {
          const j = y * W + x, v = dd[j]; if (v < b0 || v > b0 + 1.2 * MM) continue; const p = j * 4; a += (d[p] + d[p + 1] + d[p + 2]) / 3; n++;
        }
        if (n > 20 && a / n > bl + 25) { for (const i of px) { mask[i] = 3; if (cr[i] >= 0) zw.c[cr[i]]--; else zw.e[SIDE_TO_EDGE[sd[i]]]--; } continue; }
      }
      spots.push({ key: zkey(px[0]), x: sx / px.length, y: sy / px.length, x0, y0, x1, y1, n: px.length });
    }
    spots.sort((a, b) => b.n - a.n);
    // A corner or edge where most of the strip lights up is a lighting problem (glare, uneven light), not whitening.
    const LIGHT = 0.35, lightC = zw.c.map((w, i) => zt.c[i] && w / zt.c[i] > LIGHT), lightE = zw.e.map((w, i) => zt.e[i] && w / zt.e[i] > LIGHT);
    for (let i = 0; i < N; i++) if (mask[i] === 1 && (cr[i] >= 0 ? lightC[cr[i]] : lightE[SIDE_TO_EDGE[sd[i]]])) mask[i] = 3;
    const spotsOut = spots.filter(sp => !(sp.key[0] === 'c' ? lightC[+sp.key[1]] : sp.key[0] === 'e' ? lightE[+sp.key[1]] : false));
    let sa = 0, sn = 0; for (let k = 0; k < 4; k++) if (!skip[k]) { sa += zw.s[k]; sn += zt.s[k]; }
    return {
      spots: spotsOut,
      corners: zw.c.map((w, i) => ({ frac: lightC[i] ? 0 : zt.c[i] ? w / zt.c[i] : 0, glare: cg[i] > 25, light: !!lightC[i] })),
      edges: zw.e.map((w, i) => ({ frac: lightE[i] ? 0 : zt.e[i] ? w / zt.e[i] : 0, light: !!lightE[i] })),
      surface: { frac: sn ? sa / sn : 0, sides: SK.map((k, i) => ({ a: zw.s[i], n: zt.s[i], skipped: skip[i] })) },
      glare: tot ? glare / tot : 0,
      mask
    };
  }
  // Pixel positions of flagged defects in one zone: kind 'c' corner (0..3 TL,TR,BR,BL), 'e' edge (0..3 T,R,B,L), 's' surface side (0..3 L,R,T,B)
  function zoneCenter(cond, kind, idx) {
    const { sd, cr } = geo(), m = cond.mask, xs = [], ys = [];
    for (let i = 0; i < m.length; i++) {
      const v = m[i]; if (!v) continue;
      const ok = kind === 'c' ? v === 1 && cr[i] === idx : kind === 'e' ? v === 1 && cr[i] < 0 && SIDE_TO_EDGE[sd[i]] === idx : v === 2 && sd[i] === idx;
      if (ok) { xs.push(i % W); ys.push((i / W) | 0); }
    }
    return xs.length ? [median(xs), median(ys), xs.length] : null;
  }

  function stillQuality(det, c) {
    // brightness on canonical image
    const d = c.data; let s = 0, n = 0;
    for (let y = 0; y < H; y += 4) for (let x = 0; x < W; x += 4) { const p = (y * W + x) * 4; s += (d[p] + d[p + 1] + d[p + 2]) / 3; n++; }
    const st = det.stats;
    return {
      brightness: s / n,
      pxPerMm: st.pxPerMm,
      keystone: Math.max(Math.abs(1 - st.keyV), Math.abs(1 - st.keyH)),
      angle: st.angle,
      edgeWidthMm: det.edgeWidthMm,
      conf: det.conf
    };
  }

  const api = { expandFull, findCardQuad, MM, CW, CH, W, H, R_MM, mkImg, median, downscale, sample, homography, applyH, warp, roughQuad, detectCard, refine, quadStats, toCanonical, measureBorders, borderSide, centering, share, analyzeCondition, zoneCenter, geo, stillQuality, insideDist, orderPortrait, rng };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CV = api;
})(typeof window !== 'undefined' ? window : globalThis);
