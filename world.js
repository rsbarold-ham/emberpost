// Draws the game: nine biomes, their hazards, the courier and effects. Reads the rules' state, never changes it.
import * as T from "./lib/three.bundle.js";
const S = globalThis.Sim, LEG = S.C.LEG, { sin, cos, abs, max, min, floor, PI, random } = Math;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const hash = (n) => { const x = sin(n * 127.1 + 311.7) * 43758.5453; return x - floor(x); }, h2 = (x, y) => hash(x * 1.37 + y * 57.31);
const vn = (x, y) => { const i = floor(x), j = floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j); return lerp(lerp(h2(i, j), h2(i + 1, j), u), lerp(h2(i, j + 1), h2(i + 1, j + 1), u), v); };
const fbm = (x, y) => vn(x, y) * 0.55 + vn(x * 2.1, y * 2.1) * 0.28 + vn(x * 4.3, y * 4.3) * 0.17;

// Travel-poster palettes. sky: top, middle, horizon (also the fog), sun disc. ground: land, its second tone, rock.
// path: course, its second tone. shade: what shadows multiply by. tree: leaf, tip. far: distant ridges.
export const LANDS = [
  { name: "Whisperwood", verb: "Run", key: "forest", sky: ["#2b7f8c", "#8fcdb0", "#fbe6b0", "#fff6cf"], fog: 0.0085, ground: ["#5fa052", "#4b8b4b", "#8c7a68"], path: ["#dba566", "#cb9254"], shade: "#54689e", tree: ["#1f7360", "#54ad6e"], far: "#3f8f86", rock: "#9a8f8a", slope: 0 },
  { name: "Lanternside", verb: "Dash", key: "city", sky: ["#3a2c80", "#d0608e", "#ffb57c", "#fff0b8"], fog: 0.0075, ground: ["#c795a4", "#b98698", "#b98698"], path: ["#66548c", "#5d4c82"], shade: "#6a58ac", tree: ["#1f7360", "#54ad6e"], far: "#6a3f86", rock: "#8d7a9a", slope: 0, stars: 1 },
  { name: "Breaker Coast", verb: "Surf", key: "surf", sky: ["#0f86c4", "#6bd3e2", "#fff0c4", "#fffbe6"], fog: 0.0042, ground: ["#ffe0a0", "#ffd48a", "#8c7a68"], path: ["#ffe0a0", "#ffd48a"], shade: "#4f7fc4", tree: ["#1f7360", "#54ad6e"], far: "#2f9aa8", rock: "#5f7f8c", slope: 0, water: ["#0c93ab", "#2dc0c0"] },
  { name: "Powder Ridge", verb: "Snowboard", key: "ski", sky: ["#2a68cf", "#86c4f7", "#ffe6d8", "#fffaf0"], fog: 0.0052, ground: ["#ffffff", "#e6f0ff", "#7485b4"], path: ["#fbfdff", "#dfeaff"], shade: "#86a6ee", tree: ["#1d5f74", "#ffffff"], far: "#7ba3e0", rock: "#7e8ebb", slope: -0.17 },
  { name: "Long Night Tundra", verb: "Sled", key: "tundra", sky: ["#121848", "#3d47a4", "#d692cf", "#f4e6ff"], fog: 0.0062, ground: ["#b7c6f7", "#a2b4ef", "#6a72b8"], path: ["#d5dfff", "#bfcdfc"], shade: "#6a6fd0", tree: ["#2a3f80", "#c6d4ff"], far: "#5a56b4", rock: "#7a82c4", slope: 0, stars: 1, aurora: 1 },
  { name: "Skyhook Peak", verb: "Climb", key: "peak", sky: ["#3f6cc6", "#f2a5a0", "#ffe0b4", "#fff8dc"], fog: 0.0042, ground: ["#cf8f78", "#bd7d6e", "#9a6a80"], path: ["#ecba92", "#dfa882"], shade: "#7a68b4", tree: ["#1d5f74", "#ffffff"], far: "#9a7ab4", rock: "#a8788a", slope: 0.2, snowline: 1 },
  { name: "Redwall River", verb: "Paddle", key: "river", sky: ["#2499c6", "#a5e2da", "#ffe7b6", "#fffbe0"], fog: 0.0055, ground: ["#ea7240", "#d25a34", "#dc6438"], path: ["#ea7240", "#d25a34"], shade: "#8a4a8e", tree: ["#1f7360", "#54ad6e"], far: "#d47a5c", rock: "#b0563c", slope: -0.04, water: ["#1c9a92", "#46bfa6"] },
  { name: "Saffron Dunes", verb: "Sandboard", key: "dunes", sky: ["#4a3f9a", "#f27c6c", "#ffd27e", "#fff3c0"], fog: 0.0058, ground: ["#f9b656", "#f1a246", "#ee9a44"], path: ["#ffd07a", "#fbc067"], shade: "#b85a84", tree: ["#4f9a6a", "#8fce7a"], far: "#d86a72", rock: "#c8704c", slope: -0.1 },
  { name: "Cinder Reach", verb: "Escape", key: "volcano", sky: ["#1a0f30", "#7a2350", "#ff6f3c", "#ffd98a"], fog: 0.0082, ground: ["#46304e", "#563a5a", "#33223e"], path: ["#785670", "#694a64"], shade: "#584692", tree: ["#1f7360", "#54ad6e"], far: "#4a1c44", rock: "#5a4264", slope: 0, stars: 1, lava: 1 },
];
const css = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
export const FLAMES = [["Ember", 0, "#ff8a2e"], ["Copper", 150, "#3fe08a"], ["Glacier", 300, "#4fc0ff"], ["Foxglove", 500, "#b57bff"], ["Rosehip", 800, "#ff5f98"], ["Aurora", 1500, ""], ["Midnight", 2500, "#5a63ff"], ["Sunburst", 4000, "#fff3a0"], ["Founder", -1, "#ffe45c"]].map(([name, price, c]) => ({ name, price, c: c ? css(c) : null }));
// price: sparks, or -1 for not sold. days: earned by playing Today's route that many days in a row.
export const OUTFITS = [["Courier", 0, "#d63a24", "#2c2740", "#1f8f84", "#ffd05a", "#f2b632"], ["Forester", 200, "#4c8a42", "#5a3d28", "#c98a52", "#f3ead0", "#d8cba4"], ["Sea swell", 300, "#1f78c4", "#f0ead8", "#ff7a4a", "#9aeaff", "#5fcbe8"], ["Blossom", 450, "#ff7fa8", "#6a3b6e", "#fff0f4", "#ffe0ea", "#ffb8cf"], ["Night shift", 600, "#343b78", "#1b1e38", "#ffd23f", "#a7abff", "#7f86f0"], ["Postmaster", 900, "#8c2a42", "#241f30", "#d9b45a", "#fbf0d8", "#e6d3a6", "#5a1a2c"], ["Frost knight", 1500, "#cdeaf7", "#5a7fae", "#eaf8ff", "#4fc0ff", "#2d95dd", "#3f7fd0"], ["Emberlord", 3000, "#2a1a24", "#1f141c", "#ff5a1a", "#ffb02e", "#ff7a1f", "#ff4e2e"], ["Sunkeeper", -1, "#ffd23f", "#fff6dc", "#fffaf0", "#ff9a40", "#ffc23c", "#fff0b8", 30]].map(([name, price, coat, legs, pack, s1, s2, cape, days]) => ({ name, price, days, coat, legs, pack, s1, s2, cape, dot: `linear-gradient(${coat} 55%,${legs} 55%)` }));
export const HATS = [["Bobble hat", 0, "#1f8f84"], ["Cap", 150, "#ff4e2e"], ["Bear ears", 300, "#7a4a30"], ["Straw hat", 400, "#f0cf7a"], ["Wizard hat", 700, "#6a3fc0"], ["Top hat", 1000, "#2a2438"], ["Crown", 2500, "#ffc93c"], ["Propeller cap", 500, "#2f7fe0"], ["Birthday cake", 900, "#ffb3cf"], ["Octopus", 1600, "#c04fd0"], ["Goldfish bowl", 2000, "#ff8a2e"], ["Storm cloud", 3000, "#8d97b5"], ["Volcano", 4000, "#6b4252"], ["Lighthouse", 5000, "#e8452c"], ["Solar system", 8000, "#ffcf4a"], ["Phoenix", -1, "#ff5a1a", 7]].map(([name, price, c, days]) => ({ name, price, days, c, dot: c }));
export const PICKS = [null, { name: "Flare", text: "Smash through anything", c: "#ffb02e" }, { name: "Lantern glass", text: "One more life", c: "#7fe3ff" }, { name: "Lodestone", text: "Draws sparks to you", c: "#ff5f7e" }, { name: "Twin wick", text: "Double sparks", c: "#c58bff" }, { name: "Parcel", text: "+15 sparks", c: "#e8b06a" }, { name: "Postcard", text: "A souvenir for your postbook", c: "#ffffff" }];
export const dbg = () => ({ scene, world, R, items });
export const opt = { reduced: false, contrast: false, markers: true, low: false };
export const flameColor = (i, t) => FLAMES[i].c || [0.55 + 0.45 * sin(t * 1.4), 0.6 + 0.4 * sin(t * 1.4 + 2.1), 0.65 + 0.35 * sin(t * 1.4 + 4.2)];

// Bend the ground away with distance and tilt it uphill or downhill. Shadows stay in unbent space, so they line up.
const uBend = { value: new T.Vector3() }, uTime = { value: 0 }, uScroll = { value: 0 }, uPop = { value: 1 };
const spring = (u) => { u = clamp(u) - 1; return max(0.001, 1 + 2.9 * u * u * u + 1.9 * u * u); }; // rises past 1, then settles
const PROJECT = `vec4 wP = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
 vec3 io = (modelMatrix * instanceMatrix[3]).xyz; float gr = clamp((150. + io.z) / 26., 0., 1.) - 1.; wP.xyz *= mix(1., max(.001, 1. + 2.9*gr*gr*gr + 1.9*gr*gr), uPop);
 wP.x += sin(uTime*1.7 + io.x + io.z*.13) * uPop * .012 * wP.y * wP.y / (1. + wP.y*.25);
 wP = instanceMatrix * wP;
#endif
wP = modelMatrix * wP; float bd = -wP.z; wP.y += uBend.x * bd - uBend.y * max(bd, 0.) * max(bd, 0.); wP.x += uBend.z * max(bd, 0.) * max(bd, 0.);
vec4 mvPosition = viewMatrix * wP; gl_Position = projectionMatrix * mvPosition;`;
const uShade = { value: new T.Color() }, uGlow = { value: new T.Color() }, uLampV = { value: new T.Vector3() }, uLamp = { value: new T.Color() };
const NOISE = `uniform float uTime, uScroll; varying vec3 vP;
float hs(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float ns(vec2 p){ vec2 i=floor(p), f=fract(p); f*=f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x), mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x), f.y); }
float edge(float v, float at){ float w = fwidth(v)*1.2 + .004; return smoothstep(at-w, at+w, v); }
`;
// Every lit thing is painted in three flat tones, with a tinted shadow, a warm rim and a stepped pool of lantern light.
const PAINT = `vec3 alb = max(diffuseColor.rgb, vec3(.004)); float lum = dot((outgoingLight - totalEmissiveRadiance)/alb, vec3(.3333));
float tone = smoothstep(.40,.46,lum)*.62 + smoothstep(.86,.92,lum)*.38; vec3 vn = normalize(vViewPosition);
float rim = smoothstep(.62,.72, 1.-abs(dot(normal, vn))) * tone; float ld = distance(-vViewPosition, uLampV);
outgoingLight = min(vec3(1.), alb*mix(uShade, vec3(1.), tone) + alb*uGlow*rim*.22 + (alb+.05)*uLamp*(step(ld,2.1)*.3 + step(ld,3.6)*.18)) + totalEmissiveRadiance;
#include <opaque_fragment>`;
function patch(m, extra) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uBend, uPop, uTime, uScroll, uShade, uGlow, uLampV, uLamp });
    s.vertexShader = "uniform vec3 uBend; uniform float uTime, uScroll, uPop; varying vec3 vP;\n" + s.vertexShader.replace("#include <project_vertex>", "vP = position;\n" + PROJECT);
    s.fragmentShader = NOISE + "uniform vec3 uShade, uGlow, uLampV, uLamp;\n" + s.fragmentShader.replace("#include <opaque_fragment>", PAINT); if (extra) extra(s);
  };
  m.customProgramCacheKey = () => (extra ? extra.key || extra.toString() : "p"); return m;
}
const sprite = (o) => { const m = new T.SpriteMaterial(o); m.onBeforeCompile = (s) => { s.uniforms.uBend = uBend; s.vertexShader = "uniform vec3 uBend;\n" + s.vertexShader.replace(/vec4 mvPosition = [^;]+;/, "vec4 wP = modelMatrix[ 3 ]; float bd = -wP.z; wP.y += uBend.x * bd - uBend.y * max(bd, 0.) * max(bd, 0.); wP.x += uBend.z * max(bd, 0.) * max(bd, 0.); vec4 mvPosition = viewMatrix * wP;"); }; return m; };
const mats = {};
const M = (c, _, { metalness, ...o } = {}) => mats[c + JSON.stringify(o, (k, v) => (v && v.isTexture ? v.uuid : v))] ||= patch(new T.MeshLambertMaterial({ color: c, ...o }));
const paint = (m, code) => { const f = (s) => { s.fragmentShader = s.fragmentShader.replace("#include <map_fragment>", code).replace("#include <color_fragment>", ""); }; f.key = code; return patch(m, f); };
const rgb = (h) => { const c = new T.Color(h); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`; };
const glow = (c, k = 3) => M("#000000", 1, { emissive: c, emissiveIntensity: k });

let R, scene, cam, comp, bloom, sunL, hemi, world, far, tex = {}, mod = {}, skies = {}, pm, cur = -1, curLeg = -1, items = [], sparksI, terrain, water, wave, parts, lampL, sky, auroraM, G = {}, markT = {}, portal, ambient = [];
const V = new T.Vector3(), Q = new T.Quaternion(), X = new T.Matrix4(), E = new T.Euler(), SC = new T.Vector3(), COL = new T.Color();
const mesh = (g, m, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; return o; };
const grp = (...c) => { const g = new T.Group(); c.forEach((o) => o && g.add(o)); return g; };
function canvasTex(w, h, f, repeat) { const c = document.createElement("canvas"); c.width = w; c.height = h; f(c.getContext("2d"), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping; return t; }

function terrainMat(L) {
  const [a, a2, b] = L.ground.map(rgb), [p, p2] = L.path.map(rgb), river = L.key === "river";
  return paint(new T.MeshLambertMaterial({ vertexColors: true }), `float br = ns(vP.xz*.16)*.65 + ns(vP.xz*.5)*.35; vec3 g = mix(${a},${a2}, edge(br,.52));
    vec3 rk = ${b}; ${river ? `float st = vP.y*.42 + ns(vP.xz*.07)*1.6; g = mix(${a},${a2}, edge(fract(st),.55)); g = mix(g, ${rgb("#ffb070")}, edge(fract(st*.31),.86)); rk = g;` : `rk *= mix(1.,.86, edge(ns(vec2(vP.z*.12, vP.y*.5)),.5));`}
    float tr = ns(vec2(vP.x*1.9, vP.z*.055))*.7 + ns(vec2(vP.x*.6, vP.z*.3))*.3; vec3 pa = mix(${p},${p2}, edge(tr,.56));
    float wb = edge(vColor.r + (br-.5)*.5, .5), wp = edge(vColor.g + (ns(vP.xz*.7)-.5)*${L.key === "city" ? "0." : ".6"}, .5); diffuseColor.rgb = mix(mix(g, rk, wb), pa, wp);
    ${L.snowline ? `diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.,.97,.95), edge(vColor.b + (br-.5)*.6, .5));` : ""}`);
}
// Ground height beside the course. The course itself is flat and 17 m wide.
function height(k, x, z) {
  const a = abs(x), e = smooth(8.6, 15, a), n = fbm(x * 0.045 + 9, z * 0.045), f = fbm(x * 0.2, z * 0.2);
  switch (k) {
    case "forest": return e * (0.5 + n * 5 + f * 0.8) + smooth(24, 90, a) * 26 * n;
    case "city": return a > 9 ? 0.18 : 0;
    case "surf": return -6;
    case "ski": return e * (0.6 + n * 5 + f * 0.7) + smooth(16, 95, a) * (x < 0 ? 52 : 34) * (0.4 + n);
    case "tundra": return e * (0.2 + n * 3.4 + f * 0.5) + smooth(40, 100, a) * 12 * n;
    case "peak": return x < 0 ? e * (7 + n * 24 + f * 4) + smooth(14, 80, a) * 70 * (0.5 + n) : -e * (5 + 7 * f) - smooth(11, 60, a) * 95 * (0.6 + n * 0.6);
    case "river": { const w = smooth(8.4, 12.5 + n * 5, a), yy = w * 30 + f * 5, s = floor(yy / 4) * 4 + smooth(0, 0.5, yy / 4 - floor(yy / 4)) * 4; return -1.6 * (1 - w) + w * lerp(yy, s, 0.8) + smooth(18, 80, a) * 22 * n; }
    case "dunes": { const d = x * 0.05 + z * 0.018 + n * 1.6, u = d - floor(d); return e * (1 + (u < 0.72 ? u / 0.72 : (1 - u) / 0.28) * 8 + n * 5) + smooth(35, 100, a) * 16 * n; }
    default: return e * (0.6 + n * 9 + f * 2.4) * (a > 10 && a < 15 && n < 0.52 ? -0.35 : 1) + smooth(24, 90, a) * 38 * n;
  }
}
function buildTerrain(L, seed) {
  const xs = []; for (let i = 0; i <= 80; i++) { const u = i / 40 - 1; xs.push(Math.sign(u) * (abs(u) * 20 + abs(u) ** 3 * 90)); }
  const nz = 170, step = 3.8, pos = [], hs = [], col = [], idx = [], k = L.key;
  for (let j = 0; j <= nz; j++) for (let i = 0; i < xs.length; i++) {
    const x = xs[i], z = j * step - 40, y = height(k, x, z + seed); hs.push(y);
    pos.push(x, y, -z);
    const dx = i ? (y - hs[hs.length - 2]) / (x - xs[i - 1]) : 0, dz = j ? (y - hs[hs.length - 1 - xs.length]) / step : 0, steep = 1 - 1 / Math.hypot(1, dx, dz); col.push(k === "city" ? 0 : smooth(0.12, 0.5, steep), 1 - smooth(7.4, 10.5, abs(x)), L.snowline ? smooth(0.55, 0.15, steep) * smooth(-0.2, 0.55, fbm(x * 0.09, z * 0.09) - 0.05) * (abs(x) < 8.5 ? 0.62 : 1) : 0);
  }
  const w = xs.length; for (let j = 0; j < nz; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i; idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
  const g = new T.BufferGeometry(); g.setIndex(idx); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  const m = new T.Mesh(g, L.mat ||= terrainMat(L)); m.receiveShadow = true; m.frustumCulled = false; return m;
}
function buildFar(L) { // paper-cut ridges, each layer paler than the last
  const g = new T.Group(), hi = { forest: 46, city: 26, surf: 20, ski: 120, tundra: 60, peak: 130, river: 60, dunes: 26, volcano: 90 }[L.key], sharp = /ski|peak|volcano|tundra/.test(L.key), hor = new T.Color(L.sky[2]);
  for (let l = 0; l < 3; l++) {
    const n = 240, d = 680 - l * 110, pos = [], idx = [], col = [], c = new T.Color(L.far).lerp(hor, [0.72, 0.5, 0.22][l]), lo = c.clone().lerp(hor, 0.55);
    for (let i = 0; i <= n; i++) { const a = PI * (1.2 * (i / n) - 0.1), u = i * 0.07 + l * 31, m = sharp ? (1 - abs(vn(u, l) * 2 - 1)) * 0.8 + vn(u * 3.1, 7) * 0.32 : vn(u, l) * 0.8 + vn(u * 2.6, 3) * 0.25, y = 14 + m * hi * (1.25 - l * 0.28); pos.push(cos(a) * d, -160, -sin(a) * d, cos(a) * d, y, -sin(a) * d); col.push(lo.r, lo.g, lo.b, c.r, c.g, c.b); if (i < n) { const q = i * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } }
    if (L.key === "volcano" && l === 2) for (let i = 0; i <= n; i++) { const w = abs(i - n * 0.44) / 26; if (w < 1) pos[i * 6 + 4] = max(pos[i * 6 + 4], 150 * (1 - w) ** 1.5 > 105 ? 105 : 150 * (1 - w) ** 1.5); }
    const b = new T.BufferGeometry(); b.setIndex(idx); b.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); b.setAttribute("color", new T.Float32BufferAttribute(col, 3)); const m = new T.Mesh(b, new T.MeshBasicMaterial({ vertexColors: true, fog: false, side: 2 })); m.frustumCulled = false; g.add(m);
  }
  return g;
}
function buildSky() {
  const u = { a: { value: new T.Color() }, b: { value: new T.Color() }, c: { value: new T.Color() }, d: { value: new T.Color() }, st: { value: 0 }, uTime, uScroll };
  const m = new T.Mesh(new T.SphereGeometry(1100, 40, 24), new T.ShaderMaterial({ side: 1, depthWrite: false, depthTest: false, fog: false, uniforms: u, vertexShader: "varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }", fragmentShader: NOISE + `uniform vec3 a,b,c,d; uniform float st;
    void main(){ vec3 r = normalize(vP); float y = r.y; vec3 k = mix(c,b, smoothstep(.0,.26,y)); k = mix(k,a, smoothstep(.2,.75,y));
    vec2 az = vec2(atan(r.x,-r.z), y); vec2 q = az - vec2(.16,.2); float ds = length(q);
    k = mix(k, d, .22*(1.-edge(ds,.30)) + .22*(1.-edge(ds,.215))); k = mix(k, d, 1.-edge(ds,.135));
    float s = hs(floor(az*vec2(90.,110.))); vec2 f = fract(az*vec2(90.,110.))-.5; if (st>0. && s>.985) k = mix(k, vec3(1.), (1.-smoothstep(.08,.2,length(f)))*smoothstep(.22,.5,y));
    float cl = ns(vec2(az.x*3.2+uTime*.006, y*17.))*.62 + ns(vec2(az.x*9.+uTime*.01, y*34.))*.38; float band = smoothstep(.05,.16,y)*(1.-smoothstep(.36,.62,y));
    float c1 = edge(cl*band, .53), c2 = edge(cl*band, .60); k = mix(k, mix(k,d,.42), c1); k = mix(k, mix(c,d,.7), c2*.85); gl_FragColor = vec4(k,1.); }` }));
  m.renderOrder = -10; m.frustumCulled = false; m.userData.u = u; return m;
}
function waterMat([c1, c2]) {
  const f = (s) => { s.vertexShader = s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nfloat wz = position.z - uScroll; transformed.y += sin(position.x*.35+uTime*1.1)*.12 + sin(wz*.22+uTime*1.4)*.2 + sin((position.x+wz)*.6+uTime*2.)*.06;");
    s.fragmentShader = s.fragmentShader.replace("#include <map_fragment>", `vec2 w = vec2(vP.x, vP.z - uScroll); w += .5*vec2(ns(w*.5+uTime*.3), ns(w*.5-uTime*.25)); float far1 = 1.-smoothstep(25.,90.,-vP.z);
      float n1 = ns(w*vec2(.28,.16)), n2 = ns(w*vec2(.9,.42)+7.); diffuseColor.rgb = mix(${rgb(c1)},${rgb(c2)}, edge(n1*.7+n2*.3,.52)); float ln = abs(n2-.5)*2.; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.93,1.,.98), (1.-edge(ln,.055))*far1*step(.45,n1));`); };
  f.key = "w" + c1; return patch(new T.MeshLambertMaterial(), f);
}
function buildWave() { // the breaking wave the surfer rides beside
  const prof = [[-8.6, 0], [-10.4, 0.25], [-12.2, 1], [-13.8, 2.4], [-14.9, 4.2], [-15, 6], [-14, 7.6], [-12.2, 8.5], [-10.4, 8.3], [-9.3, 7.5], [-9, 6.6]], cv = new T.SplineCurve(prof.map((p) => new T.Vector2(...p))).getPoints(30), nz = 110, pos = [], uv = [], idx = [], w = cv.length;
  for (let j = 0; j <= nz; j++) for (let i = 0; i < w; i++) { const z = 14 - j * 2, k = 0.86 + 0.16 * sin(j * 0.13) + 0.06 * sin(j * 0.31), u = i / (w - 1); pos.push(cv[i].x + (1 - k) * 4, cv[i].y * k + (u > 0.9 ? sin(j * 0.9) * 0.22 : 0), z); uv.push(u, z); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i; idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
  const g = new T.BufferGeometry(); g.setIndex(idx); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  const o = new T.Mesh(g, paint(new T.MeshLambertMaterial({ side: 2, map: G.white, emissive: "#0a4a52", emissiveIntensity: 0.5 }), `float cu = vMapUv.x, zz = vMapUv.y - uScroll; float sk = ns(vec2(cu*5.-uTime*.9, zz*.55)), s2 = ns(vec2(cu*14.-uTime*2., zz*1.1+5.));
    vec3 k = mix(${rgb("#0a7f9c")},${rgb("#17b3b8")}, edge(cu+(sk-.5)*.5,.34)); k = mix(k, ${rgb("#6fe6d2")}, edge(cu+(sk-.5)*.5,.6)); k = mix(k, vec3(.93,1.,.98), edge(s2*.6+sk*.4,.69)*.9);
    k = mix(k, vec3(1.), max(edge(cu+(s2-.5)*.22,.84), 1.-edge(cu+(sk-.5)*.12,.07))); diffuseColor.rgb = k;`)); o.frustumCulled = false; return o;
}

// ---------- vegetation ----------
function pineGeo(seed, snow) { // stacked skirts with ragged hems; vertex colour runs from leaf to tip
  const P = [], C = [], I = [], H = 8, tiers = 6, n = 16, trunk = new T.CylinderGeometry(0.08, 0.26, 2.4, 8); trunk.translate(0, 1.2, 0);
  for (let t = 0; t < tiers; t++) {
    const f = t / tiers, y0 = 1.3 + f * (H - 2.1), top = y0 + 2.5 - f * 0.9, R0 = lerp(2.15, 0.75, f) * (0.9 + hash(seed + t) * 0.2), base = P.length / 3, ox = (hash(seed + t * 3) - 0.5) * 0.2;
    const ring = (y, rr, c, rag) => { for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI + t * 0.6, j = rag ? (i % 2 ? 0.78 : 1.06) * (0.92 + hash(seed + t * 17 + i) * 0.16) : 1; P.push(cos(a) * rr * j + ox, y - (rag && !(i % 2) ? 0.24 : 0), sin(a) * rr * j); C.push(c, c, c); } };
    ring(top, 0.03, snow ? 1 : 0.55, 0); ring(lerp(y0, top, 0.45), R0 * 0.42, snow ? 1 : 0.35, 0); ring(y0, R0, snow ? 0.5 : 1, 1); ring(y0 + 0.2, R0 * 0.3, 0, 0);
    for (let q = 0; q < 3; q++) for (let i = 0; i < n; i++) { const a = base + q * n + i, b = base + q * n + ((i + 1) % n); I.push(a, b, a + n, b, b + n, a + n); }
  }
  const g = new T.BufferGeometry(); g.setIndex(I); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("color", new T.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return [g, trunk];
}
function roundGeo() { const l = [[0, 4.6, 0, 1.9], [1.2, 3.9, 0.3, 1.3], [-1.1, 4.1, -0.4, 1.35], [0.2, 5.8, 0.2, 1.3], [-0.3, 3.8, 1.1, 1.2]].map(([x, y, z, q]) => { const g = new T.SphereGeometry(q, 14, 10); g.translate(x, y, z); const p = g.attributes.position, c = []; for (let i = 0; i < p.count; i++) { const v = smooth(3, 6.6, p.getY(i)); c.push(v, v, v); } g.setAttribute("color", new T.Float32BufferAttribute(c, 3)); return g; }); const t = new T.CylinderGeometry(0.16, 0.3, 3.4, 8); t.translate(0, 1.7, 0); return [T.mergeGeometries(l), t]; }
const leafMat = (a, b) => mats["leaf" + a + b] ||= paint(new T.MeshLambertMaterial({ vertexColors: true, side: 2 }), `float lf = vColor.r + (ns(vP.xy*2.3+vP.z)-.5)*.35; diffuseColor.rgb = mix(${rgb(a)},${rgb(b)}, edge(lf,.62));`);
function instanced(geo, mat, list, shadow = true) {
  const m = new T.InstancedMesh(geo, mat, list.length); list.forEach(([x, y, z, s, r = 0, sy = s, tilt = 0], i) => { m.setMatrixAt(i, X.compose(V.set(x, y, z), Q.setFromEuler(E.set(tilt, r, 0)), SC.set(s, sy, s)));  });
  m.castShadow = shadow === true; m.receiveShadow = true; m.frustumCulled = false; return m;
}
function decorate(L, seed) {
  const k = L.key, out = [], pines = [[], [], []], rocks = [[], []], small = [[], []], grass = [], q = opt.low ? 0.5 : 1, H = (x, z) => height(k, x, z + seed);
  const spread = (n, near, wide, f) => { for (let i = 0; i < n * q; i++) { const z = hash(seed + i * 1.7) * (LEG + 150) - 20, sd = hash(seed + i * 2.9) < 0.5 ? -1 : 1, x = sd * (near + hash(seed + i * 4.1) ** 1.6 * wide); f(x, H(x, z), -z, hash(seed + i * 5.3), i, sd); } };
  if (k === "forest" || k === "ski") spread(k === "forest" ? 620 : 420, 10.5, 60, (x, y, z, r, i) => pines[k === "forest" ? (i % 5 === 1 ? 1 : i % 2 ? 0 : 2) : i % 3].push([x, y - 0.2, z, 0.75 + r * 0.95, r * 6, 0.85 + r * 1.1]));
  if (k === "tundra") spread(70, 14, 50, (x, y, z, r, i) => pines[i % 3].push([x, y - 0.2, z, 0.4 + r * 0.45, r * 6]));
  if (k === "forest") { spread(3800, 7.2, 26, (x, y, z, r) => grass.push([x, y, z, 0.5 + r * 0.8, r * 6])); spread(300, 8.6, 18, (x, y, z, r, i) => small[i % 2].push([x, y, z, 1 + r * 1.6, r * 6])); }
  if (k === "dunes") spread(26, 11, 26, (x, y, z, r) => small[0].push([x, y, z, 0.8 + r, r * 6]));
  if (k !== "city" && k !== "surf") spread({ peak: 260, river: 150, volcano: 240, dunes: 40 }[k] || 110, k === "river" ? 8.2 : 9.4, 40, (x, y, z, r, i) => rocks[i % 2].push([x, y - 0.2, z, 0.5 + r * r * (k === "volcano" || k === "peak" ? 3.4 : 2.2), r * 6]));
  const pg = k === "forest" ? [G.pine[0], G.round, G.pine[2]] : G.pineS, leaf = leafMat(...L.tree);
  pines.forEach((l, i) => l.length && out.push(instanced(pg[i][0], pg[i] === G.round ? leafMat("#e58a35", "#ffc34d") : leaf, l), instanced(pg[i][1], G.bark, l)));
  if (grass.length) out.push(instanced(G.grass, G.grassM, grass, false));
  rocks.forEach((l, i) => { if (l.length) for (const p of mod[i ? "rock_09" : "rock_07"]) out.push(instanced(p.g, M(L.rock), l)); });
  small.forEach((l, i) => { if (l.length) for (const p of mod[k === "dunes" ? "quiver_tree_02" : i ? "shrub_03" : "fern_02"]) out.push(instanced(p.g, p.m, l)); });
  if (k === "city") city(out, seed);
  if (L.lava) { const m = mesh(new T.PlaneGeometry(240, 700, 1, 1), G.lava, 0, -0.35, -250, 1, 1, 1, -PI / 2); m.castShadow = false; out.push(m); }
  return out;
}
function city(out, seed) {
  const box = new T.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
  for (const sd of [-1, 1]) for (let z = -10, i = 0; z < LEG + 150; i++) {
    const r = hash(seed + i * 7 + sd), w = 13 + r * 10, h = 14 + hash(seed + i * 3 + sd * 2) * 34, b = mesh(box, G.facade[i % 4][0], sd * (22 + r * 2), 0, -z - w / 2, 18, h, w - 0.5); b.geometry = facadeBox(18, h, w - 0.5); b.scale.set(1, 1, 1); out.push(b);
    out.push(mesh(box, M(["#8d2f2a", "#23594f", "#c98a2d", "#2d4470"][i % 4], 0.7), sd * 12.6, 3, -z - w / 2, 2.2, 0.16, w * 0.7, 0, 0, sd * 0.22), mesh(box, M("#2a1c12", 0.3, { emissive: ["#ffb060", "#ff8a4a", "#ffd090"][i % 3], emissiveIntensity: 0.75, emissiveMap: G.shop }), sd * 13.05, 0.5, -z - w / 2, 0.1, 2.3, w * 0.62));
    if (i % 2) { const lz = -z; out.push(mesh(G.cyl, M("#23262e", 0.5), sd * 9.7, 0, lz, 0.16, 6, 0.16), mesh(box, M("#23262e", 0.5), sd * 9, 5.9, lz, 1.6, 0.12, 0.16), mesh(G.ball, glow("#ffd9a0", 5), sd * 8.4, 5.75, lz, 0.4)); }
    z += w;
  }
  for (let i = 0; i < (opt.low ? 5 : 11); i++) { const p = stranger("city", i * 7 + 1); p.root.position.set((i % 2 ? 1 : -1) * (10.6 + hash(i) * 1.2), 0.1, -30 - i * 36); p.root.rotation.y = i * 2.3; if (i % 3) p.j.armR.rotation.x = 1.5; out.push(p.root); }
  const mk = []; for (let z = 0; z < LEG + 150; z += 7) mk.push([-2.6, 0.02, -z, 1], [2.6, 0.02, -z, 1]); out.push(instanced(G.dash, M("#b8b3a8", 0.85), mk, 2));
}
function facadeBox(w, h, d) { const g = new T.BoxGeometry(w, h, d), u = g.attributes.uv, n = g.attributes.normal; g.translate(0, h / 2, 0); for (let i = 0; i < u.count; i++) u.setXY(i, (u.getX(i) * (abs(n.getX(i)) > 0.5 ? d : w)) / 12, abs(n.getY(i)) > 0.5 ? 0.01 : (u.getY(i) * h) / 16); return g; }

// ---------- people and animals ----------
const cap = (r, l, m, y = -l / 2) => mesh(new T.CapsuleGeometry(r, l, 5, 12), m, 0, y, 0);
export function person(c) { // jointed figure; returns {root, joints}
  const skin = M(c.skin || "#b9795a", 0.65), coat = M(c.coat, 0.85), leg = M(c.legs, 0.85), boot = M(c.boots || "#2a2024", 0.6), j = {}, J = (n, p, x, y, z) => { const o = new T.Group(); o.position.set(x, y, z); p.add(o); return (j[n] = o); };
  const root = new T.Group(), hips = J("hips", root, 0, 0.92, 0); hips.add(mesh(new T.CapsuleGeometry(0.155, 0.12, 5, 12), leg, 0, 0, 0, 1.05, 1, 0.9, 0, 0, 0));
  const spine = J("spine", hips, 0, 0.1, 0), torso = mesh(new T.CapsuleGeometry(0.19, 0.3, 6, 16), coat, 0, 0.24, 0, 1.12, 1, 0.82); spine.add(torso);
  if (c.skirt) hips.add(mesh(new T.CylinderGeometry(0.2, 0.33, 0.46, 16, 1, true), Object.assign(coat, { side: 2 }), 0, -0.1, 0));
  const neck = J("neck", spine, 0, 0.55, 0); neck.add(mesh(new T.SphereGeometry(0.135, 18, 14), skin, 0, 0.14, 0, 0.95, 1.15, 1));
  if (c.hair) neck.add(mesh(new T.SphereGeometry(0.15, 16, 12), M(c.hair, 0.9), 0, 0.17, 0.025, 1, 1.12, 1.02));
  if (c.hood) neck.add(mesh(new T.SphereGeometry(0.185, 18, 14), M(c.hood, 0.9), 0, 0.14, 0.03, 1, 1.15, 1.08), mesh(new T.TorusGeometry(0.15, 0.055, 8, 18), M(c.hood, 0.9), 0, -0.02, 0, 1, 1, 1, PI / 2));
  for (const s of [-1, 1]) {
    const n = s < 0 ? "L" : "R", sh = J("arm" + n, spine, s * 0.235, 0.42, 0), el = (sh.add(cap(0.068, 0.2, coat)), J("fore" + n, sh, 0, -0.28, 0)); el.add(cap(0.058, 0.18, coat), mesh(new T.SphereGeometry(0.062, 10, 8), c.gloves ? M(c.gloves, 0.8) : skin, 0, -0.28, 0));
    const th = J("leg" + n, hips, s * 0.1, -0.05, 0), kn = (th.add(cap(0.095, 0.27, leg, -0.19)), J("shin" + n, th, 0, -0.42, 0)); kn.add(cap(0.075, 0.25, leg, -0.17), mesh(new T.CapsuleGeometry(0.07, 0.13, 4, 10), boot, 0, -0.39, -0.05, 1, 1, 1, PI / 2));
    J("hand" + n, el, 0, -0.3, 0); J("foot" + n, kn, 0, -0.42, 0);
  }
  return { root, j };
}
function walk(j, ph, k = 1) { const s = sin(ph); j.legL.rotation.x = s * 0.75 * k; j.legR.rotation.x = -s * 0.75 * k; j.shinL.rotation.x = -max(0, cos(ph)) * 1.1 * k - 0.1; j.shinR.rotation.x = -max(0, -cos(ph)) * 1.1 * k - 0.1; j.armL.rotation.x = -s * 0.7 * k; j.armR.rotation.x = s * 0.7 * k; j.foreL.rotation.x = j.foreR.rotation.x = 0.5 + 0.6 * (k - 0.5); j.hips.position.y = 0.92 + abs(cos(ph)) * 0.05 * k; }
function beast(c) { // bear, caribou: faces -z
  const m = M(c.fur, 1), d = M(c.dark || c.fur, 1), root = new T.Group(), legs = [], b = c.bulk, bl = new T.SphereGeometry(0.5, 20, 14), body = grp(mesh(bl, m, 0, c.h, 0.35, 0.95 * b, 0.95 * b, 1.25), mesh(bl, m, 0, c.h + 0.1, -0.35, 0.9 * b, 1.02 * b, 1.1), mesh(bl, m, 0, c.h + 0.02, 0, 0.92 * b, 0.9 * b, 1.6)), head = new T.Group();
  head.position.set(0, c.h + (c.horn ? 0.55 : 0.12), -1.0); head.add(mesh(bl, m, 0, 0, 0, 0.56 * c.head, 0.52 * c.head, 0.6 * c.head), mesh(bl, d, 0, -0.07, -0.3 * c.head, 0.28 * c.head, 0.25 * c.head, 0.42 * c.head), mesh(bl, M("#120d0d", 0.3), 0, -0.02, -0.5 * c.head, 0.1, 0.08, 0.08));
  for (const s of [-1, 1]) { head.add(mesh(bl, d, s * 0.21 * c.head, 0.22 * c.head, 0.06, 0.2, 0.2, 0.12), mesh(bl, M("#0b0708", 0.15), s * 0.12, 0.06, -0.26 * c.head, 0.06)); if (c.horn) for (let i = 0; i < 4; i++) head.add(mesh(G.cyl, M("#cdb48e", 0.8), s * (0.1 + i * 0.13), 0.2 + i * 0.22, 0.05, 0.05, 0.34, 0.05, 0.5 - i * 0.3, 0, -s * 0.6)); }
  if (c.horn) body.add(mesh(new T.CapsuleGeometry(0.17, 0.5, 5, 10), M(c.neck || c.fur, 1), 0, c.h + 0.32, -0.78, 1, 1, 1, -0.55));
  for (const [x, z] of [[-1, -0.5], [1, -0.5], [-1, 0.55], [1, 0.55]]) { const l = new T.Group(); l.position.set(x * 0.27 * b, c.h - 0.1, z); l.add(mesh(new T.CapsuleGeometry(c.leg, c.h - c.leg * 2, 5, 10), d, 0, -(c.h - 0.1) / 2, 0), mesh(bl, d, 0, -c.h + 0.17, -0.08, c.leg * 2.4, 0.17, c.leg * 3)); legs.push(l); body.add(l); }
  root.add(body, head); root.userData.anim = (ph) => { legs.forEach((l, i) => { l.rotation.x = sin(ph + (i % 3 ? PI : 0)) * 0.62; }); body.position.y = abs(sin(ph)) * 0.07; head.rotation.x = sin(ph * 2) * 0.06; head.position.y = c.h + (c.horn ? 0.55 : 0.12) + body.position.y; }; return root;
}

// ---------- hazards. Size: r is the radius of tall things and the half-width of bars ----------
const pick = (a, n) => a[floor(n) % a.length];
const stranger = (k, n) => person({ coat: pick(["#39b0d8", "#ffc93c", "#ff6f91", "#5fd08a", "#fff1dc", "#ff8a4a"], n), legs: pick(["#4a5a9a", "#a8745a", "#6a5a8a"], n * 3), skin: pick(["#8a5236", "#e0ac86", "#5e3a28", "#c68a62"], n * 5), hair: k === "city" && pick(["#1d1514", "#6b4326", "#b98b4a", "#3a2a28"], n * 7), hood: k === "ski" && "#e2543a", skirt: k === "city" && n % 3 === 0, gloves: k === "ski" && "#222222" });
function model(name, w, tint, h) { const g = new T.Group(); for (const p of mod[name]) g.add(mesh(p.g, /rock/.test(name) ? M(LANDS[cur].rock) : p.m, 0, -0.12 * w, 0, w, h || w, w)); return g; }
const logM = (r, rad, snow) => { const g = grp(mesh(new T.CylinderGeometry(rad, rad * 1.08, r * 2, 18, 1), [G.bark, G.ring, G.ring], 0, rad * 0.92, 0, 1, 1, 1, 0, 0, PI / 2)); for (let i = 0; i < 3; i++) g.add(mesh(G.cyl, G.bark, (hash(r * 9 + i) - 0.5) * r * 1.6, rad, -0.1, rad * 0.35, rad * 1.7, rad * 0.35, i - 1, 0, i * 0.4 - 0.4)); if (snow) g.add(mesh(new T.CapsuleGeometry(rad * 0.86, r * 1.8, 5, 14), G.snow, 0, rad * 1.22, 0, 0.7, 1, 0.95, 0, 0, PI / 2)); return g; };
function rowOf(r, gap, f) { const g = new T.Group(); for (let x = -r + gap / 2, i = 0; x < r; x += gap, i++) g.add(f(x, i)); return g; }
function build(k, o, n) {
  const r = o.r, B = G.box;
  if (o.type === S.RAMP) { const m = { city: G.wood, forest: G.wood, surf: G.water2, river: G.wood, ski: G.snow, tundra: G.snow, dunes: G.sand }[k] || G.rockM, g = grp(mesh(G.wedge, m, 0, 0, 0, r * 2, 1.15, 4)); for (const s of [-1, 1]) g.add(mesh(G.cyl, M("#ff4e2e", 0.6), s * r, 0, 0, 0.09, 2.3, 0.09), mesh(B, M("#ff4e2e", 0.7, { side: 2 }), s * (r - 0.36), 1.75, 0, 0.7, 0.42, 0.03)); return g; }
  if (o.type === S.LOW) switch (k) {
    case "city": return rowOf(r, 0.78, (x, i) => (i % 4 === 3 ? grp(mesh(G.cone, M("#ff6a1f", 0.6), x, 0, 0, 0.4, 0.75, 0.4), mesh(G.cyl, M("#ffffff", 0.5), x, 0.28, 0, 0.29, 0.13, 0.29)) : grp(mesh(G.bag, i % 3 === 1 ? G.bagB : G.bagA, x, 0, (hash(i + n) - 0.5) * 0.3, 0.9, 0.72 + hash(i) * 0.14, 0.85, 0, i * 2, 0), i % 2 && mesh(G.bag, G.bagA, x + 0.3, 0, 0.4, 0.7, 0.55, 0.7, 0, i, 0))));
    case "peak": case "volcano": case "dunes": return grp(rowOf(r, 0.8, (x, i) => { const m = model(i % 2 ? "rock_07" : "rock_09", 0.95, k === "peak" ? "#ffffff" : k === "dunes" ? "#d99c6e" : "#4d464c", 0.8); m.position.set(x, 0, (hash(i) - 0.5) * 0.2); m.rotation.y = i * 2.1 + n; return m; }), k === "volcano" && mesh(B, glow("#ff5a1a", 2.4), 0, 0.03, 0.45, r * 2, 0.05, 0.22));
    case "tundra": return rowOf(r, 0.62, (x, i) => mesh(G.ice, G.iceM, x, 0.2, 0, 0.5, 0.62 + hash(i + n) * 0.2, 0.5, hash(i) * 0.5, i, 0.3 - hash(i + 3) * 0.6));
    default: return logM(r, k === "ski" ? 0.34 : 0.32, k === "ski");
  }
  if (o.type === S.HIGH) {
    const g = new T.Group(), post = (m, w = 0.16) => { for (const s of [-1, 1]) g.add(mesh(G.cyl, m, s * r, 0, 0, w, 2.5, w)); };
    if (k === "ski" || k === "surf" || k === "city") { post(M(k === "city" ? "#e0a020" : "#d9dde4", 0.4)); if (k === "city") { g.add(mesh(B, G.wood, 0, 1.45, 0, r * 2 + 0.4, 0.12, 1.3), mesh(B, G.stripe, 0, 1.3, 0.6, r * 2, 0.24, 0.05), mesh(B, G.wood, 0, 2.4, 0, r * 2 + 0.4, 0.1, 1.2)); for (const s of [-1, 1]) g.add(mesh(G.cyl, M("#e0a020", 0.4), s * r, 0, 0.9, 0.09, 2.5, 0.09)); } else g.add(mesh(new T.PlaneGeometry(r * 2, 0.95, 20, 1), G.banner, 0, 1.85, 0)); }
    else if (k === "forest" || k === "river") { post(G.bark, 0.34); const l = logM(r + 0.4, 0.24); l.position.y = 1.42; g.add(l); if (k === "forest") for (let i = 0; i < r * 2.6; i++) g.add(mesh(G.bough, M("#2f8a62"), -r + i * 0.8 + 0.3, 1.95, 0.1, 1, 1, 1, 0.6 + hash(i), i, 0)); else g.add(rowOf(r, 0.5, (x, i) => mesh(G.cyl, M("#6f8a4a", 1), x, 1.2, 0.05, 0.04, 0.3 + hash(i) * 0.25, 0.04))); }
    else if (k === "tundra") { post(G.iceM, 0.6); g.add(mesh(G.cyl, G.iceM, r + 0.3, 1.75, 0, 0.75, r * 2 + 0.6, 0.75, 0, 0, PI / 2), rowOf(r, 0.42, (x, i) => mesh(G.cone, G.iceM, x, 1.75, 0, 0.17, 0.5 + hash(i) * 0.12, 0.17, PI))); }
    else { const c = { peak: "#ffffff", dunes: "#d99c6e", volcano: "#4d464c" }[k]; for (const s of [-1, 1]) { const p = model("rock_09", 1.1, c, 2.6); p.position.set(s * (r + 0.2), 0, 0); g.add(p); } g.add(rowOf(r + 0.3, 1, (x, i) => { const p = model(i % 2 ? "rock_07" : "rock_09", 1.4, c, 0.85); p.position.set(x, 1.5, 0); p.rotation.y = i * 1.9; return p; })); }
    return g;
  }
  if (o.type === S.VENT) { const g = grp(mesh(G.cyl, M("#33223e"), 0, -0.05, 0, r * 2.3, 0.22, r * 2.3), mesh(G.cyl, glow("#ff5a14", 2.6), 0, 0.02, 0, r * 1.7, 0.18, r * 1.7)), j = grp(); for (let i = 0; i < 9; i++) { const f = i / 8, a = i * 2.4, q = r * (0.95 - f * 0.5); j.add(mesh(G.ball, glow(i % 3 === 1 ? "#ffd23f" : "#ff7a1f", 1), cos(a) * r * 0.26, 0.3 + f * 4, sin(a) * r * 0.26, q, q * 1.5, q)); }; g.add(j); g.userData.jet = j; return g; }
  if (o.type === S.MOVER) {
    let g;
    if (k === "forest") g = beast({ fur: "#4a2f20", dark: "#35211a", h: 0.95, bulk: 1.15, head: 1.05, leg: 0.17 });
    else if (k === "tundra") g = beast({ fur: "#8a7360", dark: "#4d3f38", neck: "#d8cdbd", h: 1.1, bulk: 0.8, head: 0.62, leg: 0.075, horn: 1 });
    else if (k === "city" || k === "ski") { const p = stranger(k, n); g = p.root; g.scale.setScalar(1.08); if (k === "city") { p.j.handR.add(mesh(B, M(pick(["#a8432f", "#d7c7a2", "#31465e"], n), 0.8), 0, -0.3, 0, 0.12, 0.3, 0.3)); g.userData.anim = (ph) => walk(p.j, ph * 1.1, 0.75); } else { for (const s of ["L", "R"]) p.j["foot" + s].add(mesh(B, M("#e8c12e", 0.3), 0, -0.05, -0.1, 0.1, 0.03, 1.7)); g.userData.anim = (ph) => { p.j.hips.position.y = 0.8; p.j.legL.rotation.x = p.j.legR.rotation.x = 0.7; p.j.shinL.rotation.x = p.j.shinR.rotation.x = -1.1; p.j.spine.rotation.x = -0.5; p.j.armL.rotation.x = p.j.armR.rotation.x = 0.7; }; } }
    else if (k === "surf") { g = grp(mesh(G.fin, M("#3b4c58", 0.35), 0, -0.1, 0, 1.5), mesh(new T.CapsuleGeometry(0.45, 2, 6, 14), M("#33434e", 0.3), 0, -0.42, 0, 1, 1, 0.75, PI / 2), mesh(G.fin, M("#3b4c58", 0.35), 0, -0.1, 1.6, 0.7)); }
    else if (k === "river") { const m = M("#4d5a34", 0.75), t = M("#3b4628", 0.8); g = grp(mesh(new T.CapsuleGeometry(0.42, 1.7, 6, 14), m, 0, 0.12, 0.2, 1.15, 1, 0.6, PI / 2), mesh(new T.CapsuleGeometry(0.21, 1, 5, 10), m, 0, 0.17, -1.5, 1.3, 1, 0.6, PI / 2), mesh(G.cone, m, 0, 0.1, 1.2, 0.6, 1.9, 0.35, PI / 2)); for (let i = 0; i < 12; i++) for (const s of [-1, 1]) g.add(mesh(G.cone, t, s * 0.16, 0.3, -0.7 + i * 0.22, 0.14, 0.2, 0.14)); for (const s of [-1, 1]) g.add(mesh(G.ball, M("#d8c22e", 0.2), s * 0.17, 0.36, -0.95, 0.15)); }
    else if (k === "dunes") { g = new T.Group(); const b = new T.Group(), m = M("#9a6f3e", 1); for (let i = 0; i < 26; i++) b.add(mesh(G.ring3, m, 0, 0, 0, o.r * (0.72 + hash(i) * 0.36), undefined, undefined, hash(i + 1) * 6, hash(i + 2) * 6, 0)); b.position.y = o.r; g.add(b); g.userData.roll = b; }
    else { g = new T.Group(); const b = model("rock_07", o.r * 2.1); b.children.forEach((c) => (c.position.y = -o.r * 0.7)); b.position.y = o.r; g.add(b); g.userData.roll = b; }
    if (!g.userData.roll && k !== "city" && k !== "ski") g.scale.setScalar(clamp(r * (k === "forest" ? 1.35 : 1.05), 0.85, 1.7));
    g.userData.turn = !g.userData.roll; return g;
  }
  switch (k) { // tall, standing still
    case "forest": case "ski": if (n % 4 === 0) return model("rock_07", r * 2.1, k === "ski" ? "#d5deea" : "#ffffff", r * 2.5); { const i = n % 3, s = 0.9 + r * 0.45, g = grp(mesh((k === "ski" ? G.pineS : G.pine)[i][0], leafMat(...LANDS[cur].tree), 0, 0.2, 0, s, s, s), mesh(G.pine[i][1], G.bark, 0, 0, 0, r * 2.4, s * 1.1, r * 2.4)); return g; }
    case "city": if (n % 5 < 2) { const c = pick(["#f2b21c", "#f2b21c", "#38546e", "#a33a30"], n), p = M(c, 0.28, { metalness: 0.25 }), gl = M("#12161d", 0.06, { metalness: 0.4 }), g = grp(mesh(G.rbox, p, 0, 0.32, 0, 1.85, 0.62, 4.2), mesh(G.cabin, gl, 0, 0.9, 0.2, 1.62, 0.62, 2.3), mesh(B, p, 0, 1.5, 0.2, 1.3, 0.05, 1.4), c === "#f2b21c" && mesh(B, glow("#fff1c0", 2.5), 0, 1.55, 0.1, 0.5, 0.2, 0.24)); for (const x of [-0.85, 0.85]) { for (const z of [-1.3, 1.35]) g.add(mesh(G.cyl, M("#141416", 0.8), x - 0.12, 0.34, z, 0.68, 0.24, 0.68, 0, 0, -PI / 2)); g.add(mesh(B, glow("#ff2a1a", 3), x * 0.78, 0.68, 2.09, 0.34, 0.13, 0.05)); } g.scale.set(r * 1.08, 1.05, 0.55 + r * 0.32); return g; }
      if (n % 5 === 3) { const p = stranger(k, n); p.j.armR.rotation.x = 1.9; p.j.foreR.rotation.x = 0.9; p.j.handR.add(mesh(B, M("#1c1c28"), 0, -0.02, 0, 0.08, 0.16, 0.02)); p.root.scale.setScalar(1.1); p.root.rotation.y = n; return grp(p.root, mesh(G.bag, G.bagB, 0.45, 0, 0.1, 0.5)); }
      if (n % 5 === 2) return grp(mesh(G.cyl, M("#c8371e", 0.45), 0, 0, 0, r * 0.9, 1, r * 0.9), mesh(G.ball, M("#c8371e", 0.45), 0, 0.98, 0, r * 0.85), mesh(G.cyl, M("#c8371e", 0.45), 0, 0, 0, r * 1.3, 0.14, r * 1.3), mesh(G.cyl, M("#d9b23a", 0.4), r * 0.8, 0.62, 0, 0.3, r * 1.6, 0.3, 0, 0, PI / 2));
      return grp(mesh(B, M(n % 2 ? "#2e6b58" : "#7d2f3d", 0.6), 0, 0, 0, r * 1.9, 1.1, r * 1.5), mesh(B, G.stripe, 0, 2.1, 0, r * 2.2, 0.12, r * 2), mesh(B, G.wood, 0, 1.1, 0, r * 2, 0.08, r * 1.7), ...[-1, 1].map((s) => mesh(G.cyl, M("#dddddd", 0.4), s * r * 0.9, 1.1, r * 0.6, 0.07, 1, 0.07)), ...[0, 1, 2, 3].map((i) => mesh(G.ball, M(["#e08a2a", "#b8322a", "#7fae3a", "#e7c33b"][i], 0.6), (i - 1.5) * r * 0.42, 1.24, 0.2, 0.3)));
    case "surf": if (n % 2) return grp(mesh(G.ball, M("#e8452c", 0.4), 0, 0.1, 0, r * 1.9, r * 1.3, r * 1.9), mesh(G.cone, M("#e8452c", 0.4), 0, 0.3, 0, r * 1.3, 2.4, r * 1.3), mesh(G.cyl, M("#ffffff", 0.4), 0, 1.0, 0, r * 0.98, 0.4, r * 0.98), mesh(G.ball, glow("#ffe08a", 5), 0, 2.75, 0, 0.3)); return model("rock_07", r * 2.3, "#6f7d7c", r * 2.4);
    case "tundra": return grp(mesh(G.ice, G.iceM, 0, r * 0.9, 0, r * 0.95, r * 1.7, r * 0.95, 0.1, n, 0.12), mesh(G.ice, G.iceM, r * 0.5, r * 0.5, 0.2, r * 0.55, r * 0.9, r * 0.5, 0.2, n * 2, -0.3), mesh(G.ball, G.snow, 0, 0, 0, r * 2.3, 0.6, r * 2.3));
    case "dunes": if (n % 3 === 0) return model("quiver_tree_02", r * 1.5); return model("rock_09", r * 2.1, "#d99c6e", r * 2.9);
    case "volcano": { const g = new T.Group(); for (let i = 0; i < 7; i++) g.add(mesh(G.hex, M(n % 2 ? "#6a4f74" : "#5a4264"), i ? cos(i) * r * 0.62 : 0, 0, i ? sin(i) * r * 0.62 : 0, r * 0.72, 1.2 + hash(n + i) * 2.2, r * 0.72)); return g; }
    default: return model(n % 2 ? "rock_07" : "rock_09", r * 2.15, k === "river" ? "#b98a70" : "#ffffff", r * 2.6);
  }
}

// ---------- the courier ----------
const shines = {}, shine = (c, o) => shines[c + (o || "")] ||= new T.MeshBasicMaterial({ color: c, toneMapped: false, ...(o && { transparent: true, opacity: o, depthWrite: false, side: 2 }) });
const lit = (...a) => { const m = mesh(...a); m.castShadow = m.receiveShadow = false; return m; };
const moving = (list, tick) => Object.assign(list, { tick }); // tick(seconds) animates the hat
const HAT = [ // pieces that sit on the head, one maker per hat; the head is about 0.33 wide and its top is near y 0.35
  (c) => [mesh(new T.SphereGeometry(0.165, 20, 12, 0, PI * 2, 0, PI * 0.52), M(c, 0.95), 0, 0.2, 0.02, 1, 1.15, 1.05, -0.12), mesh(new T.TorusGeometry(0.155, 0.032, 8, 24), M("#f6e9cf", 0.95), 0, 0.2, 0.02, 1, 1.05, 1, PI / 2 - 0.12), mesh(G.ball, M("#ff6a3c", 1), 0, 0.41, 0.05, 0.11)],
  (c) => [mesh(new T.SphereGeometry(0.17, 20, 12, 0, PI * 2, 0, PI * 0.5), M(c), 0, 0.19, 0.02, 1, 1.05, 1.05), mesh(G.cyl, M("#b8290f"), 0, 0.19, -0.16, 0.27, 0.025, 0.3)],
  (c) => [mesh(new T.SphereGeometry(0.175, 20, 12, 0, PI * 2, 0, PI * 0.56), M(c), 0, 0.18, 0.03, 1, 1.1, 1.05), ...[-1, 1].flatMap((s) => [mesh(G.ball, M(c), s * 0.13, 0.36, 0.02, 0.13), mesh(G.ball, M("#e0a884"), s * 0.13, 0.36, -0.02, 0.08)])],
  (c) => [mesh(G.cyl, M(c), 0, 0.22, 0.02, 0.66, 0.025, 0.66), mesh(G.cyl, M(c), 0, 0.23, 0.02, 0.33, 0.17, 0.34), mesh(G.cyl, M("#d63a24"), 0, 0.245, 0.02, 0.345, 0.05, 0.355)],
  (c) => [mesh(G.cyl, M(c), 0, 0.22, 0.02, 0.62, 0.025, 0.62), mesh(G.cone, M(c), 0, 0.23, 0.02, 0.35, 0.6, 0.35, 0.16), mesh(G.cyl, M("#ffd23f"), 0, 0.245, 0.02, 0.35, 0.05, 0.35), mesh(G.ball, M("#ffd23f"), 0, 0.82, 0.12, 0.08)],
  (c) => [mesh(G.cyl, M(c), 0, 0.22, 0.02, 0.5, 0.025, 0.5), mesh(G.cyl, M(c), 0, 0.23, 0.02, 0.32, 0.36, 0.33), mesh(G.cyl, M("#ff4e2e"), 0, 0.245, 0.02, 0.335, 0.07, 0.345)],
  (c) => [mesh(G.cyl, M(c), 0, 0.23, 0.02, 0.34, 0.09, 0.34), ...Array.from({ length: 6 }, (_, i) => mesh(G.cone, M(c), cos(i * PI / 3) * 0.14, 0.31, 0.02 + sin(i * PI / 3) * 0.14, 0.1, 0.14, 0.1)), mesh(G.ball, M("#ff4e6e"), 0, 0.275, -0.15, 0.06)],
  (c) => { // propeller cap
    const blades = grp(mesh(G.box, M("#ffd23f"), 0.13, 0, 0, 0.24, 0.02, 0.08, 0.35), mesh(G.box, M("#ff4e2e"), -0.13, 0, 0, 0.24, 0.02, 0.08, -0.35), mesh(G.ball, M("#ffffff"), 0, 0, 0, 0.06)); blades.position.set(0, 0.5, 0.02);
    return moving([mesh(new T.SphereGeometry(0.172, 20, 12, 0, PI * 2, 0, PI * 0.5), M(c), 0, 0.19, 0.02, 1, 1.1, 1.05), mesh(G.cyl, M("#ffd23f"), 0, 0.18, 0.02, 0.36, 0.05, 0.37), mesh(G.cyl, M("#ff4e2e"), 0, 0.19, -0.16, 0.27, 0.025, 0.3), mesh(G.cyl, M("#f4f0ff"), 0, 0.36, 0.02, 0.03, 0.14, 0.03), blades], (t) => { blades.rotation.y = t * 14; });
  },
  (c) => { // birthday cake
    const flames = [0, 1, 2, 3, 4].map((i) => lit(G.ball, shine("#ffd76a"), cos(i * 1.257) * 0.09, 0.665, 0.02 + sin(i * 1.257) * 0.09, 0.035, 0.07, 0.035));
    return moving([mesh(G.cyl, M("#f7f2e6"), 0, 0.2, 0.02, 0.56, 0.02, 0.56), mesh(G.cyl, M(c), 0, 0.22, 0.02, 0.48, 0.17, 0.48), mesh(G.cyl, M("#fff6ea"), 0, 0.36, 0.02, 0.5, 0.05, 0.5), mesh(G.cyl, M("#8a4b34"), 0, 0.41, 0.02, 0.32, 0.12, 0.32), mesh(G.cyl, M("#fff6ea"), 0, 0.51, 0.02, 0.34, 0.04, 0.34),
      ...Array.from({ length: 8 }, (_, i) => mesh(G.ball, M(i % 2 ? "#ff4e6e" : "#ffd23f"), cos(i * PI / 4) * 0.22, 0.43, 0.02 + sin(i * PI / 4) * 0.22, 0.06)), ...flames.map((f, i) => mesh(G.cyl, M(["#39b0d8", "#ff6f91", "#5fd08a", "#c58bff", "#ff8a4a"][i]), f.position.x, 0.54, f.position.z, 0.028, 0.1, 0.028)), ...flames],
      (t) => flames.forEach((f, i) => f.scale.y = 0.07 + 0.02 * sin(t * 17 + i * 2)));
  },
  (c) => { // octopus, looking back at you
    const arms = Array.from({ length: 8 }, (_, i) => { const g = grp(...[0, 1, 2, 3].map((q) => mesh(G.ball, M(c), 0, -0.06 * q, 0.05 * q - (q === 3 ? 0.02 : 0), 0.11 - q * 0.018))); g.position.set(sin(i * PI / 4) * 0.15, 0.27, 0.02 + cos(i * PI / 4) * 0.15); g.rotation.y = i * PI / 4; return g; });
    return moving([mesh(G.ball, M(c), 0, 0.46, 0.02, 0.44, 0.46, 0.42), ...arms, ...[-1, 1].flatMap((s) => [mesh(G.ball, M("#ffffff"), s * 0.09, 0.45, 0.2, 0.12), mesh(G.ball, M("#1d1230"), s * 0.09, 0.45, 0.25, 0.06)]), ...[[-0.1, 0.62, 0.08], [0.08, 0.65, 0.05], [0.14, 0.57, 0.1]].map((p) => mesh(G.ball, M("#e79bf0"), ...p, 0.06))],
      (t) => arms.forEach((a, i) => { a.rotation.x = -0.35 + 0.35 * sin(t * 5 + i * 1.7); }));
  },
  (c) => { // goldfish bowl
    const fish = grp(lit(G.ball, shine(c), 0, 0, 0, 0.12, 0.13, 0.21), lit(G.cone, shine("#ffd23f"), 0, 0, 0.2, 0.035, 0.13, 0.15, -PI / 2), ...[-1, 1].map((s) => lit(G.ball, shine("#1d1230"), s * 0.05, 0.02, -0.065, 0.03))), bubbles = [0, 1, 2].map((i) => lit(G.ball, shine("#ffffff", 0.7), 0.05 - i * 0.05, 0.4, 0.05 * i, 0.025));
    return moving([mesh(G.cyl, M("#f0cf7a"), 0, 0.245, 0.02, 0.36, 0.05, 0.36), mesh(G.cone, M("#3fa36a"), 0.08, 0.28, -0.05, 0.05, 0.2, 0.05), lit(G.ball, shine("#5fd4f4", 0.2), 0, 0.45, 0.02, 0.52, 0.44, 0.52), lit(G.ball, shine("#ffffff", 0.16), 0, 0.48, 0.02, 0.6), mesh(new T.TorusGeometry(0.17, 0.018, 8, 24), M("#e8fbff"), 0, 0.72, 0.02, 1, 1, 1, PI / 2), fish, ...bubbles],
      (t) => { const a = t * 1.6; fish.position.set(cos(a) * 0.14, 0.46 + sin(t * 2.3) * 0.04, 0.02 + sin(a) * 0.14); fish.rotation.y = -a + PI + sin(t * 9) * 0.2; bubbles.forEach((b, i) => { b.position.y = 0.32 + ((t * 0.35 + i / 3) % 1) * 0.3; }); });
  },
  (c) => { // storm cloud
    const bolt = grp(lit(G.box, shine("#fff27a"), 0.02, 0.05, 0, 0.05, 0.14, 0.03, 0, 0, -0.5), lit(G.box, shine("#fff27a"), 0, -0.05, 0, 0.045, 0.14, 0.03, 0, 0, 0.6), lit(G.box, shine("#fff27a"), 0, -0.15, 0, 0.035, 0.13, 0.03, 0, 0, -0.5)); bolt.position.set(0.1, 0.53, 0.16);
    const drops = Array.from({ length: 10 }, (_, i) => lit(G.cyl, shine("#8fdcff"), cos(i * 2.4) * (0.1 + i * 0.016), 0.5, 0.02 + sin(i * 2.4) * (0.1 + i * 0.016), 0.014, 0.07, 0.014)), puffs = [[0, 0.76, 0.02, 0.4], [-0.2, 0.71, 0.03, 0.3], [0.21, 0.71, 0, 0.32], [0.07, 0.72, 0.17, 0.3], [-0.08, 0.72, -0.14, 0.3], [-0.34, 0.68, 0.02, 0.19], [0.36, 0.68, 0.02, 0.2]].map(([x, y, z, s], i) => mesh(G.ball, M(i % 2 ? "#737d9d" : c), x, y, z, s, s * 0.8, s));
    return moving([...puffs, ...drops, bolt], (t) => { bolt.visible = t % 1.9 < 0.28 && t * 20 % 2 < 1.3; drops.forEach((d, i) => { d.position.y = 0.6 - ((t * 1.5 + i * 0.37) % 1) * 0.42; }); puffs.forEach((p, i) => { p.position.y += (0.72 + (i ? -0.01 : 0.04) + 0.015 * sin(t * 2 + i) - p.position.y); }); });
  },
  (c) => { // volcano
    const lava = Array.from({ length: 7 }, (_, i) => lit(G.ball, shine(i % 2 ? "#ff5a1a" : "#ffc23c"), 0, 0.6, 0, 0.07)), smoke = [0, 1, 2].map(() => lit(G.ball, shine("#8d7a86", 0.45), 0, 0.7, 0, 0.12));
    return moving([mesh(new T.CylinderGeometry(0.11, 0.3, 0.38, 9), M(c), 0, 0.38, 0.02), lit(G.cyl, shine("#ff7a1f"), 0, 0.555, 0.02, 0.18, 0.025, 0.18), ...[0.4, 1.9, 3.3, 5].map((a, i) => lit(G.box, shine(i % 2 ? "#ffb02e" : "#ff5a1a"), cos(a) * 0.185, 0.43, 0.02 + sin(a) * 0.185, 0.045, 0.27 - i * 0.03, 0.03, 0, PI / 2 - a, 0).rotateX(-0.46)), ...lava, ...smoke],
      (t) => { lava.forEach((b, i) => { const u = (t * 0.9 + i / 7) % 1, a = i * 2.4; b.position.set(cos(a) * u * 0.32, 0.57 + u * 1.15 - u * u * 1.35, 0.02 + sin(a) * u * 0.32); b.scale.setScalar(0.08 * (1 - u * 0.7)); }); smoke.forEach((b, i) => { const u = (t * 0.45 + i / 3) % 1; b.position.set(0, 0.62 + u * 0.5, 0.02 + u * 0.25); b.scale.setScalar(0.09 + u * 0.16); }); });
  },
  (c) => { // lighthouse
    const beam = grp(...[-1, 1].map((s) => lit(G.cone, shine("#fff0a0", 0.32), s * 0.75, 0, 0, 0.32, 0.75, 0.2, 0, 0, s * PI / 2))); beam.position.set(0, 0.79, 0.02);
    return moving([mesh(G.ice, M("#7d7486"), 0, 0.22, 0.02, 0.24, 0.09, 0.24), ...[0, 1, 2, 3].map((i) => mesh(G.cyl, M(i % 2 ? "#fffaf0" : c), 0, 0.25 + i * 0.115, 0.02, 0.27 - i * 0.025, 0.117, 0.27 - i * 0.025)), mesh(G.cyl, M("#2a2438"), 0, 0.71, 0.02, 0.26, 0.025, 0.26), lit(G.cyl, shine("#fff3b0"), 0, 0.735, 0.02, 0.13, 0.11, 0.13), mesh(G.cone, M(c), 0, 0.845, 0.02, 0.23, 0.13, 0.23), mesh(G.box, M("#2a2438"), 0, 0.33, 0.145, 0.05, 0.09, 0.03), beam], (t) => { beam.rotation.y = t * 1.8; });
  },
  (c) => { // solar system
    const planets = [["#c98a6a", 0.05, 0.2, 2.6], ["#4fa8ff", 0.075, 0.29, 1.8], ["#ff6a4a", 0.06, 0.38, 1.35], ["#f0cf9a", 0.12, 0.52, 0.8]].map(([p, s, r, v], i) => { const g = grp(mesh(G.ball, M(p), r, 0, 0, s), i === 3 && mesh(new T.TorusGeometry(0.095, 0.014, 6, 24), M("#d8a86a"), r, 0, 0, 1, 1, 0.4, PI / 2 - 0.4)); g.position.set(0, 0.66, 0.02); g.rotation.z = 0.12; g.userData.v = v; return g; });
    const sun = lit(G.ball, shine(c), 0, 0.66, 0.02, 0.25);
    return moving([sun, lit(G.ball, shine("#ff9a40", 0.25), 0, 0.66, 0.02, 0.34), ...[0.2, 0.29, 0.38, 0.52].map((r) => { const o = lit(new T.TorusGeometry(r, 0.004, 4, 48), shine("#ffffff", 0.45), 0, 0.66, 0.02, 1, 1, 1, PI / 2); o.rotation.y = 0.12; return o; }), ...planets], (t) => { planets.forEach((g, i) => { g.rotation.y = t * g.userData.v + i * 1.9; }); sun.scale.setScalar(0.25 + 0.012 * sin(t * 4)); });
  },
  (c) => { // phoenix
    const wings = [-1, 1].map((s) => { const g = grp(...[0, 1, 2, 3].map((i) => lit(G.ball, shine(["#ff4e2e", "#ff7a1f", "#ffb02e", "#ffe07a"][i]), s * (0.12 + i * 0.095), 0.03 * i, 0.05 * i, 0.2 - i * 0.02, 0.05, 0.27 - i * 0.045))); g.position.set(s * 0.05, 0.48, 0.02); return g; });
    const tail = [-1, 0, 1].map((i) => lit(G.ball, shine(i ? "#ffb02e" : "#ffe07a"), i * 0.08, 0.42, 0.33, 0.06, 0.04, 0.42, 0.35, i * 0.35)), embers = [0, 1, 2, 3].map(() => lit(G.ball, shine("#ffc23c"), 0, 0.4, 0.3, 0.04));
    return moving([mesh(G.ball, M(c), 0, 0.46, 0.02, 0.2, 0.2, 0.32), mesh(G.ball, M("#ff7a1f"), 0, 0.6, -0.12, 0.15), mesh(G.cone, M("#ffd23f"), 0, 0.59, -0.18, 0.06, 0.11, 0.06, -PI / 2), ...[0, 1, 2].map((i) => lit(G.cone, shine("#ffd23f"), 0, 0.65, -0.12 + i * 0.045, 0.035, 0.13 - i * 0.02, 0.035, 0.4 + i * 0.3)), ...wings, ...tail, ...embers],
      (t) => { wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * (0.25 + 0.6 * sin(t * 7)); }); embers.forEach((e, i) => { const u = (t * 0.8 + i / 4) % 1; e.position.set(sin(i * 2.6 + t) * 0.12, 0.42 + u * 0.12, 0.3 + u * 0.5); e.scale.setScalar(0.05 * (1 - u)); }); });
  },
];
let rider = null;
// Changes clothes: builds the courier again in the chosen outfit and hat.
export function dress(outfit, hat) {
  const old = rider; if (old) { scene.remove(old.root, old.ribbon); const shared = new Set(Object.values(G)); for (const o of [old.root, old.ribbon]) o.traverse((m) => { if (m.isMesh && !shared.has(m.geometry)) m.geometry.dispose(); }); }
  rider = buildRider(OUTFITS[outfit], HATS[hat], HAT[hat]); scene.add(rider.root, rider.ribbon);
}
function buildRider(w, h, hatOf) {
  const p = person({ coat: w.coat, legs: w.legs, boots: "#3a2a26", hair: "#3a211a", gloves: "#23202b", skin: "#a86f50" }), j = p.j, gear = {}, B = G.box;
  if (w.cape) j.spine.add(mesh(B, M(w.cape, 0.9), 0, 0.02, 0.4, 0.44, 0.8, 0.03, -0.12));
  j.spine.add(mesh(G.rbox, M(w.pack, 0.75), 0.05, 0.05, 0.27, 0.34, 0.36, 0.17), mesh(B, M("#f7f2e6", 0.8), 0.05, 0.17, 0.36, 0.19, 0.12, 0.02), mesh(B, M("#6d3b22", 0.7), 0, 0.25, 0.0, 0.05, 0.62, 0.45, 0, 0, 0.7));
  const hat = hatOf(h.c); j.neck.add(...hat);
  const scarf = []; for (let i = 0; i < 9; i++) { const s = mesh(B, M(i % 2 ? w.s1 : w.s2, 0.9), 0, 0, 0, 0.17 - i * 0.006, 0.035, 0.17); p.root.add(s); scarf.push(s); }
  const lan = new T.Group(); for (const y of [-0.13, 0.17]) lan.add(mesh(G.cyl, M("#3a2430"), 0, y, 0, 0.24, 0.04, 0.24)); for (let i = 0; i < 4; i++) lan.add(mesh(G.cyl, M("#3a2430"), cos(i * PI / 2) * 0.1, -0.13, sin(i * PI / 2) * 0.1, 0.02, 0.32, 0.02)); lan.add(mesh(new T.TorusGeometry(0.07, 0.012, 6, 14), M("#3a2430"), 0, 0.27, 0)); const core = mesh(G.ball, new T.MeshBasicMaterial({ color: "#ffb050", toneMapped: false }), 0, 0.02, 0, 0.1); core.castShadow = false; const hold = grp(lan, core); hold.position.set(0.24, -0.22, 0.2); j.spine.add(hold);
  const halo = new T.Sprite(sprite({ map: G.soft, color: "#ff9a40", blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 })); hold.add(halo); halo.scale.setScalar(1);
  const board = (c1, c2, w, l, tip) => { const g = new T.CapsuleGeometry(w / 2, l - w, 6, 20); g.rotateX(PI / 2); g.scale(1, 0.16, 1); const a = g.attributes.position; for (let i = 0; i < a.count; i++) { const z = a.getZ(i) / (l / 2); a.setY(i, a.getY(i) + tip * z ** 6 * 0.4 + tip * 0.12 * z * z); } g.computeVertexNormals(); return grp(mesh(g, M(c1, 0.25)), mesh(B, M(c2, 0.3), 0, 0.045, 0, 0.05, 0.012, l * 0.86)); };
  gear.surf = board("#f6f1e4", "#ff4e2e", 0.56, 2.2, 0.25); gear.ski = board("#22307a", "#ffd23f", 0.32, 1.65, 0.4); gear.dunes = board("#1f8f84", "#ffffff", 0.34, 1.6, 0.4);
  const sled = new T.Group(); for (const s of [-1, 1]) sled.add(mesh(B, M("#8a5a34", 0.6), s * 0.3, 0.06, 0, 0.06, 0.07, 1.9), mesh(new T.TorusGeometry(0.24, 0.035, 8, 12, PI / 1.6), M("#8a5a34", 0.6), s * 0.3, 0.33, -0.95, 1, 1, 1, 0, PI / 2, -PI / 2)); for (let i = 0; i < 6; i++) sled.add(mesh(B, M("#b97e4a", 0.7), 0, 0.27, -0.7 + i * 0.28, 0.74, 0.045, 0.2)); for (const s of [-1, 1]) sled.add(mesh(B, M("#8a5a34", 0.6), s * 0.3, 0.1, 0.5, 0.05, 0.2, 0.05), mesh(B, M("#8a5a34", 0.6), s * 0.3, 0.1, -0.5, 0.05, 0.2, 0.05)); gear.tundra = sled;
  const hull = new T.SphereGeometry(1, 28, 16), hp = hull.attributes.position; for (let i = 0; i < hp.count; i++) { const z = hp.getZ(i); hp.setXYZ(i, hp.getX(i) * 0.36 * (1 - 0.25 * z * z), max(-0.2, min(0.17, hp.getY(i) * 0.3)) + z ** 4 * 0.16, z * 1.75); } hull.computeVertexNormals(); gear.river = grp(mesh(hull, M("#f08a24", 0.3)), mesh(G.cyl, M("#2a1c18", 0.8), 0, 0.12, 0.12, 0.56, 0.07, 0.8)); const pad = grp(mesh(G.cyl, M("#d9d2c5", 0.4), -1.05, 0, 0, 0.04, 2.1, 0.04, 0, 0, -PI / 2)); for (const s of [-1, 1]) pad.add(mesh(B, M("#ffd23f", 0.4), s * 1.05, -0.09, 0, 0.42, 0.18, 0.03)); gear.paddle = pad;
  gear.axeL = grp(mesh(B, M("#c9ccd2", 0.3, { metalness: 0.8 }), 0, 0, -0.1, 0.03, 0.03, 0.5), mesh(B, M("#c9ccd2", 0.3, { metalness: 0.8 }), 0, -0.02, -0.34, 0.03, 0.3, 0.05)); gear.axeR = gear.axeL.clone(); j.handL.add(gear.axeL); j.handR.add(gear.axeR);
  gear.pack = grp(mesh(G.cyl, M("#ffd23f", 0.8), -0.24, 0.52, 0.25, 0.16, 0.48, 0.16, 0, 0, -PI / 2), mesh(new T.TorusGeometry(0.15, 0.035, 8, 20), M("#35a0e0", 0.8), 0.02, 0.08, 0.39)); j.spine.add(gear.pack);
  for (const n of ["surf", "ski", "dunes", "tundra", "river", "paddle"]) p.root.add(gear[n]);
  const shield = mesh(new T.SphereGeometry(1.25, 24, 16), new T.MeshBasicMaterial({ color: "#7fe3ff", transparent: true, opacity: 0.07, depthWrite: false, side: 2 }), 0, 0.95, 0); shield.castShadow = false; p.root.add(shield);
  p.root.traverse((o) => { o.frustumCulled = false; });
  const rn = 26, rg = new T.BufferGeometry(); rg.setAttribute("position", new T.BufferAttribute(new Float32Array(rn * 6), 3)); { const ix = []; for (let i = 0; i < rn - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); rg.setIndex(ix); } const ribbon = new T.Mesh(rg, new T.MeshBasicMaterial({ side: 2, transparent: true, opacity: 0.9, toneMapped: false })); ribbon.frustumCulled = false; ribbon.userData.pts = Array.from({ length: rn }, () => new T.Vector3(0, 1, 0));
  return { ...p, hat: hat.tick, ribbon, gear, scarf, hold, core, halo, shield, trail: scarf.map(() => new T.Vector3(0, 1.4, 0)) };
}
function pose(k, s, ui, t, dt) {
  if (rider.hat) rider.hat(opt.reduced ? 0 : t);
  const { j, gear, root } = rider, run = /forest|city|peak|volcano/.test(k), duck = s.duck > 0, air = s.air > 0 || s.falling, ph = ui.phase, lean = ui.lean;
  for (const n of ["surf", "ski", "dunes", "tundra", "river"]) gear[n].visible = k === n; gear.paddle.visible = k === "river"; gear.axeL.visible = gear.axeR.visible = gear.pack.visible = k === "peak";
  for (const n in j) { const o = j[n]; o.userData.p = [o.rotation.x, o.rotation.y, o.rotation.z]; if (!/hand|foot/.test(n)) o.rotation.set(0, 0, 0); } const hy0 = j.hips.position.y; j.hips.position.set(0, 0.92, 0);
  const set = (n, x, y = 0, z = 0) => j[n].rotation.set(x, y, z); let up = 0;
  if (run) {
    if (duck) { j.hips.position.y = 0.3; set("hips", 1.15); set("spine", -0.35); set("legL", 0.35); set("shinL", -0.1); set("legR", 0.75); set("shinR", -1.3); set("armL", -0.8, 0, -0.7); set("armR", 0.5, 0, 0.7); }
    else if (air) { set("spine", -0.35); set("legL", 1.45); set("shinL", -1.1); set("legR", -0.85); set("shinR", -0.9); set("armL", -0.6, 0, -1.5); set("armR", 1.2, 0, 1.3); set("foreR", 0.4); set("neck", 0.25); }
    else { walk(j, ph, 1.45); set("spine", k === "peak" ? -0.45 : -0.3, sin(ph) * 0.24, sin(ph) * 0.06); j.armL.rotation.z = -0.28; j.armR.rotation.z = 0.28; j.neck.rotation.y = -sin(ph) * 0.2; if (k === "peak") { j.armL.rotation.x += 0.7; j.armR.rotation.x += 0.7; } }
  } else if (k === "surf" || k === "ski" || k === "dunes") {
    const b = duck ? 1.05 : air ? 0.85 : 0.42 + 0.14 * sin(ph); up = k === "surf" ? 0.12 : 0.06; j.hips.position.y = 0.92 - b * 0.42 + up; set("hips", 0, -1.25, 0); set("legL", 0.55 * b * 2, 0, -0.38); set("legR", 0.55 * b * 2, 0, 0.38); set("shinL", -1.15 * b * 2, 0, 0.1); set("shinR", -1.15 * b * 2, 0, -0.1);
    set("spine", -0.35 - b * 0.5, 0.55, 0); if (air) { set("armL", 0.2, 0, -2.3); set("armR", 0.9, 0, 0.35); } else { set("armL", 0.5 + sin(ph) * 0.12, 0, -1.3 - lean * 0.7); set("armR", 0.25 - sin(ph) * 0.12, 0, 1.35 - lean * 0.7); } set("foreL", 0.35); set("foreR", 0.35); set("neck", 0.2, 0.75);
    gear[k].position.y = up - 0.02; gear[k].rotation.z = -lean * 0.35;
  } else if (k === "tundra") { j.hips.position.set(0, 0.5, 0.25); set("hips", duck ? -1.25 : -0.25); set("legL", 1.9); set("legR", 1.9); set("shinL", -2.3); set("shinR", -2.3); if (duck) { set("legL", 0.1); set("legR", 0.1); set("shinL", -0.1); set("shinR", -0.1); j.hips.position.y = 0.45; } set("spine", duck ? -0.1 : -0.35); set("armL", air ? 0.2 : 1.2, 0, air ? -2.2 : 0); set("armR", air ? 0.2 : 1.2, 0, air ? 2.2 : 0); if (!duck) j.spine.rotation.x += 0.12 * sin(ph); }
  else { const st = sin(ph * 0.55) * 1.25; j.hips.position.set(0, 0.2, 0.15); set("legL", 1.45, 0, -0.12); set("legR", 1.45, 0, 0.12); set("shinL", -0.15); set("shinR", -0.15); set("spine", duck ? -1.25 : -0.2, st * 0.3); set("armL", 1.05 + st * 0.35, 0, -0.35); set("armR", 1.05 - st * 0.35, 0, 0.35); set("foreL", 0.5); set("foreR", 0.5); gear.paddle.position.set(0, duck ? 0.5 : 0.78, -0.42); gear.paddle.rotation.set(0, st * 0.45, st * 0.55); gear.river.position.y = 0.26; j.hips.position.y += 0.18; gear.paddle.position.y += 0.18; }
  // Every pose change, in every land, goes through the same loose spring so it overshoots and settles.
  const h = min(dt, 1 / 30), ease = (o, k, from, to) => { if (opt.reduced) return to; const v = (o[k] || 0) + ((to - from) * 640 - (o[k] || 0) * 32) * h; o[k] = v; return from + v * h; };
  for (const n in j) { const o = j[n], q = o.userData.p, w = o.userData; if (!/hand|foot/.test(n)) o.rotation.set(ease(w, "vx", q[0], o.rotation.x), ease(w, "vy", q[1], o.rotation.y), ease(w, "vz", q[2], o.rotation.z)); } j.hips.position.y = ease(rider, "hv", hy0, j.hips.position.y);
  const m = rider, kick = (v) => { m.sv = (m.sv || 0) + v; }; if (air && !m.air) kick(s.airH > S.C.JUMP_H ? 9 : 7); if (!air && m.air) kick(-9); if (duck && !m.duck) kick(-6); if (s.hits > (m.hits || 0)) kick(-10); if (s.picked > (m.picked || 0)) kick(8); Object.assign(m, { air, duck, hits: s.hits, picked: s.picked });
  m.sq ??= 1; m.sv ??= 0; m.sv += ((1 + 0.045 * sin(ph * 2) - m.sq) * 330 - m.sv * 15) * h; m.sq = opt.reduced ? 1 : clamp(m.sq + m.sv * h, 0.62, 1.45); root.scale.set(1 / Math.sqrt(m.sq), m.sq, 1 / Math.sqrt(m.sq));
  const spin = s.airH > S.C.JUMP_H && air ? (s.spin / S.C.SPIN) * PI * 1.0 : 0; ui.yaw = spin ? spin * -Math.sign(s.steer || 1) : lerp(ui.yaw || 0, 0, min(1, dt * 14)) % (PI * 2);
  if (ui.fall && s.cause) { root.rotation.set(-min(1.45, ui.fall * 6), 0, ui.lean * 0.3); root.position.y += abs(sin(min(PI, ui.fall * 5))) * 0.7; root.position.z += min(1.6, ui.fall * 3); return; }
  root.rotation.set(air ? clamp((s.air / s.airLen - 0.5) * 0.5, -0.3, 0.3) * -1 : 0, -lean * 0.5 + (opt.reduced ? 0 : ui.yaw), -lean * (run ? 0.32 : 0.55));
}

// ---------- particles ----------
function buildParticles() {
  const n = 420, g = new T.BufferGeometry(), a = { p: new Float32Array(n * 3).fill(-999), c: new Float32Array(n * 4), s: new Float32Array(n) }; g.setAttribute("position", new T.BufferAttribute(a.p, 3)); g.setAttribute("aC", new T.BufferAttribute(a.c, 4)); g.setAttribute("aS", new T.BufferAttribute(a.s, 1));
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { h: { value: 600 }, uBend }, vertexShader: "attribute vec4 aC; attribute float aS; varying vec4 c; uniform float h; uniform vec3 uBend; void main(){ c=aC; vec4 w = modelMatrix*vec4(position,1.); float d=-w.z; w.y += uBend.x*d - uBend.y*max(d,0.)*max(d,0.); vec4 v=viewMatrix*w; gl_Position=projectionMatrix*v; gl_PointSize=min(90., aS*h/max(.5,-v.z)); }", fragmentShader: "varying vec4 c; void main(){ float a=smoothstep(.5,.44,length(gl_PointCoord-.5)); gl_FragColor=vec4(c.rgb*a*abs(c.a), c.a<0.?0.:a*c.a); }" });
  const o = new T.Points(g, m); o.frustumCulled = false; return { o, a, g, m, list: [], n };
}
// add > 0 gives a glowing particle, otherwise a soft puff
function puff(x, y, z, vx, vy, vz, size, c, life, add, grav = 9) { if (parts && parts.list.length < parts.n - 2) parts.list.push({ x, y, z, vx, vy, vz, size, c, life, max: life, add, grav }); }
export function burst(x, y, d, c, n, power) { if (opt.reduced) n = Math.ceil(n / 4); for (let i = 0; i < n; i++) { const a = random() * 6.28, u = random() * power; puff(x, y, -d, cos(a) * u, (0.3 + random()) * power * 0.8, sin(a) * u - power * 0.5, 0.12 + random() * 0.2, [c[0] * 2.5, c[1] * 2.5, c[2] * 2.5], 0.5 + random() * 0.5, 1); } }

// ---------- setup ----------
// Soft shadows need the graphics chip to compare depths. Where it can't (Apple's iPhone simulator), everything would look shadowed.
function comparesDepth() {
  const g = document.createElement("canvas").getContext("webgl2"); if (!g) return true;
  const p = g.createProgram(), add = (type, src) => { const s = g.createShader(type); g.shaderSource(s, "#version 300 es\nprecision highp float; precision highp sampler2DShadow;\n" + src); g.compileShader(s); g.attachShader(p, s); };
  add(g.VERTEX_SHADER, "void main() { gl_Position = vec4(0, 0, 0, 1); gl_PointSize = 4.; }"); add(g.FRAGMENT_SHADER, "uniform sampler2DShadow d; out vec4 c; void main() { c = vec4(texture(d, vec3(.5, .5, .25))); }"); g.linkProgram(p); g.useProgram(p);
  g.bindTexture(g.TEXTURE_2D, g.createTexture()); g.texImage2D(g.TEXTURE_2D, 0, g.DEPTH_COMPONENT16, 1, 1, 0, g.DEPTH_COMPONENT, g.UNSIGNED_SHORT, new Uint16Array([32768]));
  for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.NEAREST], [g.TEXTURE_MAG_FILTER, g.NEAREST], [g.TEXTURE_COMPARE_MODE, g.COMPARE_REF_TO_TEXTURE], [g.TEXTURE_COMPARE_FUNC, g.LEQUAL]]) g.texParameteri(g.TEXTURE_2D, k, v);
  const px = new Uint8Array(4); g.drawArrays(g.POINTS, 0, 1); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); g.getExtension("WEBGL_lose_context")?.loseContext(); return px[0] > 127;
}
export async function init(canvas, progress) {
  R = new T.WebGLRenderer({ canvas, antialias: false, stencil: false, powerPreference: "high-performance" }); R.shadowMap.enabled = true; R.shadowMap.type = comparesDepth() ? T.PCFShadowMap : T.BasicShadowMap; R.toneMapping = T.NoToneMapping; R.outputColorSpace = T.SRGBColorSpace;
  scene = new T.Scene(); cam = new T.PerspectiveCamera(58, 1, 0.3, 1500); scene.fog = new T.FogExp2("#ffffff", 0.01);
  const gl = new T.GLTFLoader(), jobs = []; let done = 0; const J = (p) => { jobs.push(p.then((v) => { progress && progress(++done / jobs.length); return v; })); };
  for (const n of ["rock_07", "rock_09", "fern_02", "shrub_03", "quiver_tree_02"]) J(gl.loadAsync(`assets/mod/${n}.glb`).then((g) => {
    const list = []; g.scene.updateMatrixWorld(true); g.scene.traverse((o) => { if (o.isMesh) { const q = o.geometry.clone().applyMatrix4(o.matrixWorld); q.deleteAttribute("tangent"); const c = { fern_02: "#6fb04e", shrub_03: "#4f9a58", quiver_tree_02: "#5fae74" }[n]; list.push({ g: q, m: c && paint(new T.MeshLambertMaterial({ map: o.material.map, side: 2, alphaTest: 0.35 }), `diffuseColor.a = texture2D(map, vMapUv).a * 1.3; float lv = dot(texture2D(map, vMapUv).rgb, vec3(.4)); diffuseColor.rgb = ${rgb(c)}*mix(.72, 1.25, edge(lv, .16));`) }); } });
    const b = new T.Box3(); list.forEach((p) => { p.g.computeBoundingBox(); b.union(p.g.boundingBox); }); const c = b.getCenter(new T.Vector3()), z = b.getSize(new T.Vector3()), k = /rock/.test(n) ? 1 / max(z.x, z.z) : 1;
    list.forEach((p) => { p.g.translate(-c.x, -b.min.y, -c.z); p.g.scale(k, /rock/.test(n) ? 1 / z.y : k, k); }); mod[n] = list; }));
  await Promise.all(jobs);

  G.box = new T.BoxGeometry(1, 1, 1); G.box.translate(0, 0.0, 0); G.cyl = new T.CylinderGeometry(0.5, 0.5, 1, 18); G.cyl.translate(0, 0.5, 0); G.cone = new T.ConeGeometry(0.5, 1, 16); G.cone.translate(0, 0.5, 0); G.hex = new T.CylinderGeometry(0.5, 0.52, 1, 6); G.hex.translate(0, 0.5, 0); G.ball = new T.SphereGeometry(0.5, 18, 14); G.ice = new T.IcosahedronGeometry(1, 1); { const p = G.ice.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.8 + 0.35 * h2(Math.round(p.getX(i) * 9), Math.round(p.getY(i) * 9 + p.getZ(i) * 31)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } G.ice.computeVertexNormals(); }
  const rs = new T.Shape(), q = 0.14; rs.moveTo(-0.5 + q, -0.5); rs.lineTo(0.5 - q, -0.5); rs.quadraticCurveTo(0.5, -0.5, 0.5, -0.5 + q); rs.lineTo(0.5, 0.5 - q); rs.quadraticCurveTo(0.5, 0.5, 0.5 - q, 0.5); rs.lineTo(-0.5 + q, 0.5); rs.quadraticCurveTo(-0.5, 0.5, -0.5, 0.5 - q); rs.lineTo(-0.5, -0.5 + q); rs.quadraticCurveTo(-0.5, -0.5, -0.5 + q, -0.5); G.rbox = new T.ExtrudeGeometry(rs, { depth: 0.94, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3 }); G.rbox.translate(0, 0.5, -0.47);
  const taper = (g, f) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) f(p, i); g.computeVertexNormals(); return g; };
  G.cabin = taper(G.rbox.clone(), (p, i) => { if (p.getY(i) > 0.5) p.setXYZ(i, p.getX(i) * 0.82, p.getY(i), p.getZ(i) * 0.66); });
  G.bag = taper(new T.SphereGeometry(0.5, 20, 16), (p, i) => { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + (vn(x * 9 + 5, z * 9 + y * 7) - 0.5) * 0.28; p.setXYZ(i, x * k * (y > 0.32 ? 0.45 : 1.05), y > 0.4 ? y * 1.35 : max(-0.34, y * k), z * k * (y > 0.32 ? 0.45 : 1.05)); }); G.bag.translate(0, 0.34, 0);
  G.wedge = taper(new T.BoxGeometry(1, 1, 1, 1, 1, 10), (p, i) => { const f = 0.5 - p.getZ(i); p.setY(i, p.getY(i) > 0 ? f * f : -0.05); }); { const u = G.wedge.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 2, u.getY(i) * 2); } G.wedge.translate(0, 0, 0.5);
  const fs = new T.Shape(); fs.moveTo(-0.5, 0); fs.quadraticCurveTo(-0.1, 0.75, 0.42, 0.82); fs.quadraticCurveTo(0.2, 0.4, 0.4, 0); G.fin = new T.ExtrudeGeometry(fs, { depth: 0.05, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03 }); G.fin.rotateY(-PI / 2);
  G.ring3 = new T.TorusGeometry(1, 0.016, 4, 22, 5); G.dash = new T.BoxGeometry(0.14, 0.02, 2.6);
  const blades = []; for (let i = 0; i < 9; i++) { const g = new T.PlaneGeometry(0.05, 0.42 + hash(i) * 0.3, 1, 2), p = g.attributes.position, h = 0.42 + hash(i) * 0.3; g.translate(0, h / 2, 0); for (let k = 0; k < p.count; k++) { const u = p.getY(k) / h; p.setX(k, p.getX(k) * (1 - u * 0.85)); p.setZ(k, u * u * 0.2); } g.rotateY(i * 2.4); g.translate(cos(i * 2.4) * 0.16, 0, sin(i * 2.4) * 0.16); const nn = g.attributes.normal; for (let k = 0; k < nn.count; k++) nn.setXYZ(k, 0, 1, 0); blades.push(g); } G.grass = T.mergeGeometries(blades); G.grassM = M("#7dbb55", 1, { side: 2 });

  G.white = canvasTex(4, 4, (c) => { c.fillStyle = "#fff"; c.fillRect(0, 0, 4, 4); });
  G.pine = [0, 1, 2].map((i) => pineGeo(i * 31)); G.pineS = [0, 1, 2].map((i) => pineGeo(i * 31, 1)); G.round = roundGeo(); G.bough = new T.ConeGeometry(0.3, 1.1, 7); G.bough.rotateX(PI);
  G.bark = M("#7a4a38"); G.wood = M("#c98a52"); G.snow = M("#ffffff"); G.sand = M("#ffd98f"); G.rockM = M("#8c7a8a"); G.stone = M("#f3dfc4");
  G.ring = M("#c79a68", 0.9, { map: canvasTex(128, 128, (c) => { c.fillStyle = "#fff"; c.fillRect(0, 0, 128, 128); for (let i = 60; i > 0; i -= 4) { c.strokeStyle = `rgba(110,66,30,${0.25 + random() * 0.4})`; c.lineWidth = 1.6; c.beginPath(); c.arc(64, 64, i, 0, 7); c.stroke(); } }) });
  G.bagA = M("#2b2348"); G.bagB = M("#3f7a6a"); G.iceM = M("#8fe0f6", 0.08, { emissive: "#1a6fa8", emissiveIntensity: 0.25, flatShading: true }); G.lavaJ = M("#1a0500", 1, { emissive: "#ff4a10", emissiveIntensity: 1.7, transparent: true, opacity: 0.85 });
  G.stripe = M("#ffffff", 0.6, { map: canvasTex(256, 32, (c) => { c.fillStyle = "#fff"; c.fillRect(0, 0, 256, 32); c.fillStyle = "#d5321c"; for (let i = 0; i < 8; i++) { c.beginPath(); c.moveTo(i * 32, 32); c.lineTo(i * 32 + 16, 0); c.lineTo(i * 32 + 32, 0); c.lineTo(i * 32 + 16, 32); c.fill(); } }) });
  G.banner = M("#ffffff", 0.75, { side: 2, map: canvasTex(1024, 160, (c) => { c.fillStyle = "#d63a24"; c.fillRect(0, 0, 1024, 160); c.fillStyle = "#fff"; c.fillRect(0, 12, 1024, 6); c.fillRect(0, 142, 1024, 6); c.font = "800 92px Rockwell, 'Roboto Slab', Georgia, serif"; c.textAlign = "center"; c.fillText("EMBERPOST", 512, 112); }) });
  G.facade = [0, 1, 2, 3].map((n) => { const wall = ["#8c5a48", "#b7a48c", "#66707e", "#9a6d52"][n], lit = [], face = canvasTex(384, 512, (c) => { c.fillStyle = wall; c.fillRect(0, 0, 384, 512); for (let i = 0; i < 5200; i++) { c.fillStyle = `rgba(${random() < 0.5 ? "0,0,0" : "255,240,220"},.05)`; c.fillRect(random() * 384, random() * 512, 9, 3); } for (let y = 0; y < 4; y++) { c.fillStyle = "rgba(0,0,0,.25)"; c.fillRect(0, y * 128 + 120, 384, 5); for (let x = 0; x < 4; x++) { const X = x * 96 + 24, Y = y * 128 + 26, on = random() < 0.42; lit.push([X, Y, on]); c.fillStyle = "rgba(255,250,235,.6)"; c.fillRect(X - 5, Y - 6, 58, 86); c.fillStyle = on ? "#ffd9a0" : "#28323f"; c.fillRect(X, Y, 48, 74); c.fillStyle = "rgba(20,20,26,.85)"; c.fillRect(X + 22, Y, 4, 74); c.fillRect(X, Y + 32, 48, 4); c.fillStyle = "rgba(255,255,255,.75)"; c.fillRect(X - 8, Y + 78, 64, 7); } } }, 1), em = canvasTex(384, 512, (c) => { c.fillStyle = "#000"; c.fillRect(0, 0, 384, 512); lit.forEach(([X, Y, on]) => { if (on) { c.fillStyle = "#ffb767"; c.fillRect(X, Y, 48, 74); c.fillStyle = "#000"; c.fillRect(X + 22, Y, 4, 74); c.fillRect(X, Y + 32, 48, 4); } }); }, 1); return [patch(new T.MeshStandardMaterial({ map: face, emissiveMap: em, emissive: "#ffffff", emissiveIntensity: 0.9, roughness: 0.85 }))]; });
  G.water2 = M("#2dc0c0");
  G.lava = paint(new T.MeshLambertMaterial({ map: G.white, emissive: "#ffffff" }), `vec2 lq = vP.xy*.22 + .8*vec2(ns(vP.xy*.12+uTime*.08), ns(vP.xy*.12-uTime*.06)); float lv = abs(ns(lq)-.5)*2.; vec3 hotc = mix(${rgb("#ffcf3f")},${rgb("#ff6a1f")}, edge(lv,.14)); hotc = mix(hotc, ${rgb("#a8233a")}, edge(lv,.4)); hotc = mix(hotc, ${rgb("#4a1a3a")}, edge(lv,.62)); diffuseColor.rgb = vec3(0.); vec3 lavaC = hotc;`);
  { const f = G.lava.onBeforeCompile; G.lava.onBeforeCompile = (q) => { f(q); q.fragmentShader = q.fragmentShader.replace("#include <emissivemap_fragment>", "totalEmissiveRadiance = lavaC;"); }; }
  G.shop = canvasTex(256, 64, (c) => { c.fillStyle = "#fff"; c.fillRect(0, 0, 256, 64); c.fillStyle = "#000"; for (let i = 0; i < 9; i++) c.fillRect(i * 32 - 2, 0, 4, 64); c.fillRect(0, 14, 256, 3); for (let i = 0; i < 26; i++) { const h = 6 + random() * 22; c.fillStyle = `rgba(${40 + random() * 60},${20 + random() * 40},20,.8)`; c.fillRect(random() * 256, 64 - h, 5 + random() * 9, h); } });
  G.soft = canvasTex(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.25, "rgba(255,255,255,.45)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
  const sign = (c1, f) => canvasTex(128, 128, (c) => { c.fillStyle = c1; c.beginPath(); c.arc(64, 64, 54, 0, 7); c.fill(); c.lineWidth = 7; c.strokeStyle = "#fff"; c.stroke(); c.lineWidth = 14; c.lineCap = c.lineJoin = "round"; f(c); });
  markT[S.LOW] = sign("#d9480f", (c) => { c.beginPath(); c.moveTo(38, 72); c.lineTo(64, 46); c.lineTo(90, 72); c.stroke(); }); markT[S.HIGH] = sign("#7a2fd0", (c) => { c.beginPath(); c.moveTo(38, 54); c.lineTo(64, 82); c.lineTo(90, 54); c.stroke(); });
  const icon = [null, (c) => { c.beginPath(); c.moveTo(64, 28); c.quadraticCurveTo(96, 62, 78, 92); c.quadraticCurveTo(64, 104, 50, 92); c.quadraticCurveTo(34, 62, 64, 28); c.fill(); }, (c) => { c.beginPath(); c.moveTo(64, 30); c.lineTo(92, 42); c.quadraticCurveTo(92, 84, 64, 100); c.quadraticCurveTo(36, 84, 36, 42); c.closePath(); c.fill(); }, (c) => { c.beginPath(); c.arc(64, 60, 22, PI, 0); c.moveTo(42, 60); c.lineTo(42, 90); c.moveTo(86, 60); c.lineTo(86, 90); c.stroke(); }, (c) => { c.font = "800 58px Rockwell,Georgia,serif"; c.textAlign = "center"; c.fillText("×2", 64, 84); }, (c) => { c.fillRect(38, 46, 52, 44); c.clearRect(60, 46, 8, 44); }, (c) => { c.strokeRect(34, 44, 60, 42); c.fillRect(74, 52, 12, 12); }];
  G.pick = icon.map((f, i) => f && sprite({ map: sign(["", "#e0651a", "#1a86b8", "#c22f52", "#7a3fd0", "#8a5a2a", "#2b7d4f"][i], (c) => { c.fillStyle = "#fff"; f(c); }), depthWrite: false }));
  G.halo = (c) => sprite({ map: G.soft, color: c, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8 });

  sunL = new T.DirectionalLight("#fff", 3); sunL.castShadow = true; sunL.shadow.mapSize.setScalar(2048); Object.assign(sunL.shadow.camera, { left: -26, right: 26, top: 44, bottom: -22, near: 1, far: 190 }); sunL.shadow.bias = -0.0006; sunL.shadow.normalBias = 0.06; sunL.shadow.radius = 3; hemi = new T.HemisphereLight("#ffffff", "#ffffff", 0.55); sky = buildSky();
  world = new T.Group(); parts = buildParticles(); scene.add(sky, sunL, sunL.target, hemi, world, parts.o); dress(0, 0);
  sparksI = new T.InstancedMesh(new T.OctahedronGeometry(0.2, 0), new T.MeshLambertMaterial({ color: "#7a4a00", emissive: "#ffb52e", emissiveIntensity: 1 }), 90); patch(sparksI.material); sparksI.frustumCulled = false; scene.add(sparksI);
  water = {}; for (const L of LANDS) if (L.water) { const g = new T.PlaneGeometry(420, 620, 90, 150); g.rotateX(-PI / 2); g.translate(0, 0, -260); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 42, u.getY(i) * 62); const m = new T.Mesh(g, waterMat(L.water)); m.position.y = -0.34; m.frustumCulled = false; m.receiveShadow = true; m.visible = false; scene.add(m); water[L.key] = m; } wave = buildWave(); scene.add(wave);
  auroraM = new T.Mesh(new T.CylinderGeometry(600, 600, 230, 90, 1, true, PI * 0.6, PI * 0.8), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, blending: T.AdditiveBlending, uniforms: { uTime }, vertexShader: "varying vec2 v; void main(){ v=uv; vec3 p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }", fragmentShader: "uniform float uTime; varying vec2 v; void main(){ float x=v.x*16.; float b=sin(x+uTime*.25+sin(x*.6-uTime*.17)*2.)*.5+.5; float r=.65+.35*sin(x*13.+uTime*.8+sin(x*3.)*4.); float y=smoothstep(.02,.2,v.y)*pow(clamp(1.-v.y,0.,1.),1.6); vec3 c=mix(vec3(.1,.95,.55),vec3(.55,.25,.95),v.y*1.4); gl_FragColor=vec4(c*(.25+b)*b*r*y*.8,1.); }" })); auroraM.position.y = 150; auroraM.frustumCulled = false; scene.add(auroraM);
  comp = new T.EffectComposer(R, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: opt.low ? 0 : 4, depthTexture: opt.low ? null : new T.DepthTexture(4, 4) })); comp.addPass(new T.RenderPass(scene, cam)); if (!opt.low) comp.addPass(inkPass()); bloom = new T.UnrealBloomPass(new T.Vector2(256, 256), 0.4, 0.5, 1.15); comp.addPass(bloom); comp.addPass(new T.OutputPass());
}
function inkPass() { // draws an ink line wherever depth jumps, fading out with distance
  const m = new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tD: { value: null }, tC: { value: null }, px: { value: new T.Vector2() }, near: { value: 0.3 } }, vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy,0.,1.); }", fragmentShader: `varying vec2 v; uniform sampler2D tD, tC; uniform vec2 px; uniform float near; float D(vec2 o){ return 1.-texture2D(tD, v+o*px).r; }
    void main(){ vec4 c = texture2D(tC,v); float d = D(vec2(0.)), z = near/max(d,1e-6); float l = abs(D(vec2(1,0))+D(vec2(-1,0))+D(vec2(0,1))+D(vec2(0,-1))-4.*d)/max(d,2e-4); float e = smoothstep(.05,.13,l)*(1.-smoothstep(28.,95.,z)); gl_FragColor = vec4(mix(c.rgb, c.rgb*vec3(.22,.13,.32), e*.85), 1.); }` }), sc = new T.Scene(), oc = new T.Camera(), q = new T.Mesh(new T.PlaneGeometry(2, 2), m); q.frustumCulled = false; sc.add(q);
  return { enabled: true, needsSwap: true, clear: false, renderToScreen: false, setSize(w, h) { const k = max(1, h / 800); m.uniforms.px.value.set(k / w, k / h); }, dispose() {}, render(r_, w, rd) { m.uniforms.tC.value = rd.texture; m.uniforms.tD.value = rd.depthTexture; r_.setRenderTarget(w); r_.render(sc, oc); } };
}
// Builds each land once behind the loading screen so nothing has to compile mid-run.
export async function warm(progress) { for (let i = 0; i < LANDS.length; i++) { const s = S.create(3); s.leg = i; s.layout = S.genLeg(3, i, false); enter(s); items.forEach((q) => (q.g.visible = true)); await R.compileAsync(scene, cam); progress((i + 1) / LANDS.length); await new Promise((f) => setTimeout(f)); } curLeg = null; }
export function resize(w, h, dpr) { if (!R) return; R.setPixelRatio(dpr); R.setSize(w, h, false); comp.setPixelRatio(dpr); comp.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); parts.m.uniforms.h.value = h * dpr; }
export function setLow() { opt.low = true; sunL.shadow.mapSize.setScalar(1024); if (sunL.shadow.map) { sunL.shadow.map.dispose(); sunL.shadow.map = null; } bloom.enabled = false; }

function enter(s) { // build everything for the current leg
  const i = s.leg % LANDS.length, L = LANDS[i], k = L.key; curLeg = s.layout; cur = i;
  world.traverse((o) => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && !o.isSprite) o.geometry.dispose(); }); world.clear(); items = [];
  terrain = buildTerrain(L, s.leg * 700); terrain.userData.own = 1; if (k !== "surf") world.add(terrain); for (const o of decorate(L, s.leg * 700)) world.add(o);
  s.layout.things.forEach((o, n) => { const g = build(k, o, n + s.leg * 5); g.position.set(o.x, 0, -(o.z - s.layout.start)); if (o.type >= S.TALL && !g.userData.turn && k !== "city") g.rotation.y = n * 1.7; if (opt.contrast) { const c = glow({ [S.LOW]: "#ffd21a", [S.HIGH]: "#ff4fd0", [S.RAMP]: "#2ad07a" }[o.type] || "#ff3320", 0.9); g.traverse((q) => { if (q.isMesh) q.material = c; }); }
    if (opt.markers && markT[o.type]) { const sp = new T.Sprite(sprite({ map: markT[o.type], depthWrite: false })); sp.scale.setScalar(0.85); sp.position.set(o.r >= S.C.HALF ? 0 : 0, o.type === S.LOW ? 1.55 : 3.05, 0); g.add(sp); } g.visible = false; world.add(g); items.push({ o, g }); });
  for (const o of s.layout.picks) { const g = grp(); const sp = new T.Sprite(G.pick[o.kind]); sp.scale.setScalar(1.15); const ha = new T.Sprite(G.halo(PICKS[o.kind].c)); ha.scale.setScalar(3); g.add(ha, sp); g.position.set(o.x, o.y + 0.25, -(o.z - s.layout.start)); world.add(g); items.push({ o, g, pick: 1 }); }
  const gz = -(LEG), stone = G.stone; portal = new T.Group(); for (const sd of [-1, 1]) { const p = mesh(G.cyl, stone, sd * 9.3, -2, 0, 1.7, 11, 1.7), bowl = mesh(G.cone, M("#5b4636", 0.5, { metalness: 0.5 }), sd * 9.3, 10.4, 0, 2.8, 1.7, 2.8, PI); portal.add(p, bowl, mesh(G.cyl, stone, sd * 9.3, 0, 0, 2.4, 0.7, 2.4)); } portal.add(mesh(G.cyl, stone, 9.8, 8.1, 0, 1.1, 19.6, 1.1, 0, 0, PI / 2)); const veil = new T.Sprite(G.halo("#ffb060")); veil.scale.set(24, 15, 1); veil.position.y = 4; portal.add(veil); portal.userData.fire = []; for (const sd of [-1, 0, 1]) { const h = new T.Sprite(G.halo("#ff9a40")); h.position.set(sd * 9.3, sd ? 11.6 : 9.6, 0); h.scale.setScalar(sd ? 5 : 7); portal.add(h); portal.userData.fire.push(h); } portal.position.z = gz; world.add(portal);
  if (far) scene.remove(far); far = L.farG ||= buildFar(L); scene.add(far); const u = sky.userData.u; ["a", "b", "c", "d"].forEach((n, q) => u[n].value.set(L.sky[q])); u.st.value = L.stars ? 1 : 0;
  scene.fog.color.set(L.sky[2]); scene.fog.density = L.fog; uShade.value.set(L.shade); uGlow.value.set(L.sky[3]);  for (const n in water) water[n].visible = n === k; wave.visible = k === "surf"; auroraM.visible = !!L.aurora; sunL.position.set(-0.7, 0.75, 0.3).multiplyScalar(90); sunL.position.z -= 14; sunL.target.position.set(0, 0, -14);
}

export function rebuild() { curLeg = null; }
export function clear() { if (parts) parts.list.length = 0; }
// s: rules state, v: smoothed {dist,x,y}, ui: {time,dt,flameId,phase,lean,shake,portrait,title,shot}
// Other people in a group run: see-through figures, so they never hide a hazard.
const GHOSTS = ["#4fc0ff", "#ff5f98", "#3fe08a", "#b57bff", "#ffd23f", "#ffffff"], ghosts = [];
function drawFriends(list, k, ph) {
  for (let i = 0; i < max(list.length, ghosts.length); i++) {
    const f = list[i]; if (!f) { ghosts[i].root.visible = false; continue; }
    if (!ghosts[i]) { const c = GHOSTS[i % GHOSTS.length], g = ghosts[i] = person({ coat: c, legs: c }), m = M(c, 1, { transparent: true, opacity: 0.45, depthWrite: false }); g.root.traverse((o) => { o.frustumCulled = false; if (o.isMesh) { o.material = m; o.castShadow = false; } }); scene.add(g.root); }
    const g = ghosts[i]; g.root.visible = f.dz > -5 && f.dz < 120; g.root.position.set(f.x, f.y, -f.dz); if (/forest|city|peak|volcano/.test(k)) walk(g.j, ph + i, 1.3); else walk(g.j, 0.6, 0.6);
  }
}
export function draw(s, v, ui) {
  if (curLeg !== s.layout) enter(s);
  const L = LANDS[cur], k = L.key, t = ui.time, dt = ui.dt, d = v.dist - s.layout.start, fc = flameColor(ui.flameId, t), pct = s.flame / 100, fast = (s.speed - 9) / 24;
  uTime.value = t; uPop.value = opt.reduced ? 0 : 1; uScroll.value = v.dist % 3140; const nearEnd = smooth(0, 60, LEG - d); uBend.value.set(L.slope, 0.00042 + max(0, L.slope) * 0.0012, opt.reduced ? 0 : 0.0005 * sin(v.dist * 0.006));
  world.position.z = d; const vis = 190;
  for (const { o, g, pick } of items) {
    const dz = o.z - v.dist; g.visible = dz > -9 && dz < vis && !(pick ? o.got : o.smashed); if (!g.visible) continue;
    const pop = opt.reduced ? 1 : spring((128 - dz) / 24); g.userData.s ??= g.scale.clone(); g.scale.copy(g.userData.s).multiplyScalar(pop);
    if (pick) { g.position.y = o.y + 0.35 + sin(t * 3 + o.z) * 0.14; continue; }
    if (o.type === S.MOVER) { const q0 = (s.speed * 2.3 - dz) / (s.speed * 1.45), q = clamp(q0), dir = Math.sign(o.x - o.from); g.position.x = lerp(o.from, o.x, q); const walking = q > 0 && q < 1; if (!opt.reduced) { const sy = q0 > -0.3 && q0 <= 0 ? 1 - 0.22 * sin((q0 + 0.3) / 0.3 * PI) : walking ? 1 + 0.1 * sin(t * 18) : 1; g.scale.y *= sy; g.scale.x /= Math.sqrt(sy); if (walking && !g.userData.roll && !/surf|river/.test(k)) g.position.y = abs(sin(t * 9)) * 0.16; else if (!/surf|river/.test(k)) g.position.y = 0; } if (g.userData.roll) { g.userData.roll.rotation.z = -(g.position.x - o.from) / o.r; } else { const w = walking ? 1 : 0; g.userData.face = lerp(g.userData.face ?? 1, w, min(1, dt * 6)); g.rotation.y = lerp(k === "surf" || k === "river" ? 0 : PI * 0.75 * dir, (-PI / 2) * dir, g.userData.face); if (g.userData.anim) g.userData.anim(walking ? t * (k === "city" ? 7 : 11) : t * 1.6); } }
    if (o.hit && o.type !== S.RAMP) { // knocked clear, so nobody seems to run through it
      const w = g.userData, side = (w.side ??= Math.sign(o.x - v.x) || 1), u = t - (w.hitAt ??= t), bar = o.type < S.TALL; if (u > 0.9 || opt.reduced) { g.visible = false; continue; }
      w.x0 ??= g.position.x; g.rotation.order = "ZYX"; g.position.y = (bar ? 7 : 5) * u * (1.4 - u);
      if (bar) { g.position.z = -(o.z - s.layout.start) - u * 34; g.rotation.x = -u * 7; } else { g.position.x = w.x0 + side * u * 15; g.rotation.z = -side * min(u * 7, o.type === S.MOVER ? 9 : PI / 2); }
      continue;
    }
    if (g.userData.jet) { const u = clamp((s.speed * 1.35 - dz) / (s.speed * 0.4)); g.userData.jet.scale.set(1, max(0.02, u), 1); if (!opt.reduced) g.userData.jet.children.forEach((b, i) => { b.position.y = ((i / 8 + t * 1.3) % 1) * 4.2; b.scale.setScalar(o.r * 1.35 * (1 - 0.72 * (b.position.y / 4.2))); }); if (u > 0.2 && !opt.reduced && random() < 0.5) puff(o.x, 3 * u, -dz, (random() - 0.5) * 3, 4 + random() * 4, 0, 0.22, [5, 1.5, 0.3], 0.8, 1); }
    if (o.type === S.LOW && (k === "surf" || k === "river")) { g.position.y = -0.2 + sin(t * 1.6 + o.z) * 0.07; g.rotation.z = sin(t * 1.1 + o.z) * 0.03; }
  }
  drawFriends(ui.friends || [], k, ui.phase);
  let n = 0; const pull = s.flare > 0 || s.magnet > 0;
  for (const o of s.layout.sparks) { const dz = o.z - v.dist; if (o.got || dz < -4 || dz > 120 || n >= 90) continue; let x = o.x, y = o.y + sin(t * 4 + o.z) * 0.08; if (pull && dz < 14) { const q = 1 - max(0, dz) / 14; x = lerp(x, v.x, q); y = lerp(y, v.y + 0.9, q); } sparksI.setMatrixAt(n++, X.compose(V.set(x, y, -dz), Q.setFromEuler(E.set(0, t * 3 + o.z, 0)), SC.set(0.85, 1.3, 0.85))); }
  sparksI.count = n; sparksI.instanceMatrix.needsUpdate = true; sparksI.material.emissive.setRGB(...(s.double > 0 ? [0.75, 0.4, 1] : [1, 0.62, 0.14]));

  const r = rider, wet = k === "surf" || k === "river", bob = wet && !v.y ? sin(t * 2.2) * 0.06 : 0; r.root.position.set(v.x, v.y + bob + (wet ? -0.12 : 0), 0); r.root.visible = !ui.hide && !(s.inv > 0 && !opt.reduced && !s.over && floor(t * 13) % 2); pose(k, s, ui, t, dt || 0.0001);
  const hot = 0.35 + pct * 0.9; r.core.material.color.setRGB(fc[0] * 1.8, fc[1] * 1.8, fc[2] * 1.8); r.core.scale.set(0.1 + 0.08 * pct, 0.12 + 0.14 * pct, 0.1 + 0.08 * pct); r.halo.material.color.setRGB(...fc); r.halo.scale.setScalar(hot * (s.flare > 0 ? 3.2 : 0.75) + sin(t * 19) * 0.03); r.shield.visible = s.lives > S.C.LIVES; r.root.updateMatrixWorld(true); r.hold.getWorldPosition(V); cam.updateMatrixWorld(); uLampV.value.copy(V).applyMatrix4(cam.matrixWorldInverse); uLamp.value.setRGB(...fc).multiplyScalar(s.over ? 0 : hot * (L.stars ? 1 : 0.35));
  { const pts = r.ribbon.userData.pts, P = r.ribbon.geometry.attributes.position; r.ribbon.visible = !ui.hide && !s.over; r.ribbon.material.color.setRGB(...fc, T.SRGBColorSpace); pts[0].copy(V); for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], gap = 0.1 + fast * 0.09; b.x = lerp(b.x, a.x, min(1, dt * 22)); b.y = lerp(b.y, a.y, min(1, dt * 22)); b.z = pts[0].z + i * gap; }
    for (let i = 0; i < pts.length; i++) { const u = i / (pts.length - 1), w = (0.1 + 0.05 * pct) * (1 - u) * (s.flare > 0 ? 2.4 : 1), wob = opt.reduced ? 0 : sin(t * 11 - i * 0.55) * 0.07 * u; P.setXYZ(i * 2, pts[i].x + wob, pts[i].y + w, pts[i].z); P.setXYZ(i * 2 + 1, pts[i].x + wob * 1.3, pts[i].y - w, pts[i].z); } P.needsUpdate = true; }
  r.j.neck.getWorldPosition(V); r.root.worldToLocal(V); for (let i = 0; i < r.scarf.length; i++) { const p = r.trail[i], a = i ? r.trail[i - 1] : V, w = opt.reduced ? 0 : 1; p.lerp(i ? SC.set(a.x + sin(t * 9 - i * 0.8) * 0.035 * w - ui.lean * 0.03, a.y + sin(t * 11 - i) * 0.03 * w - 0.012 * i * (1.2 - fast), a.z + 0.15) : SC.set(V.x - 0.08, V.y + 0.0, V.z + 0.15), min(1, (dt || 1) * 26)); r.scarf[i].position.copy(p); r.scarf[i].lookAt(r.root.localToWorld(SC.copy(a))); }

  if (dt && !opt.reduced && !s.over) { const c = L.puff ||= COL.set(L.water ? "#f2fffc" : L.path[0]).lerp(new T.Color("#ffffff"), 0.35).toArray(), board = /ski|tundra|surf|river|dunes/.test(k), rate = v.y > 0.05 ? 0 : board ? 2 + abs(ui.lean) * 5 : 0.35; for (let i = 0; i < rate; i++) if (random() < rate - i) puff(v.x + (random() - 0.5) * 0.4, 0.08, 0.5 + random() * 0.5, -ui.lean * (2 + random() * 4) + (random() - 0.5) * 1.5, 0.7 + random() * (1 + abs(ui.lean) * 3), 3 + random() * 3, board ? 0.2 + random() * 0.32 : 0.24, c, 0.35 + random() * 0.4, 0);
    const amb = { forest: [0.9, 0.85, 0.4, 0.05], ski: [1, 1, 1, 0.09], tundra: [0.85, 0.9, 1, 0.09], volcano: [4, 1.2, 0.3, 0.07], dunes: [0.95, 0.75, 0.5, 0.05], peak: [1, 1, 1, 0.07] }[k]; if (amb) for (let i = 0; i < 2; i++) puff((random() - 0.5) * 26 + v.x, random() * 8, -34 * random() - 4, 1.5 * (random() - 0.5), k === "volcano" ? 1.4 : -0.7, s.speed * 0.8, amb[3] * (1 + random()), amb, 2.4, k === "volcano" ? 1 : 0, 0); if (k === "surf") for (let i = 0; i < 3; i++) puff(-9.5 + random(), 6.6 + random(), -random() * 60, 1 + random() * 2, 0, 5, 0.6 + random() * 0.9, [0.95, 1, 1], 0.8, 0, 7); for (const sd of [-1, 0, 1]) if (LEG - d < 150 && random() < 0.7) puff(sd * 9.3 + (random() - 0.5), sd ? 11.3 : 9, -(LEG - d), 0, 2.5 + random() * 2, 0, 0.9, [fc[0] * 3, fc[1] * 2, fc[2] * 1.5], 0.6, 1, -2); }
  const A = parts.a, P = parts.list; for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; p.life -= dt; if (p.life <= 0 || p.z > 9) { P[i] = P[P.length - 1]; P.pop(); continue; } p.vy -= p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; } for (let i = 0; i < parts.n; i++) { const p = P[i]; if (!p) { A.p[i * 3 + 1] = -9999; A.s[i] = 0; continue; } const f = p.life / p.max; A.p.set([p.x, max(0.02, p.y), p.z], i * 3); A.s[i] = p.size * (p.add ? 0.4 + f * 0.6 : 0.35 + f * 0.65); A.c.set([p.c[0], p.c[1], p.c[2], p.add ? -f : min(0.85, f * 1.6)], i * 4); } for (const q of ["position", "aC", "aS"]) parts.g.attributes[q].needsUpdate = true;

  sunL.intensity = 3.1; sky.position.copy(cam.position);
  const ti = ui.title && !ui.portrait, sh = opt.reduced ? 0 : ui.shake * 0.16; if (ui.shot) { const o = ui.rel ? v.x : 0; cam.position.set(ui.shot.p[0] + o, ui.shot.p[1] + v.y * 0.6, ui.shot.p[2]); cam.lookAt(ui.shot.l[0] + o, ui.shot.l[1] + v.y * 0.6, ui.shot.l[2]); cam.fov = ui.shot.f || 50; } else { const camY = (ui.portrait ? 4.1 : 3.1) + v.y * 0.45 + (k === "ski" ? 0.7 : 0); cam.position.set(v.x * 0.86 + (ti ? -1.9 : 0) + sin(t * 61) * sh, camY + cos(t * 53) * sh, ui.portrait ? 7.6 : 6.1); V.set(v.x * 0.9 + (ti ? -1.9 : 0) + ui.lean * 0.7, (ui.portrait ? 1.0 : 1.35) + v.y * 0.35 + L.slope * 11, -11); cam.lookAt(V); cam.rotateZ(opt.reduced ? 0 : -ui.lean * 0.055); cam.fov = (ui.portrait ? 72 : 60) + (opt.reduced ? 0 : clamp(fast) * 11); }
  cam.updateProjectionMatrix(); far.position.set(v.x * 0.4, L.slope * 420 - 24, 0); auroraM.rotation.y = 0;  comp.render();
}
