/* PreGrade grade estimator. Inputs are measurements; outputs are per-company estimates. */
(function (root) {
  'use strict';
  const fh = v => Math.floor(v * 2 + 1e-9) / 2;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  function interp(tab, x) { // tab: [[x,y],...] ascending x
    if (x <= tab[0][0]) return tab[0][1];
    for (let i = 1; i < tab.length; i++) if (x <= tab[i][0]) { const [x0, y0] = tab[i - 1], [x1, y1] = tab[i]; return y0 + (y1 - y0) * (x - x0) / (x1 - x0); }
    return tab[tab.length - 1][1];
  }
  // Defect fraction -> points (100..1000). Heuristic calibration, see notes in the app.
  const MAP = {
    corner: [[0, 1000], [0.004, 985], [0.012, 950], [0.03, 900], [0.06, 850], [0.10, 800], [0.15, 750], [0.22, 700], [0.30, 600], [0.40, 500], [0.6, 300], [1, 100]],
    edge: [[0, 1000], [0.002, 985], [0.006, 950], [0.015, 900], [0.03, 850], [0.06, 800], [0.10, 750], [0.16, 700], [0.25, 600], [0.4, 400], [1, 100]],
    surface: [[0, 1000], [0.008, 985], [0.015, 950], [0.025, 900], [0.04, 850], [0.07, 800], [0.12, 750], [0.2, 650], [0.35, 450], [1, 100]]
  };
  const sub = pts => pts >= 980 ? 10 : clamp(fh(pts / 100), 1, 9.5);

  // Centering tables: worst-axis larger share (e.g. 55 means 55/45). Checked 2026-11-20.
  const STANDARDS = {
    checked: '20 Nov 2026',
    PSA: { rows: [[10, 55, 75], [9, 60, 90], [8, 65, 90], [7, 70, 90], [6, 80, 90], [5, 85, 90], [3, 90, 90], [2, 100, 100]] },
    BGS: { rows: [[10, 52, 55], [9.5, 55, 60], [9, 60, 65], [8.5, 65, 70], [8, 70, 75], [7, 75, 80], [6, 80, 85], [5, 85, 90], [4, 90, 95], [3, 100, 100]] },
    CGC: { rows: [[10, 55, 75], [9.5, 57.5, 80], [9, 60, 90], [8.5, 62.5, 90], [8, 65, 90], [7, 70, 90], [6.5, 72.5, 90], [6, 75, 90], [5, 80, 90], [4.5, 85, 90], [3.5, 90, 95], [1, 100, 100]], pristine: [51, 52] },
    SGC: { rows: [[10, 55, 70], [9.5, 60, 80], [9, 65, 90], [8, 70, 90], [7, 75, 90], [6, 80, 90], [5, 85, 90], [4, 90, 90], [1, 100, 100]], pristine: [51, 55] },
    TAG: { gemFront: 55, gemBackTCG: 65 }
  };
  function cap(rows, f, b) { for (const [g, mf, mb] of rows) if (f <= mf + 0.25 && b <= mb + 0.25) return g; return 1; }

  const NAMES = {
    PSA: { 10: 'GEM MT', 9: 'MINT', 8: 'NM-MT', 7: 'NM', 6: 'EX-MT', 5: 'EX', 4: 'VG-EX', 3: 'VG', 2: 'GOOD', 1: 'PR' },
    BGS: { 10: 'Pristine', 9.5: 'Gem Mint', 9: 'Mint', 8.5: 'NM-MT+', 8: 'NM-MT', 7.5: 'NM+', 7: 'NM', 6.5: 'EX-MT+', 6: 'EX-MT', 5.5: 'EX+', 5: 'EX', 4.5: 'VG-EX+', 4: 'VG-EX', 3.5: 'VG+', 3: 'VG', 2.5: 'G+', 2: 'Good', 1.5: 'Fair', 1: 'Poor' },
    CGC: { 10: 'Gem Mint', 9.5: 'Mint+', 9: 'Mint', 8.5: 'NM/Mint+', 8: 'NM/Mint', 7.5: 'Near Mint+', 7: 'Near Mint', 6.5: 'Ex/NM+', 6: 'Ex/NM', 5.5: 'Excellent+', 5: 'Excellent', 4.5: 'VG/Ex+', 4: 'VG/Ex', 3.5: 'Very Good+', 3: 'Very Good', 2.5: 'Good+', 2: 'Good', 1.5: 'Fair', 1: 'Poor' },
    SGC: { 10: 'Gem Mint', 9.5: 'Mint+', 9: 'Mint', 8.5: 'NM-MT+', 8: 'NM-MT', 7.5: 'NM+', 7: 'NM', 6.5: 'EX-NM+', 6: 'EX-NM', 5.5: 'EX+', 5: 'EX', 4.5: 'VG-EX+', 4: 'VG-EX', 3.5: 'VG+', 3: 'VG', 2.5: 'G+', 2: 'Good', 1.5: 'Fair', 1: 'Poor' },
    TAG: { 10: 'Gem Mint', 9.5: 'Mint+', 9: 'Mint', 8.5: 'NM-MT+', 8: 'NM-MT', 7.5: 'NM+', 7: 'NM', 6.5: 'EX-MT+', 6: 'EX-MT', 5.5: 'EX+', 5: 'EX', 4.5: 'VG-EX+', 4: 'VG-EX', 3.5: 'VG+', 3: 'VG', 2.5: 'G+', 2: 'Good', 1.5: 'Fair', 1: 'Poor' }
  };
  const fmt = g => (g % 1 ? g.toFixed(1) : String(g));

  // m: {front:{cent:{worst}, cornerFr:[4], edgeFr:[4], surfFr}, back:{...}, flags:{crease,dent,scratch,printline,stain}, ai:{corners,edges,surface} points or null}
  function categoryPoints(m) {
    const side = s => ({
      corners: s.cornerFr.map(f => interp(MAP.corner, f)),
      edges: s.edgeFr.map(f => interp(MAP.edge, f)),
      surface: interp(MAP.surface, s.surfFr)
    });
    const F = side(m.front), B = m.back ? side(m.back) : null;
    const comb = (a, b) => b == null ? a : 0.7 * Math.min(a, b) + 0.3 * Math.max(a, b);
    const worstMix = arr => 0.7 * Math.min(...arr) + 0.3 * arr.reduce((x, y) => x + y, 0) / arr.length;
    let corners = comb(worstMix(F.corners), B && worstMix(B.corners));
    let edges = comb(worstMix(F.edges), B && worstMix(B.edges));
    let surface = comb(F.surface, B && B.surface);
    const fl = m.flags || {};
    const caps = { crease: 500, dent: 750, stain: 700, scratch: 850, printline: 900 };
    for (const k in caps) if (fl[k]) surface = Math.min(surface, caps[k]);
    if (m.ai && m.useAi) {
      if (m.ai.corners != null) corners = Math.min(corners, m.ai.corners);
      if (m.ai.edges != null) edges = Math.min(edges, m.ai.edges);
      if (m.ai.surface != null) surface = Math.min(surface, m.ai.surface);
    }
    return { corners, edges, surface, perSide: { F, B } };
  }

  function estimate(m) {
    const P = categoryPoints(m);
    const fW = m.front.cent.worst, bW = m.back ? m.back.cent.worst : 50;
    const cs = { corners: sub(P.corners), edges: sub(P.edges), surface: sub(P.surface) };
    const vals = [cs.corners, cs.edges, cs.surface], mn = Math.min(...vals), avg = vals.reduce((a, b) => a + b, 0) / 3;
    const out = [];
    const limiter = (centCap, condG) => centCap < condG ? 'Centering' : (['Corners', 'Edges', 'Surface'][vals.indexOf(mn)]);

    // PSA: no subgrades; the weakest factor sets the grade.
    { const c = cap(STANDARDS.PSA.rows, fW, bW), cond = mn >= 9.5 && avg >= 9.75 ? 10 : Math.max(1, Math.floor(mn));
      const g = Math.min(c, cond);
      out.push({ co: 'PSA', grade: g, label: `${NAMES.PSA[g]} ${g}`, limit: g === 10 ? '—' : limiter(c, cond), centCap: c,
        note: fW > 55.25 && fW <= 60.25 && cond === 10 ? 'Front centering is between 55/45 and 60/40, so a 10 is a coin flip' : '' }); }

    // BGS: four subgrades, overall from the average with the lowest subgrade as a brake.
    { const cSub = cap(STANDARDS.BGS.rows, fW, bW), subs = [cSub, cs.corners, cs.edges, cs.surface];
      const a = subs.reduce((x, y) => x + y, 0) / 4, lo = Math.min(...subs);
      let g = Math.min(fh(a + 0.125), lo + 1); g = clamp(g, 1, 10);
      const black = subs.every(v => v === 10);
      out.push({ co: 'BGS', grade: g, label: black ? 'Black Label 10' : `${NAMES.BGS[g]} ${fmt(g)}`, limit: g >= 10 ? '—' : ['Centering', 'Corners', 'Edges', 'Surface'][subs.indexOf(lo)], subs,
        note: `Subgrades C ${fmt(cSub)} · Co ${fmt(cs.corners)} · E ${fmt(cs.edges)} · S ${fmt(cs.surface)}` }); }

    // CGC and SGC: half-point scales, no subgrades on the label.
    for (const co of ['CGC', 'SGC']) {
      const S = STANDARDS[co], c = cap(S.rows, fW, bW);
      const cond = mn >= 9.5 && avg >= 9.75 ? 10 : clamp(fh(0.6 * mn + 0.4 * avg), 1, 9.5);
      const g = Math.min(c, cond);
      const pristine = g === 10 && vals.every(v => v === 10) && fW <= S.pristine[0] && bW <= S.pristine[1];
      out.push({ co, grade: g, label: pristine ? 'Pristine 10' : `${NAMES[co][g]} ${fmt(g)}`, limit: g === 10 ? (pristine ? '—' : 'Pristine needs ~50/50') : limiter(c, cond), centCap: c, note: '' });
    }

    // TAG: 1000-point score. Gem Mint 10 = 950-989, Pristine = 990+, 900-949 = 9, then 50 points per half grade.
    { const cf = clamp(1000 - 10 * (fW - 50), 100, 1000), cb = clamp(1000 - (50 / 15) * (bW - 50), 100, 1000);
      const cats = [cf, cb, P.corners, P.edges, P.surface], w = [0.16, 0.09, 0.25, 0.25, 0.25];
      let score = cats.reduce((s, v, i) => s + v * w[i], 0);
      score = Math.round(Math.min(score, Math.min(...cats) + 60));
      const g = score >= 950 ? 10 : clamp(Math.floor(score / 50) / 2, 1, 9.5);
      const names = ['Front centering', 'Back centering', 'Corners', 'Edges', 'Surface'];
      out.push({ co: 'TAG', grade: g, score, label: score >= 990 ? `Pristine 10 · ${score}` : `${NAMES.TAG[g]} ${fmt(g)} · ${score}`, limit: score >= 990 ? '—' : names[cats.indexOf(Math.min(...cats))], note: '' });
    }

    // Opinionated call: the slab most likely to read best for a Pokémon card.
    const pref = { PSA: 5, CGC: 4, BGS: 3, TAG: 2, SGC: 1 };
    const norm = r => r.co === 'BGS' ? r.grade + 0.5 : r.grade; // BGS 9.5 trades like other graders' 10
    const best = out.slice().sort((a, b) => (norm(b) - norm(a)) || (pref[b.co] - pref[a.co]))[0];
    return { results: out, points: P, subs: cs, best, centering: { front: fW, back: bW } };
  }

  const api = { estimate, STANDARDS, MAP, interp, sub, fmt, NAMES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.GRADE = api;
})(typeof window !== 'undefined' ? window : globalThis);
