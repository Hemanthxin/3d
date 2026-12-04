/* Film pipeline: MSAA HDR scene → contact-shadow AO → wide soft bloom → lens + grade + filmic tone map. */
import * as THREE from 'three';

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, extra: THREE.ShaderMaterialParameters = {}) =>
  new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
const u = (value: unknown = null): THREE.IUniform => ({ value });

const AO_FS = `
precision highp float;
uniform sampler2D tDepth; uniform mat4 proj, iproj; uniform vec2 res; uniform float radius, near, far; varying vec2 vUv;
vec3 vp(vec2 uv){ float d = textureLod(tDepth, uv, 0.0).r; vec4 p = iproj * vec4(vec3(uv, d) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
void main(){
  float d0 = textureLod(tDepth, vUv, 0.0).r;
  if (d0 >= 0.99999) { gl_FragColor = vec4(1.0, 1e5, 0.0, 1.0); return; }
  vec2 px = 1.0 / res; vec3 P = vp(vUv);
  vec3 r = vp(vUv + vec2(px.x,0.)) - P, l = P - vp(vUv - vec2(px.x,0.)), t = vp(vUv + vec2(0.,px.y)) - P, b = P - vp(vUv - vec2(0.,px.y));
  vec3 N = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(t.z) < abs(b.z) ? t : b));
  float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float rp = clamp(radius * proj[1][1] * 0.5 / -P.z, 3.0 * px.y, 0.14), occ = 0.0;
  for (int i = 0; i < 14; i++) {
    float f = (float(i) + 0.5) / 14.0, a = (f * 5.0 + ign) * 6.2831853;
    vec3 v = vp(vUv + vec2(cos(a) * res.y / res.x, sin(a)) * rp * f) - P;
    float vv = dot(v, v);
    occ += max(dot(v, N) + P.z * 0.0009 - 0.01, 0.0) / (vv + 0.02 * radius) * smoothstep(radius * radius * 1.6, 0.0, vv) * radius;
  }
  float ao = clamp(1.0 - occ / 14.0 * 2.6, 0.0, 1.0);
  gl_FragColor = vec4(ao, -P.z, 0.0, 1.0);
}`;
const AOB_FS = `
uniform sampler2D tAO; uniform vec2 dir; varying vec2 vUv;
void main(){ vec2 c = texture2D(tAO, vUv).rg; float s = c.r, w = 1.0;
  for (int i = -4; i <= 4; i++) { if (i == 0) continue; vec2 q = texture2D(tAO, vUv + dir * float(i)).rg; float k = exp(-abs(q.g - c.g) / (0.03 * c.g + 0.05) * 2.0) * (1.0 - abs(float(i)) * 0.14); s += q.r * k; w += k; }
  gl_FragColor = vec4(s / w, c.g, 0.0, 1.0); }`;
const DOWN_FS = `
uniform sampler2D t; uniform vec2 px; uniform float first, knee; varying vec2 vUv;
vec3 s(float x, float y){ vec3 c = min(texture2D(t, vUv + vec2(x, y) * px).rgb, vec3(60.0)); if (first > 0.5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(knee * 0.55, knee * 1.6, l) / (1.0 + l * 0.06); } return c; }
void main(){
  vec3 a = s(-2.,2.), b = s(0.,2.), c = s(2.,2.), d = s(-2.,0.), e = s(0.,0.), f = s(2.,0.), g = s(-2.,-2.), h = s(0.,-2.), i = s(2.,-2.), j = s(-1.,1.), k = s(1.,1.), l = s(-1.,-1.), m = s(1.,-1.);
  gl_FragColor = vec4(e * 0.125 + (a + c + g + i) * 0.03125 + (b + d + f + h) * 0.0625 + (j + k + l + m) * 0.125, 1.0); }`;
const UP_FS = `
uniform sampler2D t; uniform vec2 px; uniform float k; varying vec2 vUv;
void main(){ vec3 c = texture2D(t, vUv).rgb * 4.0;
  for (int i = 0; i < 4; i++) { vec2 o = i == 0 ? vec2(1,0) : i == 1 ? vec2(-1,0) : i == 2 ? vec2(0,1) : vec2(0,-1); c += texture2D(t, vUv + o * px).rgb * 2.0; }
  c += texture2D(t, vUv + px).rgb + texture2D(t, vUv - px).rgb + texture2D(t, vUv + vec2(px.x, -px.y)).rgb + texture2D(t, vUv + vec2(-px.x, px.y)).rgb;
  gl_FragColor = vec4(c / 16.0 * k, 1.0); }`;
const FINAL_FS = `
precision highp float;
uniform sampler2D tScene, tAO, tBloom, tDepth; uniform mat4 iproj; uniform vec2 res, sunUv;
uniform float exposure, bloom, aoK, vign, sat, contrast, grain, time, blurK, focus, dof, rays, aoFade; uniform vec3 shadowTint, lightTint, raysCol, mistCol; uniform mat4 camW; uniform float clouds, mist;
varying vec2 vUv;
vec3 aces(vec3 v){ v *= 0.6;
  v = mat3(0.59719,0.07600,0.02840, 0.35458,0.90834,0.13383, 0.04823,0.01566,0.83777) * v;
  v = (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.4329510) + 0.238081);
  return clamp(mat3(1.60475,-0.10208,-0.00327, -0.53108,1.10813,-0.07276, -0.07367,-0.00605,1.07602) * v, 0.0, 1.0); }
float h12(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h12(i), h12(i + vec2(1, 0)), f.x), mix(h12(i + vec2(0, 1)), h12(i + vec2(1, 1)), f.x), f.y); }
float dist(vec2 uv){ float d = textureLod(tDepth, uv, 0.0).r; vec4 p = iproj * vec4(vec3(uv, d) * 2.0 - 1.0, 1.0); return -p.z / p.w; }
vec3 scn(vec2 uv){ vec2 a = texture2D(tAO, uv).rg; float ao = mix(1.0, a.r, aoK * (1.0 - smoothstep(aoFade * 0.4, aoFade, a.g))); vec3 c = min(texture2D(tScene, uv).rgb, vec3(80.0)); float l = max(c.r, max(c.g, c.b)); return c * mix(ao, 1.0, smoothstep(1.2, 3.0, l)); }
void main(){
  vec2 c = vUv - 0.5; float r2 = dot(c, c), n = h12(gl_FragCoord.xy + fract(time) * 61.0);
  vec3 col;
  if (blurK > 0.002) { col = vec3(0.0); float m = smoothstep(0.05, 0.42, r2 * 1.6); for (int i = 0; i < 8; i++) col += scn(vUv - c * (float(i) + n) / 8.0 * blurK * m); col /= 8.0; }
  else col = scn(vUv);
  if (dof > 0.01) {
    float z = dist(vUv), coc = clamp(abs(z - focus) / z * dof, 0.0, 1.0) * 0.011;
    if (coc > 0.0011) { vec3 s = col; float w = 1.0; for (int i = 0; i < 18; i++) { float f = sqrt((float(i) + 0.5) / 18.0), a = float(i) * 2.39996 + n * 0.9; vec2 uv = vUv + vec2(cos(a) * res.y / res.x, sin(a)) * f * coc; float zz = dist(uv); float k = zz < z - 1.0 && abs(zz - focus) < 1.6 ? 0.04 : 1.0; s += min(scn(uv), vec3(12.0)) * k; w += k; } col = s / w; }
  }
  float d0 = textureLod(tDepth, vUv, 0.0).r;
  if (d0 < 0.99999 && clouds + mist > 0.001) {
    vec4 q = iproj * vec4(vec3(vUv, d0) * 2.0 - 1.0, 1.0); vec3 w = (camW * vec4(q.xyz / q.w, 1.0)).xyz; float zd = length(q.xyz / q.w);
    vec2 cp = w.xz * 0.0052 + vec2(time * 0.016, time * 0.007); float cn = vn(cp) * 0.6 + vn(cp * 2.3 + 7.0) * 0.28 + vn(cp * 5.1) * 0.12;
    col *= 1.0 - clouds * smoothstep(0.5, 0.68, cn);
    float mn = 0.65 + 0.7 * vn(w.xz * 0.02 + time * 0.05); col = mix(col, mistCol, clamp(mist * mn * (1.0 - exp(-max(zd - 14.0, 0.0) * 0.011)) * exp(-max(w.y, 0.0) / 6.5), 0.0, 0.8));
  }
  col += texture2D(tBloom, vUv).rgb * bloom;
  if (rays > 0.002) { vec2 d = (sunUv - vUv) / 22.0; vec2 p = vUv + d * n; float s = 0.0, k = 1.0; for (int i = 0; i < 22; i++) { vec2 q = clamp(p, 0.0, 1.0); s += step(0.99999, textureLod(tDepth, q, 0.0).r) * k * smoothstep(0.55, 0.0, length((q - sunUv) * vec2(res.x / res.y, 1.0))); k *= 0.955; p += d; } col += raysCol * s / 22.0 * rays; }
  col = aces(col * exposure / 0.6);
  float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(l), col, sat);
  col = mix(col, col * col * (3.0 - 2.0 * col), contrast);
  col *= mix(shadowTint, lightTint, smoothstep(0.0, 0.75, l));
  col *= 1.0 - vign * smoothstep(0.08, 0.62, r2);
  col = mix(col * 12.92, 1.055 * pow(max(col, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, col));
  col += (n - 0.5) * (grain + 1.0 / 255.0);
  gl_FragColor = vec4(col, 1.0);
}`;

export class Cine {
  r: THREE.WebGLRenderer;
  rt: THREE.WebGLRenderTarget;
  ao: THREE.WebGLRenderTarget[] = [];
  mips: THREE.WebGLRenderTarget[] = [];
  final; private aoM; private aoB; private down; private up;
  private quad: THREE.Mesh; private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private sc = new THREE.Scene(); private lite: boolean; private white: THREE.DataTexture;
  aoRadius = 1.6;
  constructor(r: THREE.WebGLRenderer, lite = false) {
    this.r = r; this.lite = lite;
    r.toneMapping = THREE.NoToneMapping;
    this.white = new THREE.DataTexture(new Uint8Array([255, 0, 0, 255]), 1, 1); this.white.needsUpdate = true;
    const dt = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: lite ? 2 : 4, depthTexture: dt });
    const half = { type: THREE.HalfFloatType, depthBuffer: false };
    this.ao = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { ...half, minFilter: THREE.LinearFilter }));
    this.mips = Array.from({ length: lite ? 5 : 6 }, () => new THREE.WebGLRenderTarget(4, 4, half));
    this.aoM = pass(AO_FS, { tDepth: u(dt), proj: u(new THREE.Matrix4()), iproj: u(new THREE.Matrix4()), res: u(new THREE.Vector2()), radius: u(1), near: u(1), far: u(1) });
    this.aoB = pass(AOB_FS, { tAO: u(), dir: u(new THREE.Vector2()) });
    this.down = pass(DOWN_FS, { t: u(), px: u(new THREE.Vector2()), first: u(0), knee: u(1.1) });
    this.up = pass(UP_FS, { t: u(), px: u(new THREE.Vector2()), k: u(1) }, { blending: THREE.AdditiveBlending, transparent: true });
    this.final = pass(FINAL_FS, {
      tScene: u(this.rt.texture), tAO: u(this.white), tBloom: u(this.mips[0].texture), tDepth: u(dt), iproj: this.aoM.uniforms.iproj, res: u(new THREE.Vector2()), sunUv: u(new THREE.Vector2(0.5, 2)),
      exposure: u(1), bloom: u(0.12), aoK: u(lite ? 0 : 0.9), vign: u(0.35), sat: u(1.06), contrast: u(0.25), grain: u(0.015), time: u(0), blurK: u(0), focus: u(10), dof: u(0), rays: u(0), aoFade: u(700),
      shadowTint: u(new THREE.Vector3(0.96, 0.99, 1.06)), lightTint: u(new THREE.Vector3(1.03, 1.0, 0.96)), raysCol: u(new THREE.Color('#ffc890')), mistCol: u(new THREE.Color('#d9a08c')), camW: u(new THREE.Matrix4()), clouds: u(0), mist: u(0),
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.final);
    this.quad.frustumCulled = false; this.sc.add(this.quad);
  }
  get k() { return this.final.uniforms; }
  set knee(v: number) { this.down.uniforms.knee.value = v; }
  setSize(w: number, h: number) {
    const pr = this.r.getPixelRatio(); w = Math.max(4, Math.round(w * pr)); h = Math.max(4, Math.round(h * pr));
    this.rt.setSize(w, h); this.final.uniforms.res.value.set(w, h);
    const s = 2; this.ao.forEach((a) => a.setSize(Math.ceil(w / s), Math.ceil(h / s)));
    this.aoM.uniforms.res.value.set(Math.ceil(w / s), Math.ceil(h / s));
    this.mips.forEach((m, i) => m.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
  }
  private draw(m: THREE.Material, t: THREE.WebGLRenderTarget | null) { this.quad.material = m; this.r.setRenderTarget(t); this.r.render(this.sc, this.cam); }
  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    const r = this.r, ac = r.autoClear;
    r.setRenderTarget(this.rt); r.autoClear = true; r.render(scene, camera);
    r.autoClear = false;
    this.aoM.uniforms.iproj.value.copy(camera.projectionMatrixInverse); this.final.uniforms.camW.value.copy(camera.matrixWorld);
    if (!this.lite) {
      this.aoM.uniforms.proj.value.copy(camera.projectionMatrix); this.aoM.uniforms.radius.value = this.aoRadius;
      this.draw(this.aoM, this.ao[0]);
      const { x, y } = this.aoM.uniforms.res.value;
      this.aoB.uniforms.tAO.value = this.ao[0].texture; this.aoB.uniforms.dir.value.set(1 / x, 0); this.draw(this.aoB, this.ao[1]);
      this.aoB.uniforms.tAO.value = this.ao[1].texture; this.aoB.uniforms.dir.value.set(0, 1 / y); this.draw(this.aoB, this.ao[0]);
      this.final.uniforms.tAO.value = this.ao[0].texture;
    }
    let src: THREE.WebGLRenderTarget = this.rt;
    this.mips.forEach((m, i) => { this.down.uniforms.t.value = src.texture; this.down.uniforms.px.value.set(1 / src.width, 1 / src.height); this.down.uniforms.first.value = i === 0 ? 1 : 0; this.draw(this.down, m); src = m; });
    for (let i = this.mips.length - 1; i > 0; i--) { const s = this.mips[i]; this.up.uniforms.t.value = s.texture; this.up.uniforms.px.value.set(1 / s.width, 1 / s.height); this.up.uniforms.k.value = 0.9; this.draw(this.up, this.mips[i - 1]); }
    this.draw(this.final, null);
    r.autoClear = ac;
  }
  dispose() { [this.rt, ...this.ao, ...this.mips].forEach((t) => t.dispose()); [this.aoM, this.aoB, this.down, this.up, this.final].forEach((m) => m.dispose()); this.quad.geometry.dispose(); this.white.dispose(); }
}
