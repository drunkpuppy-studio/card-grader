const { createCanvas } = require('@napi-rs/canvas');
const CV = require('./cv.js'), D = require('./demo.js'), G = require('./grade.js');

function cardImg(side, spec) { const c = D.makeCardCanvas(createCanvas, side, spec); const id = c.getContext('2d').getImageData(0, 0, c.width, c.height); return { width: id.width, height: id.height, data: id.data }; }

function run(name, side, spec, quad, pw, ph) {
  const card = cardImg(side, spec);
  const photo = D.composePhoto(card, quad, pw, ph, 11, CV);
  const t0 = Date.now();
  const det = CV.detectCard(photo);
  if (!det.quad) { console.log(name, 'DETECT FAIL', det.reason); return; }
  const c = CV.toCanonical(photo, det.quad);
  const b = CV.measureBorders(c);
  const cond = CV.analyzeCondition(c, b);
  const ms = Date.now() - t0;
  const got = { L: b.L.mm, R: b.R.mm, T: b.T.mm, B: b.B.mm };
  const err = ['L', 'R', 'T', 'B'].map(k => (got[k] - spec[k]).toFixed(2));
  const cent = CV.centering({ L: b.L.px, R: b.R.px, T: b.T.px, B: b.B.px });
  const tc = CV.centering(spec);
  console.log(`${name}: ok=${det.ok} conf=${det.conf.toFixed(2)} edgeW=${det.edgeWidthMm.toFixed(2)}mm ${ms}ms`);
  console.log('  borders mm', Object.values(got).map(v => v && v.toFixed(2)).join(' '), ' err', err.join(' '));
  console.log(`  centering LR ${cent.lr.map(v => v.toFixed(1)).join('/')} (true ${tc.lr.map(v => v.toFixed(1)).join('/')})  TB ${cent.tb.map(v => v.toFixed(1)).join('/')} (true ${tc.tb.map(v => v.toFixed(1)).join('/')})`);
  console.log('  corners', cond.corners.map(c => c.frac.toFixed(3)).join(' '), ' edges', cond.edges.map(e => e.frac.toFixed(3)).join(' '), ' surf', cond.surface.frac.toFixed(4), ' glare', cond.glare.toFixed(4));
  return { cent, cond };
}

const f = run('demo front', 'front', D.DEMO.front, D.DEMO.frontQuad, D.DEMO.pw, D.DEMO.ph);
const b = run('demo back', 'back', D.DEMO.back, D.DEMO.backQuad, D.DEMO.pw, D.DEMO.ph);
run('clean centered small+tilt', 'front', { L: 3, R: 3, T: 3.1, B: 3.1 }, [[400, 300], [900, 330], [880, 1020], [370, 990]], 1300, 1300);
run('70/30 strong perspective', 'front', { L: 4.2, R: 1.8, T: 2.9, B: 3.3 }, [[300, 250], [1000, 300], [1040, 1250], [250, 1280]], 1300, 1500);
run('back off', 'back', { L: 5.5, R: 2.5, T: 4, B: 4 }, [[220, 180], [980, 200], [990, 1250], [200, 1240]], 1200, 1450);

const m = s => ({ cent: { worst: s.cent.worst }, cornerFr: s.cond.corners.map(c => c.frac), edgeFr: s.cond.edges.map(e => e.frac), surfFr: s.cond.surface.frac });
const est = G.estimate({ front: m(f), back: m(b), flags: {} });
console.table(est.results.map(r => ({ co: r.co, label: r.label, limit: r.limit, note: r.note })));
console.log('best', est.best.co, est.subs);
