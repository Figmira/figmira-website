// Figmira opening screen.
// The picture is made in Blender as separate layers of light (moon, engine, windows, glow).
// Three.js adds them back together live, so each light can be switched on, flicker and spread.
import { makeStage } from './stage.js?v=4';
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';

const $ = id => document.getElementById(id);
const stage = $('stage'), canvas = $('view'), ship = $('ship'), still = $('still');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const ASPECT = 1.6;                                   // shape of the picture
const SHIP = { x: .6105, top: .368, bottom: .70, w: .068, flame: .672 };   // where the ship stands in it (0 to 1)
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };

let awake = false, since = -99, clock = 0, kick = -99;            // the ship's state
let view = { w: 1, h: 1, sx: 1, sy: 1, narrow: false };


// ---------- the opening: each letter drops in, then does its own small thing ----------
let calmNow = calm.matches; const FALL = .62, DROP = [0, 1, 2, 3, 4, 5, 6].map(i => .12 + i * .16), LANDS = DROP.map(d => d + FALL);
const off = new Float32Array(7), speed = new Float32Array(7), land = new Float32Array(7);   // how high each letter still is, how fast, and whether it has landed
let show = calmNow ? 99 : -1.2, seen = false;                         // seconds since the opening began
function drop() {
  const high = Math.max(.75, .74 - (centre().y - view.sy / 2)); let jolt = 0;
  for (let i = 0; i < 7; i++) {
    const p = (show - DROP[i]) / FALL, a = show - LANDS[i], ship = i === 4, h = ship ? .006 : .009, d = ship ? .26 : .2;
    if (p < 1) { const k = Math.max(0, p); off[i] = Math.max(1e-4, (1 - k * k) * high); speed[i] = p > 0 ? 2 * k * high / FALL : 0; land[i] = 0; }
    else { off[i] = a < d ? Math.max(1e-4, h * 4 * (a / d) * (1 - a / d)) : 0; speed[i] = 0; land[i] = clamp(a / .1); jolt += (ship ? .3 : 1) * Math.exp(-a * 11); }
  }
  return calmNow ? 0 : jolt * .0024;
}
function start() { awake = true; since = clock - .45; }          // plays by itself as soon as the page is ready
let onScreen = true;                                             // nothing is drawn while you read further down the page
// the show waits until the page is really on screen, so nobody misses it
new IntersectionObserver(l => { if (l.some(e => e.isIntersecting && e.intersectionRatio > .4)) seen = true; onScreen = l[l.length - 1].isIntersecting; }, { threshold: [0, .5, 1] }).observe(stage);
for (const k of ['pointermove', 'pointerdown', 'keydown']) addEventListener(k, () => { seen = true; }, { once: true });
function replay() { calmNow = false; show = -.35; awake = false; since = kick = -99; bits.forEach(b => { b.life = 0; }); stageSet?.reset(); layout(); }
function roar() { if (!awake) start(); else kick = clock; }   // tapping the ship is optional: a burst of power

// ---------- fitting the picture to the screen ----------
function layout() {
  const w = stage.clientWidth, h = stage.clientHeight, a = w / h; view.w = w; view.h = h;
  // the whole name is always on screen: wide screens crop only sky and water, tall ones show more of both
  view.narrow = a < 1.15; view.wide = a < ASPECT ? 1 : 0;
  view.sx = clamp(a / ASPECT, .94, 1); view.sy = view.sx * ASPECT / a;
}
// the headline sits in the sky between the menu and the letters; on very short screens it moves to the bottom
const line = $('line'), WORDS = 3.5;
function placeLine() {
  const menu = document.querySelector('header').getBoundingClientRect().bottom, room = toScreen(0, .365)[1] - menu, low = room < 92;
  line.classList.toggle('low', low); line.style.setProperty('--mid', menu + room * (view.narrow ? .54 : .47) + 'px');
  line.style.setProperty('--size', (low ? clamp(view.h * .06, 20, 30) : Math.min(room * (view.narrow ? .26 : .37), view.w * (view.narrow ? .105 : .05), 104)) + 'px');
  // snow starts just below the words, so no flake ever crosses them
  view.snowTop = low ? .235 : clamp((line.getBoundingClientRect().bottom - stage.getBoundingClientRect().top) / view.h * view.sy - view.sy / 2 + centre().y + .008, .235, .36);
}
const centre = () => ({ x: clamp(.4845, view.sx / 2, 1 - view.sx / 2), y: view.sy < 1 ? clamp(.55, view.sy / 2, 1 - view.sy / 2) : .5 + .06 * clamp((view.sy - 1) * 4) });
const toScreen = (x, y) => { const c = centre(); return [((x - c.x) / view.sx + .5) * view.w, ((y - c.y) / view.sy + .5) * view.h]; };
const toPicture = (px, py) => { const c = centre(); return [(px / view.w - .5) * view.sx + c.x, (py / view.h - .5) * view.sy + c.y]; };
function placeButton() {
  const [x, y] = toScreen(SHIP.x, SHIP.top), [, y2] = toScreen(SHIP.x, SHIP.bottom), w = Math.max(56, SHIP.w / view.sx * view.w);
  ship.style.cssText = `width:${w}px;height:${y2 - y}px;transform:translate(${x - w / 2}px,${y}px)`;
}

// ---------- finger and mouse ----------
let from = null, moved = 0;                           // a swipe is not a tap
stage.addEventListener('pointerdown', e => { from = e.clientX; moved = 0; });
addEventListener('pointermove', e => { if (from !== null) moved = Math.max(moved, Math.abs(e.clientX - from)); });
const lift = () => { from = null; };
addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
$('again').addEventListener('click', replay);
$('car').addEventListener('click', e => { if (e.detail === 0 || moved < 12) stageSet?.drive(show); });
ship.addEventListener('click', e => { if (e.detail === 0 || moved < 12) roar(); });   // a drag is not a tap; keys always count
addEventListener('resize', () => { if (stage.clientWidth === view.w && stage.clientHeight === view.h) return; layout(); size(); placeButton(); placeLine(); });

// ---------- the scene ----------
const vertex = `varying vec2 q; void main(){ q = vec2(uv.x, 1.-uv.y); gl_Position = vec4(position.xy, 0., 1.); }`;
const fragment = `
precision highp float; varying vec2 q;
uniform float soft;                                  // small screens read a smaller copy of each picture, so fine detail stays clean
#define T(s,u) textureLod(s,u,soft)
uniform sampler2D tSleep,tEngine,tWindow,tEmber,tBack,tMask,tBare,tBloom,tDepth,tLut,tNoise;
uniform vec2 scale,mid,lean,shake,ship; uniform float t,engine,spread,red,glass,smoke,shape,shimmer,breath,vine,city,flare,wide; uniform float off[7],speed[7],land[7];
vec3 lay(sampler2D s, vec2 u, float m){ vec3 c = T(s,u).rgb; return c*c*c*m; }
float n(vec2 p){ return T(tNoise,p).r; }
float cloud(vec2 p){ return n(p)*.5+n(p*2.1+.31)*.3+n(p*4.3+.77)*.2; }
vec3 film(vec3 c){                                   // the same colour treatment Blender used, read from a table
  vec3 v = clamp((log2(max(c,vec3(1e-6)))+12.)/17.,0.,1.)*31.; float b = floor(v.b), f = v.b-b;
  vec2 a = vec2((v.r+.5)/32.,(v.g+.5)/1024.);
  return mix(T(tLut,a+vec2(0.,b/32.)).rgb, T(tLut,a+vec2(0.,min(b+1.,31.)/32.)).rgb, f);
}
// ---- letters can be lifted out of the picture: tBack is the empty place, tMask cuts each letter out, tBare is the R before its vines
const vec4 RB = vec4(.64,.29,.83,.90);
float grown(vec2 s){ float g = T(tMask,s).b; return smoothstep(g,g+.05,vine*1.06); }
vec2 bareAt(vec2 s){ return clamp((s-RB.xy)/(RB.zw-RB.xy),.004,.996)*vec2(.5,1.); }
float inR(vec2 s){ vec2 a = smoothstep(RB.xy,RB.xy+.015,s)*(1.-smoothstep(RB.zw-.015,RB.zw,s)); return a.x*a.y; }
vec3 nightAt(vec2 s){ vec3 c = lay(tSleep,s,2.); float k = inR(s); if(vine<1. && k>0.) c = mix(c,mix(lay(tBare,bareAt(s),2.),c,grown(s)),k); return c; }
vec3 fireAt(vec2 s){ vec3 c = lay(tEngine,s,16.); float k = inR(s); if(vine<1. && k>0.) c = mix(c,mix(lay(tBare,bareAt(s)+vec2(.5,0.),16.),c,grown(s)),k); return c; }
vec3 ownAt(vec2 s){                                  // light the letters make themselves: tower windows and lava
  vec3 c = lay(tEmber,s,8.);
  if(s.x>.5) return c*flare*breath*(.72+.56*n(vec2(s.x*1.6+t*.02,s.y*1.1-t*.035)));
  if(s.x<.188){                                      // the signs on the temple wake one by one from the floor up, then breathe slowly
    float on = clamp((.665-s.y)/.265,0.,1.)*1.7+step(.100,s.x)*(s.x-.100)*9., a = city-.55-on;
    return c*1.8*(s.y>.700 ? smoothstep(.4,2.6,city) : smoothstep(0.,.12,a)*(1.+1.6*exp(-max(a,0.)*4.)))*(.88+.12*sin(t*1.1+s.y*14.));
  }
  if(city>4.) return c;
  float f = (.6675-s.y)/.2430*19., col = floor((s.x-.2015)/.0367*5.), on = f<0. ? 0. : f>19. ? 2.45 : floor(f)*.115+fract(sin(floor(f)*12.99+col*78.2)*43758.5)*.13;
  float a = city-on, lit = step(0.,a)*(1.+1.4*exp(-max(a,0.)*7.))*(a>.05&&a<.10 ? .15 : 1.);
  return c*(s.y>.700 ? smoothstep(0.,2.3,city) : lit);
}
void main(){
  vec2 u = (q-.5)*scale+mid+shake, raw = u; u.y = u.y>1. ? 1.-.20*(1.-exp(-(u.y-1.)*5.)) : max(u.y,.002);   // past the picture: keep only sky above and water below
  float over = max(max(-raw.y,raw.y-1.),0.);             // tall screens see past the picture: stretch the edges and fade
  float near = T(tDepth,u).r; u += lean*(near-.25);
  float ground = smoothstep(.700,.745,u.y);
  vec2 w = vec2(u.x*1.1, u.y*4.);
  float r1 = n(w*vec2(1.,1.)+vec2(t*.010,-t*.022))-.5, r2 = n(w*2.7+vec2(-t*.018,-t*.041)+.4)-.5;
  vec2 wave = vec2(r1*.016+r2*.007, r2*.006)*ground*(.4+.6*smoothstep(.72,1.,u.y))*shimmer;
  vec3 night = nightAt(u+wave*.35), own = ownAt(u+wave); float here = 1.;
#ifdef OPENING
  {
    float sw = .015+.05*smoothstep(.70,.80,u.y), L = land[0], edge[6] = float[6](.187,.252,.398,.571,.655,.788); for(int j=0;j<6;j++) L = mix(L,land[j+1],smoothstep(edge[j]-sw,edge[j]+sw,u.x));
    int e = u.x<.22 ? 0 : u.x<.48 ? 2 : u.x<.72 ? 4 : 6, o = u.x<.33 ? 1 : u.x<.61 ? 3 : 5;
    vec2 rest = T(tMask,u).rg; float up = max(rest.r*step(1e-5,off[e]),rest.g*step(1e-5,off[o]));
    here = L*(1.-up); night = mix(lay(tBack,u+wave*.35,2.),night,here); own *= here;
    vec3 an = vec3(0.), ao = vec3(0.); float cover = 0.;    // the falling letters, blurred along their path
    for(int j=0;j<5;j++){
      float k = ((float(j)+fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453))/5.-.5)*.010; vec2 a = vec2(u.x,raw.y+off[e]+speed[e]*k), b = vec2(u.x,raw.y+off[o]+speed[o]*k);
      float ma = off[e]>0. && a.y<.74 && a.y>0. ? T(tMask,a).r : 0., mb = off[o]>0. && b.y<.74 && b.y>0. ? T(tMask,b).g : 0.;
      mb *= 1.-ma; vec2 at = ma>mb ? a : b; an += nightAt(at)*(ma+mb); ao += ownAt(at)*(ma+mb); cover += ma+mb;
    }
    cover /= 5.; night = night*(1.-cover)+an/5.*1.25; own = own*(1.-cover)+ao/5.;
  }
#endif
  night *= 1.+.22*(1.-min(engine,1.));
  float mist = cloud(vec2(raw.x*.42-t*.0045, raw.y*.85+t*.0012));
  night *= 1.+(mist-.5)*.62*shimmer*(1.-smoothstep(.70,.80,raw.y));
  // engine: the flame wobbles, the light spreads outward along the floor
  vec2 fl = u-ship; float jet = smoothstep(.026,.008,abs(fl.x))*smoothstep(-.045,-.01,fl.y)*smoothstep(.05,.02,fl.y);
  vec2 lick = vec2((n(vec2(u.x*3.,u.y*2.-t*.9))-.5)*.010,0.)*jet*shimmer;
  float d = length(vec2(fl.x*shape, fl.y*(fl.y>0.?.9:1.15)));
  float reach = smoothstep(spread,spread-.42,d);
  vec3 fire = fireAt(u+wave+lick)*here*engine*reach*(1.+ground*shimmer*(r1*.7+r2*.8));
  vec3 g = lay(tWindow,u+wave,8.); float isRed = smoothstep(1.6,3.,g.r/max(g.b,1e-4));
  vec3 lights = g*mix(glass,red,isRed)*2.*here;
  // smoke rolling out from under the ship, lit by the flame
  float roll = max(smoke,.0), sx = abs(fl.x)*shape;
  float puff = mix(cloud(vec2(raw.x*1.5+t*.035, raw.y*2.6+t*.018)), cloud(vec2(raw.x*1.5-t*.035+.5, raw.y*2.6+t*.018+.2)), smoothstep(-.05,.05,fl.x));
  float band = smoothstep(-.02-.13*roll,.012,fl.y+(puff-.5)*.07)*smoothstep(.075,.015,fl.y);
  float fog = band*smoothstep(.10+.62*roll,.0,sx)*smoothstep(.38,.74,puff)*roll;
  vec3 steam = vec3(1.,.42,.15)*fog*engine*(.10+1.15*exp(-sx*9.));
  fire *= 1.-.35*fog*smoothstep(.0,.05,sx);
  vec3 c = film(night+own+fire+lights+steam);
  vec3 bl = T(tBloom,u).rgb; bl *= bl*engine*reach; c = 1.-(1.-c)*(1.-clamp(bl,0.,1.));
  vec2 v = (vec2(raw.x,clamp(raw.y,0.,1.))-vec2(.5,.52))*vec2(1.05,1.12); c *= 1.-clamp(dot(v,v)*.85-.08,0.,.5);
  c *= exp(-over*mix(1.5,raw.y>1. ? 2.2 : .7,wide));
  c = mix(c,c*c*(3.-2.*c),.10);
  c += (fract(sin(dot(gl_FragCoord.xy+fract(t)*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*.014;
  gl_FragColor = vec4(c,1.);
}`;

let quad, opening, stageSet, renderer, scene, cam, mat, sparks, dpr = Math.min(devicePixelRatio || 1, innerWidth < innerHeight ? 2.5 : 2);
const SOFTEST = Math.min(dpr, 1.5);                             // never blurrier than this, even on slow phones
const SPARKS = 150, bits = Array.from({ length: SPARKS }, () => ({ life: 0 }));

function noiseTexture() {                             // soft, tiling noise for mist, water and smoke
  const N = 256, out = new Uint8Array(N * N * 4), rnd = (() => { let s = 7; return () => (s = s * 16807 % 2147483647) / 2147483647; })(), sum = new Float32Array(N * N);
  for (const [cells, amp] of [[8, .55], [16, .28], [32, .12], [64, .05]]) {
    const g = Array.from({ length: cells * cells }, rnd), k = cells / N;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const X = x * k, Y = y * k, i = X | 0, j = Y | 0, a = ease(X - i), b = ease(Y - j), i2 = (i + 1) % cells, j2 = (j + 1) % cells;
      sum[y * N + x] += amp * ((g[j * cells + i] * (1 - a) + g[j * cells + i2] * a) * (1 - b) + (g[j2 * cells + i] * (1 - a) + g[j2 * cells + i2] * a) * b);
    }
  }
  sum.forEach((v, i) => { const c = clamp((v - .5) * 1.7 + .5) * 255; out[i * 4] = out[i * 4 + 1] = out[i * 4 + 2] = c; out[i * 4 + 3] = 255; });
  const x = new THREE.DataTexture(out, N, N); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.minFilter = THREE.LinearMipmapLinearFilter; x.magFilter = THREE.LinearFilter; x.generateMipmaps = true; x.needsUpdate = true; return x;
}
async function build() {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;   // the shader already returns finished colours
  const load = new THREE.TextureLoader(), get = async (f, exact) => {
    const x = await load.loadAsync('/opening/' + f); x.colorSpace = THREE.NoColorSpace; x.flipY = false; x.magFilter = THREE.LinearFilter; x.generateMipmaps = x.image.width > 2000; x.minFilter = x.generateMipmaps ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
    x.wrapT = exact ? THREE.ClampToEdgeWrapping : THREE.MirroredRepeatWrapping; return x; };
  const [s, e, w, m, k, cut, bare, b, d, lut] = await Promise.all([get('sleep.webp'), get('engine.webp'), get('window.webp'), get('ember.webp'), get('empty.webp'), get('cut.png'), get('bare.webp', true), get('bloom.webp'), get('depth.webp'), get('lut.png', true)]);
  const v2 = () => ({ value: new THREE.Vector2() }), f = (value = 0) => ({ value });
  const uniforms = {
    tSleep: f(s), tEngine: f(e), tWindow: f(w), tEmber: f(m), tBack: f(k), tMask: f(cut), tBare: f(bare), tBloom: f(b), tDepth: f(d), tLut: f(lut), tNoise: f(noiseTexture()),
    scale: v2(), mid: v2(), lean: v2(), shake: v2(),  ship: { value: new THREE.Vector2(SHIP.x, SHIP.flame) },
    t: f(), engine: f(), spread: f(), red: f(), glass: f(), breath: f(1), vine: f(), city: f(), flare: f(1), wide: f(), soft: f(), off: { value: off }, speed: { value: speed }, land: { value: land }, smoke: f(), shape: f(ASPECT), shimmer: f(1) };
  const paint = defines => new THREE.ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment, depthTest: false, depthWrite: false, uniforms, defines });
  mat = paint({}); opening = paint({ OPENING: 1 });     // one for the settled scene, one that can also show letters in mid-air
  scene = new THREE.Scene(); cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); quad.frustumCulled = false; scene.add(quad);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3)); geo.setAttribute('heat', new THREE.BufferAttribute(new Float32Array(SPARKS * 2), 2));
  sparks = new THREE.Points(geo, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec2 heat; varying float h; void main(){ h = heat.x; gl_Position = vec4(position.xy,0.,1.); gl_PointSize = heat.y; }`,
    fragmentShader: `varying float h; void main(){ float d = length(gl_PointCoord-.5)*2.; float a = exp(-d*d*5.)*h; gl_FragColor = vec4(mix(vec3(1.,.28,.06),vec3(1.,.80,.52),h)*a, a); }` }));
  sparks.frustumCulled = false; scene.add(sparks);
  stageSet = await makeStage(THREE, load, { ASPECT, SHIP, LANDS, ease, clamp });
  layout(); size(); placeButton();
  await renderer.compileAsync(scene, cam); quad.material = opening; await renderer.compileAsync(scene, cam); await renderer.compileAsync(stageSet.scene, stageSet.camera);   // get everything ready before the show begins
  Object.values(uniforms).forEach(u => { if (u.value?.isTexture) renderer.initTexture(u.value); });
}
function size() { if (!renderer) return; renderer.setPixelRatio(dpr); renderer.setSize(view.w, view.h, false); }

// how strong each light is, from the time since the last tap
function mood() {
  const a = clock - since, u = mat.uniforms, quiet = calmNow; let e, sp, r, g, sm, sh = 0;
  if (awake) {
    if (quiet) { e = ease(a / 1.2); sp = 2.2; r = g = e; sm = e * .6; }
    else {
      const blink = a < .95 ? (a % .32 < .19 ? 1.6 : .1) : 1, L = a - 1.75;                       // L: time since the engine caught
      r = blink; g = a < .5 ? 0 : a < .95 ? (Math.sin(a * 71) > -.2 ? .9 : .15) : 1;
      const cough = [1.02, 1.30, 1.52].reduce((m, c, i) => Math.max(m, a > c ? Math.exp(-(a - c) * 15) * (.22 + i * .12) : 0), 0);
      const flick = 1 + .055 * Math.sin(clock * 23) + .04 * Math.sin(clock * 37.7 + 1) + .035 * Math.sin(clock * 11.3);
      e = L < 0 ? cough : Math.max(cough, (1 - Math.exp(-L * 9)) * (1 + .75 * Math.exp(-L * 2.1)) * flick);
      sp = L < 0 ? .42 : .42 + 1.9 * (1 - Math.exp(-L * 1.35));
      sm = L < 0 ? ease((a - 1) / .75) * .22 : .22 + .78 * (1 - Math.exp(-L * 1.5)) - .22 * ease((L - 2) / 4);
      sh = a < .95 ? 0 : L < 0 ? ease((a - .95) / .8) * .0011 : .0034 * Math.exp(-L * 2.4) + .00012;
      const q = clock - kick, boost = q < 4 ? Math.exp(-q * 1.7) * (1 - Math.exp(-q * 22)) : 0;
      e *= 1 + 1.0 * boost; sm = Math.min(1.15, sm + .45 * boost); sh += .0030 * boost;
    }
  } else { e = g = r = sm = 0; sp = .42; }
  u.engine.value = e; u.spread.value = sp; u.red.value = r; u.glass.value = g; u.smoke.value = sm; u.shimmer.value = quiet ? 0 : 1;
  u.shake.value.set((Math.sin(clock * 83) + Math.sin(clock * 131)) * sh * .5, (Math.sin(clock * 97 + 2) + Math.sin(clock * 151)) * sh * .5);
  return e;
}
function embers(dt, e) {
  const pos = sparks.geometry.attributes.position, heat = sparks.geometry.attributes.heat, a = clock - since; let make = 0;
  if (!calmNow && awake && a > 1.75) make = a < 2.5 || clock - kick < .5 ? 4 : Math.random() < dt * 9 ? 1 : 0;
  const c = centre(), px = view.h * dpr / view.sy / 1000;
  bits.forEach((b, i) => {
    if (b.life <= 0 && make > 0) { make--; const s = Math.random() < .5 ? -1 : 1, big = a < 2.5 || clock - kick < .5 ? 1 : .45; Object.assign(b, { x: SHIP.x + s * Math.random() * .012, y: .688 - Math.random() * .01, vx: s * (.03 + Math.random() ** 2 * .30) * big, vy: -(.03 + Math.random() * .20) * big, life: 1, die: .5 + Math.random() * .7, s: 2.2 + Math.random() * 3.6 }); }
    if (b.life > 0) { b.life -= dt * b.die; b.vx *= 1 - dt * 1.5; b.vy += dt * (.10 - .05 * b.life); b.x += (b.vx + Math.sin(clock * 5 + i) * .006) * dt; b.y += b.vy * dt; if (b.y > .705) { b.y = .705; b.vy *= -.35; } }
    const on = b.life > 0; pos.setXYZ(i, on ? (b.x - c.x) / view.sx * 2 : 9, on ? -(b.y - c.y) / view.sy * 2 : 9, 0); heat.setXY(i, on ? ease(b.life * 1.6) : 0, on ? Math.max(2, b.s * 2.6 * px) : 0);
  });
  pos.needsUpdate = heat.needsUpdate = true;
}
let slow = 0, last = 0;
function frame(dt) {
  clock += dt; if (seen || show > -1.1) show += dt;
  const jolt = drop(); if (!awake && show > LANDS[4] + .3) start();
  if (line.classList.contains('lit') !== show > WORDS) line.classList.toggle('lit');       // the words come once every letter has landed and the rocket has fired
  const u = mat.uniforms;
  quad.material = show < LANDS[6] + .5 ? opening : mat; u.wide.value = view.wide; u.soft.value = view.wide ? Math.max(0, Math.log2(2240 * view.sx / (view.w * dpr)) - .4) : 0;
  u.city.value = show - LANDS[1] - .25; u.vine.value = clamp((show - LANDS[5] - .2) / 3.5) ** .85; u.flare.value = 1 + .9 * Math.exp(-Math.max(0, show - LANDS[6]) * 1.6);
  const c = centre(); u.t.value = clock; u.breath.value = calm.matches ? .85 : .85 + .17 * Math.sin(clock * .9) + .07 * Math.sin(clock * 2.3); u.scale.value.set(view.sx, view.sy); u.mid.value.set(c.x, c.y); 
  const glow = mood(); u.shake.value.x += Math.sin(clock * 71) * jolt * .4; u.shake.value.y += Math.sin(clock * 88 + 1) * jolt;
  embers(dt, glow);
  renderer.autoClear = true; renderer.render(scene, cam);
  stageSet.update({ dt, show, clock, c, view, dpr, off, glow, still: calmNow, dx: -u.lean.value.x * .63 - u.shake.value.x, dy: -u.shake.value.y });
  renderer.autoClear = false; renderer.render(stageSet.scene, stageSet.camera);
  const [cx, cy] = toScreen(...stageSet.carAt()), cw = Math.max(48, .062 / view.sx * view.w); $('car').style.cssText = `width:${cw}px;height:${cw}px;transform:translate(${cx - cw / 2}px,${cy - cw / 2}px)`;
}
function loop(now) {
  requestAnimationFrame(loop); const dt = (now - last) / 1000; last = now; if (document.hidden || !onScreen) return;
  frame(Math.min(dt, .2));                                      // keep to real time, so slow devices see fewer frames, not a longer show
  if (dt < .5) slow += dt > .038 ? 1 : -1.5;                  // phones often hold pages to 30 pictures a second to save battery; that is not slow
  slow = Math.max(0, slow); if (slow > 45 && dpr > SOFTEST) { dpr = Math.max(SOFTEST, dpr * .8); slow = 0; size(); }   // keep it smooth on slower phones
}
layout(); placeButton(); placeLine();
build().then(() => { frame(.016); canvas.classList.add('on'); if (window.__manual) window.__fig = { frame, roar, replay,  renderer, view }; else requestAnimationFrame(t => { last = t; loop(t); }); })
  .catch(e => { console.warn('Showing the still picture instead:', e); canvas.remove(); still.classList.add('lit'); line.classList.add('lit'); for (const b of ['again', 'ship', 'car']) $(b).hidden = true; });
