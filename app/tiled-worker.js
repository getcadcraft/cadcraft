/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — message fields. */
/** tiled-worker.js — reads the tiles of large pictures off the page's thread (tiled-picture.js). One job at a time. */
import { openTiff, blobSource } from './raster/tiff.js';
import { renderRect } from './tiled-picture.js';

const files = new Map();
let chain = Promise.resolve();
self.onmessage = (e) => {
  const { id, pic, blob, cacheBytes, rect } = e.data;
  chain = chain.then(async () => {
    try {
      let f = files.get(pic);
      if (!f) {
        f = await openTiff(blobSource(blob), { cacheBytes });
        files.set(pic, f);
        if (files.size > 4) files.delete(files.keys().next().value);
      }
      const out = await renderRect(f, rect);
      self.postMessage({ id, rgba: out.rgba, w: out.w, h: out.h, level: out.level, stats: { ...f.stats } }, [out.rgba.buffer]);
    } catch (err) { self.postMessage({ id, error: err.key || err.message || 'damaged' }); }
  });
};
