/* SPDX-License-Identifier: Apache-2.0 */
/**
 * view-realistic.js — the Realistic face style of the live 3D view (owner 2026-12-23): physically based materials lit by a small
 * studio sky, soft sun shadows, and a picture that keeps getting better while the view rests. view3d.js owns the scene and calls:
 *
 *   const r = new Realistic(renderer, scene, sunLight, ground);
 *   r.setQuality('low'|'medium'|'high'|'extreme')
 *   r.enter() / r.leave()                 the view's style became Realistic, or stopped being it
 *   r.place(centre, radius, sunDir, sunOn)  where the lights go (after the model was built)
 *   r.stop()                              the view is about to draw again: forget the refinement
 *   r.rest(camera, persp, bg)             after a draw: refine once the view has been still for a moment
 *   r.still(camera, persp, bg)            all passes now, onto the canvas (pictures and PNG export)
 *
 * The first frame is an ordinary draw, so moving stays quick. Each resting pass shifts the camera by part of a pixel (smooth edges),
 * moves the sun inside a small cone (soft shadows) and lights the scene from one random part of the sky with its own shadow (the
 * darkening where parts meet). The passes are averaged and tone-mapped once. `passes` 0 = no refinement.
 */
import * as THREE from 'three';

export const QUALITY = {
  low: { passes: 0, map: 1024 },
  medium: { passes: 24, map: 2048 },
  high: { passes: 96, map: 4096 },
  extreme: { passes: 384, map: 4096 },
};
export const QUALITY_NAMES = Object.keys(QUALITY);

const SUN = 1.7;              // the sun's strength
const ENV_MOVE = 0.62;        // the sky's light while moving (no sky shadows yet)
const ENV_REST = 0.3, SKY = 1.15;   // at rest: part of the sky's light comes from the shadow-casting sky light instead
const SUN_CONE = 0.035;       // radians: how wide the sun is, for the soft edge of its shadow
const SHOW_FROM = 6;          // passes before the average replaces the first frame (fewer would look grainy)
const SLICE_MS = 30;          // work per animation frame while refining
const WAIT_MS = 180;          // the view has to be still this long

const halton = (i, base) => { let f = 1, r = 0; for (let n = i; n > 0; n = Math.floor(n / base)) { f /= base; r += f * (n % base); } return r; };

/** A studio sky (Z up): pale above, warm and darker below, with two soft lamps that give metal and gloss something to reflect. */
function studioSky(renderer) {
  const sky = new THREE.Scene();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 d; void main() { d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 d; void main() { float z = d.z; vec3 up = mix(vec3(0.92, 0.93, 0.95), vec3(0.72, 0.8, 0.95), smoothstep(0.1, 0.9, z)); vec3 down = mix(vec3(0.5, 0.47, 0.43), vec3(0.22, 0.2, 0.18), smoothstep(0.0, 0.7, -z)); gl_FragColor = vec4(mix(down, up, smoothstep(-0.08, 0.08, z)), 1.0); }',
  }));
  sky.add(dome);
  for (const [x, y, z, w, h, s] of [[-5, -6, 5, 5, 3, 4], [7, 2, 3, 2, 5, 2.2]]) {
    const lamp = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(s, s, s), side: THREE.DoubleSide }));
    lamp.position.set(x, y, z); lamp.lookAt(0, 0, 0); sky.add(lamp);
  }
  const gen = new THREE.PMREMGenerator(renderer), target = gen.fromScene(sky, 0.03);
  gen.dispose();
  sky.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  return target.texture;
}

export class Realistic {
  constructor(renderer, scene, sun, ground) {
    Object.assign(this, { renderer, scene, sun, ground });
    this.quality = 'low';
    this.on = false;
    this.done = 0;            // passes averaged so far (tests and picture scripts read it)
    this.centre = [0, 0, 0]; this.radius = 10; this.dir = [0, 0, 1]; this.sunOn = true;
    this.sky = new THREE.DirectionalLight(0xffffff, 0);
    this.sky.shadow.bias = -0.0004;
    this.sky.shadow.normalBias = 0.02;
    this.sky.visible = false;
    scene.add(this.sky, this.sky.target);
  }

  get passes() { return QUALITY[this.quality].passes; }
  get refining() { return !!(this._wait || this._frame); }

  setQuality(name) {
    this.quality = QUALITY[name] ? name : 'low';
    this.stop();
    if (this.on) this.shadowSize();
  }
  shadowSize() {
    const size = Math.min(QUALITY[this.quality].map, this.renderer.capabilities.maxTextureSize);
    for (const l of [this.sun, this.sky]) {
      if (l.shadow.mapSize.x === size) continue;
      l.shadow.mapSize.set(size, size);
      l.shadow.map?.dispose(); l.shadow.map = null;
    }
  }

  enter() {
    this.env ||= studioSky(this.renderer);
    if (this.on) return;
    this.on = true;
    this.was = { map: this.sun.shadow.mapSize.x, tone: this.renderer.toneMapping };
    this.scene.environment = this.env;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.sky.visible = true;
    this.shadowSize();
  }
  leave() {
    if (!this.on) return;
    this.stop();
    this.on = false;
    this.scene.environment = null;
    this.renderer.toneMapping = this.was.tone;
    this.sky.visible = false;
    this.sun.shadow.mapSize.set(this.was.map, this.was.map);
    this.sun.shadow.map?.dispose(); this.sun.shadow.map = null;
    this.free();
  }

  place(centre, radius, dir, sunOn) {
    Object.assign(this, { centre, radius, dir, sunOn });
    this.moving();
  }
  /** The lights of an ordinary (first) frame. */
  moving() {
    this.scene.environmentIntensity = ENV_MOVE;
    this.sun.intensity = this.sunOn ? SUN : 0;
    this.sun.castShadow = true;
    this.aim(this.sun, this.dir);
    this.sky.intensity = 0;
    this.sky.castShadow = true;   // kept on: switching it would rebuild every shader
    this.aim(this.sky, [0, 0, 1]);
  }
  aim(light, d) {
    const c = this.centre, R = this.radius;
    light.position.set(c[0] + d[0] * R * 3, c[1] + d[1] * R * 3, c[2] + d[2] * R * 3);
    light.target.position.set(c[0], c[1], c[2]);
    light.target.updateMatrixWorld();
    light.updateMatrixWorld();
    const s = light.shadow.camera;
    s.left = -R * 1.6; s.right = R * 1.6; s.top = R * 1.6; s.bottom = -R * 1.6; s.near = R * 0.1; s.far = R * 7;
    s.updateProjectionMatrix();
  }

  stop() {
    clearTimeout(this._wait); this._wait = 0;
    cancelAnimationFrame(this._frame); this._frame = 0;
    this.done = 0;
  }
  rest(camera, persp, bg) {
    this.stop();
    if (!this.on || !this.passes) return;
    this._wait = setTimeout(() => {
      this._wait = 0;
      const step = () => {
        this._frame = 0;
        const t0 = performance.now(), gl = this.renderer.getContext();
        do { this.pass(camera, persp); gl.finish(); } while (this.done < this.passes && performance.now() - t0 < SLICE_MS);
        if (this.done >= Math.min(SHOW_FROM, this.passes)) this.show(bg);
        if (this.done < this.passes) this._frame = requestAnimationFrame(step);
        this.moving();
      };
      this._frame = requestAnimationFrame(step);
    }, WAIT_MS);
  }
  still(camera, persp, bg) {
    this.stop();
    if (!this.passes) { this.moving(); this.renderer.render(this.scene, camera); return; }
    while (this.done < this.passes) this.pass(camera, persp);
    this.show(bg);
    this.moving();
    this.done = 0;
  }

  targets() {
    const size = this.renderer.getDrawingBufferSize(this._size ||= new THREE.Vector2()), w = size.x, h = size.y;
    if (this.sample && this.sample.width === w && this.sample.height === h) return;
    this.free();
    const opts = { type: THREE.HalfFloatType, format: THREE.RGBAFormat };
    this.sample = new THREE.WebGLRenderTarget(w, h, { ...opts, depthBuffer: true, stencilBuffer: true });
    this.sum = new THREE.WebGLRenderTarget(w, h, { ...opts, depthBuffer: false });
    this.done = 0;
  }
  free() {
    this.sample?.dispose(); this.sum?.dispose();
    this.sample = this.sum = null;
  }
  quad(material) {
    this._cam ||= new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this._quad ||= new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this._quad.material = material;
    this._quad.frustumCulled = false;
    this.renderer.render(this._quad, this._cam);
  }

  /** One pass into `sample`, then into the running average in `sum`. */
  pass(camera, persp) {
    this.targets();
    const r = this.renderer, n = this.done + 1, P = camera.projectionMatrix, keep = P.clone();
    const jx = (halton(n, 2) - 0.5) * 2 / this.sample.width, jy = (halton(n, 3) - 0.5) * 2 / this.sample.height;
    P.elements[persp ? 8 : 12] += jx;
    P.elements[persp ? 9 : 13] += jy;
    camera.projectionMatrixInverse.copy(P).invert();
    // the sun: a point inside a small cone around its direction
    const d = new THREE.Vector3(...this.dir).normalize(), side = new THREE.Vector3(Math.abs(d.z) < 0.9 ? 0 : 1, 0, Math.abs(d.z) < 0.9 ? 1 : 0).cross(d).normalize();
    const a = halton(n, 5) * Math.PI * 2, b = Math.sqrt(halton(n, 7)) * SUN_CONE * (this.coneScale ?? 1);
    d.addScaledVector(side.applyAxisAngle(d, a), b).normalize();
    this.aim(this.sun, [d.x, d.y, d.z]);
    // the sky: one direction above the ground, more often overhead (cosine weighted)
    const u = halton(n, 11), v = halton(n, 13) * Math.PI * 2, q = Math.sqrt(u);
    this.aim(this.sky, [q * Math.cos(v), q * Math.sin(v), Math.sqrt(1 - u * 0.96)]);
    this.sky.intensity = SKY;
    this.scene.environmentIntensity = ENV_REST;

    const background = this.scene.background, clear = r.getClearColor(this._clear ||= new THREE.Color()), alpha = r.getClearAlpha(), auto = r.autoClear;
    try {
      this.scene.background = null;
      r.setClearColor(0x000000, 0);
      r.setRenderTarget(this.sample);
      r.render(this.scene, camera);
      this.add ||= new THREE.ShaderMaterial({
        uniforms: { map: { value: null } }, depthTest: false, depthWrite: false, transparent: true,
        blending: THREE.CustomBlending, blendSrc: THREE.ConstantAlphaFactor, blendDst: THREE.OneMinusConstantAlphaFactor,
        vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: 'uniform sampler2D map; varying vec2 v; void main() { gl_FragColor = texture2D(map, v); }',
      });
      this.add.uniforms.map.value = this.sample.texture;
      this.add.blendAlpha = 1 / n;   // 1 / n: the first pass replaces what was there
      r.autoClear = false;
      r.setRenderTarget(this.sum);
      this.quad(this.add);
    } finally {
      r.autoClear = auto;
      r.setRenderTarget(null);
      r.setClearColor(clear, alpha);
      this.scene.background = background;
      P.copy(keep); camera.projectionMatrixInverse.copy(keep).invert();
    }
    this.done = n;
  }

  /** The average on the canvas: tone-mapped as the first frame is (Khronos neutral), over the page colour `bg`. */
  show(bg) {
    this.out ||= new THREE.ShaderMaterial({
      uniforms: { map: { value: null }, bg: { value: new THREE.Vector3() } }, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `uniform sampler2D map; uniform vec3 bg; varying vec2 v;
vec3 neutral(vec3 c) {
  const float start = 0.8 - 0.04, desat = 0.15;
  float x = min(c.r, min(c.g, c.b));
  c -= x < 0.08 ? x - 6.25 * x * x : 0.04;
  float peak = max(c.r, max(c.g, c.b));
  if (peak < start) return c;
  float d = 1.0 - start, newPeak = 1.0 - d * d / (peak + d - start);
  c *= newPeak / peak;
  return mix(c, vec3(newPeak), 1.0 - 1.0 / (desat * (peak - newPeak) + 1.0));
}
void main() {
  vec4 s = texture2D(map, v);
  vec3 c = s.a > 0.0 ? neutral(s.rgb / s.a) : vec3(0.0);
  c = mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  gl_FragColor = vec4(mix(bg, c, clamp(s.a, 0.0, 1.0)), 1.0);
}`,
    });
    const hex = new THREE.Color(bg).getHex();
    this.out.uniforms.bg.value.set((hex >> 16 & 255) / 255, (hex >> 8 & 255) / 255, (hex & 255) / 255);
    this.out.uniforms.map.value = this.sum.texture;
    this.renderer.setRenderTarget(null);
    this.quad(this.out);
  }
}
