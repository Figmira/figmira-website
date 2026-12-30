// The small moving things in front of the letters: dust, falling rocks, the car on the G, snow over the M.
// Positions are in the picture's own space: x from 0 to ASPECT, y from 0 (top) to -1 (bottom).
const TRACK = [[0.36882,0.49394],[0.36884,0.48369],[0.3683,0.47402],[0.36672,0.46454],[0.36406,0.45569],[0.36049,0.44769],[0.35605,0.44087],[0.35094,0.43535],[0.34527,0.43142],[0.33926,0.42907],[0.3333,0.4286],[0.32746,0.42854],[0.32161,0.42847],[0.31576,0.42841],[0.30963,0.42994],[0.30375,0.43311],[0.29833,0.43795],[0.29352,0.44419],[0.28951,0.45173],[0.28638,0.46026],[0.2843,0.46956],[0.28325,0.47929],[0.28322,0.48852],[0.28319,0.49775],[0.28316,0.50699],[0.28313,0.51623],[0.2831,0.52548],[0.28306,0.53472],[0.28303,0.54397],[0.283,0.55322],[0.28297,0.56248],[0.28294,0.57174],[0.28291,0.581],[0.28287,0.59026],[0.28284,0.59952],[0.28281,0.60879],[0.28326,0.6184],[0.28486,0.62796],[0.28754,0.63688],[0.29115,0.64492],[0.29565,0.65175],[0.30081,0.65725],[0.30653,0.66112],[0.31259,0.66338],[0.3186,0.66375],[0.32447,0.66371],[0.33033,0.66367],[0.33619,0.66363],[0.34233,0.66198],[0.34819,0.65869],[0.35358,0.65375],[0.35836,0.64742],[0.36233,0.63981],[0.36542,0.63124],[0.36747,0.62193],[0.36849,0.61221],[0.36854,0.60282],[0.3686,0.59343],[0.36832,0.58264],[0.36489,0.57103],[0.35843,0.56338],[0.35091,0.56136],[0.34507,0.56136],[0.33923,0.56136],[0.33338,0.56135],[0.33104,0.56135]];   // the middle of the road on the G, from start to finish
// the top edge of the mountain, left to right: snow lands here and never falls in front of the rock
const PEAKS = [0.4421,0.4236,0.4193,0.4007,0.3879,0.3836,0.395,0.405,0.4121,0.4186,0.4293,0.4457,0.4507,0.46,0.4707,0.4829,0.5057,0.5129,0.5179,0.5236,0.5107,0.4993,0.4864,0.4757,0.4664,0.46,0.45,0.4307,0.4179,0.4093,0.4,0.3964,0.385,0.3779,0.3729,0.3836,0.4,0.4214,0.435], PEAK0 = 0.408, PEAK1 = 0.56;
const UNIT = 0.03709;     // one eighth of a letter's height

export async function makeStage(THREE, load, { ASPECT, LANDS, ease, clamp }) {
  const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(0, 1, 0, -1, -5, 5), all = new THREE.Group(); scene.add(all);
  const rnd = (a, b) => a + Math.random() * (b - a), at = (x, y) => [x * ASPECT, -y];
  const place = 'gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);';

  // ---- soft round dots, used for dust and snow
  function dots(n, tint, soft) {
    const g = new THREE.BufferGeometry(), P = new THREE.BufferAttribute(new Float32Array(n * 3), 3), L = new THREE.BufferAttribute(new Float32Array(n * 2), 2); g.setAttribute('position', P); g.setAttribute('look', L);
    const m = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false,
      vertexShader: `attribute vec2 look; varying float a; void main(){ a = look.x; ${place} gl_PointSize = look.y; }`,
      fragmentShader: `varying float a; void main(){ float d = length(gl_PointCoord-.5)*2.; gl_FragColor = vec4(${tint}, a*${soft ? 'pow(max(0.,1.-d),1.6)' : 'smoothstep(1.,.35,d)'}); }` });
    const o = new THREE.Points(g, m); o.frustumCulled = false; all.add(o); return { P, L, list: Array.from({ length: n }, () => ({ life: 0 })) };
  }
  const put = (s, i, x, y, a, size) => { const p = at(x, y); s.P.setXYZ(i, p[0], p[1], 0); s.L.setXY(i, a, size); };
  const dust = dots(150, 'vec3(.36,.43,.57)', true), snow = dots(80, 'vec3(.86,.92,1.)', false);
  function puff(x, y, n, wide, power) {
    for (const b of dust.list) { if (n <= 0) return; if (b.life > 0) continue; n--; const s = rnd(-1, 1); Object.assign(b, { x: x + s * wide, y: y + rnd(-.006, .006), vx: s * power * rnd(.5, 1.3), vy: -rnd(.04, .3) * power, life: 1, die: rnd(.55, 1.1), size: rnd(.018, .05) }); }
  }
  snow.list.forEach(b => Object.assign(b, { x: rnd(PEAK0, PEAK1), y: rnd(.24, .46), v: rnd(.018, .04), w: rnd(.5, 1.6), p: rnd(0, 6.3), s: rnd(2, 5), a: rnd(.45, 1) }));

  // ---- rocks: real little 3D stones, lit by the sky and by the engine
  const fire = { value: 0 }, stone = new THREE.ShaderMaterial({ uniforms: { fire },
    vertexShader: `varying vec3 n; void main(){ n = normalize(mat3(modelMatrix)*normal); ${place} }`,
    fragmentShader: 'uniform float fire; varying vec3 n; void main(){ vec3 c = vec3(.085,.10,.14); c += vec3(.17,.215,.30)*max(dot(n,normalize(vec3(.5,.75,.45))),0.); c += vec3(.13,.06,.03)*fire*max(dot(n,normalize(vec3(1.,-.25,.3))),0.); gl_FragColor = vec4(c,1.); }' });
  const rocks = Array.from({ length: 17 }, (_, i) => {
    const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, seen = {};
    for (let k = 0; k < p.count; k++) { const key = [p.getX(k), p.getY(k), p.getZ(k)].map(v => v.toFixed(3)).join(), f = seen[key] ??= rnd(.68, 1.12); p.setXYZ(k, p.getX(k) * f * 1.15, p.getY(k) * f * .85, p.getZ(k) * f); }
    g.computeVertexNormals(); const o = new THREE.Mesh(g, stone), size = UNIT * (i < 5 ? rnd(.22, .34) : rnd(.06, .17)); o.scale.setScalar(size); o.visible = false; all.add(o);
    const low = i % 4 === 3, x = low ? rnd(.102, .146) : rnd(.060, .174);      // most break off the top, a few off the middle arm
    return { o, size, x, y: low ? .545 : .398, wait: i < 9 ? rnd(0, .22) : rnd(.25, 1.7), vx: rnd(-.022, .022) + (x - .112) * .14, vy: -rnd(.02, .14), floor: rnd(.696, .722), spin: [rnd(-9, 9), rnd(-6, 6), rnd(-9, 9)], hit: 0 };
  });
  rocks.forEach(r => { r.first = { x: r.x, y: r.y, vx: r.vx, vy: r.vy, spin: r.spin, hit: 0 }; });

  // ---- the car: headlights, body, tail lights and the streak it leaves
  const path = new THREE.CatmullRomCurve3(TRACK.map(p => new THREE.Vector3(...at(...p), 0)), false, 'centripetal'); path.arcLengthDivisions = 600; const total = path.getLength();
  const skin = await load.loadAsync('/opening/car.png'); skin.colorSpace = THREE.NoColorSpace; skin.generateMipmaps = true; skin.minFilter = THREE.LinearMipmapLinearFilter; skin.anisotropy = 4;
  const LEN = UNIT * 1.02, LANE = UNIT * .20, TIME = 3.5, from = .035, to = 1 - UNIT * .72 / total;
  const car = new THREE.Group(), plate = (w, h, m, x = 0) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.x = x; car.add(o); };
  const glowing = (body, on) => new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { on }, vertexShader: `varying vec2 q; void main(){ q = uv; ${place} }`, fragmentShader: `uniform float on; varying vec2 q; void main(){ ${body} }` });
  const beam = { value: 0 }, brake = { value: 0 };
  plate(LEN * 1.75, LEN * 1.05, glowing('float y = abs(q.y-.5)*2., s = q.x; float a = smoothstep(.12+.75*s,0.,abs(y-.26*(1.-s*.4)))*pow(1.-s,1.5)*smoothstep(0.,.04,s); gl_FragColor = vec4(vec3(1.,.93,.76)*a*on*.75,1.);', beam), LEN * 1.34);
  plate(LEN * 1.15, LEN * .575, new THREE.MeshBasicMaterial({ map: skin, transparent: true, depthTest: false, depthWrite: false }));
  plate(LEN * .62, LEN * .95, glowing('vec2 p = (q-.5)*2.; float a = 0.; for(int i=-1;i<2;i+=2){ vec2 d = (p-vec2(0.,float(i)*.30))*vec2(2.2,3.6); a += exp(-dot(d,d)*2.2); } a *= smoothstep(1.,.6,abs(p.x))*smoothstep(1.,.6,abs(p.y)); gl_FragColor = vec4(vec3(1.,.10,.05)*a*on,1.);', brake), -LEN * .47);
  const TAIL = 40, tail = new THREE.BufferGeometry(), tp = new THREE.BufferAttribute(new Float32Array(TAIL * 4 * 3), 3), ta = new THREE.BufferAttribute(new Float32Array(TAIL * 4), 1), idx = [];
  for (let line = 0; line < 2; line++) for (let i = 0; i < TAIL - 1; i++) { const a = line * TAIL * 2 + i * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  tail.setAttribute('position', tp); tail.setAttribute('fade', ta); tail.setIndex(idx);
  const streak = new THREE.Mesh(tail, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: `attribute float fade; varying float f; void main(){ f = fade; ${place} }`, fragmentShader: 'varying float f; void main(){ gl_FragColor = vec4(vec3(1.,.13,.05)*f,1.); }' }));
  streak.frustumCulled = false; all.add(streak); all.add(car);
  all.children.forEach((o, i) => { o.renderOrder = i; });
  // way: 1 drives to the end of the road, -1 drives back. After a stop the car first swings round, then goes.
  const trip = { way: 1, start: 0, spin: 0 }, SPIN = .55;
  const drive = s => { const k = ease(s / TIME); return trip.way > 0 ? from + (to - from) * k : to - (to - from) * k; };
  const spot = (k, side = 1) => { const p = path.getPointAt(clamp(k)), d = path.getTangentAt(clamp(k)), w = trip.way; return { x: p.x + d.y * LANE * side * w, y: p.y - d.x * LANE * side * w, dx: d.x * w, dy: d.y * w }; };
  function go(show) { if (show - trip.start < TIME + trip.spin + .2) return; trip.way *= -1; trip.spin = SPIN; trip.start = show; }

  let carSpot = [0, 0]; trip.start = LANDS[2] + .35;
  const landed = LANDS.map(() => false), MIDDLE = [.110, .220, .326, .483, .611, .722, .863], WIDTH = [.055, .024, .062, .075, .03, .058, .072];
  function update({ dt, show, clock, c, view, dpr, off, glow, still, dx, dy }) {
    camera.left = (c.x - view.sx / 2) * ASPECT; camera.right = (c.x + view.sx / 2) * ASPECT; camera.top = -(c.y - view.sy / 2); camera.bottom = -(c.y + view.sy / 2); camera.updateProjectionMatrix();
    all.position.set(dx * ASPECT, -dy, 0); const px = view.h * dpr / view.sy; fire.value = Math.min(1.3, glow);
    if (!still) LANDS.forEach((t, i) => { if (!landed[i] && show >= t) { landed[i] = true; puff(MIDDLE[i], .694, i === 4 ? 6 : 15, WIDTH[i], .10); } });

    rocks.forEach((r, i) => {                          // shaken loose when the F lands
      if (still) { r.o.visible = i % 2 === 0; r.y = r.floor; } else if (show < LANDS[0] + r.wait) return; else r.o.visible = true;
      if (!still && r.hit < 5) {
        r.vy += 1.15 * dt; r.x += r.vx * dt; r.y += r.vy * dt; r.o.rotation.x += r.spin[0] * dt; r.o.rotation.y += r.spin[1] * dt; r.o.rotation.z += r.spin[2] * dt;
        const edge = r.floor - r.size * .6;
        if (r.y > edge && r.vy > 0) { r.y = edge; if (!r.hit) puff(r.x, r.floor, i < 4 ? 3 : 1, .006, .05); r.hit++; r.vy *= -rnd(.18, .36); r.vx = r.vx * .6 + rnd(-.02, .02); r.spin = r.spin.map(v => v * .5); if (Math.abs(r.vy) < .03) r.hit = 9; }
      }
      const p = at(r.x, r.y); r.o.position.set(p[0], p[1], 0);
    });
    dust.list.forEach((b, i) => {
      const on = b.life > 0; if (on) { b.life -= dt * b.die; b.vx *= 1 - dt * 2.2; b.vy *= 1 - dt * 1.8; b.x += b.vx * dt; b.y += b.vy * dt; b.size += dt * .035; }
      put(dust, i, on ? b.x : -9, b.y || 0, on ? .20 * ease(b.life * 1.3) * ease((1 - b.life) * 9) : 0, on ? b.size * px * 2 : 0);
    });
    const cold = still ? 0 : ease((show - LANDS[3] - .2) / 1.8);      // light snow that falls from the sky onto the snowy top of the mountain
    const top = view.snowTop || .235;
    snow.list.forEach((b, i) => {
      b.y += b.v * dt; const x = clamp(b.x + Math.sin(clock * b.w + b.p) * .005 + Math.sin(clock * .35) * .003, PEAK0, PEAK1);
      const k = (x - PEAK0) / (PEAK1 - PEAK0) * (PEAKS.length - 1), n = Math.min(Math.floor(k), PEAKS.length - 2), land = PEAKS[n] + (PEAKS[n + 1] - PEAKS[n]) * (k - n);
      if (b.y > land) { b.y = rnd(top, top + .03); b.x = rnd(PEAK0, PEAK1); }
      put(snow, i, x, b.y, cold * b.a * ease((x - PEAK0) / .008) * ease((PEAK1 - x) / .008) * ease((b.y - top) / .035) * ease((land - .002 - b.y) / .007), Math.max(1.6 * dpr, b.s * px / 900));
    });
    // the car waits at the start line, drives the whole G and parks at the end
    const s = still && !trip.spin ? 99 : show - trip.start - trip.spin, k = drive(Math.max(0, s)), v = s > TIME || s < 0 ? 0 : Math.abs(drive(s + .03) - drive(s - .03)) / .06, turn = trip.spin ? ease((s + trip.spin) / trip.spin) : 1, h = spot(k, turn * 2 - 1), lift = off[2];
    car.position.set(h.x, h.y + lift, 0); car.rotation.z = Math.atan2(h.dy, h.dx) + (1 - turn) * Math.PI; carSpot = [h.x / ASPECT - dx, -(h.y + lift) - dy]; beam.value = s < -.2 ? 0 : 1; brake.value = s > TIME * .62 && s < TIME + .5 ? 1.5 : .5;
    for (let i = 0; i < TAIL; i++) {
      const b = spot(clamp(k - trip.way * i / TAIL * Math.min(.26, v * .55), from * .7, 1)), f = clamp(v * 3) * Math.pow(1 - i / (TAIL - 1), 1.7) * .62;
      for (let line = 0; line < 2; line++) for (let e = 0; e < 2; e++) { const j = line * TAIL * 2 + i * 2 + e, o = (line ? .145 : -.145) * LEN + (e ? .028 : -.028) * LEN, bx = -LEN * .44; tp.setXYZ(j, b.x - b.dy * o + b.dx * bx, b.y + b.dx * o + b.dy * bx + lift, 0); ta.setX(j, f); }
    }
    for (const a of [dust.P, dust.L, snow.P, snow.L, tp, ta]) a.needsUpdate = true;
  }
  function reset() { landed.fill(false); Object.assign(trip, { way: 1, spin: 0, start: LANDS[2] + .35 }); rocks.forEach(r => { Object.assign(r, r.first); r.o.visible = false; }); dust.list.forEach(b => { b.life = 0; }); }
  return { scene, camera, update, reset, drive: go, carAt: () => carSpot };
}
