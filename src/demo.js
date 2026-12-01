/* Synthetic demo card + photo generator (used for the in-app example and for tests). */
(function (root) {
  'use strict';
  const K = 12; // px per mm when drawing the card face

  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

  // spec: {L,R,T,B} border widths in mm, wear: [{corner:0..3, amt}], nick:{edge, at, len}
  function makeCardCanvas(createCanvas, side, spec) {
    const w = 63 * K, h = 88 * K, cv = createCanvas(w, h), ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, w, h);
    rr(ctx, 0, 0, w, h, 3 * K); ctx.save(); ctx.clip();
    const L = spec.L * K, R = spec.R * K, T = spec.T * K, B = spec.B * K;
    if (side === 'front') {
      ctx.fillStyle = '#F1CB2E'; ctx.fillRect(0, 0, w, h);
      const fw = w - L - R, fh = h - T - B;
      const g = ctx.createLinearGradient(0, T, 0, h - B); g.addColorStop(0, '#9fd3a5'); g.addColorStop(1, '#5aa27a');
      rr(ctx, L, T, fw, fh, 1.2 * K); ctx.fillStyle = g; ctx.fill();
      // name bar
      ctx.fillStyle = '#1d2a22'; ctx.font = `bold ${4 * K}px sans-serif`; ctx.fillText('Mossling', L + 3 * K, T + 6 * K);
      ctx.font = `bold ${3.2 * K}px sans-serif`; ctx.fillText('HP 70', L + fw - 15 * K, T + 6 * K);
      // art window
      const ax = L + 3 * K, ay = T + 8 * K, aw = fw - 6 * K, ah = 36 * K;
      ctx.fillStyle = '#c9b06a'; ctx.fillRect(ax - 0.8 * K, ay - 0.8 * K, aw + 1.6 * K, ah + 1.6 * K);
      const sky = ctx.createLinearGradient(0, ay, 0, ay + ah); sky.addColorStop(0, '#7ec8f0'); sky.addColorStop(0.65, '#d6f1ff'); sky.addColorStop(0.66, '#7fbf5e'); sky.addColorStop(1, '#3f8b3e');
      ctx.fillStyle = sky; ctx.fillRect(ax, ay, aw, ah);
      ctx.fillStyle = '#3d7b47'; ctx.beginPath(); ctx.ellipse(ax + aw * 0.5, ay + ah * 0.62, aw * 0.22, ah * 0.25, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f4f9ef'; ctx.beginPath(); ctx.arc(ax + aw * 0.44, ay + ah * 0.55, 2.2 * K, 0, 7); ctx.arc(ax + aw * 0.56, ay + ah * 0.55, 2.2 * K, 0, 7); ctx.fill();
      ctx.fillStyle = '#18211b'; ctx.beginPath(); ctx.arc(ax + aw * 0.44, ay + ah * 0.56, 1 * K, 0, 7); ctx.arc(ax + aw * 0.56, ay + ah * 0.56, 1 * K, 0, 7); ctx.fill();
      // attack text blocks
      ctx.fillStyle = 'rgba(20,35,25,.75)';
      for (let i = 0; i < 6; i++) ctx.fillRect(L + 4 * K, T + 49 * K + i * 4.2 * K, fw * (i % 3 === 0 ? 0.55 : 0.8), 1.6 * K);
      ctx.font = `${2 * K}px sans-serif`; ctx.fillText('Illus. Demo   001/100', L + 3 * K, h - B - 2.2 * K);
    } else {
      ctx.fillStyle = '#2C5FB4'; ctx.fillRect(0, 0, w, h);
      const fw = w - L - R, fh = h - T - B;
      const g = ctx.createRadialGradient(w / 2, h / 2, 2 * K, w / 2, h / 2, 40 * K);
      g.addColorStop(0, '#a9d2ff'); g.addColorStop(0.3, '#4a8be0'); g.addColorStop(0.75, '#16397e'); g.addColorStop(1, '#0a1d47');
      ctx.save(); ctx.beginPath(); ctx.rect(L, T, fw, fh); ctx.clip();
      ctx.fillStyle = g; ctx.fillRect(L, T, fw, fh);
      ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 1.4 * K;
      for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(w / 2, h / 2, (6 + i * 5) * K, i * 0.7, i * 0.7 + 2.4); ctx.stroke(); }
      ctx.fillStyle = '#f5f7fb'; ctx.font = `bold ${6 * K}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText('PREGRADE', w / 2, h / 2 + 2 * K);
      ctx.textAlign = 'start'; ctx.restore();
    }
    ctx.restore();
    // wear: whitening along the outer edge near chosen corners
    ctx.save(); rr(ctx, 0, 0, w, h, 3 * K); ctx.clip();
    ctx.strokeStyle = '#f7f5ee';
    for (const wr of (spec.wear || [])) {
      ctx.lineWidth = wr.amt * K; const r = 3 * K;
      const cx = wr.corner === 0 || wr.corner === 3 ? r : w - r, cy = wr.corner < 2 ? r : h - r;
      const a0 = [Math.PI, 1.5 * Math.PI, 0, 0.5 * Math.PI][wr.corner];
      ctx.beginPath(); ctx.arc(cx, cy, r, a0 + 0.15, a0 + Math.PI / 2 - 0.15); ctx.stroke();
    }
    if (spec.nick) { ctx.fillStyle = '#f7f5ee'; const n = spec.nick; if (n.edge === 2) ctx.fillRect(n.at * K, h - n.depth * K, n.len * K, n.depth * K); else ctx.fillRect(w - n.depth * K, n.at * K, n.depth * K, n.len * K); }
    ctx.restore();
    return cv;
  }

  // Compose a "photo": background + card placed by quad (perspective), noise, mild blur.
  function composePhoto(card, quad, pw, ph, seed, CV, bgImg) {
    const out = CV.mkImg(pw, ph), o = out.data;
    let s = seed >>> 0 || 7; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    // inverse homography photo -> card
    const Hm = CV.homography(quad, [[0, 0], [card.width, 0], [card.width, card.height], [0, card.height]]);
    const t = [0, 0, 0], cd = card.data, cw = card.width, ch = card.height;
    for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) {
      const p = (y * pw + x) * 4;
      let r, g, b;
      if (bgImg) { const q = p; r = bgImg.data[q]; g = bgImg.data[q + 1]; b = bgImg.data[q + 2]; }
      else { const v = 38 + 14 * (x / pw) + 10 * (y / ph); r = v - 4; g = v; b = v + 8; }
      // supersample 2x2 for clean edges
      let ar = 0, ag = 0, ab = 0, aa = 0;
      for (let sy = 0; sy < 2; sy++) for (let sx = 0; sx < 2; sx++) {
        const u = CV.applyH(Hm, x + 0.25 + sx * 0.5, y + 0.25 + sy * 0.5);
        if (u[0] >= 0 && u[1] >= 0 && u[0] < cw && u[1] < ch) {
          const q = ((u[1] | 0) * cw + (u[0] | 0)) * 4, a = cd[q + 3] / 255;
          ar += cd[q] * a; ag += cd[q + 1] * a; ab += cd[q + 2] * a; aa += a;
        }
      }
      const a = aa / 4; r = r * (1 - a) + ar / 4; g = g * (1 - a) + ag / 4; b = b * (1 - a) + ab / 4;
      const nz = (rnd() - 0.5) * 7;
      o[p] = r + nz; o[p + 1] = g + nz; o[p + 2] = b + nz; o[p + 3] = 255;
    }
    // 3x3 box blur, light (lens softness)
    const c2 = new Uint8ClampedArray(o);
    for (let y = 1; y < ph - 1; y++) for (let x = 1; x < pw - 1; x++) for (let c = 0; c < 3; c++) {
      const p = (y * pw + x) * 4 + c;
      o[p] = (c2[p] * 4 + c2[p - 4] + c2[p + 4] + c2[p - pw * 4] + c2[p + pw * 4]) / 8;
    }
    return out;
  }

  const DEMO = {
    front: { L: 3.35, R: 2.65, T: 3.0, B: 3.2, wear: [{ corner: 1, amt: 1.0 }], nick: { edge: 2, at: 40, len: 1.2, depth: 0.45 } },
    back: { L: 4.6, R: 3.6, T: 4.2, B: 4.4, wear: [{ corner: 2, amt: 1.3 }, { corner: 3, amt: 0.8 }] },
    frontQuad: [[262, 196], [1018, 214], [1031, 1262], [246, 1250]],
    backQuad: [[250, 205], [1010, 190], [1028, 1240], [240, 1258]],
    pw: 1280, ph: 1460
  };

  const api = { K, makeCardCanvas, composePhoto, DEMO };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.DEMO = api;
})(typeof window !== 'undefined' ? window : globalThis);
