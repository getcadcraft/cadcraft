/* SPDX-License-Identifier: Apache-2.0 */
/**
 * connector-core.mjs — the reference reader behind Studio's live-data bridge (0.8 XE.9). Node's own net and dgram, our codecs from lib/live/, nothing else.
 * Studio's Rust side is built to the same calls; a page never reaches this directly. READ ONLY: no function here sends a write of any kind.
 *
 *   modbusRead({ host, port, unit, fc, address, quantity, timeoutMs, policy })          → { words | bits }
 *   mqttCollect({ host, port, filters, user, password, ms, max, policy })                → [{ topic, payload, retain }]  (listens for `ms`, then disconnects)
 *   bacnetRead({ host, port, object, property, timeoutMs, policy })                      → parseReadAck result
 *   bacnetDiscover({ port, broadcast, ms, policy })                                      → [{ device, address, ... }]
 * `policy` is { allow, loopback } for lib/live/policy.js addressPolicy. Every call is bounded in time and size.
 */
import net from 'node:net';
import dgram from 'node:dgram';
import { modbus, mqtt, bacnet, policy as pol, ProtocolError } from '../../lib/live/index.js';

const guard = (host, policy) => { const r = pol.addressPolicy(host, policy || {}); if (!r.ok) throw new ProtocolError(r.code, r.message); };
export function modbusRead({ host, port = 502, unit = 1, fc = 3, address, quantity, timeoutMs = 3000, policy }) {
  guard(host, policy); const req = modbus.readRequest({ tid: 1, unit, fc, address, quantity });
  return new Promise((resolve, reject) => {
    const s = net.connect({ host, port }); const fr = new modbus.FrameReader(); let done = false;
    const end = (e, v) => { if (done) return; done = true; clearTimeout(t); s.destroy(); e ? reject(e) : resolve(v); };
    const t = setTimeout(() => end(new ProtocolError('timeout', 'The device did not answer in time.')), timeoutMs);
    s.on('connect', () => s.write(req)); s.on('error', (e) => end(new ProtocolError('network', e.code || 'network error')));
    s.on('data', (d) => { try { for (const f of fr.push(d)) { const r = modbus.parseResponse(f, { fc, quantity }); if (r.exception) return end(new ProtocolError('exception', r.text)); return end(null, r); } } catch (e) { end(e); } });
  });
}
export function mqttCollect({ host, port = 1883, filters, user = null, password = null, ms = 2000, max = 1000, policy }) {
  guard(host, policy); const hello = mqtt.connect({ clientId: 'cc-' + Math.random().toString(36).slice(2, 10), user, password }), sub = mqtt.subscribe(1, filters);
  return new Promise((resolve, reject) => {
    const s = net.connect({ host, port }); const rd = new mqtt.PacketReader(); const got = []; let done = false, timer = null;
    const end = (e) => { if (done) return; done = true; clearTimeout(timer); try { s.end(mqtt.disconnect()); } catch { s.destroy(); } e ? reject(e) : resolve(got); };
    s.on('connect', () => s.write(hello)); s.on('error', (e) => end(new ProtocolError('network', e.code || 'network error')));
    s.on('data', (d) => { try { for (const p of rd.push(d)) {
      if (p.type === 'connack') { if (!p.ok) return end(new ProtocolError('refused', 'The broker refused the connection: ' + p.text)); s.write(sub); }
      else if (p.type === 'suback') { if (p.refused.length) return end(new ProtocolError('subscribe', 'The broker refused ' + p.refused.length + ' topic filter(s).')); timer = setTimeout(() => end(null), ms); }
      else if (p.type === 'publish') { if (p.qos === 1) s.write(mqtt.puback(p.packetId)); if (got.length < max) got.push({ topic: p.topic, payload: p.payload, retain: p.retain }); }
    } } catch (e) { end(e); } });
  });
}
export function bacnetRead({ host, port = 47808, object, property = 'present-value', timeoutMs = 3000, policy }) {
  guard(host, policy); const req = bacnet.readProperty({ invoke: 7, object, property });
  return new Promise((resolve, reject) => {
    const s = dgram.createSocket('udp4'); let done = false; const end = (e, v) => { if (done) return; done = true; clearTimeout(t); s.close(); e ? reject(e) : resolve(v); };
    const t = setTimeout(() => end(new ProtocolError('timeout', 'The device did not answer in time.')), timeoutMs);
    s.on('error', (e) => end(new ProtocolError('network', e.code || 'network error')));
    s.on('message', (m, rinfo) => { if (rinfo.address !== host && !(host === 'localhost' && rinfo.address === '127.0.0.1')) return; try { const r = bacnet.parseReadAck(m); if (r.invoke !== 7) return; end(null, r); } catch (e) { end(e); } });
    s.send(req, port, host);
  });
}
export function bacnetDiscover({ port = 47808, broadcast = '255.255.255.255', ms = 1500, low, high, policy } = {}) {
  if (broadcast !== '255.255.255.255') guard(broadcast, policy);
  return new Promise((resolve, reject) => {
    const s = dgram.createSocket('udp4'); const out = [];
    s.on('error', (e) => { s.close(); reject(new ProtocolError('network', e.code || 'network error')); });
    s.on('message', (m, r) => { try { if (pol.isPrivate(r.address) || policy?.allow?.includes(r.address) || (policy?.loopback && /^127\./.test(r.address))) out.push({ ...bacnet.parseIAm(m), address: r.address, port: r.port }); } catch { /* not an I-Am: ignored */ } });
    s.bind(0, () => { s.setBroadcast(true); s.send(bacnet.whoIs({ low, high }), port, broadcast); setTimeout(() => { s.close(); resolve(out); }, ms); });
  });
}
