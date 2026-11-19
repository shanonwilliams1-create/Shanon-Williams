// Generates assets/tray.png — a 256x256 icon (blue square, white "J") with no
// external tools, so the build is self-contained.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const S = 256;
const BLUE = [29, 78, 216, 255]; // #1d4ed8
const RED = [180, 35, 24, 255]; // #b42318, shown while recording
const fg = [255, 255, 255, 255];

// Pixel test for a blocky "J": vertical stem + bottom hook.
function isJ(x, y) {
  const topBar = y >= 60 && y <= 92 && x >= 78 && x <= 196;         // top serif
  const stem = x >= 150 && x <= 182 && y >= 60 && y <= 165;          // vertical
  const hookBottom = y >= 165 && y <= 196 && x >= 70 && x <= 182;    // bottom curve
  const hookLeft = x >= 70 && x <= 102 && y >= 140 && y <= 196;      // left of hook
  return topBar || stem || hookBottom || hookLeft;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td) >>> 0, 0);
  return Buffer.concat([len, td, crc]);
}
function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c;
}

function makePng(bg) {
  const raw = Buffer.alloc((S * 4 + 1) * S);
  let o = 0;
  for (let y = 0; y < S; y++) {
    raw[o++] = 0; // filter: none
    for (let x = 0; x < S; x++) {
      const c = isJ(x, y) ? fg : bg;
      raw[o++] = c[0]; raw[o++] = c[1]; raw[o++] = c[2]; raw[o++] = c[3];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(S, 0);
  ihdr.writeUInt32BE(S, 4);
  ihdr[8] = 8;  // bit depth
  ihdr[9] = 6;  // color type RGBA
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  return png;
}

for (const [name, colour] of [['tray.png', BLUE], ['tray-rec.png', RED]]) {
  const out = path.join(__dirname, '..', 'assets', name);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const png = makePng(colour);
  fs.writeFileSync(out, png);
  console.log('wrote', out, png.length, 'bytes');
}
