// Sharp synthetic card with a real name and collector number, photographed like a phone shot (about 17 px/mm).
const { createCanvas } = require('@napi-rs/canvas'); const fs = require('fs'); const CV = require('./cv.js'), D = require('./demo.js');
const card = D.makeCardCanvas(createCanvas, 'front', { L: 3, R: 3, T: 3, B: 3 }); const x = card.getContext('2d'), K = card.width / 63;
x.fillStyle = '#f4f1e6'; x.fillRect(4 * K, 3.6 * K, 55 * K, 6 * K); x.fillStyle = '#111'; x.font = `bold ${4.2 * K}px sans-serif`; x.fillText('Jolteon', 12 * K, 8.4 * K);
x.fillStyle = '#f4f1e6'; x.fillRect(4 * K, 82.5 * K, 40 * K, 2.8 * K); x.fillStyle = '#111'; x.font = `italic ${1.7 * K}px sans-serif`; x.fillText('DLR EN  032/103 ◆', 6 * K, 84.6 * K);
const id = x.getImageData(0, 0, card.width, card.height); const q = [[220, 200], [1300, 215], [1290, 1720], [210, 1700]];
const ph = D.composePhoto({ width: card.width, height: card.height, data: id.data }, q, 1500, 1900, 3, CV);
const c = createCanvas(1500, 1900), cx = c.getContext('2d'), im = cx.createImageData(1500, 1900); im.data.set(ph.data); cx.putImageData(im, 0, 0); fs.writeFileSync('/tmp/jolt_photo.png', c.toBuffer('image/png')); console.log('ok', card.width);
