import { promises as fs } from 'node:fs';

// Parse intrinsic pixel dimensions from common raster headers without dependencies.
export async function probeImage(file) {
  let fh;
  try {
    fh = await fs.open(file, 'r');
    const buf = Buffer.alloc(262144);
    const { bytesRead } = await fh.read(buf, 0, buf.length, 0);
    const b = buf.subarray(0, bytesRead);
    const dims = parseDims(b);
    const stat = await fh.stat();
    return { width: dims.width, height: dims.height, bytes: stat.size };
  } catch {
    return { width: 0, height: 0, bytes: 0 };
  } finally {
    if (fh) await fh.close();
  }
}

function parseDims(b) {
  if (b.length >= 10 && b.toString('ascii', 0, 3) === 'GIF') {
    return { width: b.readUInt16LE(6), height: b.readUInt16LE(8) };
  }
  if (b.length >= 24 && b.readUInt32BE(0) === 0x89504e47) {
    return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
  }
  if (b.length >= 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') {
    return parseWebp(b);
  }
  if (b.length >= 4 && b[0] === 0xff && b[1] === 0xd8) {
    return parseJpeg(b);
  }
  return { width: 0, height: 0 };
}

function parseWebp(b) {
  const fourcc = b.toString('ascii', 12, 16);
  if (fourcc === 'VP8 ') {
    return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
  }
  if (fourcc === 'VP8L') {
    const n = b.readUInt32LE(21);
    return { width: (n & 0x3fff) + 1, height: ((n >> 14) & 0x3fff) + 1 };
  }
  if (fourcc === 'VP8X') {
    return { width: 1 + (b[24] | (b[25] << 8) | (b[26] << 16)), height: 1 + (b[27] | (b[28] << 8) | (b[29] << 16)) };
  }
  return { width: 0, height: 0 };
}

function parseJpeg(b) {
  let off = 2;
  while (off + 9 < b.length) {
    if (b[off] !== 0xff) { off++; continue; }
    const marker = b[off + 1];
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { off += 2; continue; }
    const len = b.readUInt16BE(off + 2);
    const isSOF = (marker >= 0xc0 && marker <= 0xcf) && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isSOF) return { height: b.readUInt16BE(off + 5), width: b.readUInt16BE(off + 7) };
    off += 2 + len;
  }
  return { width: 0, height: 0 };
}

export function extType(name) {
  const ext = name.toLowerCase().split('.').pop();
  if (ext === 'gif') return 'gif';
  if (['png', 'jpg', 'jpeg', 'webp', 'avif', 'bmp'].includes(ext)) return 'image';
  return null;
}

export function mimeFor(name) {
  const ext = name.toLowerCase().split('.').pop();
  return ({ gif: 'image/gif', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', avif: 'image/avif', bmp: 'image/bmp', svg: 'image/svg+xml' })[ext] || 'application/octet-stream';
}