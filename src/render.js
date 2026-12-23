import { TAU, clamp, lerp } from './util.js';
import { ATTACK_NAMES, MAX_LEVEL, PLAYER, slashHeight, slashOffset } from './config.js';
import { drawBackground } from './background.js';
import { drawEnding } from './ending.js';
import { drawCreature, drawPoodle } from './sprites.js';
import {
  drawBlob,
  drawBox,
  drawFalling,
  drawKibble,
  drawLandMark,
  drawLaneMark,
  drawParticle,
  drawBone,
  drawSlash,
} from './fx.js';

const FONT = 'system-ui, -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';

function shadow(ctx, x, floor, r, height) {
  const k = clamp(1 - height / 140, 0.35, 1);
  ctx.fillStyle = `rgba(0,0,0,${0.28 * k})`;
  ctx.beginPath();
  ctx.ellipse(x, floor + 1, r * k, r * 0.22 * k, 0, 0, TAU);
  ctx.fill();
}

function drawWorld(ctx, g, calm) {
  const F = g.floor;
  const p = g.player;

  // 땅의 예고 표시
  for (const h of g.hazards) {
    const k = clamp(h.t / h.T, 0, 1);
    if (h.type === 'lane') drawLaneMark(ctx, h.x0, h.x1, F, k);
    else drawLandMark(ctx, h.x, F, h.r, k);
  }
  for (const b of g.bullets) drawLandMark(ctx, b.x1, F, b.r, clamp(b.t / b.T, 0, 1));
  for (const e of g.enemies) {
    if (e.kind === 'cat' && e.state === 'wind') drawLaneMark(ctx, e.x, e.dashEnd, F, 1 - e.st / 0.75);
  }

  // 상자
  for (const b of g.boxes) {
    const left = b.life - b.t;
    if (left < 1.5 && !calm && Math.floor(b.t * 9) % 2 === 0) continue;
    const y = F - b.y - 2 + (b.t > 0.45 ? Math.sin(b.t * 3.2) * 1.6 : 0);
    ctx.fillStyle = 'rgba(255,244,190,0.14)';
    ctx.beginPath();
    ctx.arc(b.x, y, 15, 0, TAU);
    ctx.fill();
    shadow(ctx, b.x, F, 9, b.y);
    ctx.globalAlpha = calm && left < 1.5 ? 0.55 : 1;
    drawBox(ctx, b.type, b.x, y, 17, b.t, true);
    ctx.globalAlpha = 1;
  }

  // 날아가는 적
  for (const c of g.corpses) {
    const k = c.t / c.life;
    drawCreature(ctx, {
      kind: c.kind,
      x: c.x,
      y: F - c.y,
      dir: c.vx >= 0 ? -1 : 1,
      t: 0,
      zone: c.zone,
      rot: c.rot,
      alpha: 1 - k * k,
      scale: 1 - k * 0.25,
      vy: 0,
    });
  }

  for (const e of g.enemies) {
    shadow(ctx, e.x, F, e.r, e.y);
    drawCreature(ctx, {
      kind: e.kind,
      x: e.x,
      y: F - e.y,
      dir: e.dir,
      t: e.t,
      zone: e.zone,
      state: e.state,
      vy: e.vy,
      wait: e.kind === 'sparrow' && e.y === 0,
    });
  }

  const b = g.boss;
  if (b) {
    shadow(ctx, b.x, F, b.r * 1.1, b.y);
    if (b.rage > 0) {
      const pulse = calm ? 0.5 : 0.5 + 0.5 * Math.sin(g.time * 8);
      const cy = F - b.y - b.r;
      const R = b.r * (1.7 + 0.12 * pulse);
      const glow = ctx.createRadialGradient(b.x, cy, b.r * 0.5, b.x, cy, R);
      glow.addColorStop(0, `rgba(255,70,110,${0.22 + 0.1 * pulse * b.rage})`);
      glow.addColorStop(1, 'rgba(255,70,110,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(b.x, cy, R, 0, TAU);
      ctx.fill();
    }
    const dying = b.state === 'dying';
    const hit = b.hitT > 0 ? 1 + b.hitT * 0.5 : 1;
    const jitter = dying && !calm ? Math.sin(g.time * 80) * 2 : 0;
    let state = '';
    if (b.state === 'act' && b.pat === 'charge') state = b.step === 0 ? 'wind' : b.step === 1 ? 'dash' : '';
    drawCreature(ctx, {
      kind: b.kind,
      x: b.x + jitter,
      y: F - b.y,
      dir: b.dir,
      t: b.t,
      zone: b.zone,
      scale: b.scale * hit,
      squash: b.squash,
      boss: true,
      final: b.final,
      rage: b.rage,
      state,
      vy: b.y > 0 ? 80 : 0,
      alpha: dying ? 1 - (b.pt / 1.2) * 0.6 : 1,
    });
  }

  // 푸들. 무적 시간에는 깜박인다.
  let alpha = 1;
  if (p.invuln > 0 && g.mode === 'play') alpha = calm ? 0.6 : Math.floor(g.time * 16) % 2 === 0 ? 0.4 : 1;
  ctx.globalAlpha = alpha;
  drawPoodle(ctx, {
    x: p.x,
    y: F,
    dir: p.dir,
    time: g.time,
    walk: p.walk,
    move: p.move,
    pose: p.pose,
    poseT: p.poseT,
    cast: p.cast,
    holding: g.bones.some((b) => b.state === 'held'),
    hurt: p.hurt,
    scale: 0.86,
  });
  ctx.globalAlpha = 1;

  // 공격
  for (const s of g.slashes) {
    drawSlash(ctx, p.x + s.dir * slashOffset(s.r), F - slashHeight(s.r), s.dir, s.r, s.t / 0.26);
  }
  for (const s of g.shots) {
    const dir = s.vx >= 0 ? 1 : -1;
    drawKibble(ctx, s.x, F - s.y, dir, s.r, s.t);
  }
  for (const b of g.bones) {
    if (b.state === 'held') continue;
    const dir = b.state === 'out' ? b.dir : Math.sign(p.x - b.x) || 1;
    drawBone(ctx, b.x, F - b.y, b.t * 20 * dir, 15, dir);
  }

  // 적이 던진 것과 떨어뜨리는 것
  for (const q of g.bullets) {
    const u = clamp(q.t / q.T, 0, 1);
    const x = lerp(q.x0, q.x1, u);
    const y = lerp(q.y0, 0, u) + 4 * q.h * u * (1 - u);
    drawBlob(ctx, q.kind, x, F - y, q.kind === 'nut' ? 4.2 : 6, q.t);
  }
  for (const h of g.hazards) {
    if (h.type !== 'drop') continue;
    const u = clamp(h.t / h.T, 0, 1);
    if (u < 0.35) continue;
    const v = (u - 0.35) / 0.65;
    drawFalling(ctx, h.kind, h.x, lerp(-16, F - 5, v * v), 6);
  }

  for (const f of g.fx) drawParticle(ctx, f, F, calm);
}

function heartPath(ctx, x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.9);
  ctx.bezierCurveTo(x - s * 1.5, y - s * 0.2, x - s * 0.8, y - s * 1.15, x, y - s * 0.35);
  ctx.bezierCurveTo(x + s * 0.8, y - s * 1.15, x + s * 1.5, y - s * 0.2, x, y + s * 0.9);
  ctx.closePath();
}

function label(ctx, text, x, y, size, align = 'left', color = '#f6f1ff', weight = 700) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(14,10,24,0.7)';
  ctx.lineWidth = size * 0.28;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function bar(ctx, x, y, w, h, k, color) {
  ctx.fillStyle = 'rgba(10,8,20,0.55)';
  ctx.beginPath();
  ctx.roundRect(x - 1, y - 1, w + 2, h + 2, h / 2 + 1);
  ctx.fill();
  if (k > 0) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, Math.max(h, w * k), h, h / 2);
    ctx.fill();
  }
}

// 화면 표시: 라운드와 진행도, 체력, 현재 공격과 단계, 보스 체력
function drawHud(ctx, g, W, H) {
  const pad = 10;
  const p = g.player;
  const a = g.attack;

  label(ctx, `라운드 ${g.round}`, pad, pad, 12);
  const progress = g.phase === 'wave' ? g.spawn.killed / g.spawn.total : 1;
  bar(ctx, pad, pad + 18, 62, 3, progress, g.phase === 'wave' ? '#ffe08a' : '#ff8fa0');

  for (let i = 0; i < PLAYER.hearts; i += 1) {
    heartPath(ctx, pad + 5 + i * 12, pad + 32, 4.4);
    ctx.fillStyle = i < p.hp ? '#ff6b82' : 'rgba(10,8,20,0.5)';
    ctx.fill();
    ctx.strokeStyle = i < p.hp ? '#ffd7de' : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  drawBox(ctx, a.type, W - pad - 11, pad + 11, 22);
  const double = a.type === 'bone' && a.level >= MAX_LEVEL ? ' 더블' : '';
  label(ctx, `${ATTACK_NAMES[a.type]} ${a.level}단계${double}`, W - pad - 28, pad, 11, 'right');
  for (let i = 0; i < MAX_LEVEL; i += 1) {
    const x = W - pad - 28 - (MAX_LEVEL - i) * 5.5 + 1.5;
    ctx.fillStyle = i < a.level ? (a.level >= MAX_LEVEL ? '#ffd257' : '#f6f1ff') : 'rgba(10,8,20,0.5)';
    ctx.beginPath();
    ctx.roundRect(x, pad + 17, 4, 4, 1);
    ctx.fill();
  }

  const b = g.boss;
  if (b) {
    const bw = Math.min(W - pad * 2, 230);
    bar(ctx, (W - bw) / 2, pad + 48, bw, 5, b.hp / b.maxHp, b.rage ? '#ff4266' : '#ff7d8e');
  }

  const n = g.banner;
  if (n) {
    const alpha = Math.min(1, n.t * 5, (n.life - n.t) * 3);
    ctx.globalAlpha = clamp(alpha, 0, 1);
    const y = Math.max(pad + 62, H * 0.27);
    label(ctx, n.text, W / 2, y, 22, 'center', n.warn ? '#ffb3bf' : '#fff6dc', 800);
    if (n.sub) label(ctx, n.sub, W / 2, y + 28, 11, 'center', '#e6def5', 600);
    ctx.globalAlpha = 1;
  }
}

/*
 * view: { k(캔버스 픽셀 / 칸), ratio(캔버스 픽셀 / CSS 픽셀), hud(화면 표시 배율), cssW, cssH }
 * calm 이 true 면 화면 흔들림과 번쩍임을 뺀다.
 */
export function render(ctx, g, view, calm) {
  ctx.setTransform(view.k, 0, 0, view.k, 0, 0);
  ctx.globalAlpha = 1;
  if (g.mode === 'clear') {
    // 클리어 화면은 집 안이다. 화면 표시도 그리지 않는다.
    drawEnding(ctx, g, calm);
    return;
  }
  drawBackground(ctx, g, calm);

  ctx.save();
  if (!calm && g.shake > 0) {
    const amp = g.shake * g.shake * 4;
    ctx.translate(Math.sin(g.time * 95) * amp, Math.cos(g.time * 71) * amp * 0.6);
  }
  drawWorld(ctx, g, calm);
  ctx.restore();

  if (!calm && g.flash > 0) {
    ctx.fillStyle = `rgba(255,80,105,${g.flash * 0.2})`;
    ctx.fillRect(0, 0, g.w, g.h);
  }

  if (g.mode === 'title') return;
  const u = view.hud * view.ratio;
  ctx.setTransform(u, 0, 0, u, 0, 0);
  drawHud(ctx, g, view.cssW / view.hud, view.cssH / view.hud);
}
