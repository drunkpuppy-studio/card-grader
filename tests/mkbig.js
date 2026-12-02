const { createCanvas } = require('@napi-rs/canvas'); const fs = require('fs'); const CV = require('/home/claude/card-grader/src/cv.js'), D = require('/home/claude/card-grader/src/demo.js');
const card = D.makeCardCanvas(createCanvas, 'front', { L: 3.6, R: 2.4, T: 3, B: 3.05, scale: 40 });
const id = card.getContext('2d').getImageData(0, 0, card.width, card.height);
const q = [[700, 900], [2350, 930], [2330, 3240], [690, 3210]];
const ph = D.composePhoto({ width: card.width, height: card.height, data: id.data }, q, 3024, 4032, 3, CV);
const c = createCanvas(3024, 4032), cx = c.getContext('2d'), im = cx.createImageData(3024, 4032); im.data.set(ph.data); cx.putImageData(im, 0, 0); fs.writeFileSync('/tmp/big.jpg', c.toBuffer('image/jpeg', 92)); console.log('card px', card.width);
