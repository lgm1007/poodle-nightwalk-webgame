import { TAU, clamp, lerp, makeRng } from './util.js';
import {
  ATTACK_NAMES,
  ATTACK_TYPES,
  DROP,
  ENEMIES,
  MAX_LEVEL,
  MAX_ROUND,
  PLAYER,
  SCROLL,
  ZONE_NAMES,
  attackStats,
  roundConfig,
  slashHeight,
  slashOffset,
} from './config.js';

/*
 * 게임 진행. 화면이나 입력 장치를 모르고 숫자만 다룬다.
 * 위치 x 는 화면 왼쪽 끝에서 잰 칸 수, y 는 땅에서 잰 높이(위가 +)다.
 * step(dt, input) 을 고정 간격으로 부르면 진행하고, 그리는 쪽은 상태를 읽기만 한다.
 */

const GRAVITY = 520;
const FX_LIMIT = 260;

function newPlayer(x) {
  return {
    x,
    dir: 1, // 바라보는 방향. 마지막으로 움직인 쪽
    vx: 0,
    hp: PLAYER.hearts,
    invuln: 0,
    hurt: 0,
    walk: 0, // 걷는 동작의 위상
    move: 0, // 0(제자리)~1(움직이는 중). 동작을 부드럽게 잇는 데 쓴다
    pose: 'walk',
    poseT: 0,
    poseDur: 1,
    cast: 0, // 불 시전 진행도 0~1
  };
}

export function createGame(seed) {
  const g = {
    rng: makeRng(seed ?? (Date.now() ^ (Math.random() * 0x7fffffff)) >>> 0),
    mode: 'title', // title | play | over | clear
    w: 480,
    h: 270,
    floor: 226,
    time: 0,
    scroll: 0,
    scrollSpeed: SCROLL.walk,
    round: 1,
    cfg: roundConfig(1),
    phase: 'wave', // wave | warn | boss | won
    phaseT: 0,
    zone: 0,
    zonePrev: 0,
    zoneEdge: null, // 구역이 바뀐 자리. 새 구역의 풍경이 오른쪽에서 들어온다
    player: newPlayer(200),
    attack: { type: 'slash', level: 1, timer: 0 },
    bones: [], // 던졌거나 손에 든 뼈다귀
    checkpoint: { type: 'slash', level: 1 },
    enemies: [],
    boss: null,
    shots: [],
    slashes: [],
    bullets: [],
    hazards: [],
    boxes: [],
    corpses: [],
    fx: [],
    spawn: { left: 0, total: 1, killed: 0, timer: 0 },
    dropCount: 0,
    banner: null,
    shake: 0,
    flash: 0,
    overT: 0,
    god: false, // 확인용. 맞아도 체력이 줄지 않는다
    hurts: {}, // 무엇에 맞았는지 센다. 난이도를 조정할 때 본다
    events: [],
  };

  g.resize = (w, h) => resize(g, w, h);
  g.begin = (round, attack) => begin(g, round, attack);
  // 다시 시작할 때는 라운드를 시작할 때의 공격과 쓰러질 때의 공격 중 단계가 높은 쪽을 쓴다.
  g.retry = () => begin(g, g.round, g.attack.level >= g.checkpoint.level ? { ...g.attack } : g.checkpoint);
  g.setAttack = (type, level) => setAttack(g, type, level);
  g.step = (dt, input) => step(g, dt, input);
  // 대기 화면에서 시작할 라운드의 풍경을 보여 준다.
  g.showRound = (round) => {
    g.round = clamp(Math.round(round) || 1, 1, MAX_ROUND);
    g.cfg = roundConfig(g.round);
    g.zone = g.cfg.zone;
    g.zonePrev = g.zone;
    g.zoneEdge = null;
  };
  g.player.x = g.w * 0.4;
  return g;
}

/* ---------- 크기 ---------- */

function resize(g, w, h) {
  g.w = w;
  g.h = h;
  // 세로로 긴 화면에서는 땅을 두껍게 해서 푸들이 화면 아래쪽 3분의 2 지점에 서게 한다.
  g.floor = Math.round(h - (44 + (h - 270) * 0.38));
  const p = g.player;
  p.x = clamp(p.x, PLAYER.margin, w - PLAYER.margin);
  if (g.mode === 'title') p.x = w * 0.4;
  if (g.boss) g.boss.x = clamp(g.boss.x, g.boss.r, w + g.boss.r + 40);
  for (const b of g.boxes) b.x = clamp(b.x, 20, w - 20);
}

/* ---------- 시작 ---------- */

function setAttack(g, type, level) {
  if (!ATTACK_TYPES.includes(type)) return;
  g.attack.type = type;
  g.attack.level = clamp(Math.round(level) || 1, 1, MAX_LEVEL);
  g.attack.timer = attackStats(type, g.attack.level).period * 0.5;
  g.attack.lastThrow = -9;
  g.bones = [];
  g.player.cast = 0;
}

function clearField(g) {
  g.enemies = [];
  g.boss = null;
  g.shots = [];
  g.bones = [];
  g.slashes = [];
  g.bullets = [];
  g.hazards = [];
  g.boxes = [];
  g.corpses = [];
  g.fx = [];
}

function begin(g, round, attack) {
  const r = clamp(Math.round(round) || 1, 1, MAX_ROUND);
  clearField(g);
  g.mode = 'play';
  g.player = newPlayer(clamp(g.w * 0.3, PLAYER.margin, g.w - PLAYER.margin));
  setAttack(g, attack?.type ?? 'slash', attack?.level ?? 1);
  g.dropCount = 0;
  g.shake = 0;
  g.flash = 0;
  g.overT = 0;
  g.zone = roundConfig(r).zone;
  g.zonePrev = g.zone;
  g.zoneEdge = null;
  startRound(g, r, true);
}

function startRound(g, r, first) {
  g.round = r;
  g.cfg = roundConfig(r);
  let sub = first ? ZONE_NAMES[g.cfg.zone] : '';
  if (g.cfg.zone !== g.zone) {
    g.zonePrev = g.zone;
    g.zone = g.cfg.zone;
    g.zoneEdge = { s0: g.scroll, w0: g.w };
    sub = ZONE_NAMES[g.zone];
  }
  g.phase = 'wave';
  g.phaseT = 0;
  g.spawn = { left: g.cfg.count, total: g.cfg.count, killed: 0, timer: 1.3 };
  g.checkpoint = { type: g.attack.type, level: g.attack.level };
  g.banner = { text: `라운드 ${r}`, sub, t: 0, life: 2.2 };
  g.events.push({ type: 'round', value: r });
}

/* ---------- 효과 ---------- */

function addFx(g, f) {
  f.t = 0;
  g.fx.push(f);
  if (g.fx.length > FX_LIMIT) g.fx.splice(0, g.fx.length - FX_LIMIT);
}

function dots(g, x, y, n, color, speed = 70, size = 2.2, life = 0.5) {
  for (let i = 0; i < n; i += 1) {
    const a = g.rng() * TAU;
    const s = speed * (0.35 + g.rng() * 0.65);
    addFx(g, {
      k: 'dot',
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s + speed * 0.3,
      g: 180,
      life: life * (0.6 + g.rng() * 0.7),
      size: size * (0.6 + g.rng() * 0.8),
      color,
    });
  }
}

function ring(g, x, y, r0, r1, color, life = 0.35, w = 2) {
  addFx(g, { k: 'ring', x, y, r0, r1, color, life, w });
}

function twinkles(g, x, y, n, color, speed = 60) {
  for (let i = 0; i < n; i += 1) {
    const a = g.rng() * TAU;
    const s = speed * (0.3 + g.rng() * 0.7);
    addFx(g, {
      k: 'twinkle',
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      g: 0,
      life: 0.3 + g.rng() * 0.3,
      size: 2.4 + g.rng() * 2.4,
      color,
    });
  }
}

function floatText(g, x, y, text, color = '#fff4c8') {
  addFx(g, { k: 'text', x, y, vy: 22, life: 1.1, text, color });
}

/* ---------- 푸들 ---------- */

function hurt(g, cause) {
  const p = g.player;
  if (g.mode !== 'play' || g.phase === 'won' || p.invuln > 0) return false;
  g.hurts[cause] = (g.hurts[cause] || 0) + 1;
  p.invuln = PLAYER.invuln;
  p.hurt = 0.35;
  g.shake = 1;
  g.flash = 1;
  dots(g, p.x, 24, 8, '#ffd0d6', 90, 2.4, 0.45);
  ring(g, p.x, 22, 6, 26, '#ff8a9a', 0.3, 2);
  // 가까이 붙은 적은 뒤로 물러난다. 무적 시간이 끝나자마자 다시 맞지 않게 한다.
  for (const e of g.enemies) {
    if (Math.abs(e.x - p.x) < 44) {
      e.bounce = 0.4;
      e.bvx = (e.x >= p.x ? 1 : -1) * 150;
    }
  }
  if (g.god) return true;
  p.hp -= 1;
  if (p.hp <= 0) {
    p.hp = 0;
    g.mode = 'over';
    g.overT = 0;
    p.pose = 'down';
    p.poseT = 0;
    p.poseDur = 0.5;
    p.cast = 0;
    g.events.push({ type: 'over', value: g.round });
  }
  return true;
}

function updatePlayer(g, dt, input) {
  const p = g.player;
  const dir = g.mode === 'play' ? input.dir : 0;
  p.vx = dir * PLAYER.speed;
  if (dir !== 0) p.dir = dir;
  if (g.mode === 'title') {
    p.x += (g.w * 0.4 - p.x) * Math.min(1, dt * 4);
    p.dir = 1;
  } else {
    p.x = clamp(p.x + p.vx * dt, PLAYER.margin, g.w - PLAYER.margin);
  }
  p.move += ((dir !== 0 ? 1 : 0) - p.move) * Math.min(1, dt * 12);
  if (g.mode !== 'over') p.walk += dt * (7.5 + p.move * 6.5);
  if (p.invuln > 0) p.invuln -= dt;
  if (p.hurt > 0) p.hurt -= dt;
  if (p.pose !== 'walk') {
    p.poseT += dt / p.poseDur;
    if (p.poseT >= 1 && p.pose !== 'down' && p.pose !== 'cheer') p.pose = 'walk';
  }
}

function setPose(p, pose, dur) {
  if (p.pose === 'down' || p.pose === 'cheer') return;
  p.pose = pose;
  p.poseT = 0;
  p.poseDur = dur;
}

/* ---------- 공격 ---------- */

function slashCenter(p, s) {
  return p.x + s.dir * slashOffset(s.r);
}

function updateAttack(g, dt) {
  const p = g.player;
  const a = g.attack;
  const st = attackStats(a.type, a.level);
  a.timer += dt;
  p.cast = a.type === 'fire' ? clamp((a.timer - (st.period - st.cast)) / st.cast, 0, 1) : 0;
  if (a.type === 'bone') {
    updateBones(g, dt, st);
    return;
  }
  if (g.bones.length) g.bones = [];
  if (a.timer < st.period) return;
  a.timer -= st.period;
  const dirs = st.both ? [p.dir, -p.dir] : [p.dir];
  for (const dir of dirs) {
    if (a.type === 'slash') {
      g.slashes.push({ dir, r: st.radius, damage: st.damage, t: 0, hit: new Set() });
    } else {
      g.shots.push({
        type: 'fire',
        x: p.x + dir * 14,
        y: 24,
        vx: dir * st.speed,
        r: st.radius,
        blast: st.blast,
        damage: st.damage,
        t: 0,
      });
    }
  }
  if (a.type === 'slash') setPose(p, 'slash', 0.28);
  else {
    setPose(p, 'release', 0.3);
    p.cast = 0;
  }
}

const centerY = (e) => e.y + e.r;

function hitBoss(g, damage, x, y) {
  const b = g.boss;
  if (!b || b.state === 'dying') return;
  b.hp -= damage;
  b.hitT = 0.14;
  dots(g, x, y, 4, '#fff6d8', 80, 2, 0.3);
  if (b.hp <= 0) {
    b.hp = 0;
    b.state = 'dying';
    b.pt = 0;
    b.y = Math.max(0, b.y);
    g.hazards = [];
    g.bullets = [];
    for (const e of g.enemies) knockOut(g, e, e.x >= b.x ? 1 : -1, false);
    g.enemies = [];
  }
}

// 적을 날려 보낸다. 날아가는 모습은 corpses 가 맡는다.
function knockOut(g, e, dir, countDrop = true) {
  e.dead = true;
  g.corpses.push({
    kind: e.kind,
    zone: e.zone,
    x: e.x,
    y: e.y,
    r: e.r,
    vx: dir * (150 + g.rng() * 90),
    vy: 190 + g.rng() * 90,
    rot: 0,
    vr: dir * (9 + g.rng() * 6),
    t: 0,
    life: 0.85,
  });
  dots(g, e.x, centerY(e), 6, '#f1ecff', 80, 2.6, 0.4);
  twinkles(g, e.x, centerY(e), 3, '#fff3b8');
  if (e.wave) g.spawn.killed += 1;
  if (!countDrop) return;
  g.dropCount += 1;
  if (g.boxes.length < DROP.max && (g.rng() < DROP.chance || g.dropCount >= DROP.pity)) {
    g.dropCount = 0;
    dropBox(g, e.x, centerY(e), ATTACK_TYPES[Math.floor(g.rng() * ATTACK_TYPES.length)]);
  }
}

function dropBox(g, x, y, type, life = DROP.life) {
  g.boxes.push({ type, x: clamp(x, 22, g.w - 22), y: Math.max(8, y), vy: 90, t: 0, life });
}

function explode(g, x, y, blast, damage) {
  addFx(g, { k: 'blast', x, y, r: blast, life: 0.4 });
  dots(g, x, y, 12, '#ffb45a', blast * 2.2, 2.6, 0.5);
  g.shake = Math.max(g.shake, 0.35);
  for (const e of g.enemies) {
    if (e.dead) continue;
    if (Math.hypot(e.x - x, centerY(e) - y) < blast + e.r) knockOut(g, e, e.x >= x ? 1 : -1);
  }
  const b = g.boss;
  if (b && b.state !== 'dying' && Math.hypot(b.x - x, centerY(b) - y) < blast + b.r) {
    hitBoss(g, damage, clamp(x, b.x - b.r, b.x + b.r), y);
  }
}

function updateSlashes(g, dt) {
  const p = g.player;
  for (const s of g.slashes) {
    s.t += dt;
    if (s.t < 0.03 || s.t > 0.17) continue;
    const cx = slashCenter(p, s);
    const cy = slashHeight(s.r);
    for (const e of g.enemies) {
      if (e.dead || s.hit.has(e)) continue;
      if ((e.x - p.x) * s.dir < -6) continue;
      if (Math.hypot(e.x - cx, centerY(e) - cy) < s.r + e.r * 0.7) {
        s.hit.add(e);
        knockOut(g, e, s.dir);
      }
    }
    const b = g.boss;
    if (b && b.state !== 'dying' && !s.hit.has(b) && (b.x + s.dir * b.r - p.x) * s.dir > -6) {
      if (Math.hypot(b.x - cx, centerY(b) - cy) < s.r + b.r * 0.8) {
        s.hit.add(b);
        hitBoss(g, s.damage, b.x - s.dir * b.r * 0.6, 24);
      }
    }
  }
  g.slashes = g.slashes.filter((s) => s.t < 0.26);
}

/*
 * 뼈다귀: 부메랑처럼 던진다. 적이나 보스에게 맞으면 튕겨서, 맞지 않으면 끝까지 날아간 뒤 푸들에게 돌아온다.
 * 푸들이 받으면 wait 초 뒤에 바라보는 쪽으로 다시 던진다. 10단계에서는 두 개를 0.5초 간격으로 던진다.
 * 돌아오는 길에 닿은 일반 적도 무찌른다. 보스는 한 번 던질 때 한 번만 맞는다.
 */
function updateBones(g, dt, st) {
  const p = g.player;
  const a = g.attack;
  while (g.bones.length < st.count) g.bones.push({ state: 'held', wait: st.wait, x: p.x, y: 25, dir: p.dir, dist: 0, t: 0 });
  for (const b of g.bones) {
    b.t += dt;
    if (b.state === 'held') {
      b.wait -= dt;
      b.x = p.x;
      if (b.wait <= 0 && g.time - (a.lastThrow ?? -9) >= 0.5) {
        b.state = 'out';
        b.dir = p.dir;
        b.x = p.x + b.dir * 12;
        b.dist = 0;
        b.bossHit = false;
        a.lastThrow = g.time;
        setPose(p, 'throw', 0.2);
      }
    } else if (b.state === 'out') {
      const d = st.speed * dt;
      b.x += b.dir * d;
      b.dist += d;
      let hit = false;
      for (const e of g.enemies) {
        if (e.dead) continue;
        if (Math.abs(e.x - b.x) < st.radius + e.r && Math.abs(centerY(e) - b.y) < st.radius + e.r + 12) {
          knockOut(g, e, b.dir);
          hit = true;
          break;
        }
      }
      const boss = g.boss;
      if (!hit && !b.bossHit && boss && boss.state !== 'dying') {
        if (Math.abs(boss.x - b.x) < st.radius + boss.r * 0.85 && Math.abs(centerY(boss) - b.y) < st.radius + boss.r + 8) {
          hitBoss(g, st.damage, b.x, b.y);
          b.bossHit = true;
          hit = true;
        }
      }
      if (hit) twinkles(g, b.x, b.y, 4, '#fff6e0', 70);
      if (hit || b.dist >= st.range || b.x < 6 || b.x > g.w - 6) b.state = 'back';
    } else {
      const dx = p.x - b.x;
      const d = st.speed * 1.15 * dt;
      for (const e of g.enemies) {
        if (e.dead) continue;
        if (Math.abs(e.x - b.x) < st.radius + e.r && Math.abs(centerY(e) - b.y) < st.radius + e.r + 12) {
          knockOut(g, e, Math.sign(dx) || 1);
          twinkles(g, b.x, b.y, 3, '#fff6e0', 60);
        }
      }
      if (Math.abs(dx) <= d + 10) {
        b.state = 'held';
        b.wait = st.wait;
        b.x = p.x;
      } else {
        b.x += Math.sign(dx) * d;
      }
    }
  }
}

function updateShots(g, dt) {
  for (const s of g.shots) {
    s.t += dt;
    s.x += s.vx * dt;
    if (s.x < -50 || s.x > g.w + 50) {
      s.dead = true;
      continue;
    }
    let target = null;
    for (const e of g.enemies) {
      if (e.dead) continue;
      if (Math.abs(e.x - s.x) < s.r + e.r && Math.abs(centerY(e) - s.y) < s.r + e.r + 12) {
        target = e;
        break;
      }
    }
    const b = g.boss;
    let onBoss = false;
    if (!target && b && b.state !== 'dying') {
      onBoss = Math.abs(b.x - s.x) < s.r + b.r * 0.85 && Math.abs(centerY(b) - s.y) < s.r + b.r + 8;
    }
    if (!target && !onBoss) continue;
    s.dead = true;
    explode(g, s.x, s.y, s.blast, s.damage);
  }
  g.shots = g.shots.filter((s) => !s.dead);
  g.enemies = g.enemies.filter((e) => !e.dead);
}

/* ---------- 상자 ---------- */

function updateBoxes(g, dt) {
  const p = g.player;
  const a = g.attack;
  for (const b of g.boxes) {
    b.t += dt;
    // 떨어진 자리에서 살짝 튀어 올랐다가 푸들 가슴 높이에 떠 있는다.
    if (b.t < 0.45) {
      b.y += b.vy * dt;
      b.vy -= 260 * dt;
    } else {
      b.y += (15 - b.y) * Math.min(1, dt * 6);
    }
    if (b.t > 0.45 && Math.abs(p.x - b.x) < 15) {
      b.dead = true;
      if (a.type === b.type) a.level = Math.min(MAX_LEVEL, a.level + 1);
      else {
        a.type = b.type;
        a.level = 1;
      }
      a.timer = attackStats(a.type, a.level).period * 0.5;
      p.cast = 0;
      ring(g, b.x, 22, 6, 34, '#fff1b0', 0.4, 2.4);
      twinkles(g, b.x, 22, 8, '#fff1b0', 90);
      const both = a.level >= MAX_LEVEL ? ' · 양쪽' : '';
      floatText(g, p.x, 58, `${ATTACK_NAMES[a.type]} ${a.level}단계${both}`);
      g.events.push({ type: 'attack', value: a.level, attack: a.type });
    } else if (b.t > b.life) {
      b.dead = true;
      dots(g, b.x, b.y, 5, '#cfd3ff', 40, 2, 0.35);
    }
  }
  g.boxes = g.boxes.filter((b) => !b.dead);
}

/* ---------- 일반 적 ---------- */

function pickKind(g, mix) {
  let total = 0;
  for (const m of mix) total += m.weight;
  let x = g.rng() * total;
  for (const m of mix) {
    x -= m.weight;
    if (x <= 0) return m.kind;
  }
  return mix[0].kind;
}

function spawnEnemy(g, kind, side, index, wave) {
  const def = ENEMIES[kind];
  const e = {
    kind,
    zone: g.cfg.zone,
    x: side > 0 ? g.w + 22 + index * 26 : -22 - index * 26,
    y: 0,
    vx: 0,
    vy: 0,
    r: def.r,
    dir: -side,
    speed: def.speed * g.cfg.speed * (0.92 + g.rng() * 0.16),
    mul: g.cfg.speed,
    t: g.rng() * 10,
    state: 'move',
    st: 0,
    wait: 0.2 + g.rng() * 0.3,
    alt: 26 + g.rng() * 14,
    throws: 0,
    bounce: 0,
    bvx: 0,
    wave,
  };
  if (kind === 'magpie') {
    e.state = 'cruise';
    e.y = e.alt;
  }
  g.enemies.push(e);
}

function updateSpawner(g, dt) {
  const sp = g.spawn;
  const c = g.cfg;
  sp.timer -= dt;
  if (sp.left <= 0 || sp.timer > 0 || g.enemies.length >= c.maxAlive) return;
  const kind = pickKind(g, c.mix);
  const limit = kind === 'cat' || kind === 'raccoon' ? 2 : c.groupMax;
  const n = Math.min(sp.left, 1 + Math.floor(g.rng() * limit));
  const side = g.rng() < c.leftChance ? -1 : 1;
  for (let i = 0; i < n; i += 1) spawnEnemy(g, kind, side, i, true);
  sp.left -= n;
  sp.timer = c.interval * (0.7 + 0.45 * n) * (0.85 + g.rng() * 0.3);
}

function updateEnemies(g, dt) {
  const p = g.player;
  for (const e of g.enemies) {
    e.t += dt;
    const dx = p.x - e.x;
    const toward = dx >= 0 ? 1 : -1;
    const onScreen = e.x > 12 && e.x < g.w - 12;

    if (e.bounce > 0) {
      e.bounce -= dt;
      e.x += e.bvx * dt;
      if (e.kind === 'cat') e.state = 'move';
    } else if (e.kind === 'pigeon') {
      e.dir = toward;
      e.x += toward * e.speed * dt;
    } else if (e.kind === 'sparrow') {
      if (e.y <= 0 && e.vy <= 0) {
        e.y = 0;
        e.vx = 0;
        e.wait -= dt;
        if (e.wait <= 0) {
          e.dir = toward;
          e.vy = 150;
          e.vx = toward * e.speed;
        }
      } else {
        e.vy -= GRAVITY * dt;
      }
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      if (e.y < 0) {
        e.y = 0;
        e.vy = 0;
        e.vx = 0;
        e.wait = 0.3 / e.mul;
      }
    } else if (e.kind === 'magpie') {
      e.dir = toward;
      if (e.state === 'cruise') {
        e.x += toward * e.speed * dt;
        e.y = e.alt + Math.sin(e.t * 3) * 7;
        if (Math.abs(dx) < 105) e.state = 'dive';
      } else {
        e.x += toward * e.speed * 1.15 * dt;
        e.y = Math.max(9 + Math.sin(e.t * 5) * 3, e.y - 85 * dt);
      }
    } else if (e.kind === 'cat') {
      if (e.state === 'move') {
        e.dir = toward;
        e.x += toward * e.speed * dt;
        if (Math.abs(dx) < 150 && onScreen) {
          e.state = 'wind';
          e.st = 0.75;
          e.dashDir = toward;
          e.dashEnd = e.x + toward * 205;
        }
      } else if (e.state === 'wind') {
        e.st -= dt;
        if (e.st <= 0) e.state = 'dash';
      } else if (e.state === 'dash') {
        e.x += e.dashDir * 250 * Math.sqrt(e.mul) * dt;
        if ((e.dashEnd - e.x) * e.dashDir <= 0 || e.x < -30 || e.x > g.w + 30) {
          e.state = 'rest';
          e.st = 0.8;
        }
      } else {
        e.st -= dt;
        if (e.st <= 0) e.state = 'move';
      }
    } else if (e.kind === 'raccoon') {
      e.dir = toward;
      if (e.state === 'move') {
        e.x += toward * e.speed * dt;
        if (Math.abs(dx) < 185 && onScreen) {
          e.state = 'aim';
          e.st = 0.8;
        }
      } else if (e.state === 'aim') {
        e.st -= dt;
        if (e.st <= 0) {
          g.bullets.push({
            kind: 'nut',
            x0: e.x + toward * 4,
            y0: 20,
            x1: clamp(p.x, 12, g.w - 12),
            h: 62,
            t: 0,
            T: 1.15,
            r: 14,
          });
          e.throws += 1;
          e.state = 'cool';
          e.st = 1.7 / e.mul;
        }
      } else if (e.state === 'cool') {
        e.st -= dt;
        if (e.st <= 0) e.state = e.throws >= 3 ? 'rush' : Math.abs(dx) > 230 ? 'move' : 'aim';
        if (e.state === 'aim') e.st = 0.8;
      } else {
        e.x += toward * e.speed * 1.5 * dt;
      }
    }
    e.x = clamp(e.x, -70, g.w + 70);

    if (Math.abs(p.x - e.x) < e.r * 0.8 + PLAYER.halfW && e.y < PLAYER.height - 8) hurt(g, e.kind);
  }
}

/* ---------- 적이 던지거나 떨어뜨리는 것 ---------- */

function updateBullets(g, dt) {
  const p = g.player;
  for (const b of g.bullets) {
    b.t += dt;
    if (b.t < b.T) continue;
    b.dead = true;
    ring(g, b.x1, 2, 4, b.r + 6, '#ffb0a0', 0.3, 2);
    dots(g, b.x1, 3, 6, '#e8c9a0', 70, 2.2, 0.4);
    if (Math.abs(p.x - b.x1) < b.r) hurt(g, b.kind === 'nut' ? 'nut' : 'lob');
  }
  g.bullets = g.bullets.filter((b) => !b.dead);

  for (const h of g.hazards) {
    h.t += dt;
    if (h.type !== 'drop' || h.t < h.T) continue;
    h.dead = true;
    ring(g, h.x, 2, 4, h.r + 8, '#ffb0c8', 0.3, 2);
    dots(g, h.x, 4, 6, '#ffd9e6', 90, 2.2, 0.4);
    if (Math.abs(p.x - h.x) < h.r) hurt(g, 'drop');
  }
  g.hazards = g.hazards.filter((h) => !h.dead);
}

/* ---------- 보스 ---------- */

function spawnBoss(g) {
  const c = g.cfg.boss;
  const r = 13 * c.scale;
  g.boss = {
    kind: c.kind,
    final: c.final,
    cfg: c,
    scale: c.scale,
    zone: g.cfg.zone,
    x: g.w + r + 30,
    y: 0,
    r,
    dir: -1,
    hp: c.hp,
    maxHp: c.hp,
    state: 'enter',
    t: 0,
    rest: 0,
    pat: '',
    lastPat: '',
    pt: 0,
    step: 0,
    d: {},
    hitT: 0,
    rage: 0,
    squash: 0,
    chained: false,
  };
  g.events.push({ type: 'boss', value: g.round });
}

function removeHazard(g, mark) {
  const i = g.hazards.indexOf(mark);
  if (i >= 0) g.hazards.splice(i, 1);
}

const PATTERNS = {
  // 내려찍기: 웅크렸다가 푸들이 있던 자리로 뛰어올라 내려찍는다.
  hop(g, b) {
    const d = b.d;
    const c = b.cfg;
    const p = g.player;
    if (d.n === undefined) {
      d.n = c.hops;
      d.first = true;
    }
    if (b.step === 0) {
      const crouch = (d.first ? 0.45 : 0.3) * c.tele;
      b.squash = Math.min(1, b.pt / crouch);
      if (b.pt >= crouch) {
        d.sx = b.x;
        d.tx = clamp(p.x, b.r + 6, g.w - b.r - 6);
        d.T = 0.95 * c.tele;
        d.mark = { type: 'slam', x: d.tx, r: b.r + 10, t: 0, T: d.T };
        g.hazards.push(d.mark);
        b.dir = d.tx >= b.x ? 1 : -1;
        b.step = 1;
        b.pt = 0;
        b.squash = 0;
      }
    } else if (b.step === 1) {
      const s = Math.min(1, b.pt / d.T);
      b.x = lerp(d.sx, d.tx, s);
      b.y = 4 * 105 * s * (1 - s);
      if (s >= 1) {
        b.y = 0;
        removeHazard(g, d.mark);
        g.shake = Math.max(g.shake, 0.8);
        ring(g, b.x, 2, b.r * 0.6, b.r + 30, '#fff0d0', 0.35, 3);
        dots(g, b.x - b.r, 3, 6, '#e9e0d0', 110, 2.8, 0.45);
        dots(g, b.x + b.r, 3, 6, '#e9e0d0', 110, 2.8, 0.45);
        if (Math.abs(p.x - b.x) < b.r + 10) hurt(g, 'slam');
        d.n -= 1;
        d.first = false;
        b.step = 2;
        b.pt = 0;
      }
    } else if (b.pt >= (d.n > 0 ? 0.2 : 0.5)) {
      if (d.n <= 0) return true;
      b.step = 0;
      b.pt = 0;
    }
    return false;
  },

  // 던지기: 푸들 쪽으로 포물선을 그리며 던진다. 떨어질 자리가 땅에 표시된다.
  lob(g, b) {
    const d = b.d;
    const c = b.cfg;
    const p = g.player;
    if (b.step === 0) {
      b.squash = Math.min(1, b.pt / (0.5 * c.tele)) * 0.6;
      if (b.pt >= 0.5 * c.tele) {
        d.fired = 0;
        d.next = 0;
        b.step = 1;
        b.pt = 0;
        b.squash = 0;
      }
    } else if (b.step === 1) {
      if (b.pt >= d.next) {
        const spread = d.fired === 0 ? 0 : (g.rng() - 0.5) * 150;
        g.bullets.push({
          kind: b.kind,
          x0: b.x + b.dir * b.r * 0.4,
          y0: b.r * 1.5,
          x1: clamp(p.x + spread, 12, g.w - 12),
          h: 70 + g.rng() * 30,
          t: 0,
          T: 1.15,
          r: 15,
        });
        d.fired += 1;
        d.next += 0.24;
        if (d.fired >= c.lobs) {
          b.step = 2;
          b.pt = 0;
        }
      }
    } else if (b.pt >= 0.55) {
      return true;
    }
    return false;
  },

  // 돌진: 땅에 표시한 구간을 빠르게 달린다. 벽 쪽에는 늘 피할 자리가 남는다.
  charge(g, b, dt) {
    const d = b.d;
    const c = b.cfg;
    const p = g.player;
    if (d.dir === undefined) {
      d.dir = p.x >= b.x ? 1 : -1;
      let end = b.x + d.dir * 130;
      end = d.dir < 0 ? Math.max(end, 64 + b.r) : Math.min(end, g.w - 64 - b.r);
      if ((end - b.x) * d.dir < 50) {
        // 달릴 자리가 없으면 내려찍기로 바꾼다.
        b.pat = 'hop';
        b.d = {};
        return false;
      }
      d.end = end;
      d.T = 1.1 * c.tele;
      d.mark = { type: 'lane', x0: b.x, x1: end + d.dir * b.r * 0.85, t: 0, T: d.T };
      g.hazards.push(d.mark);
      b.dir = d.dir;
    }
    if (b.step === 0) {
      b.squash = Math.min(1, b.pt / d.T) * 0.5;
      if (b.pt >= d.T) {
        b.step = 1;
        b.squash = 0;
      }
    } else if (b.step === 1) {
      b.x += d.dir * 560 * dt;
      if (g.rng() < 0.5) dots(g, b.x - d.dir * b.r, 4, 1, '#e9e0d0', 60, 3, 0.35);
      if ((d.end - b.x) * d.dir <= 0) {
        b.x = d.end;
        removeHazard(g, d.mark);
        g.shake = Math.max(g.shake, 0.45);
        b.step = 2;
        b.pt = 0;
      }
    } else if (b.pt >= 0.7) {
      return true;
    }
    return false;
  },

  // 졸개 소환: 화면 양쪽에서 일반 적이 들어온다.
  summon(g, b) {
    const c = b.cfg;
    if (b.step === 0) {
      b.squash = -Math.min(1, b.pt / (0.7 * c.tele)) * 0.5;
      if (b.pt >= 0.7 * c.tele) {
        for (let i = 0; i < c.minions; i += 1) {
          spawnEnemy(g, pickKind(g, g.cfg.mix), i % 2 === 0 ? 1 : -1, i >> 1, false);
        }
        ring(g, b.x, b.r, b.r * 0.5, b.r * 1.8, '#d9c8ff', 0.5, 2.5);
        b.step = 1;
        b.pt = 0;
        b.squash = 0;
      }
    } else if (b.pt >= 0.5) {
      return true;
    }
    return false;
  },

  // 낙하: 푸들이 있는 자리를 따라 하나씩 떨어뜨린다. 계속 움직여야 한다.
  rain(g, b) {
    const d = b.d;
    const c = b.cfg;
    const p = g.player;
    if (b.step === 0) {
      b.squash = -Math.min(1, b.pt / 0.5) * 0.4;
      if (b.pt >= 0.5) {
        d.made = 0;
        d.next = 0;
        b.step = 1;
        b.pt = 0;
      }
    } else if (b.step === 1) {
      if (b.pt >= d.next) {
        g.hazards.push({
          type: 'drop',
          kind: b.kind,
          x: clamp(p.x + (g.rng() - 0.5) * 32, 12, g.w - 12),
          r: 15,
          t: 0,
          T: 0.95 * c.tele,
        });
        d.made += 1;
        d.next += 0.4;
        if (d.made >= c.drops) {
          b.step = 2;
          b.pt = 0;
          b.squash = 0;
        }
      }
    } else if (b.pt >= 0.9) {
      return true;
    }
    return false;
  },

  // 장막: 빈틈 한 곳만 남기고 화면 전체에 줄지어 떨어뜨린다. 빈틈으로 가야 한다.
  curtain(g, b) {
    const d = b.d;
    const c = b.cfg;
    const p = g.player;
    if (b.step === 0) {
      b.squash = -Math.min(1, b.pt / 0.4) * 0.5;
      if (b.pt >= 0.4) {
        // 빈틈은 푸들이 보스를 지나지 않고 갈 수 있는 쪽에 둔다.
        const left = p.x < b.x;
        const lo = left ? 46 : Math.max(46, b.x + b.r + 34);
        const hi = left ? Math.min(g.w - 46, b.x - b.r - 34) : g.w - 46;
        const off = (60 + g.rng() * 60) * (g.rng() < 0.5 ? -1 : 1);
        let gap = p.x + off;
        if (gap < lo || gap > hi) gap = p.x - off;
        gap = hi > lo ? clamp(gap, lo, hi) : clamp(p.x, 46, g.w - 46);
        const cols = [];
        for (let x = 20; x <= g.w - 19; x += 40) if (Math.abs(x - gap) >= 42) cols.push(x);
        if (g.rng() < 0.5) cols.reverse();
        cols.forEach((x, i) => {
          g.hazards.push({ type: 'drop', kind: b.kind, x, r: 15, t: 0, T: 1.3 * c.tele + i * 0.06 });
        });
        d.end = 1.3 * c.tele + cols.length * 0.06 + 0.35;
        b.step = 1;
        b.pt = 0;
        b.squash = 0;
      }
    } else if (b.pt >= d.end) {
      return true;
    }
    return false;
  },
};

function choosePattern(g, b) {
  const c = b.cfg;
  let list = c.patterns.filter((id) => !(id === 'summon' && g.enemies.length >= 4));
  if (list.length > 1) list = list.filter((id) => id !== b.lastPat);
  let total = 0;
  const weights = list.map((id) => {
    const w = id === c.favorite ? 2 : id === 'summon' ? 0.7 : 1;
    total += w;
    return w;
  });
  let x = g.rng() * total;
  let pick = list[0];
  for (let i = 0; i < list.length; i += 1) {
    x -= weights[i];
    if (x <= 0) {
      pick = list[i];
      break;
    }
  }
  b.pat = pick;
  b.state = 'act';
  b.pt = 0;
  b.step = 0;
  b.d = {};
}

function updateBoss(g, dt) {
  const b = g.boss;
  if (!b) return;
  const p = g.player;
  const c = b.cfg;
  b.t += dt;
  if (b.hitT > 0) b.hitT -= dt;

  if (b.state === 'dying') {
    b.pt += dt;
    if (g.rng() < dt * 22) {
      const x = b.x + (g.rng() - 0.5) * b.r * 1.8;
      const y = g.rng() * b.r * 2;
      dots(g, x, y, 5, '#fff3d0', 100, 3, 0.5);
      ring(g, x, y, 3, 16, '#ffe9a8', 0.3, 2);
    }
    g.shake = Math.max(g.shake, 0.25);
    if (b.pt >= 1.2) bossDown(g);
    return;
  }

  if (c.final) b.rage = b.hp < b.maxHp / 3 ? 2 : b.hp < (b.maxHp * 2) / 3 ? 1 : 0;
  else b.rage = c.rage && b.hp < b.maxHp / 2 ? 1 : 0;

  if (b.state === 'enter') {
    b.x -= 95 * dt;
    b.dir = -1;
    if (b.x <= g.w - b.r - 36) {
      b.state = 'idle';
      b.rest = 0.7;
    }
  } else if (b.state === 'idle') {
    b.dir = p.x >= b.x ? 1 : -1;
    const side = b.x >= p.x ? 1 : -1;
    const tx = clamp(p.x + side * 175, b.r + 14, g.w - b.r - 14);
    b.x += clamp(tx - b.x, -32 * dt, 32 * dt);
    b.rest -= dt * [1, 1.4, 1.9][b.rage];
    if (b.rest <= 0) choosePattern(g, b);
  } else {
    b.pt += dt;
    if (PATTERNS[b.pat](g, b, dt)) {
      b.lastPat = b.pat;
      b.state = 'idle';
      b.squash = 0;
      // 높은 라운드에서는 가끔 쉬지 않고 다음 패턴을 잇는다.
      const chain = (c.combo || b.rage === 2) && !b.chained && g.rng() < (b.rage === 2 ? 0.7 : 0.4);
      b.chained = chain;
      b.rest = chain ? 0.15 : c.rest;
    }
  }

  // 뛰어오른 동안에는 몸에 닿아도 맞지 않는다. 내려찍는 순간의 판정만 있다.
  const airborne = b.state === 'act' && b.pat === 'hop' && b.step === 1;
  if (!airborne && Math.abs(p.x - b.x) < b.r * 0.85 + PLAYER.halfW && hurt(g, b.state === 'act' ? b.pat : 'body')) {
    // 맞으면 보스 몸 밖으로 밀려난다.
    const gap = b.r * 0.85 + PLAYER.halfW + 3;
    const side = p.x >= b.x ? 1 : -1;
    let x = b.x + side * gap;
    if (x < PLAYER.margin || x > g.w - PLAYER.margin) x = b.x - side * gap;
    p.x = clamp(x, PLAYER.margin, g.w - PLAYER.margin);
  }
}

function bossDown(g) {
  const b = g.boss;
  const p = g.player;
  ring(g, b.x, b.r, b.r * 0.4, b.r * 2.6, '#fff1c0', 0.6, 4);
  dots(g, b.x, b.r, 26, '#fff3d0', 220, 3.4, 0.8);
  twinkles(g, b.x, b.r, 14, '#ffe98a', 160);
  g.shake = 1;
  g.boss = null;
  g.phase = 'won';
  g.phaseT = 0;
  // 보스를 이기면 상자 하나가 나오고 체력이 한 칸 돌아온다.
  dropBox(g, b.x, b.r, ATTACK_TYPES[Math.floor(g.rng() * ATTACK_TYPES.length)]);
  if (p.hp < PLAYER.hearts) {
    p.hp += 1;
    floatText(g, p.x, 58, '체력 +1', '#ff9db0');
  }
}

/* ---------- 한 걸음 ---------- */

function updateFx(g, dt) {
  for (const f of g.fx) {
    f.t += dt;
    if (f.k === 'dot' || f.k === 'twinkle') {
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vy -= f.g * dt;
    } else if (f.k === 'text') {
      f.y += f.vy * dt;
    }
  }
  g.fx = g.fx.filter((f) => f.t < f.life);

  for (const c of g.corpses) {
    c.t += dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.vy -= GRAVITY * dt;
    c.rot += c.vr * dt;
  }
  g.corpses = g.corpses.filter((c) => c.t < c.life);
}

function step(g, dt, input) {
  g.time += dt;
  const p = g.player;

  let speed = SCROLL.walk;
  if (g.mode === 'over') speed = 0;
  else if (g.mode === 'play' && (g.phase === 'boss' || g.phase === 'warn')) speed = SCROLL.boss;
  g.scrollSpeed += (speed - g.scrollSpeed) * Math.min(1, dt * 3);
  g.scroll += g.scrollSpeed * dt;

  if (g.shake > 0) g.shake = Math.max(0, g.shake - dt * 3.2);
  if (g.flash > 0) g.flash = Math.max(0, g.flash - dt * 4);
  if (g.banner) {
    g.banner.t += dt;
    if (g.banner.t >= g.banner.life) g.banner = null;
  }

  updatePlayer(g, dt, input);

  if (g.mode === 'play') {
    g.phaseT += dt;
    updateAttack(g, dt);
    updateSlashes(g, dt);
    updateShots(g, dt);
    updateBoxes(g, dt);

    if (g.phase === 'wave') {
      updateSpawner(g, dt);
      if (g.spawn.left <= 0 && g.enemies.length === 0 && g.phaseT > 1) {
        g.phase = 'warn';
        g.phaseT = 0;
        g.banner = { text: '보스 등장', sub: g.cfg.boss.name, t: 0, life: 1.9, warn: true };
      }
    } else if (g.phase === 'warn') {
      if (g.phaseT >= 1.5) {
        g.phase = 'boss';
        g.phaseT = 0;
        spawnBoss(g);
      }
    } else if (g.phase === 'won') {
      if (g.phaseT >= 2.6) {
        if (g.round >= MAX_ROUND) {
          g.mode = 'clear';
          g.overT = 0;
          p.pose = 'cheer';
          p.poseT = 0;
          p.cast = 0;
          g.events.push({ type: 'clear', value: g.round });
        } else {
          startRound(g, g.round + 1, false);
        }
      }
    }

    updateEnemies(g, dt);
    updateBoss(g, dt);
    updateBullets(g, dt);
    g.enemies = g.enemies.filter((e) => !e.dead);
  } else if (g.mode === 'over') {
    g.overT += dt;
  } else if (g.mode === 'clear') {
    g.overT += dt;
    if (g.rng() < dt * 5) {
      const x = g.rng() * g.w;
      const y = 60 + g.rng() * 120;
      twinkles(g, x, y, 7, ['#ffe98a', '#ffb0c8', '#a8e6ff'][Math.floor(g.rng() * 3)], 90);
    }
  }

  updateFx(g, dt);
}
