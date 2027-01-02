import { hill } from './mobility.mjs';
import { clips } from './capture.js?v=04t.27';
// Pose offsets in character-space, converted to each bone's rest-local axes.
export function makeAnimator(T, character) {
  const bones = new Map();
  character.model.updateMatrixWorld(true);
  const inv = character.model.getWorldQuaternion(new T.Quaternion()).invert();
  character.model.traverse((b) => {
    if (b.isBone) {
      const q = b.getWorldQuaternion(new T.Quaternion()).premultiply(inv).invert();
      bones.set(b.name, {
        b,
        rest: b.quaternion.clone(),
        x: new T.Vector3(1, 0, 0).applyQuaternion(q),
        y: new T.Vector3(0, 1, 0).applyQuaternion(q),
        z: new T.Vector3(0, 0, 1).applyQuaternion(q),
      });
    }
  });
  const required = [
    'thigh_l',
    'thigh_r',
    'calf_l',
    'calf_r',
    'upperarm_l',
    'upperarm_r',
    'lowerarm_l',
    'lowerarm_r',
  ];
  if (required.some((n) => !bones.has(n))) throw Error('Unsupported skeleton');
  const q = new T.Quaternion(),
    target = new T.Quaternion();
  function pose(name, x, y, z, k) {
    const v = bones.get(name);
    if (!v) return;
    target
      .copy(v.rest)
      .multiply(q.setFromAxisAngle(v.x, x))
      .multiply(q.setFromAxisAngle(v.y, y))
      .multiply(q.setFromAxisAngle(v.z, z));
    v.b.quaternion.slerp(target, k);
  }
  // One cycle per stride; angles are radians, not degrees.
  let runBlend = 0,
    airBlend = 0,
    clock = 0;
  // Cache heel and toe heights in the wrapper frame, before player scaling.
  const solePoints = ['foot_l', 'foot_r', 'ball_l', 'ball_r']
    .map((n) => bones.get(n)?.b)
    .filter(Boolean)
    .map((b) => ({ b, height: character.root.worldToLocal(b.getWorldPosition(new T.Vector3())).y }));
  const localPoint = new T.Vector3(),
    worldScale = new T.Vector3();
  const baseY = character.model.position.y;
  let lift = 0;
  function alignSoles(dt, flight) {
    if (!solePoints.length) return;
    let gap = Infinity;
    for (const { b, height } of solePoints) {
      const y = character.root.worldToLocal(b.getWorldPosition(localPoint)).y;
      gap = Math.min(gap, y - height - lift);
    }
    const desired = T.MathUtils.clamp(-gap, -0.16, 0.06) * (1 - flight);
    lift += (desired - lift) * (1 - Math.exp(-dt * 48));
    character.model.position.y = baseY + lift;
  }
  const feet = ['l', 'r'].map((side) => {
    const foot = bones.get('foot_' + side)?.b;
    return {
      foot,
      ball: bones.get('ball_' + side)?.b,
      links: ['calf_', 'thigh_'].map((n) => bones.get(n + side)?.b).filter(Boolean),
      anchor: null,
      height: foot
        ? foot.getWorldPosition(new T.Vector3()).y - character.root.getWorldPosition(new T.Vector3()).y
        : 0,
    };
  });
  const v1 = new T.Vector3(),
    v2 = new T.Vector3(),
    origin = new T.Vector3(),
    rot = new T.Quaternion(),
    delta = new T.Quaternion();
  function groundFoot(f, plant, weight) {
    if (!f.foot || !plant || weight < 0.05) {
      f.anchor = null;
      return;
    }
    character.root.updateWorldMatrix(true, true);
    const pos = f.foot.getWorldPosition(new T.Vector3());
    const offset = f.ball ? f.ball.getWorldPosition(new T.Vector3()).sub(pos) : new T.Vector3();
    offset.y = 0;
    if (!f.anchor || f.anchor.distanceTo(pos) > 0.24) {
      f.anchor = pos.clone();
      f.initialOffset = offset.clone();
      f.anchor.y =
        character.root.getWorldPosition(origin).y + f.height * character.root.getWorldScale(worldScale).y;
    }
    // Follow the planted forefoot as the ankle rolls forward.
    f.anchor.y =
      character.root.getWorldPosition(origin).y +
      f.height * character.root.getWorldScale(worldScale).y +
      hill(f.anchor.x, f.anchor.z) -
      hill(origin.x, origin.z);
    const goal = f.anchor.clone().addScaledVector(offset.sub(f.initialOffset), -0.75 * (1 - runBlend));
    for (let i = 0; i < 3; i++)
      for (const link of f.links) {
        link.getWorldPosition(origin);
        v1.copy(f.foot.getWorldPosition(pos)).sub(origin);
        v2.copy(goal).sub(origin);
        if (v1.lengthSq() < 1e-8 || v2.lengthSq() < 1e-8) continue;
        rot.copy(link.getWorldQuaternion(rot)).invert();
        v1.applyQuaternion(rot).normalize();
        v2.applyQuaternion(rot).normalize();
        delta.setFromUnitVectors(v1, v2);
        const angle = 2 * Math.acos(Math.min(1, Math.abs(delta.w)));
        if (angle > 0.12) delta.slerp(new T.Quaternion(), 1 - 0.12 / angle);
        link.quaternion.multiply(new T.Quaternion().slerp(delta, weight));
        link.updateWorldMatrix(false, true);
      }
  }

  // Each take is sampled in normalized time. Both feet share a phase so
  // the actor's left/right asymmetry survives the walk to sprint blend.
  const { clamp, lerp, smoothstep } = T.MathUtils;
  function sample(rows, t, j) {
    const u = clamp(t, 0, 1) * (rows.length - 1),
      i = Math.min(rows.length - 2, Math.floor(u));
    return lerp(rows[i][j], rows[i + 1][j], u - i);
  }
  let jogBlend = 0,
    flow = 0,
    crouch = 0,
    lastSpeed,
    drive = 0;
  let lastYaw,
    bank = 0,
    pivot = 1,
    recovery = 1,
    wasAir = false;
  const baseX = character.model.position.x;
  let sealBlend=0, sealIndex=0;
  const sealPoses=[[.34,.12,.25],[.48,.24,.45],[.62,.08,.15],[.40,-.18,.55],[.24,.05,.70],[.52,-.25,.30],[.66,-.08,.48],[.38,.22,.12]];
  return function (dt, phase, gait, sprint, air, speed = 0, vertical = 0, landing = 0, motion = {}) {
    const {
      side: lateral = 0,
      forward = 1,
      slope = 0,
      fatigue = 0,
      turn = 0,
      roll: progress = 0,
      climb = 0,
      impact = 1,
    } = motion;
    const root = character.root;
    root.rotation.x = 0;
    root.position.set(0, 0, 0);
    dt = Number.isFinite(dt) ? clamp(dt, 0, 0.1) : 0;
    phase = Number.isFinite(phase) ? phase : 0;
    // Animation only. Filter acceleration so a stop settles over several frames.
    const acceleration = (speed - (lastSpeed ?? speed)) / Math.max(dt, 0.001);
    lastSpeed = speed;
    drive += (clamp(acceleration / 12, -1, 1) - drive) * (1 - Math.exp(-dt * 10));
    const g = Number.isFinite(gait) ? clamp(gait, 0, 1) : 0;
    const k = 1 - Math.exp(-dt * 14),
      response = 1 - Math.exp(-dt * 38);
    clock += dt;
    // Mutually exclusive gait targets keep the clip blend convex during transitions.
    runBlend += ((sprint ? 1 : 0) - runBlend) * k;
    jogBlend += ((!sprint && motion.jog ? 1 : 0) - jogBlend) * k;
    flow += ((motion.shinobi ? g : 0) - flow) * k;
    crouch += ((motion.action === 'dodge' ? 0.16 : motion.action === 'dash' ? 0.13 : 0) - crouch) * response;
    const rollTuck = Math.sin(Math.PI * progress) ** 2;
    const vault = motion.action === 'vault' ? Math.sin((Math.PI * motion.remaining) / 0.5) : 0;
    const wallLean = motion.along ? 0.24 * motion.wallSide : 0;
    const run = (runBlend + 0.48 * jogBlend) * g;
    if (wasAir && !air) recovery = 0;
    wasAir = air;
    const cycle = (((phase / (2 * Math.PI) + 0.035) % 1) + 1) % 1;
    const jumpTime = air ? clamp(0.5 - vertical / 10, 0, 1) : 1;
    airBlend += ((air ? 1 : 0) - airBlend) * (1 - Math.exp(-dt * 24));
    const land = (1 - smoothstep(recovery, 0.18, 0.65)) * clamp(0.5 + 0.5 * impact, 0.5, 1);
    const yaw = character.root.parent?.rotation.y ?? 0;
    const diff = yaw - (lastYaw ?? yaw);
    lastYaw = yaw;
    const rate = Math.atan2(Math.sin(diff), Math.cos(diff)) / Math.max(0.001, dt);
    if (Math.abs(rate) > 1.2 && pivot >= 1) pivot = 0;
    pivot = Math.min(1, pivot + dt * 2.7);
    bank += (clamp((rate * speed) / 14, -1, 1) * g * (1 - airBlend) - bank) * k;
    // Fade the recorded pivot at both ends, preserving a small steady bank.
    const blend = smoothstep(pivot, 0, 0.18) * (1 - smoothstep(pivot, 0.68, 1));
    const lean = bank * lerp(-0.09, sample(clips.turn, pivot, 0), blend),
      lead = bank * sample(clips.turn, pivot, 1) * blend;
    function channel(j) {
      const stride =
        sample(clips.walk, cycle, j) * Math.max(0, 1 - runBlend - jogBlend) +
        sample(clips.run, cycle, j) * runBlend +
        sample(clips.jog, cycle, j) * jogBlend;
      const ground = lerp(sample(clips.idle, (clock / 1.56) % 1, j), stride, g);
      const landingPose = sample(clips.land, recovery, j);
      return lerp(
        lerp(ground, landingPose, land * (1 - 0.65 * g)),
        sample(clips.jump, jumpTime, j),
        airBlend,
      );
    }
    // Sample all joints at the same landing time.
    const impulse = drive * (1 - airBlend) * (1 - land);
    const brace =
      crouch + 0.14 * Math.max(0, impact - 1) * land + 0.052 * Math.max(0, -impulse) + 0.026 * Math.abs(bank);
    const pitch = clamp(
      channel(3) * 0.65 +
        0.13 * run +
        0.065 * impulse +
        0.16 * flow +
        0.08 * fatigue +
        0.22 * slope +
        crouch +
        0.48 * rollTuck,
      -0.08,
      0.84,
    );
    // Let the pelvis lead the chest without adding yaw to the whole body.
    const hipYaw = channel(0) * (0.82 + 0.06 * g) + 0.018 * bank;
    const twist = channel(2) - hipYaw + lead * 0.65;
    const breath = Math.sin(clock * 1.77 + 0.17 * Math.sin(clock * 0.69)) * (1 - g) * (1 - airBlend);
    // Left support occupies the first half-cycle. Lead the filtered hip
    // motion slightly to reach the stance side before toe-off.
    const load = g * (1 - airBlend) * (1 - 0.6 * land);
    const support = load * Math.sin(cycle * 2 * Math.PI + 0.38 + 0.6 * run);
    const shift =
      0.009 * Math.sin(clock * 1.14) * (1 - g) * (1 - airBlend) +
      support * (0.041 - 0.029 * run) -
      0.12 * lean;
    character.model.position.x += (baseX + shift - character.model.position.x) * k;
    const pelvicRoll = channel(1) * 0.38 + support * 0.023;
    // Stabilize the gaze independently of the pelvis during weight transfer.
    const roll = wallLean + channel(4) * 0.38 + lean - pelvicRoll * 0.85 + support * 0.012;
    for (const [i, side] of ['l', 'r'].entries()) {
      const sign = i ? 1 : -1,
        j = 5 + 6 * i;
      // Convert absolute segment pitch into parent-relative joint angles.
      const tuck = airBlend * Math.sin(Math.PI * jumpTime) * (1 - climb);
      const reach = channel(j) * (1 + 0.22 * run);
      const stride = clamp(1 / (root.parent?.scale.y || 1), 0.85, 1.15);
      const stridePitch = reach * stride;
      const direction = lerp(forward, 1, airBlend);
      const step = Math.sin(phase + i * Math.PI);
      const hip = lerp(
        -brace +
          stridePitch * direction -
          0.61 * tuck +
          sign * 0.22 * tuck * g -
          vault * (0.3 + sign * 0.16) -
          0.18 * Math.abs(turn) * Math.max(0, step) -
          climb * (0.48 + 0.38 * step),
        -1.72,
        rollTuck,
      );
      const knee = lerp(
        clamp(
          0.45 * vault +
            0.38 * Math.abs(turn) * Math.max(0, step) +
            climb * (0.48 + 0.38 * step) +
            2 * brace +
            channel(j + 1) -
            0.2 * (1 - run) +
            0.84 * tuck,
          0.035,
          2.25,
        ),
        2.18,
        rollTuck,
      );
      // Settle the sole after heel strike and release the heel before toe-off.
      const stance = (cycle + i * 0.5) % 1;
      const flat = smoothstep(stance, 0.01, 0.12) * (1 - smoothstep(stance, 0.32, 0.46));
      const toe = clamp(channel(j + 2) * 0.73, -0.42, 1.22) * (1 - 0.55 * flat * load * (1 - run));
      // The GLB bind pose is wide. Bring each leg under its hip before
      // locking the stance foot, keeping clearance between the knees.
      const adduction = sign * (0.035 + load * (0.084 + 0.041 * run));
      const legRoll =
        adduction -
        pelvicRoll +
        0.48 * lean -
        sign * 0.09 * Math.abs(lateral) -
        clamp(reach * lateral * 0.75, -0.19, 0.19) * (1 - airBlend);
      const ankleSlope = slope * (1 - airBlend);
      pose('thigh_' + side, hip, 0, legRoll, response);
      pose('calf_' + side, knee, 0, 0, response);
      pose(
        'foot_' + side,
        clamp(toe - hip - knee - ankleSlope, -0.65, 0.85),
        0,
        -adduction * 0.8 + (motion.crossSlope ?? 0) * (1 - airBlend),
        response,
      );
      pose('ball_' + side, -0.35 * smoothstep(toe, 0.18, 0.9) * (1 - airBlend), 0, 0, response);
      // Align the upper arm's rest direction with a relaxed downward direction,
      // then add swing in the parent frame rather than twisting a lowered arm.
      const arm = bones.get('upperarm_' + side),
        elbow = bones.get('lowerarm_' + side);
      if (!arm.relaxed) {
        const d = elbow.b.position.clone().normalize(),
          down = new T.Vector3((side === 'l' ? 1 : -1) * 0.17, -1, 0).normalize();
        const localDown = down
          .clone()
          .applyQuaternion(
            arm.b
              .getWorldQuaternion(new T.Quaternion())
              .premultiply(character.model.getWorldQuaternion(new T.Quaternion()).invert())
              .invert(),
          );
        arm.relaxed = arm.rest.clone().multiply(new T.Quaternion().setFromUnitVectors(d, localDown));
      }
      // Compensate for torso pitch so both arms do not trail behind the hips.
      const swingAngle = lerp(
        channel(j + 3) * (0.98 + 0.46 * run) * (1 - 0.55 * flow) -
          pitch * 0.8 -
          0.06 * run -
          0.18 * tuck -
          0.48 * vault +
          0.42 * flow -
          climb * (motion.along ? 0.28 : 2.1 - 0.55 * step) -
          0.55 * rollTuck,
        -0.9,
        rollTuck,
      );
      if (arm && elbow) {
        const axis = new T.Vector3(1, 0, 0).applyQuaternion(
          arm.b.parent
            .getWorldQuaternion(new T.Quaternion())
            .invert()
            .multiply(character.model.getWorldQuaternion(new T.Quaternion())),
        );
        target.copy(arm.relaxed).premultiply(q.setFromAxisAngle(axis, swingAngle));
        arm.b.quaternion.slerp(target, response);
      }
      const elbowFlex = clamp(
        0.74 * channel(j + 4) - 0.12 + 0.18 * run + 0.35 * tuck - 0.68 * flow + 0.6 * rollTuck,
        0.14,
        1.65,
      );
      // Straighten the actual rest elbow geometry, not merely its rotation offset.
      const fore = bones.get('lowerarm_' + side),
        hand = bones.get('hand_' + side);
      if (fore && hand) {
        if (!fore.straight) {
          const along = fore.b.position.clone().normalize().applyQuaternion(fore.rest.clone().invert());
          const wrist = hand.b.position.clone().normalize();
          fore.straight = fore.rest.clone().multiply(new T.Quaternion().setFromUnitVectors(wrist, along));
        }
        const axis = new T.Vector3(1, 0, 0).applyQuaternion(
          fore.b.parent
            .getWorldQuaternion(new T.Quaternion())
            .invert()
            .multiply(character.model.getWorldQuaternion(new T.Quaternion())),
        );
        target.copy(fore.straight).premultiply(q.setFromAxisAngle(axis, -elbowFlex));
        fore.b.quaternion.slerp(target, response);
      } else pose('lowerarm_' + side, 0, 0, 0, k);
      pose(
        'clavicle_' + side,
        0,
        sign * 0.11 * swingAngle,
        sign * (0.1 * airBlend + 0.025 * run + 0.009 * breath),
        k,
      );
      pose(
        'hand_' + side,
        clamp(channel(j + 5) * 0.6, -0.15, 0.15),
        sign * 0.045,
        sign * (0.035 + 0.012 * breath),
        1 - Math.exp(-dt * 11),
      );
      // Finger curl follows each phalanx's actual rest direction; missing optional bones are harmless.
      for (const [name, v] of bones) {
        if (!name.toLowerCase().endsWith('_' + side)) continue;
        const match = name.toLowerCase().match(/(thumb|index|middle|ring|pinky|little)[_.]?(0?[123])/);
        if (!match) continue;
        const child = v.b.children.find((c) => c.isBone);
        if (!child && !match[2].endsWith('3')) continue;
        if (!v.curlAxis) {
          const direction = child
            ? child.position.clone()
            : v.b.position.clone().applyQuaternion(v.rest.clone().invert());
          direction.normalize();
          const palmNormal = v.y.clone().negate();
          v.curlAxis = new T.Vector3().crossVectors(direction, palmNormal);
          if (v.curlAxis.lengthSq() < 1e-6) v.curlAxis.copy(v.x);
          v.curlAxis.normalize();
        }
        const digit = match[1],
          joint = Number(match[2]),
          base = digit === 'thumb' ? 0.08 : digit === 'index' ? 0.16 : digit === 'middle' ? 0.2 : 0.24;
        const relax = (digit === 'thumb' ? 0.006 : 0.018) * breath;
        const curl =
          (base + (motion.combat ? 0.76 : run * 0.36) + elbowFlex * 0.085 - relax) * (joint === 1 ? 1 : joint === 2 ? 0.8 : 0.55);
        target.copy(v.rest).multiply(q.setFromAxisAngle(v.curlAxis, curl));
        v.b.quaternion.slerp(target, 1 - Math.exp(-dt * (15 - joint)));
      }
    }
    pose('pelvis', 0, hipYaw, pelvicRoll, k);
    pose('spine_01', pitch * 0.66 + 0.26 * rollTuck, twist * 0.6, roll * 0.66, k);
    pose('spine_03', pitch * 0.34 + 0.009 * breath, twist * 0.4, roll * 0.34, k);
    pose('neck_01', 0.72 * rollTuck - 0.38 * pitch, 0.14 * bank, -0.42 * (roll + pelvicRoll), k);
    pose('head', 0.46 * rollTuck - 0.26 * pitch, 0.12 * bank, -0.32 * (roll + pelvicRoll), k);
    for (let i = 0; i < 2; i++) {
      const t = (cycle + i * 0.5) % 1;
      const contact = 1 - smoothstep(t, 0.37 - 0.22 * run, 0.52 - 0.29 * run);
      const weight = lerp(1, contact, g) * (1 - airBlend) * (1 - 0.78 * Math.abs(bank));
      groundFoot(
        feet[i],
        !air && !progress && !motion.action && Math.abs(rate) < 1.2 && landing < 0.1 && weight > 0.08,
        0.8 * weight,
      );
    }
    // Upper-body gesture overlay; locomotion and foot contacts remain independent.
    if(Number.isInteger(motion.seal)&&motion.seal>=0&&motion.seal<8)sealIndex=motion.seal;
    sealBlend += ((motion.sealActive&&!progress&&!climb?1:0)-sealBlend)*(1-Math.exp(-dt*18));
    if(sealBlend>0.001){
      const [raise,asym,curl]=sealPoses[sealIndex];
      const blend=sealBlend;
      const chest=bones.get('spine_03')?.b||bones.get('spine_02')?.b;
      // Analytic two-link arm IK: wrist target near chest, elbows outward and down.
      function aimLink(b,child,goal,weight){
        b.updateWorldMatrix(true,true);
        const from=child.getWorldPosition(new T.Vector3()).sub(b.getWorldPosition(new T.Vector3())).normalize();
        const to=goal.clone().sub(b.getWorldPosition(new T.Vector3())).normalize();
        const world=b.getWorldQuaternion(new T.Quaternion());
        const desired=new T.Quaternion().setFromUnitVectors(from,to).multiply(world);
        desired.premultiply(b.parent.getWorldQuaternion(new T.Quaternion()).invert());
        b.quaternion.slerp(desired,weight);
        b.updateWorldMatrix(true,true);
      }
      for(const side of ['l','r']){
        const sign=side==='l'?-1:1;
        const arm=bones.get('upperarm_'+side)?.b, fore=bones.get('lowerarm_'+side)?.b, hand=bones.get('hand_'+side)?.b;
        if(chest&&arm&&fore&&hand){
          character.model.updateWorldMatrix(true,true);
          const frame=character.model.getWorldQuaternion(new T.Quaternion());
          const scale=character.model.getWorldScale(new T.Vector3()).y;
          const shoulder=arm.getWorldPosition(new T.Vector3());
          const center=chest.getWorldPosition(new T.Vector3());
          const l1=shoulder.distanceTo(fore.getWorldPosition(new T.Vector3()));
          const l2=fore.getWorldPosition(new T.Vector3()).distanceTo(hand.getWorldPosition(new T.Vector3()));
          const lateral=shoulder.clone().sub(center).applyQuaternion(frame.clone().invert()).x>=0?1:-1;
          const goal=center.clone().add(new T.Vector3(lateral*(.035+.018*raise),.14+asym*.08,.25+raise*.05).multiplyScalar(scale).applyQuaternion(frame));
          const dir=goal.clone().sub(shoulder);
          const d=T.MathUtils.clamp(dir.length(),Math.abs(l1-l2)+.001,(l1+l2)*.94);
          dir.normalize();
          const wrist=shoulder.clone().addScaledVector(dir,d);
          const along=(l1*l1-l2*l2+d*d)/(2*d);
          const bend=Math.sqrt(Math.max(0,l1*l1-along*along));
          const pole=new T.Vector3(lateral*.85,-1,-.15).applyQuaternion(frame);
          pole.addScaledVector(dir,-pole.dot(dir)).normalize();
          const elbow=shoulder.clone().addScaledVector(dir,along).addScaledVector(pole,bend);
          aimLink(arm,fore,elbow,blend);
          aimLink(fore,hand,wrist,blend);
        }
        pose('hand_'+side,-.55+sign*asym,sign*.65,sign*.22,blend);
        for(const [name,v] of bones){
          if(!name.endsWith('_'+side)||!v.curlAxis)continue;
          target.copy(v.rest).multiply(q.setFromAxisAngle(v.curlAxis,curl));
          v.b.quaternion.slerp(target,blend);
        }
      }
    }
    recovery = Math.min(1, recovery + dt * 1.9);
    // Leave a short unsupported interval between sprint contacts.
    const flight = run * T.MathUtils.smoothstep(-Math.sin(2 * phase), 0.05, 0.95);
    alignSoles(dt, Math.max(airBlend, flight, rollTuck));
    if (progress) {
      // Rotate around the tucked torso. Keep the camera on the controller.
      const angle = Math.PI * 2 * smoothstep(progress, 0.08, 0.92);
      root.rotation.x = angle;
      root.position.set(0, 0.88 * (1 - Math.cos(angle)) - 0.16 * rollTuck, -0.88 * Math.sin(angle));
      // Approximate a support envelope around the tucked body in player space.
      const parent = root.parent;
      if (parent) {
        let clearance = Infinity;
        for (const [name, radius] of [
          ['head', 0.18],
          ['spine_03', 0.14],
          ['pelvis', 0.13],
          ['upperarm_l', 0.08],
          ['upperarm_r', 0.08],
          ['hand_l', 0.065],
          ['hand_r', 0.065],
          ['foot_l', 0.1],
          ['foot_r', 0.1],
          ['ball_l', 0.04],
          ['ball_r', 0.04],
        ]) {
          const bone = bones.get(name)?.b;
          if (bone)
            clearance = Math.min(
              clearance,
              parent.worldToLocal(bone.getWorldPosition(localPoint)).y - radius,
            );
        }
        root.position.y -= clamp(clearance, -0.3, 0.24) * smoothstep(rollTuck, 0, 0.24);
      }
    }
  };
}
