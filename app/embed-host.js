/* SPDX-License-Identifier: Apache-2.0 */
/**
 * embed-host.js: one script tag puts CadCraft into a web page (MW.1197). No imports, no packages.
 *
 *   <div id="frame2"></div>
 *   <script src="https://YOUR-CADCRAFT/assets/apps/cadcraft/0.16/embed-host.js" data-cadcraft-embed
 *           data-mode="edit" data-src="https://your.site/plan.dwg" data-target="#frame2"></script>
 *
 * Or by hand: var h = CadCraftEmbed.mount(document.querySelector('#frame2'), { mode: 'view', src: '...' }); h.ready.then(...)
 *
 * Messages go to the frame's window with its own origin named (never '*'); answers are believed only from that origin and that window.
 * The drawing's bytes come back to the page on Save (edit mode) or on getDrawing(): the page receives the whole drawing.
 * This file carries the protocol of embed-protocol.js (the Node test keeps the two equal).
 */
(function () {
  'use strict';
  var PROTOCOL = 1;
  var NAME = 'cadcraft.embed';
  var REQUEST_TIMEOUT = 30000;
  var REQUEST_TIMEOUT_MS = 30000;
  var MAX_BYTES = 150 * 1024 * 1024;
  var ALLOW = 'fullscreen; clipboard-write';

  function originOf(u) { try { var a = new URL(String(u), location.href); return a.protocol === 'http:' || a.protocol === 'https:' ? a.origin : ''; } catch (e) { return ''; } }
  var nextId = 1;

  function mount(target, options) {
    options = options || {};
    var mode = options.mode === 'edit' ? 'edit' : 'view';
    var own = options.frame || null;   // attach(): a frame the page wrote as one tag
    var appUrl = String(own ? new URL(own.getAttribute('src'), location.href).href : (options.appUrl || (document.currentScript && document.currentScript.src ? document.currentScript.src.replace(/\/assets\/apps\/cadcraft\/[^/]*\/embed-host\.js.*$/, '/lab/cadcraft') : '')));
    var appOrigin = originOf(appUrl);
    if (!appOrigin) throw new Error('CadCraftEmbed: the app address (appUrl) is missing or is not an http(s) address');
    var frame = own;
    if (!frame) {
      var url = new URL(appUrl, location.href);
      url.searchParams.set('embed', mode);
      if (options.src) url.searchParams.set('src', String(options.src));
      if (options.layout) url.searchParams.set('layout', String(options.layout));
      if (options.name) url.searchParams.set('name', String(options.name));
      if (options.allowDownload) url.searchParams.set('download', '1');
      frame = document.createElement('iframe');
      frame.src = url.href;
      frame.setAttribute('allow', ALLOW);
      frame.setAttribute('title', options.title || 'CadCraft drawing');
      frame.style.width = '100%'; frame.style.height = '100%'; frame.style.border = '0';
      frame.setAttribute('width', '100%'); frame.setAttribute('height', '100%');
    }
    var handlers = {};
    var pending = {};
    var gone = false;
    var readyDone = false, resolveReady, rejectReady;
    var ready = new Promise(function (res, rej) { resolveReady = res; rejectReady = rej; });
    ready.catch(function () {});

    function emit(type, m) { var l = handlers[type]; if (!l) return; for (var i = 0; i < l.length; i++) { try { l[i](m); } catch (e) { if (window.console) console.error(e); } } }
    function onMessage(ev) {
      if (gone || ev.origin !== appOrigin || ev.source !== frame.contentWindow) return;   // only this app, only this frame
      var m = ev.data;
      if (!m || typeof m !== 'object' || m.cadcraft !== 'embed' || m.v !== PROTOCOL || typeof m.type !== 'string') return;
      if (m.type === 'ready' && !readyDone) { readyDone = true; resolveReady(m); }
      var p = m.id != null ? pending[m.id] : null;
      if (p) { delete pending[m.id]; clearTimeout(p.timer); if (m.type === 'error') p.reject(Object.assign(new Error(m.message || m.code), { code: m.code })); else p.resolve(m); }
      if (m.type === 'error' && !p) emit('error', m);
      else emit(m.type, m);
    }
    window.addEventListener('message', onMessage);
    function post(m, transfer) { if (gone || !frame.contentWindow) return; frame.contentWindow.postMessage(m, appOrigin, transfer || []); }
    function request(type, fields, transfer) {
      return ready.then(function () {
        return new Promise(function (resolve, reject) {
          var id = 'p' + (nextId++);
          var m = { cadcraft: 'embed', v: PROTOCOL, id: id, type: type };
          for (var k in fields) if (Object.prototype.hasOwnProperty.call(fields, k)) m[k] = fields[k];
          var timer = setTimeout(function () { delete pending[id]; reject(Object.assign(new Error('CadCraftEmbed: no answer to ' + type + ' in 30 s'), { code: 'timeout' })); }, REQUEST_TIMEOUT_MS);
          pending[id] = { resolve: resolve, reject: reject, timer: timer };
          post(m, transfer);
        });
      });
    }
    // the frame says `ready` by itself when it may; a hello (at load and a few times after) covers a page that was not listening yet
    var hellos = 0, helloTimer = 0;
    function hello() { if (readyDone || gone || hellos++ > 40) return; post({ cadcraft: 'embed', v: PROTOCOL, id: null, type: 'hello' }); helloTimer = setTimeout(hello, 500); }
    frame.addEventListener('load', function () { clearTimeout(helloTimer); hellos = 0; hello(); });
    if (!own) {
      var holder = typeof target === 'string' ? document.querySelector(target) : target;
      if (!holder) throw new Error('CadCraftEmbed: the target element was not found');
      holder.appendChild(frame);
    } else hello();

    var api = {
      frame: frame,
      ready: ready,
      on: function (type, fn) { (handlers[type] || (handlers[type] = [])).push(fn); return api; },
      open: function (what, name) {
        if (what instanceof ArrayBuffer || (what && what.buffer instanceof ArrayBuffer)) { var b = what instanceof ArrayBuffer ? what : what.buffer; if (b.byteLength > MAX_BYTES) return Promise.reject(Object.assign(new Error('too big'), { code: 'toobig' })); return request('open', { bytes: b, name: name || 'drawing.dxf' }, [b]); }
        return request('open', { url: String(what), name: name });
      },
      setMode: function (m) { return request('mode', { mode: m === 'edit' ? 'edit' : 'view' }); },
      fit: function () { return request('fit', {}); },
      zoom: function (x1, y1, x2, y2) { return request('zoom', { window: Array.isArray(x1) ? x1 : [x1, y1, x2, y2] }); },
      layers: function () { return request('layers', {}).then(function (m) { return m.layers; }); },
      setLayer: function (name, on) { return request('layer', { name: name, on: !!on }).then(function (m) { return m.layers; }); },
      setLayout: function (name) { return request('layout', { name: name }); },
      getDrawing: function (format) { return request('get', { format: format === 'dxf' ? 'dxf' : 'dwg' }).then(function (m) { return { name: m.name, format: m.format, bytes: m.bytes }; }); },
      saved: function (ok) { return request('saved', { ok: ok !== false }); },
      destroy: function () { gone = true; clearTimeout(helloTimer); window.removeEventListener('message', onMessage); for (var id in pending) { clearTimeout(pending[id].timer); pending[id].reject(Object.assign(new Error('destroyed'), { code: 'timeout' })); } pending = {}; if (frame.parentNode) frame.parentNode.removeChild(frame); }
    };
    return api;
  }

  /** A frame the page wrote itself (<iframe src=".../lab/cadcraft?embed=view&src=...">): the same object, talking to it. */
  function attach(frameElement) { return mount(null, { frame: frameElement }); }
  var CadCraftEmbed = { mount: mount, attach: attach, protocol: PROTOCOL, name: NAME };
  window.CadCraftEmbed = CadCraftEmbed;

  // <script data-cadcraft-embed data-mode data-src data-name data-layout data-target data-app-url data-allow-download>
  var tags = document.querySelectorAll('script[data-cadcraft-embed]');
  Array.prototype.forEach.call(tags, function (s) {
    var sel = s.getAttribute('data-target');
    var holder = sel ? document.querySelector(sel) : null;
    if (!holder) { holder = document.createElement('div'); holder.style.cssText = 'width:100%;height:480px'; s.parentNode.insertBefore(holder, s); }
    var appUrl = s.getAttribute('data-app-url') || (s.src || '').replace(/\/assets\/apps\/cadcraft\/[^/]*\/embed-host\.js.*$/, '/lab/cadcraft');
    var h = mount(holder, { mode: s.getAttribute('data-mode'), src: s.getAttribute('data-src'), layout: s.getAttribute('data-layout'), name: s.getAttribute('data-name'), appUrl: appUrl, allowDownload: s.hasAttribute('data-allow-download') });
    (CadCraftEmbed.mounted || (CadCraftEmbed.mounted = [])).push(h);
    var ev = new CustomEvent('cadcraft-embed', { detail: h });
    s.dispatchEvent(ev);
  });
})();
