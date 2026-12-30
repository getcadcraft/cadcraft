/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — message fields. */
/** jp2-worker.js — decodes JPEG 2000 pictures off the page's thread (jp2-decode.js). MW.1520. */
import { openJpeg } from './jp2-openjpeg.js';

let decoder = null, chain = Promise.resolve();
self.onmessage = (e) => {
  const { id, bytes, base, size } = e.data;
  chain = chain.then(async () => {
    try {
      decoder ||= await openJpeg(base);
      const out = decoder(bytes, size);
      self.postMessage({ id, out }, [out.rgb.buffer, ...(out.alpha ? [out.alpha.buffer] : [])]);
    } catch (err) {
      decoder = null;   // a module that stopped is not used again
      self.postMessage({ id, error: err.message || 'damaged' });
    }
  });
};
