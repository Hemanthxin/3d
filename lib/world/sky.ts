/* Photographic sky dome: cross-fades two skies, drives fog colour and image-based lighting. */
import * as THREE from 'three';

export class Sky {
  mesh: THREE.Mesh; uni; private sc = new THREE.Scene(); private pm: THREE.PMREMGenerator; private envs = new Map<number, THREE.WebGLRenderTarget>();
  ready: Promise<unknown>;
  constructor(r: THREE.WebGLRenderer, base: string, a: string, b: string, o: { rotA?: number; rotB?: number; hazeA?: string; hazeB?: string; gainA?: number; gainB?: number; tintA?: string; tintB?: string } = {}, mgr?: THREE.LoadingManager) {
    const L = new THREE.TextureLoader(mgr);
    const load = (n: string) => new Promise<THREE.Texture>((res) => L.load(`${base}/sky/${n}.webp`, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; res(t); }, undefined, () => res(new THREE.Texture())));
    const U = (value: unknown) => ({ value });
    this.uni = {
      tA: U(null), tB: U(null), mixK: U(0), rotA: U(o.rotA ?? 0), rotB: U(o.rotB ?? 0), gain: U(new THREE.Vector2(o.gainA ?? 1, o.gainB ?? 1)),
      hazeA: U(new THREE.Color(o.hazeA ?? '#cfdbe6')), hazeB: U(new THREE.Color(o.hazeB ?? '#d9a27c')), tintA: U(new THREE.Color(o.tintA ?? '#fff')), tintB: U(new THREE.Color(o.tintB ?? '#fff')), ground: U(new THREE.Color('#6b5a48')), envPass: U(0),
    } as Record<string, THREE.IUniform>;
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false, toneMapped: false, uniforms: this.uni,
      vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
      fragmentShader: `uniform sampler2D tA, tB; uniform float mixK, rotA, rotB, envPass; uniform vec2 gain; uniform vec3 hazeA, hazeB, tintA, tintB, ground; varying vec3 vD;
        vec3 s(sampler2D t, vec3 d, float rot){ float v = acos(clamp(d.y, -1.0, 1.0)) / 3.14159265 / 0.5625; vec3 c = textureLod(t, vec2(fract(atan(d.z, d.x) / 6.2831853 + 0.5 + rot), 1.0 - min(v, 0.995)), 0.0).rgb; float l = max(c.r, max(c.g, c.b)); return c * (1.0 + 5.0 * pow(l, 9.0)); }
        void main(){ vec3 d = normalize(vD); vec3 u = normalize(vec3(d.x, max(d.y, 0.004), d.z));
          vec3 a = s(tA, u, rotA) * gain.x * tintA, b = s(tB, u, rotB) * gain.y * tintB; vec3 c = mix(a, b, mixK), hz = mix(hazeA, hazeB, mixK);
          c = mix(c, hz, exp(-max(d.y, 0.0) * 16.0) * mix(0.7, 0.95, mixK));
          c = mix(c, mix(hz, ground, 0.75 * envPass), smoothstep(0.0, -0.06, d.y));
          gl_FragColor = vec4(c, 1.0); }`,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = -10;
    this.sc.add(new THREE.Mesh(this.mesh.geometry, mat));
    this.pm = new THREE.PMREMGenerator(r);
    this.ready = Promise.all([load(a), load(b)]).then(([x, y]) => { this.uni.tA.value = x; this.uni.tB.value = y; this.envs.forEach((e) => e.dispose()); this.envs.clear(); });
  }
  /** Image-based light for a given blend (cached in 8 steps). */
  env(k: number) {
    const key = Math.round(k * 8); let e = this.envs.get(key);
    if (!e) { const m = this.uni.mixK.value; this.uni.mixK.value = key / 8; this.uni.envPass.value = 1; e = this.pm.fromScene(this.sc, 0, 0.1, 100); this.uni.mixK.value = m; this.uni.envPass.value = 0; this.envs.set(key, e); }
    return e.texture;
  }
  haze(out: THREE.Color) { return out.copy(this.uni.hazeA.value).lerp(this.uni.hazeB.value, this.uni.mixK.value); }
  dispose() { this.envs.forEach((e) => e.dispose()); this.pm.dispose(); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.uni.tA.value?.dispose?.(); this.uni.tB.value?.dispose?.(); }
}
/** World direction of a sun found at texture coordinate u / elevation (deg) with sky rotation rot. */
export const sunDir = (u: number, el: number, rot = 0) => { const a = (u - 0.5 - rot) * Math.PI * 2, e = (el * Math.PI) / 180; return new THREE.Vector3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)); };
