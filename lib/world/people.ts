/* Small sculpted figures (forward = +z, ≈1.7 m) with a walk cycle in the vertex shader. */
import * as THREE from 'three';
import { ball, join, limb, mirror, rbox, sculpt, type V } from './sculpt';
import { shared } from './mats';

const SKIN: V = [0.28, 0.14, 0.08];
/** kind: site worker in a hi-vis vest · man in shirt and trousers · woman in a saree. White areas take the instance colour. */
export function personGeo(kind: 'worker' | 'man' | 'woman') {
  const head = join(0.04, ball([0, 1.57, 0.01], 0.1, [0.9, 1.15, 1]), limb([0, 1.36, 0], [0, 1.5, 0], 0.05, 0.05));
  const torso = join(0.08, limb([0, 1.0, 0], [0, 1.28, 0], 0.13, 0.15, 1.3), mirror(limb([0.06, 1.33, 0], [0.19, 1.31, 0], 0.07, 0.06)));
  const arms = mirror(join(0.03, limb([0.22, 1.3, 0], [0.26, 1.04, 0], 0.052, 0.042), limb([0.26, 1.04, 0], [0.25, 0.79, 0.05], 0.04, 0.034)));
  const legs = kind === 'woman'
    ? limb([0, 0.95, 0], [0, 0.1, 0], 0.15, 0.2, 1.05)
    : mirror(join(0.03, limb([0.085, 0.92, 0], [0.095, 0.5, 0.01], 0.085, 0.065), limb([0.095, 0.5, 0.01], [0.095, 0.08, 0], 0.062, 0.05), rbox([0.095, 0.045, 0.05], [0.045, 0.045, 0.12], 0.03)));
  const extra = kind === 'worker' ? ball([0, 1.62, 0], 0.135, [1, 0.8, 1.1]) : kind === 'woman' ? join(0.03, ball([0, 1.6, -0.03], 0.115), ball([0, 1.52, -0.12], 0.05)) : ball([0, 1.62, -0.015], 0.107, [1, 0.95, 1]);
  return sculpt(join(0.035, torso, legs, arms, head, extra), [-0.36, -0.02, -0.28], [0.36, 1.82, 0.28], 0.036, (x, y, z): V => {
    const ax = Math.abs(x);
    if (y > 1.43) {
      if (kind === 'worker' && y > 1.6) return [0.95, 0.62, 0.04];
      return y > 1.64 || z < -0.02 ? [0.02, 0.015, 0.012] : SKIN;
    }
    if (ax > 0.205 && y < 1.17) return SKIN;
    if (kind === 'worker') return y > 0.97 ? (Math.abs(y - 1.12) < 0.028 || (ax > 0.07 && ax < 0.11 && y > 1.12) ? [0.9, 0.9, 0.85] : ax < 0.2 ? [0.95, 0.24, 0.03] : [0.2, 0.28, 0.4]) : y < 0.1 ? [0.05, 0.04, 0.03] : [0.09, 0.12, 0.19];
    if (kind === 'man') return y > 0.97 ? [1, 1, 1] : y < 0.09 ? [0.06, 0.035, 0.02] : [0.08, 0.085, 0.1];
    // saree: instance colour with a gold border and contrast blouse
    if (y < 0.16 || Math.abs(x * 0.75 + y - 1.16) < 0.03) return [0.85, 0.55, 0.14];
    return y > 1.17 && x * 0.75 + y > 1.19 ? [0.3, 0.06, 0.09] : [1, 1, 1];
  });
}
export function personMat() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = shared.time;
    s.vertexShader = s.vertexShader.replace('void main() {', 'attribute vec2 aWalk; uniform float uTime;\nvoid main() {').replace('#include <begin_vertex>', `#include <begin_vertex>
      { float sd = position.x > 0.0 ? 1.0 : -1.0, sw = sin(uTime * 6.2 + aWalk.y) * aWalk.x;
        float lg = smoothstep(0.95, 0.72, position.y), arm = smoothstep(0.185, 0.225, abs(position.x)) * smoothstep(1.34, 1.2, position.y) * step(0.7, position.y);
        float a = sd * sw * 0.48 * lg * (1.0 - arm), h = 0.92 - position.y; transformed.z += sin(a) * h; transformed.y += (1.0 - cos(a)) * h;
        float b = -sd * sw * 0.5 * arm, k = 1.3 - position.y; transformed.z += sin(b) * k; transformed.y += (1.0 - cos(b)) * k + abs(cos(uTime * 6.2 + aWalk.y)) * 0.025 * aWalk.x; }`);
  };
  return m;
}
