/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — module export names and internal reason keys. */
/**
 * jp2-openjpeg.js — our own small loader for the JPEG 2000 decoder that is already shipped with the PDF library
 * (assets/vendor/pdfjs/6.3.289/wasm, BSD 2-clause; its licence files stay beside it). MW.1520.
 *
 * openJpeg(base, fetchBytes?) → decode(bytes, { w, h, reduce }) → { w, h, rgb, alpha } (rows top first).
 * The WebAssembly module is used; where it cannot start, the plain-script build beside it.
 * The export and import letters below belong to this version of the .wasm file (they are not those of the plain-script
 * build): tools/cadcraft-test/test-jp2.mjs decodes a large picture with it and fails when they move.
 */
export async function openJpeg(base, fetchBytes = async (url) => { const r = await fetch(url, { credentials: 'same-origin' }); if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); }) {
  let core;
  try {
    if (typeof WebAssembly !== 'object') throw new Error('no wasm');
    core = await startWasm(await fetchBytes(new URL('openjpeg.wasm', base).href));
  } catch {
    const { default: start } = await import(new URL('openjpeg_nowasm_fallback.js', base).href);
    const m = await start({ printErr: () => {}, warn: () => {} });
    core = {
      run(bytes, reduce) {
        const at = m._malloc(bytes.length);
        try {
          m.writeArrayToMemory(bytes, at);
          const failed = m._jp2_decode(at, bytes.length, 4, false, false, reduce);
          const data = m.imageData, why = m.errorMessages;
          m.imageData = null; m.errorMessages = '';
          return { data: failed ? null : data, why };
        } finally { m._free(at); }
      },
    };
  }
  return (bytes, { w, h, reduce = 0 }) => {
    const { data, why } = core.run(bytes, reduce);
    const ch = data ? data.length / (w * h) : 0;
    if (![1, 2, 3, 4].includes(ch)) throw new Error(String(why || '').split('\n')[0] || 'damaged');
    return toRaster(data, ch, w, h);
  };
}

function toRaster(data, ch, w, h) {
  const n = w * h, rgb = ch === 3 ? new Uint8Array(data.buffer, data.byteOffset, data.length) : new Uint8Array(n * 3);
  let alpha = ch === 2 || ch === 4 ? new Uint8Array(n) : null;
  if (ch !== 3) {
    for (let k = 0; k < n; k++) {
      const s = k * ch, gray = ch < 3;
      rgb[k * 3] = data[s]; rgb[k * 3 + 1] = data[gray ? s : s + 1]; rgb[k * 3 + 2] = data[gray ? s : s + 2];
      if (alpha) alpha[k] = data[s + ch - 1];
    }
  }
  if (alpha && alpha.every((a) => a === 255)) alpha = null;
  return { w, h, rgb, alpha };
}

async function startWasm(binary) {
  let memory = null, image = null, errors = '';
  const heap32 = () => new Int32Array(memory.buffer), u32 = () => new Uint32Array(memory.buffer);
  const text = (ptr) => { const b = new Uint8Array(memory.buffer); let e = ptr; while (b[e]) e++; return new TextDecoder().decode(b.slice(ptr, e)); };
  const take = (ptrs, n, per) => {
    image = new Uint8ClampedArray(n * per);
    const h = heap32(), from = ptrs.map((p) => p >> 2);
    for (let i = 0; i < n; i++) for (let k = 0; k < per; k++) image[i * per + k] = h[from[k] + i];
  };
  const toRgba = (ptrs, n, map) => {
    image = new Uint8ClampedArray(n * 4);
    const h = heap32(), from = ptrs.map((p) => p >> 2);
    for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) image[i * 4 + k] = map[k] < 0 ? 255 : h[from[map[k]] + i];
  };
  const env = {
    m: () => { throw new Error('the decoder stopped'); },                       // abort
    l: () => {},                                                              // keepalive clear
    i: () => 0,                                                               // timers
    f: (g, n) => take([g], n, 1),
    e: (r, g, b, n) => take([r, g, b], n, 3),
    d: (r, g, b, a, n) => take([r, g, b, a], n, 4),
    j: (size) => { const have = memory.buffer.byteLength; try { memory.grow(Math.ceil(((size >>> 0) - have) / 65536)); return 1; } catch { return 0; } },   // more memory
    o: () => 0,                                                               // environment: none
    p: (count, size) => { u32()[count >>> 2] = 0; u32()[size >>> 2] = 0; return 0; },
    n: () => 70,                                                              // seek: not possible
    b: (fd, iov, n, out) => { const m = u32(); let sum = 0; for (let i = 0; i < n; i++) sum += m[(iov >>> 2) + i * 2 + 1]; m[out >>> 2] = sum; return 0; },
    q: (g, n) => toRgba([g], n, [0, 0, 0, -1]),
    h: (g, a, n) => toRgba([g, a], n, [0, 0, 0, 1]),
    c: () => {},                                                              // warnings
    k: () => { throw new Error('the decoder stopped'); },                      // exit
    g: (r, g, b, n) => toRgba([r, g, b], n, [0, 1, 2, -1]),
    a: (ptr) => { errors += (errors ? '\n' : '') + text(ptr); },
  };
  const { instance } = await WebAssembly.instantiate(binary, { a: env });
  const x = instance.exports;
  memory = x.r;
  x.s();
  return {
    run(bytes, reduce) {
      const at = x.t(bytes.length);
      if (!at) return { data: null, why: 'not enough memory' };
      new Uint8Array(memory.buffer).set(bytes, at >>> 0);
      image = null; errors = '';
      const failed = x.v(at, bytes.length, 4, 0, 0, reduce);
      x.u(at);
      const data = image; image = null;
      return { data: failed ? null : data, why: errors };
    },
  };
}
