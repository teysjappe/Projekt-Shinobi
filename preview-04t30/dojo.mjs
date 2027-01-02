import * as T from 'three';
import { GLTFLoader } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/loaders/GLTFLoader.js';
import { loadCharacter } from './character-engine.js';
import { rig, simulate, brain } from './combat-rig.mjs';
import { phase, advanceClock, moves } from './combat.mjs';
import { connectedPad, stick } from './controller.mjs';
const $ = (s) => document.querySelector(s),
  scene = new T.Scene(),
  camera = new T.PerspectiveCamera(42, 1, 0.05, 90);
const renderer = new T.WebGLRenderer({ antialias: true });
document.body.append(renderer.domElement);
function resize() {
  renderer.setPixelRatio(Math.min(1.5, devicePixelRatio));
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
resize();
addEventListener('resize', resize);
scene.background = new T.Color(0xeeb895);
scene.fog = new T.FogExp2(0xd89e80, 0.049);
scene.add(new T.HemisphereLight(0xffefd7, 0x776b88, 1.9));
const sun = new T.DirectionalLight(0xffdfaf, 2.4);
sun.position.set(-5, 7, 3);
scene.add(sun);
function shape(g, color, x, y, z, flat = false) {
  const o = new T.Mesh(g, flat ? new T.MeshBasicMaterial({ color }) : new T.MeshStandardMaterial({ color }));
  o.position.set(x, y, z);
  scene.add(o);
  return o;
}
const block = (w, h, d, ...args) => shape(new T.BoxGeometry(w, h, d), ...args);
const ring = (r, w, y, color) => {
  const o = shape(new T.RingGeometry(r - w, r, 96), color, 0, y, 0, true);
  o.rotation.x = -Math.PI / 2;
  return o;
};
shape(new T.CylinderGeometry(8, 8.2, 0.3, 80), 0x866857, 0, -0.15, 0);
for (let i = 0; i < 30; i++)
  block(
    2 * Math.sqrt(64 - ((i - 14.5) * 0.51) ** 2),
    0.04,
    0.505,
    i % 3 === 0 ? 0xa48064 : 0x9e795e,
    0,
    -0.016,
    (i - 14.5) * 0.51,
  );
for (const r of [1.32, 4.55, 4.68]) ring(r, 0.025, 0.009, 0xeed4a4);
for (let i = -5; i <= 5; i++) block(0.85, 1.65, 0.18, i % 2 ? 0x553832 : 0x684239, i * 0.88, 0.825, -5.64);
const lockRing = ring(0.39, 0.036, 0.018, 0xffd791);
shape(new T.SphereGeometry(3, 40, 24), 0xffedb5, -6, 5, -27, true).material.fog = false;
for (let i = 0; i < 35; i++) {
  const a = i * 2.4,
    d = 14 + (i % 9);
  shape(new T.ConeGeometry(5 + (i % 4), 8 + (i % 7), 7), 0x485864, Math.sin(a) * d, -2, Math.cos(a) * d);
}
for (const x of [-5, 5]) {
  block(0.34, 5, 0.34, 0x8e3023, x, 2.5, -5.7);
  block(0.52, 0.72, 0.52, 0x283237, x, 0.35, -5.7);
}
block(12, 0.28, 0.45, 0x862f20, 0, 4.25, -5.7);
block(13, 0.3, 0.64, 0x232e33, 0, 4.92, -5.7);
for (let i = 0; i < 24; i++) {
  const a = (i * Math.PI) / 12,
    x = Math.sin(a) * 7,
    z = Math.cos(a) * 7;
  if (z > 3) continue;
  block(0.18, 1.22, 0.18, 0x552f25, x, 0.61, z);
  const rail = block(1.88, 0.12, 0.13, 0x843829, x, 0.92, z);
  rail.rotation.y = a;
  if (i % 2 === 0) {
    shape(new T.CylinderGeometry(0.16, 0.18, 0.4, 8), 0xffcb76, x, 1.3, z, true);
    block(0.43, 0.08, 0.43, 0x293034, x, 1.53, z);
  }
}
const loader = new GLTFLoader();
const actors = await Promise.all([0, 1, 2].map(() => loadCharacter(T, loader, './human-base-rigged.glb')));
const colors = [0x206d77, 0xab4435, 0x8a6030];
const shadows = [],
  debug = [],
  rest = [],
  origins = actors.map((c) => c.model.position.clone());
for (const [id, c] of actors.entries()) {
  rest.push(
    c.info.bones.map((n) => [c.model.getObjectByName(n), c.model.getObjectByName(n).quaternion.clone()]),
  );
  // Colour the uniform in the bind pose, leaving hands, feet and face visible.
  for (const mesh of c.info.meshes) {
    const pos = mesh.geometry.attributes.position,
      arr = [],
      v = new T.Vector3(),
      skin = new T.Color(0xc89372);
    for (let i = 0; i < pos.count; i++) {
      mesh.getVertexPosition(i, v);
      mesh.localToWorld(v);
      c.root.worldToLocal(v);
      const sleeve = Math.abs(v.x) > 0.26;
      const tint =
        v.y > 1.46 || v.y < 0.12 || (sleeve && Math.abs(v.x) > 0.69)
          ? skin
          : new T.Color(!sleeve && v.y < 0.9 ? 0x202c39 : !sleeve && v.y < 0.99 ? 0x33272a : colors[id]);
      arr.push(tint.r, tint.g, tint.b);
    }
    mesh.geometry.setAttribute('color', new T.Float32BufferAttribute(arr, 3));
    mesh.material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
  }
  const shade = shape(new T.CircleGeometry(0.42, 32), 0x291e24, 0, 0.012, 0, true);
  shade.rotation.x = -Math.PI / 2;
  shade.material.transparent = true;
  shade.material.opacity = 0.4;
  shadows.push(shade);
  debug.push([]);
}
const keys = new Set(),
  taps = new Set(),
  touch = { x: 0, z: 0 };
const keyMap = {
  j: 'punch',
  h: 'heavy',
  k: 'kick',
  l: 'block',
  r: 'evade',
  ' ': 'jump',
  shift: 'sprint',
  tab: 'lock',
};
function press(k) {
  if (k && !keys.has(k)) {
    keys.add(k);
    taps.add(k);
  }
}
addEventListener('keydown', (e) => {
  const k = keyMap[e.key.toLowerCase()];
  if (k && !$('dialog').open && !e.target.matches('select')) {
    e.preventDefault();
    press(k);
  }
});
addEventListener('keyup', (e) => keys.delete(keyMap[e.key.toLowerCase()]));
function clear() {
  keys.clear();
  taps.clear();
  touch.x = touch.z = 0;
  $('#stick i').style.transform = '';
}
addEventListener('blur', clear);
for (const [k, text] of Object.entries({
  sprint: 'Sprint',
  lock: 'Lås',
  jump: 'Hop',
  block: 'Blok',
  evade: 'Undvig',
  heavy: 'Tung',
  punch: 'Slag',
  kick: 'Spark',
})) {
  const b = document.createElement('button');
  b.textContent = text;
  $('#actions').append(b);
  b.onpointerdown = (e) => {
    b.setPointerCapture(e.pointerId);
    press(k);
  };
  b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => keys.delete(k);
}
const joystick = $('#stick');
function drag(e) {
  const r = joystick.getBoundingClientRect(),
    x = e.clientX - r.left - r.width / 2,
    z = e.clientY - r.top - r.height / 2;
  const d = Math.max(34, Math.hypot(x, z));
  touch.x = x / d;
  touch.z = z / d;
  $('#stick i').style.transform = 'translate(' + touch.x * 30 + 'px,' + touch.z * 30 + 'px)';
}
joystick.onpointerdown = (e) => {
  joystick.setPointerCapture(e.pointerId);
  drag(e);
};
joystick.onpointermove = (e) => {
  if (joystick.hasPointerCapture(e.pointerId)) drag(e);
};
joystick.onlostpointercapture = () => {
  touch.x = touch.z = 0;
  $('#stick i').style.transform = '';
};
let team = [],
  t = 0,
  lock = 1,
  lockHeld = false,
  auto = false,
  boxes = false,
  flash = 0,
  report = '',
  end = 0,
  move = moves.jab;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let pause = 0,
  shake = 0;
const sparks = Array.from({ length: 18 }, () =>
  shape(new T.OctahedronGeometry(0.025), 0xffcf78, 0, 0, 0, true),
);
function burst(e) {
  const power = Math.min(2, e.force);
  pause = Math.max(pause, power >= 1.55 ? 2 : power > 0.65 ? 1 : 0);
  shake = Math.max(shake, power * 0.009);
  sparks.forEach((s, i) => {
    s.visible = i < 4 + power * 7;
    s.position.copy(e.point);
    s.material.color.setHex(e.type === 'Parering' ? 0x85eaff : i % 2 ? 0xffda82 : 0xfff0ce);
    const a = i * 2.4;
    s.velocity = new T.Vector3(Math.cos(a), 0.3 + Math.sin(a), Math.sin(i * 3)).multiplyScalar(
      0.016 + 0.017 * power,
    );
    s.scale.setScalar(0.45 + 0.48 * power);
  });
}
// Separate pendulums for cloth and belt pouch, driven by changes in momentum.
const gear = actors.map(() => {
  const pivot = new T.Group();
  const ribbon = block(0.064, 0.27, 0.026, 0xd3984b, 0, -0.125, 0);
  const pouch = block(0.115, 0.13, 0.09, 0x382f2a, 0, -0.055, 0);
  pivot.add(ribbon, pouch);
  return { pivot, ribbon, pouch };
});
function accessories(f) {
  const { pivot, ribbon, pouch } = gear[f.id];
  const pelvis = f.shapes.find((s) => s.bone.name === 'pelvis');
  pivot.position.copy(f.root.worldToLocal(pelvis.now.clone()));
  pivot.position.x += 0.145;
  pivot.position.z -= 0.075;
  pivot.visible = !f.down && !f.m.roll && !!f.hp;
  const drive = (f.kz + f.m.vz) * Math.cos(f.yaw) + (f.kx + f.m.vx) * Math.sin(f.yaw);
  for (const item of [ribbon, pouch]) {
    const cloth = item === ribbon;
    const acc = drive - (item.last ?? drive);
    item.last = drive;
    item.v =
      ((item.v || 0) - item.rotation.x * (cloth ? 0.12 : 0.24) + acc * (cloth ? 0.24 : 0.11)) *
      (cloth ? 0.86 : 0.72);
    item.rotation.x = T.MathUtils.clamp(item.rotation.x + item.v, -0.8, 0.8);
    item.position.z = (cloth ? -0.06 : 0) - Math.sin(item.rotation.x) * (cloth ? 0.125 : 0.055);
  }
}
$('#physics').onchange = reset;
function reset() {
  pause = shake = 0;
  for (const s of sparks) s.visible = false;
  clear();
  for (const f of team) scene.remove(f.root);
  for (const list of debug) for (const o of list) o.visible = false;
  for (const o of shadows) o.visible = false;
  const style = $('#style').value;
  const styles = style === 'group' ? ['player', 'aggressive', 'kicker'] : ['player', style];
  team = styles.map((mode, id) => {
    const c = actors[id];
    c.root.removeFromParent();
    c.root.rotation.set(0, 0, 0);
    c.root.position.set(0, 0, 0);
    c.model.position.copy(origins[id]);
    for (const [bone, q] of rest[id]) bone.quaternion.copy(q);
    const x = id === 0 ? -0.44 : id === 1 ? 0.44 : 1.52;
    const f = rig(T, c, id, x, id === 2 ? -1.25 : 0, id ? -Math.PI / 2 : Math.PI / 2, mode);
    f.grip = Number($('#grip').value);
    if (id) f.mass = Number($('#mass').value);
    else {
      f.strength = Number($('#strength').value);
      f.weaponKg = Number($('#weaponKg').value);
      f.chakraBoost = Number($('#chakraBoost').checked);
    }
    scene.add(f.root);
    f.root.add(gear[id].pivot);
    for (const item of gear[id].pivot.children) {
      item.v = item.rotation.x = 0;
      item.last = undefined;
    }
    accessories(f);
    for (const [i, s] of f.shapes.entries()) {
      if (!debug[id][i]) {
        const o = shape(new T.SphereGeometry(s.r, 10, 7), s.body ? 0x71f3e5 : 0xffc15c, 0, 0, 0, true);
        o.material.wireframe = true;
        o.material.depthTest = false;
        o.renderOrder = 5;
        debug[id].push(o);
      }
    }
    return f;
  });
  $('#bars').innerHTML = team
    .map(
      (f, i) =>
        '<article><b></b><meter max="100"></meter><meter max="100"></meter><meter max="100"></meter></article>',
    )
    .join('');
  t = 0;
  lock = 1;
  end = flash = 0;
  report = 'Hold afstand · læs modstanderens bevægelse';
  move = moves.jab;
  $('#event').textContent = '';
  camera.position.set(0, 1.85, 4.65);
}
$('#style').onchange = () => {
  $('#style').blur();
  reset();
};
$('#reset').onclick = reset;
$('#auto').onclick = () => {
  auto = !auto;
  $('#auto').setAttribute('aria-pressed', auto);
  reset();
};
$('#boxes').onclick = () => {
  boxes = !boxes;
  $('#boxes').setAttribute('aria-pressed', boxes);
};
$('#help').onclick = () => {
  clear();
  $('dialog').showModal();
};
reset();
function input() {
  const pad = connectedPad(navigator),
    [ax, az] = stick(pad?.axes, 0);
  const b = (i) => pad?.buttons?.[i]?.pressed,
    held = (k) => keys.has(k) || taps.has(k);
  const toggle = held('lock') || b(11);
  if (toggle && !lockHeld) lock = (lock + 1) % team.length;
  lockHeld = toggle;
  if (lock && !team[lock].hp) lock = team.findIndex((f, i) => i && f.hp > 0);
  const target = team[lock],
    p = team[0];
  const x = ax + touch.x + Number(keys.has('d')) - Number(keys.has('a')),
    z = az + touch.z + Number(keys.has('s')) - Number(keys.has('w'));
  const mag = Math.max(1, Math.hypot(x, z));
  const result = {
    x: x / mag,
    z: z / mag,
    heading: lock > 0 ? Math.atan2(target.x - p.x, target.z - p.z) : null,
    punch: held('punch') || b(3),
    heavy: held('heavy') || (b(7) && b(3)),
    kick: held('kick') || b(2),
    block: held('block') || b(6),
    jump: held('jump') || b(0),
    evade: held('evade') || b(1),
    sprint: held('sprint') || b(10),
  };
  taps.clear();
  return result;
}
Object.assign(keyMap, { w: 'w', a: 'a', s: 's', d: 'd' });
function step() {
  if (pause) {
    pause--;
    return;
  }
  shake *= 0.67;
  for (const s of sparks)
    if (s.visible) {
      s.position.add(s.velocity);
      s.velocity.y -= 0.003;
      s.scale.multiplyScalar(0.84);
      if (s.scale.x < 0.11 || s.position.y < 0) s.visible = false;
    }
  if (end) {
    t++;
    flash = Math.max(0, flash - 1);
    if (t - end <= 60)
      simulate(
        team,
        team.map(() => ({})),
        t,
      );
    if (auto && t - end > 75) reset();
    return;
  }
  t++;
  const user = input(),
    p = team[0],
    target = team[lock] && lock ? team[lock] : team.find((f) => f.id && f.hp);
  const commands = team.map((f, i) =>
    i ? brain(f, p, t) : auto ? brain({ ...p, style: 'aggressive' }, target, t) : user,
  );
  const events = simulate(team, commands, t);
  for (const f of team) {
    accessories(f);
    if (f.impactEvent) {
      events.push({ ...f.impactEvent, f, damage: 0, pressure: 0 });
      f.impactEvent = null;
    }
  }
  if (p.attack) move = p.attack.move;
  for (const e of events) {
    flash = 8;
    burst(e);
    report =
      (e.f.id ? 'Rival' : 'Dig') +
      ' · ' +
      e.type +
      ' · ' +
      e.damage +
      ' skade · ' +
      e.pressure +
      ' pres · ' +
      e.force.toFixed(2) +
      ' m/s';
    $('#event').textContent = e.type;
  }
  if (!p.hp || team.slice(1).every((d) => !d.hp)) {
    end = t;
    for (const f of team) {
      f.attack = null;
      f.queue = null;
    }
    $('#event').textContent = p.hp ? 'Sejr · Nulstil' : 'Nederlag · Nulstil';
  }
  if (flash) flash--;
  else if (!end) $('#event').textContent = '';
}
const aim = new T.Vector3(),
  eye = new T.Vector3();
function draw() {
  const p = team[0],
    a = p.attack;
  for (const [i, f] of team.entries()) {
    const panel = $('#bars').children[i];
    panel.firstChild.textContent =
      (i ? 'Rival ' + i : 'Dig') +
      ' · ' +
      f.hp +
      ' HP · ' +
      (f.down
        ? 'Nede'
        : f.stun
          ? 'Rystet'
          : f.guard
            ? 'Blok'
            : f.attack
              ? f.attack.move.label + ' · ' + phase(f.attack)
              : 'Klar');
    [f.hp, f.posture, f.stamina].forEach((v, j) => (panel.children[j + 1].value = v));
    const shade = shadows[i];
    shade.visible = true;
    shade.position.set(f.x, 0.012, f.z);
    shade.scale.setScalar(1 - 0.15 * f.y);
    for (const [j, s] of f.shapes.entries()) {
      const o = debug[i][j];
      o.visible = boxes && (s.body || (s.guard && f.guard) || s.limb === f.attack?.move.limb);
      if (o.visible) {
        o.position.copy(s.now);
        o.material.color.setHex(
          s.body
            ? 0x6bfaf2
            : s.guard && f.guard
              ? 0x9dbaff
              : phase(f.attack) === 'Aktiv'
                ? 0xff4d24
                : 0xffcb59,
        );
      }
    }
  }
  lockRing.visible = lock > 0;
  if (lock > 0) lockRing.position.set(team[lock].x, 0.018, team[lock].z);
  const points = team.filter((f) => f.hp > 0 || f === p);
  const mid = points.reduce((v, f) => v.add(f.root.position), new T.Vector3()).divideScalar(points.length);
  const extent = Math.max(...points.map((f) => mid.distanceTo(f.root.position)));
  const distance = Math.max(4.2, ((extent + 1.05) * 2.6) / Math.min(1, camera.aspect));
  aim.lerp(mid.clone().add(new T.Vector3(0, 0.94, 0)), 0.22);
  eye.set(mid.x, 2.05 + extent * 0.45, mid.z + distance);
  camera.position.lerp(eye, 0.2);
  camera.lookAt(aim);
  if (!reduced.matches) camera.rotateZ(shake * 0.28 * (t % 2 ? 1 : -1));
  const chain = a && a.age >= move.chain && move.links.length ? ' · KÆD NU' : '';
  const cancel = a && a.age >= move.cancel ? ' · FRI' : '';
  $('#state').textContent =
    move.label +
    ' · ' +
    phase(a) +
    ' ' +
    (a ? a.age + 1 : 0) +
    ' · ' +
    move.start +
    ' / ' +
    move.active +
    ' / ' +
    move.recovery +
    chain +
    cancel;
  $('#track').innerHTML = Array.from(
    { length: move.total },
    (_, i) =>
      '<i class="' +
      (a?.age === i ? 'now' : i < move.start ? '' : i < move.start + move.active ? 'active' : 'end') +
      '"></i>',
  ).join('');
  $('#result').textContent = report + ' · ' + p.combo + '× · ' + p.damage + ' i alt';
  $('#inputs').textContent = p.history.map((h) => h.key + '·' + h.t).join('  ') || 'Input · klar';
  renderer.render(scene, camera);
}
let last;
const clock = { acc: 0 };
function frame(now) {
  if (!document.hidden && !$('dialog').open) {
    advanceClock(clock, (now - (last ?? now)) / 1000, step);

    draw();
  }
  last = now;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
