// One sheet of material. Pieces only add height to it or take height away, so
// nothing on the page can ever lie loose, and one lamp lights the whole thing.
import { Relief, rgb } from './relief.js';

const NOISE = `
float hash(vec2 p) { p = fract(p * vec2(.1031, .1030) + .07); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }`;

const shape = `#version 300 es
precision highp float;
precision highp sampler2DArray;
in vec2 q, page;
flat in vec4 A, B, C, D, E, F;
uniform sampler2DArray atlas;
uniform float dpr;
layout(location=0) out vec4 height;
layout(location=1) out vec4 glow;
// A slope without a crease at the top or the bottom.
float ease(float t) { t = clamp(t, 0., 1.); return t * t * t * (t * (t * 6. - 15.) + 10.); }
void main() {
  float H = B.z, r = max(B.y, 1.), soft = max(D.w * dpr, 1.);
  int kind = int(D.x), form = int(D.z + .5);
  float h = 0., on;
  if (kind >= 0) {
    vec2 uv = q / (A.zw * 2.) + .5;
    if (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.) discard;
    vec2 s = texture(atlas, vec3(uv, float(kind))).rg;
    float d = -s.g * A.z * 2.;
    on = clamp(d + .5, 0., 1.);
    h = ease(s.r * D.w);
  } else {
    r = min(r, min(A.z, A.w));
    vec2 k = max(abs(q) - (A.zw - r), 0.) / r;
    float bend = r > min(A.z, A.w) - 1. ? 2. : 2.3;
    float L = pow(pow(k.x, bend) + pow(k.y, bend), 1. / bend);
    float d = (1. - L) * r + .28 * soft; // way in from the edge
    on = clamp((1. - L) * r + .5, 0., 1.);
    float up = ease(d / soft);
    vec2 n = q / A.zw;
    float R = length(n), a = atan(n.y, n.x), px = min(A.z, A.w);
    float in_ = 1. - R;
    if (form == 0) h = up;
    else if (form == 1) h = up * .2 + pow(max(0., 1. - L * L), .75) * up;                        // dome
    else if (form == 2) h = up * (1. - .95 * exp(-R * R * 3.4));                                          // dish
    else if (form == 3) h = exp(-pow((R - .68) * 5.2, 2.)) * 1.05;                                        // ring
    else if (form == 4) h = (ease((1. - R) * px / soft + .2) + ease((.68 - R) * px / soft + .5) + ease((.36 - R) * px / soft + .5)) * .52; // terraces
    else if (form == 5) h = up * (.5 + .5 * cos(R * 19.)) * mix(1., .55, R);                               // rings in water
    else if (form == 6) h = up * (.72 + .28 * cos(a * 14.) * smoothstep(.35, .95, R));                     // knurled knob
    else if (form == 7) h = up * (.55 + .5 * (.5 + .5 * cos(q.x / dpr * .34)));                            // ribs
    else if (form == 8) h = up * (.42 + .72 * pow(max(0., cos(q.x / dpr * .235) * cos(q.y / dpr * .235)), 1.4)); // studs
    else if (form == 9) h = up * (.55 + .5 * cos(a * 2. + R * 9.));                                        // twist
    else if (form == 10) h = up - 1.45 * exp(-pow((R - .56) * 9., 2.)) * up;                               // groove
    else if (form == 11) h = pow(max(0., 1. - R), 1.1) * 1.7 * up;                                         // cone
  }
  height = vec4(h * H + B.w * on, 0, 0, 0);
  glow = vec4(C.rgb * C.w * on, on * C.w);
}`;

const compose = `#version 300 es
precision highp float;
in vec2 uv; uniform sampler2D heights, dents; uniform vec2 size; uniform float dpr, top, relief; uniform vec4 pokes[8]; uniform vec4 waves[8]; out vec4 o;
void main() {
  vec4 h = texture(heights, uv);
  vec2 p = uv * size + vec2(0, top);
  float z = h.r;
  for (int i = 0; i < 8; i++) {
    float r = length(p - pokes[i].xy) / dpr;
    // A finger in rubber, and the ring that runs away when it lets go.
    if (pokes[i].z != 0.) z -= pokes[i].z * dpr * exp(-pow(r / 46., 2.)) ;
    if (waves[i].x > 0.) { float t = waves[i].y; z += waves[i].x * dpr * sin((r - t * 430.) * .052) * exp(-pow((r - t * 430.) / 85., 2.)) * exp(-t * 2.3); }
  }
  o = vec4(z * relief, 0, 0, 1);
}`;

const shade = `#version 300 es
precision highp float;
in vec2 uv; uniform sampler2D surface, colours; uniform vec2 size, finish; uniform vec3 lamp, sheet; uniform vec4 flash; uniform float dpr, top; out vec4 o;
${NOISE}
float H(vec2 p) { return textureLod(surface, p / size, 0.).r; }
vec4 wide(sampler2D t, vec2 p, float lod) {
  float r = exp2(lod) * .55;
  return (textureLod(t, (p + vec2(-r, -r * .4)) / size, lod) + textureLod(t, (p + vec2(r * .4, -r)) / size, lod) + textureLod(t, (p + vec2(r, r * .4)) / size, lod) + textureLod(t, (p + vec2(-r * .4, r)) / size, lod)) * .25;
}
void main() {
  vec2 p = vec2(uv.x, 1. - uv.y) * size;
  vec2 doc = (p + vec2(0, top)) / dpr;
  float h = H(p), e = 1.25 * dpr;
  // finish.x is how rough the sheet is, finish.y how hairy.
  vec2 slope = vec2(H(p + vec2(e, 0)) - H(p - vec2(e, 0)), H(p + vec2(0, e)) - H(p - vec2(0, e))) / (2. * e);
  float hair = finish.y;
  vec2 fuzz = vec2(noise(doc * vec2(1.7, .6)) - .5, noise(doc.yx * vec2(1.6, .7) + 40.) - .5) * hair * .55;
  slope += fuzz + (vec2(noise(doc * .9), noise(doc * .9 + 17.)) - .5) * .035;
  vec3 n = normalize(vec3(-slope, 1.));

  vec3 to = vec3(lamp.xy - p, lamp.z - h);
  float away = length(to);
  vec3 L = to / away;
  float reach = 1. / (1. + pow(away / (1150. * dpr), 2.));

  vec2 way = L.xy / max(length(L.xy), 1e-3);
  float climb = L.z / max(length(L.xy), 1e-3);
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  float block = 0.;
  for (int i = 0; i < 26; i++) {
    float f = (float(i) + grain) / 26.;
    float t = (2. + 130. * f * f) * dpr;
    block = max(block, (H(p + way * t) - h - t * climb) / (t * .26 + 3. * dpr));
  }
  float shadow = 1. - smoothstep(0., 1., block * 1.35);
  float near = wide(surface, p, 3.5 + log2(dpr)).r, far = wide(surface, p, 5.5 + log2(dpr)).r;
  float ao = exp(-max(near - h, 0.) / dpr * .085) * exp(-max(far - h, 0.) / dpr * .03);
  float raised = clamp((h - far) / dpr * .012, -.1, .16);

  float nl = max(dot(n, L), 0.);
  vec3 light = mix(vec3(1.), flash.rgb, .3) * flash.a;
  vec3 deep = pow(sheet, vec3(1.25));
  // The room sends some of the lamp back, so slopes that face it stay clear far away.
  float low = max(dot(n, normalize(vec3(way * .86, .62))), 0.);
  float side = smoothstep(0., 260. * dpr, length(lamp.xy - p));
  vec3 col = sheet * light * shadow * (nl * reach * 1.75 + (low - .584) * 4.2 * side * (.35 + .65 * reach) * step(.584, low));
  col += deep * mix(.78, 1., shadow) * ao * (.98 + raised * 1.6 + min(low - .584, 0.) * 1.05 * side);
  vec3 V = vec3(0, 0, 1), hv = normalize(L + V);
  float gloss = 1. - finish.x;
  float power = mix(9., 150., gloss * gloss);
  float shine = pow(max(dot(n, hv), 0.), power) * mix(.05, .3, gloss) * (1. - hair * .9);
  col += light * mix(sheet, vec3(1), .35) * shine * shadow * reach * 1.15;
  // Hairs catch light at their tips when you look past them.
  col += sheet * hair * pow(1. - n.z, .8) * .55 * reach;
  // Little lamps in the sheet, and what they throw on their surroundings.
  vec4 own = textureLod(colours, p / size, 0.);
  vec3 spill = wide(colours, p, 3.4 + log2(dpr)).rgb * .62 + wide(colours, p, 5. + log2(dpr)).rgb * .9;
  col += (sheet * 1.6 + .045) * spill * 1.5 * (.6 + .4 * ao);
  col = mix(col, own.rgb / max(own.a, .001) * (.9 + .25 * nl) + shine * .3, min(own.a, 1.));
  col = col / (1. + max(col - .8, 0.) * .8);
  o = vec4(pow(clamp(col, 0., 1.), vec3(1. / 2.2)) + (hash(gl_FragCoord.xy) - .5) / 150., 1);
}`;

const stamp = `#version 300 es
precision highp float;
out vec4 o; void main() { o = vec4(0); }`;

export const FORMS = { flat: 0, dome: 1, dish: 2, ring: 3, terraces: 4, ripples: 5, knob: 6, ribs: 7, studs: 8, twist: 9, groove: 10, cone: 11 };
export const EM = 1.4;
export const glyph = (relief, ch) => relief.layer('glyph:' + ch, (g) => {
  g.scale(1 / 100 / EM, 1 / 100 / EM);
  g.font = '700 100px Outfit';
  g.textAlign = 'center';
  g.fillText(ch, 50 * EM, 70 * EM);
});
const round = (g, w) => { g.lineCap = g.lineJoin = 'round'; g.lineWidth = w; };
const dot = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const hole = (g, x, y, r) => { g.globalCompositeOperation = 'destination-out'; dot(g, x, y, r); g.globalCompositeOperation = 'source-over'; };
export const THINGS = {
  key: (g) => { dot(g, 0.5, 0.24, 0.17); hole(g, 0.5, 0.2, 0.075); g.fillRect(0.455, 0.38, 0.09, 0.53); g.fillRect(0.5, 0.74, 0.17, 0.07); g.fillRect(0.5, 0.84, 0.13, 0.07); },
  spoon: (g) => { g.beginPath(); g.ellipse(0.5, 0.24, 0.125, 0.18, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(0.475, 0.38); g.lineTo(0.455, 0.93); g.lineTo(0.545, 0.93); g.lineTo(0.525, 0.38); g.fill(); dot(g, 0.5, 0.92, 0.047); },
  clip: (g) => { round(g, 0.052); g.beginPath(); g.moveTo(0.62, 0.3); g.lineTo(0.62, 0.72); g.arc(0.5, 0.72, 0.12, 0, Math.PI); g.lineTo(0.38, 0.24); g.arc(0.475, 0.24, 0.095, Math.PI, 0); g.lineTo(0.57, 0.66); g.arc(0.515, 0.66, 0.055, 0, Math.PI); g.lineTo(0.46, 0.34); g.stroke(); },
  nut: (g) => { round(g, 0.06); g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(0.5 + Math.cos((i / 3) * Math.PI) * 0.34, 0.5 + Math.sin((i / 3) * Math.PI) * 0.34); g.closePath(); g.fill(); g.stroke(); hole(g, 0.5, 0.5, 0.17); },
  leaf: (g) => { g.beginPath(); g.moveTo(0.5, 0.06); g.bezierCurveTo(0.95, 0.3, 0.84, 0.72, 0.5, 0.8); g.bezierCurveTo(0.16, 0.72, 0.05, 0.3, 0.5, 0.06); g.fill(); g.fillRect(0.478, 0.75, 0.044, 0.19); g.globalCompositeOperation = 'destination-out'; round(g, 0.02); g.beginPath(); g.moveTo(0.5, 0.2); g.lineTo(0.5, 0.76); for (const y of [0.36, 0.5, 0.63]) { g.moveTo(0.5, y + 0.05); g.lineTo(0.68, y - 0.07); g.moveTo(0.5, y + 0.05); g.lineTo(0.32, y - 0.07); } g.stroke(); g.globalCompositeOperation = 'source-over'; },
  scissors: (g) => { for (const s of [-1, 1]) { round(g, 0.066); g.beginPath(); g.ellipse(0.5 + s * 0.17, 0.78, 0.1, 0.13, s * -0.35, 0, 7); g.stroke(); g.lineWidth = 0.03; g.beginPath(); g.moveTo(0.5 + s * 0.13, 0.68); g.lineTo(0.5 - s * 0.05, 0.46); g.lineTo(0.5 - s * 0.19, 0.07); g.lineTo(0.5 + s * 0.05, 0.42); g.lineTo(0.5 + s * 0.2, 0.62); g.closePath(); g.fill(); g.stroke(); } },
};
export const thing = (relief, name) => relief.layer(name, THINGS[name]);

export class Sheet extends Relief {
  constructor(canvas) {
    super({ canvas, shape, compose, shade, stamp, additive: true, uniforms: () => {
      const s = this.dpr;
      return { lamp: [this.lamp.x * s, (this.lamp.y + scrollY - this.top) * s, this.lamp.z * s], sheet: this.sheet, finish: this.finish, flash: this.flash, relief: this.relief, pokes: this.pokes.map((v, i) => (i % 4 < 3 && i % 4 !== 2 ? v * s : v)), waves: this.waves };
    } });
    this.follow = true;
    this.pokes = new Float32Array(32);
    this.waves = new Float32Array(32);
    this.lamp = innerWidth < 700 ? { x: innerWidth * 0.88, y: innerHeight * 0.11, z: 210 } : { x: innerWidth * 0.2, y: innerHeight * 0.16, z: 210 };
    this.sheet = rgb('#48233c');
    this.finish = [0.62, 0];
    this.flash = [1, 0.75, 0.88, 1];
    this.relief = 1;
  }

  piece(el, { x, y, w, h }) {
    const { dataset } = el;
    const p = el.sheet ||= { z: +dataset.z || 0, glow: dataset.lamp === 'on' ? 1 : 0 };
    this.push({ x, y, w, h, c: dataset.lamp ? this.lit || rgb('#ff9ad0') : [0, 0, 0], finish: p.glow, r: 'round' in dataset ? 999 : +dataset.r || 24, z: p.z, m: FORMS[dataset.form] || 0, n: +dataset.b || 14 });
  }
}
export { rgb };
