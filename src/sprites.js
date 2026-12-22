import { TAU, clamp, easeOut, lerp } from './util.js';
import { drawFlameOrb, starPath } from './fx.js';

/*
 * 푸들, 일반 적, 보스 그림. 모두 발밑 가운데를 원점으로 하고 오른쪽을 바라보게 그린다.
 * 왼쪽을 볼 때는 부르는 쪽에서 좌우를 뒤집는다.
 * 적은 산책길에서 만나는 동물이다: 비둘기, 참새, 까치, 길고양이, 너구리.
 */

const LINE = '#3a2c36';

// 곱슬한 털 뭉치. 작은 원을 둥글게 겹쳐 올록볼록한 윤곽을 만든다.
export function puff(ctx, cx, cy, r, fill, line = LINE, n = 7, rot = 0, bump = 0.42) {
  const br = r * bump;
  const ringR = r - br * 0.8;
  if (line) {
    ctx.fillStyle = line;
    ctx.beginPath();
    for (let i = 0; i < n; i += 1) {
      const a = rot + (i / n) * TAU;
      const x = cx + Math.cos(a) * ringR;
      const y = cy + Math.sin(a) * ringR;
      ctx.moveTo(x + br + 0.9, y);
      ctx.arc(x, y, br + 0.9, 0, TAU);
    }
    ctx.fill();
  }
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (let i = 0; i < n; i += 1) {
    const a = rot + (i / n) * TAU;
    const x = cx + Math.cos(a) * ringR;
    const y = cy + Math.sin(a) * ringR;
    ctx.moveTo(x + br, y);
    ctx.arc(x, y, br, 0, TAU);
  }
  ctx.moveTo(cx + ringR, cy);
  ctx.arc(cx, cy, ringR, 0, TAU);
  ctx.fill();
}

function limb(ctx, x0, y0, x1, y1, w, color, line = LINE) {
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.strokeStyle = line;
  ctx.lineWidth = w + 1.7;
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.stroke();
}

function disc(ctx, x, y, r, fill, line = LINE, lw = 0.9) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
  if (line) {
    ctx.strokeStyle = line;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}

function oval(ctx, x, y, rx, ry, fill, line = LINE, lw = 0.9, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
  if (line) {
    ctx.strokeStyle = line;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}

// 점을 이은 도형
function poly(ctx, points, fill, line = LINE, lw = 0.9) {
  ctx.beginPath();
  for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (line) {
    ctx.strokeStyle = line;
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

/* ---------- 푸들 ---------- */

// 갈색 푸들. 온몸이 곱슬한 털로 덮여 있다.
const FUR = '#b7743c';
const FUR_SHADE = '#925629';
const FUR_LIGHT = '#d9a063';
const PLINE = '#3d2314';
const NOSE = '#22161a';

// 곱슬한 털 결을 나타내는 작은 호
function curls(ctx, marks, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 0.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const [x, y, r, a] of marks) {
    ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    ctx.arc(x, y, r, a, a + 2.4);
  }
  ctx.stroke();
}

function poodleLeg(ctx, hx, hy, phase, stride, back) {
  const fx = hx + Math.sin(phase) * 5.5 * stride;
  const fy = -Math.max(0, Math.cos(phase)) * 3.2 * stride;
  const fur = back ? FUR_SHADE : FUR;
  limb(ctx, hx, hy, fx - 0.4, fy - 3.4, 4.6, fur, PLINE);
  oval(ctx, fx + 1.9, fy - 1.7, 4.1, 2.3, fur, PLINE);
  puff(ctx, fx - 0.2, fy - 5.2, 4.9, fur, PLINE, 7, phase * 0.3);
}

function poodleArm(ctx, sx, sy, angle, back) {
  const len = 9.5;
  const hx = sx + Math.sin(angle) * len;
  const hy = sy + Math.cos(angle) * len;
  const fur = back ? FUR_SHADE : FUR;
  limb(ctx, sx, sy, hx, hy, 3.8, fur, PLINE);
  disc(ctx, hx, hy, 2.5, fur, PLINE);
  puff(ctx, lerp(sx, hx, 0.6), lerp(sy, hy, 0.6), 4, fur, PLINE, 7, angle);
  return [hx, hy];
}

function poodleEye(ctx, x, y, kind) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = NOSE;
  ctx.lineWidth = 1.1;
  if (kind === 'shut') {
    ctx.beginPath();
    ctx.moveTo(x - 1.5, y - 1.3);
    ctx.lineTo(x + 0.9, y);
    ctx.lineTo(x - 1.5, y + 1.3);
    ctx.stroke();
  } else if (kind === 'happy') {
    ctx.beginPath();
    ctx.arc(x, y + 0.7, 1.6, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  } else if (kind === 'x') {
    ctx.beginPath();
    ctx.moveTo(x - 1.4, y - 1.4);
    ctx.lineTo(x + 1.4, y + 1.4);
    ctx.moveTo(x + 1.4, y - 1.4);
    ctx.lineTo(x - 1.4, y + 1.4);
    ctx.stroke();
  } else {
    oval(ctx, x, y, 1.5, 1.8, NOSE, null);
    disc(ctx, x + 0.5, y - 0.65, 0.6, '#ffffff', null);
  }
}

/*
 * o: { x, y, dir, time, walk, move, pose, poseT, cast, attack, hurt, scale }
 * pose: walk | slash | star | release | down | cheer
 */
export function drawPoodle(ctx, o) {
  const t = o.time;
  const sw = Math.sin(o.walk);
  const stride = 0.6 + o.move * 0.4;
  const k = clamp(o.poseT, 0, 1);
  let lean = 0.05 + o.move * 0.08;
  let armF = sw * 0.7 * stride;
  let armB = -sw * 0.7 * stride;
  let eye = Math.sin(t * 0.9) > 0.985 ? 'happy' : 'open';
  let hop = 0;
  let mouthOpen = false;
  const wand = o.attack === 'star';

  if (wand) armF = 1.05 + sw * 0.1;
  if (o.pose === 'slash') {
    const e = easeOut(k);
    armF = lerp(3.0, 0.3, e);
    armB = -0.9;
    lean += 0.26 * Math.sin(e * Math.PI);
  } else if (o.pose === 'star') {
    armF = lerp(2.5, 1.2, easeOut(k));
    lean += 0.06;
  } else if (o.pose === 'release') {
    armF = 1.55;
    armB = 1.35;
    lean -= 0.22 * (1 - k);
    mouthOpen = true;
  }
  if (o.cast > 0 && o.pose !== 'release') {
    const c = Math.min(1, o.cast * 4);
    armF = lerp(armF, 1.5 + Math.sin(t * 22) * 0.05, c);
    armB = lerp(armB, 1.9 + Math.sin(t * 19) * 0.05, c);
    lean -= 0.07 * c;
  }
  if (o.hurt > 0) {
    armF = 2.6;
    armB = -2.3;
    lean = -0.3;
    eye = 'shut';
    mouthOpen = true;
  }
  if (o.pose === 'cheer') {
    armF = 2.85 + Math.sin(t * 10) * 0.2;
    armB = 2.6 - Math.sin(t * 10) * 0.2;
    hop = Math.abs(Math.sin(t * 5)) * 7;
    eye = 'happy';
    mouthOpen = true;
    lean = 0;
  }
  if (o.pose === 'down') {
    eye = 'x';
    armF = 2.0;
    armB = 1.2;
    lean = 0;
  }

  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.scale(o.scale, o.scale);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 1, 13 - hop * 0.5, 2.8, 0, 0, TAU);
  ctx.fill();

  ctx.translate(0, -hop);
  ctx.scale(o.dir, 1);
  if (o.pose === 'down') {
    const d = easeOut(k);
    ctx.translate(-6 * d, -7 * d);
    ctx.rotate(-1.45 * d);
  }
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const bob = Math.abs(sw) * 1.1 * stride;
  const hipY = -15 + bob * 0.4;

  // 꼬리: 짧은 줄기 끝에 둥근 털 뭉치
  const wag = Math.sin(t * 9) * 1.6;
  const tx = -11.5 + wag;
  const ty = hipY - 10.5;
  ctx.beginPath();
  ctx.moveTo(-4, hipY - 1);
  ctx.quadraticCurveTo(-8.5, hipY - 3, tx, ty);
  ctx.strokeStyle = PLINE;
  ctx.lineWidth = 4.6;
  ctx.stroke();
  ctx.strokeStyle = FUR_SHADE;
  ctx.lineWidth = 2.9;
  ctx.stroke();
  puff(ctx, tx, ty - 1.4, 5.2, FUR, PLINE, 7, t * 2);

  poodleLeg(ctx, -1.8, hipY, o.walk + Math.PI, stride, true);
  poodleLeg(ctx, 1.8, hipY, o.walk, stride, false);

  // 허리 위쪽은 기울기를 따라 함께 돈다.
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(lean);

  poodleArm(ctx, 1.2, -13.4, armB, true);
  limb(ctx, 0, -3, 1, -11, 8.4, FUR, PLINE);
  puff(ctx, 0, -1.4, 7.6, FUR, PLINE, 8, 0.4);
  puff(ctx, 1.4, -12.2, 9.2, FUR, PLINE, 9, 0.2);
  curls(
    ctx,
    [
      [-1.5, -13.5, 2.2, 3.4],
      [4, -10, 2, 0.4],
      [-2, -1.5, 2, 2.8],
      [2.6, 0.2, 1.7, 5.2],
    ],
    FUR_LIGHT,
  );

  // 목줄과 이름표
  ctx.beginPath();
  ctx.moveTo(-1.4, -19.2);
  ctx.lineTo(6.6, -20.2);
  ctx.strokeStyle = PLINE;
  ctx.lineWidth = 3.8;
  ctx.stroke();
  ctx.strokeStyle = '#e8504f';
  ctx.lineWidth = 2.3;
  ctx.stroke();
  disc(ctx, 5, -17.4, 1.5, '#ffd257', PLINE, 0.7);

  // 머리
  ctx.save();
  ctx.translate(3.4, -26.6);
  ctx.rotate(-lean * 0.6 + (o.hurt > 0 ? -0.15 : 0));
  puff(ctx, -1, -6.4, 8.8, FUR, PLINE, 9, t * 0.4);
  disc(ctx, 0, 0, 7.2, FUR, PLINE);
  // 머리와 정수리 털 사이의 선을 지운다.
  ctx.fillStyle = FUR;
  ctx.beginPath();
  ctx.arc(-0.6, -3.4, 6.2, 0, TAU);
  ctx.fill();
  // 주둥이도 털로 둥글다.
  puff(ctx, 8.2, 2.2, 4.6, FUR_LIGHT, PLINE, 7, 0.5, 0.36);
  if (mouthOpen) oval(ctx, 8.6, 5.6, 1.9, 1.6, '#e0637a', PLINE, 0.7);
  oval(ctx, 11.6, 0.4, 2.2, 1.8, NOSE, null);
  disc(ctx, 12.2, -0.2, 0.55, 'rgba(255,255,255,0.7)', null);
  ctx.fillStyle = 'rgba(255,150,150,0.4)';
  ctx.beginPath();
  ctx.arc(3.8, 2.8, 1.9, 0, TAU);
  ctx.fill();
  poodleEye(ctx, 3.8, -2.2, eye);
  curls(
    ctx,
    [
      [-3, -8.5, 2.6, 3.6],
      [2.5, -10, 2.2, 4.4],
      [-6, -4.5, 1.8, 2.6],
      [1, -5.6, 1.6, 0.6],
    ],
    FUR_LIGHT,
  );
  // 귀: 길게 늘어진 곱슬 털
  const sway = Math.sin(o.walk + 1) * 0.8 * stride - o.move * 1.2;
  const ears = [
    [-4.8, -2.6, 4.7],
    [-5.8 + sway * 0.5, 3, 5.1],
    [-5.6 + sway, 8.6, 5.3],
  ];
  ctx.fillStyle = PLINE;
  ctx.beginPath();
  for (const [x, y, r] of ears) {
    ctx.moveTo(x + r + 0.9, y);
    ctx.arc(x, y, r + 0.9, 0, TAU);
  }
  ctx.fill();
  ctx.fillStyle = FUR_SHADE;
  ctx.beginPath();
  for (const [x, y, r] of ears) {
    ctx.moveTo(x + r, y);
    ctx.arc(x, y, r, 0, TAU);
  }
  ctx.fill();
  curls(
    ctx,
    [
      [-5, -2, 2.2, 2.6],
      [-6 + sway * 0.5, 3.6, 2.2, 0.2],
      [-5.4 + sway, 9, 2.4, 2.2],
    ],
    FUR,
  );
  ctx.restore();

  // 앞팔과 손에 든 것
  const [hx, hy] = poodleArm(ctx, 2.6, -14, armF, false);
  if (wand) {
    const wx = hx + Math.sin(armF - 0.5) * 9;
    const wy = hy + Math.cos(armF - 0.5) * 9;
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(wx, wy);
    ctx.strokeStyle = PLINE;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.strokeStyle = '#e8d2a8';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.save();
    ctx.translate(wx, wy);
    ctx.rotate(t * 2);
    starPath(ctx, 3.8);
    ctx.fillStyle = '#ffe46b';
    ctx.fill();
    ctx.strokeStyle = PLINE;
    ctx.lineWidth = 0.7;
    ctx.stroke();
    ctx.restore();
  }
  if (o.cast > 0 && o.pose !== 'release') drawFlameOrb(ctx, hx + 4.5, hy - 1, 2 + o.cast * 6.5, t);
  ctx.restore();
  ctx.restore();
}

/* ---------- 일반 적과 보스 ---------- */

// 구역마다 조금씩 다른 몸 색
const TINT = {
  pigeon: ['#9ba4b8', '#8fa0a6', '#a3a8c8', '#b39e98', '#c5cedb'],
  sparrow: ['#b07a45', '#a5784a', '#9c8468', '#bf7a42', '#c4ad92'],
  magpie: ['#3f62a0', '#2f7a72', '#5257b0', '#75508a', '#5578a8'],
  cat: ['#e3a055', '#8f939c', '#5a5560', '#d9bd98', '#ece7df'],
  raccoon: ['#9c8468', '#8d8a70', '#8b8596', '#a9794d', '#b3ada2'],
};

const DARK = 'rgba(24,18,30,0.3)';

function crown(ctx, x, y, w) {
  const h = w * 0.62;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y);
  ctx.lineTo(x - w / 2, y - h * 0.9);
  ctx.lineTo(x - w / 4, y - h * 0.45);
  ctx.lineTo(x, y - h);
  ctx.lineTo(x + w / 4, y - h * 0.45);
  ctx.lineTo(x + w / 2, y - h * 0.9);
  ctx.lineTo(x + w / 2, y);
  ctx.closePath();
  ctx.fillStyle = '#ffd257';
  ctx.fill();
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 0.6;
  ctx.lineJoin = 'round';
  ctx.stroke();
  disc(ctx, x, y - h * 0.32, w * 0.09, '#e2504f', null);
}

// 성난 눈썹
function brow(ctx, x, y, len) {
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 1;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - len, y - len * 0.55);
  ctx.lineTo(x + len, y);
  ctx.stroke();
}

const SPRITES = {
  // 비둘기: 고개를 까딱이며 걸어온다.
  pigeon(ctx, o) {
    const step = Math.sin(o.t * 12);
    const bobX = Math.sin(o.t * 12 + 0.8) * 1.5;
    limb(ctx, -1.6, -4.4, -2.6 + step * 2.2, -0.7, 1.1, '#e88a8a');
    limb(ctx, 2, -4.4, 3 - step * 2.2, -0.7, 1.1, '#e88a8a');
    poly(ctx, [-6.5, -12.5, -15.5, -9.4, -14.6, -6, -6, -6.4], o.color);
    ctx.fillStyle = DARK;
    ctx.fill();
    limb(ctx, 4.6, -12.6, 6.6 + bobX, -18.6, 5.4, o.color);
    oval(ctx, 0, -10, 9.6, 7.3, o.color, LINE, 0.9, -0.12);
    // 목의 초록빛 깃
    ctx.fillStyle = 'rgba(70,190,150,0.5)';
    ctx.beginPath();
    ctx.ellipse(5.6 + bobX * 0.5, -14.6, 2.9, 2.2, -0.9, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(170,110,220,0.35)';
    ctx.beginPath();
    ctx.ellipse(5 + bobX * 0.4, -13, 2.6, 1.6, -0.9, 0, TAU);
    ctx.fill();
    // 날개와 검은 띠 두 줄
    oval(ctx, -2.2, -10.4, 6.6, 4.5, o.color, LINE, 0.8, 0.16);
    ctx.fillStyle = DARK;
    ctx.fill();
    ctx.strokeStyle = 'rgba(30,26,40,0.7)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-5.4, -7.2);
    ctx.lineTo(-2.4, -13.4);
    ctx.moveTo(-8, -8.2);
    ctx.lineTo(-5.6, -13);
    ctx.stroke();
    const hx = 7 + bobX;
    disc(ctx, hx, -19.4, 4.4, o.color);
    poly(ctx, [hx + 3.6, -20.2, hx + 7.6, -18.6, hx + 3.6, -17.6], '#55505c', LINE, 0.7);
    disc(ctx, hx + 3.9, -20.1, 1, '#f3f0ea', null);
    disc(ctx, hx + 1.2, -20.2, 1.6, '#ff9a3d', LINE, 0.6);
    disc(ctx, hx + 1.5, -20.2, 0.7, '#1c1418', null);
    brow(ctx, hx + 1, -22, 1.8);
    if (o.boss) crown(ctx, hx - 0.4, -23.4, 5.4);
  },

  // 참새: 통통 뛰어온다. 뛸 때 늘어나고 내려앉을 때 납작해진다.
  sparrow(ctx, o) {
    const sy = 1 + clamp(o.vy / 420, -0.18, 0.22) - (o.wait ? 0.08 : 0);
    ctx.scale(1 / Math.sqrt(sy), sy);
    limb(ctx, -1.6, -3, -2.2, -0.5, 0.9, '#c98a6a');
    limb(ctx, 2, -3, 2.6, -0.5, 0.9, '#c98a6a');
    poly(ctx, [-5.6, -9.4, -13.4, -14.2, -12.4, -9.8, -6, -5.8], '#6b4a30');
    disc(ctx, 0, -8.4, 8, '#eadcc4');
    // 등과 날개
    ctx.beginPath();
    ctx.arc(0, -8.4, 8, Math.PI * 0.86, Math.PI * 1.62);
    ctx.quadraticCurveTo(1.5, -8.5, -6.9, -4.4);
    ctx.closePath();
    ctx.fillStyle = o.color;
    ctx.fill();
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(50,30,20,0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-5.6, -8);
    ctx.lineTo(-1.6, -11.6);
    ctx.moveTo(-6.2, -10.6);
    ctx.lineTo(-3, -13.4);
    ctx.stroke();
    // 머리: 밤색 정수리, 흰 뺨의 검은 점, 검은 턱
    disc(ctx, 4.6, -13.6, 5.5, '#eadcc4');
    ctx.beginPath();
    ctx.arc(4.6, -13.6, 5.5, Math.PI * 0.95, Math.PI * 1.93);
    ctx.closePath();
    ctx.fillStyle = '#8a4b26';
    ctx.fill();
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 0.9;
    ctx.stroke();
    disc(ctx, 4.4, -12, 1.4, '#2b2027', null);
    disc(ctx, 8.4, -10.4, 1.9, '#2b2027', null);
    poly(ctx, [9.5, -14.8, 13.2, -13.4, 9.5, -12.2], '#3a3138', LINE, 0.6);
    disc(ctx, 7, -15, 1.2, '#17121a', null);
    disc(ctx, 7.3, -15.3, 0.4, '#ffffff', null);
    brow(ctx, 6.8, -17, 1.7);
    if (o.boss) crown(ctx, 3.8, -19.2, 5.8);
  },

  // 까치: 낮게 날아오다가 내려온다. 긴 꼬리와 흰 배.
  magpie(ctx, o) {
    const flap = Math.sin(o.t * 20);
    const f = Math.abs(flap) < 0.18 ? (flap < 0 ? -0.18 : 0.18) : flap;
    const cy = -9;
    poly(ctx, [-5, cy - 1.8, -21, cy - 4.2, -21.6, cy - 0.6, -5, cy + 2], o.color);
    oval(ctx, 0, cy, 8.2, 5.7, '#1f1c26');
    ctx.beginPath();
    ctx.ellipse(-0.6, cy + 1.6, 6, 3.7, 0, 0.1, Math.PI - 0.1);
    ctx.closePath();
    ctx.fillStyle = '#f3f0e8';
    ctx.fill();
    disc(ctx, 7.6, cy - 2.6, 4.5, '#1f1c26');
    poly(ctx, [11.3, cy - 3.6, 16, cy - 2, 11.3, cy - 0.8], '#2b2630', LINE, 0.7);
    disc(ctx, 9, cy - 3.6, 1.3, '#ffffff', null);
    disc(ctx, 9.3, cy - 3.6, 0.65, '#17121a', null);
    brow(ctx, 8.8, cy - 5.6, 1.7);
    // 날개: 검은 깃에 흰 무늬. 날갯짓에 맞춰 위아래로 접힌다.
    ctx.save();
    ctx.translate(-0.6, cy - 1.6);
    ctx.scale(1, f);
    ctx.beginPath();
    ctx.moveTo(3.4, 0);
    ctx.bezierCurveTo(0, -9, -7, -18, -14, -16.5);
    ctx.bezierCurveTo(-12, -11, -9, -4, -5, 0.6);
    ctx.closePath();
    ctx.fillStyle = '#24212c';
    ctx.fill();
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-3.6, -5.4);
    ctx.bezierCurveTo(-6, -10, -9, -14, -12.6, -15.4);
    ctx.bezierCurveTo(-11, -11, -8.6, -6.6, -6, -3.4);
    ctx.closePath();
    ctx.fillStyle = '#f3f0e8';
    ctx.fill();
    ctx.restore();
    if (o.boss) crown(ctx, 7, cy - 7, 4.8);
  },

  // 길고양이: 웅크리고 엉덩이를 흔들다가 달려든다.
  cat(ctx, o) {
    const wind = o.state === 'wind';
    const dash = o.state === 'dash';
    const step = wind || dash ? 0 : Math.sin(o.t * 11);
    const wig = wind ? Math.sin(o.t * 42) * 0.9 : 0;
    const low = wind ? 2.4 : 0;
    const stripe = 'rgba(46,28,20,0.38)';
    ctx.translate(wig, 0);
    // 꼬리
    ctx.beginPath();
    ctx.moveTo(-8.6, -10);
    if (dash) ctx.quadraticCurveTo(-15, -12, -19, -9);
    else ctx.quadraticCurveTo(-17, -11, -14.5 + wig * 1.6, -21.5 + low);
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 4.2;
    ctx.stroke();
    ctx.strokeStyle = o.color;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // 다리
    if (dash) {
      limb(ctx, -6, -7, -13, -3.4, 2.3, o.color);
      limb(ctx, -4, -6.4, -10.4, -1.8, 2.3, o.color);
      limb(ctx, 5, -6.6, 12, -2.6, 2.3, o.color);
      limb(ctx, 7, -7.4, 15, -5, 2.3, o.color);
    } else {
      limb(ctx, -6.4, -6, -6.8 - step * 2, -0.9, 2.3, o.color);
      limb(ctx, -3.6, -6, -3.4 + step * 2, -0.9, 2.3, o.color);
      limb(ctx, 4.4, -6 + low * 0.5, 4.2 + step * 2, -0.9, 2.3, o.color);
      limb(ctx, 7.2, -6 + low * 0.5, 7.6 - step * 2, -0.9, 2.3, o.color);
    }
    oval(ctx, 0, -9.2 + low * 0.4, 10.2, 5.6, o.color, LINE, 0.9, wind ? 0.16 : dash ? -0.06 : 0);
    ctx.strokeStyle = stripe;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (let i = -1; i <= 1; i += 1) {
      ctx.moveTo(-1.5 + i * 3.6, -14.2 + low * 0.3);
      ctx.lineTo(-2.2 + i * 3.6, -10.4 + low * 0.3);
    }
    ctx.stroke();
    // 머리
    const hx = 9.6;
    const hy = dash ? -11.6 : -13.8 + low * 1.5;
    poly(ctx, [hx - 5, hy - 2.6, hx - 3.8, hy - 8.6, hx - 0.6, hy - 4.6], o.color);
    poly(ctx, [hx + 0.4, hy - 4.8, hx + 3.6, hy - 8.8, hx + 5, hy - 2.8], o.color);
    disc(ctx, hx, hy, 5.5, o.color);
    ctx.strokeStyle = stripe;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(hx - 1.6, hy - 5);
    ctx.lineTo(hx - 1.2, hy - 3);
    ctx.moveTo(hx + 0.8, hy - 5.2);
    ctx.lineTo(hx + 0.8, hy - 3.2);
    ctx.stroke();
    oval(ctx, hx + 2.4, hy + 2, 2.9, 2.1, '#f6ecde', null);
    poly(ctx, [hx + 3.6, hy + 0.6, hx + 5.2, hy + 0.6, hx + 4.4, hy + 1.8], '#e88a94', null);
    if (wind) {
      disc(ctx, hx + 1, hy - 1, 1.9, '#e6f07a', LINE, 0.6);
      disc(ctx, hx + 1.2, hy - 1, 1.3, '#17121a', null);
    } else {
      oval(ctx, hx + 1, hy - 1, 1.8, 1.3, '#e6f07a', LINE, 0.6);
      oval(ctx, hx + 1.2, hy - 1, 0.5, 1.2, '#17121a', null);
    }
    brow(ctx, hx + 0.8, hy - 3, 1.9);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(hx + 3.4, hy + 2);
    ctx.lineTo(hx + 8.6, hy + 1);
    ctx.moveTo(hx + 3.4, hy + 2.8);
    ctx.lineTo(hx + 8.4, hy + 3.6);
    ctx.stroke();
    if (o.boss) crown(ctx, hx - 0.4, hy - 6.6, 5.6);
  },

  // 너구리: 멀리 서서 도토리를 던진다. 눈가가 검고 꼬리가 풍성하다.
  raccoon(ctx, o) {
    const moving = o.state === 'move' || o.state === 'rush';
    const step = moving ? Math.sin(o.t * 12) : 0;
    const dark = '#3a2e2c';
    puff(ctx, -9, -6.4, 5.8, o.color, LINE, 7, 0.3);
    ctx.fillStyle = DARK;
    ctx.beginPath();
    ctx.arc(-10.4, -6.8, 3.6, 0, TAU);
    ctx.fill();
    limb(ctx, -2.6, -3.4, -3 + step * 1.7, -0.9, 2.5, dark);
    limb(ctx, 3, -3.4, 3.4 - step * 1.7, -0.9, 2.5, dark);
    oval(ctx, 0, -9.2, 7.9, 7.6, o.color);
    ctx.fillStyle = 'rgba(255,240,214,0.4)';
    ctx.beginPath();
    ctx.ellipse(2.2, -7.6, 4.4, 4.8, 0, 0, TAU);
    ctx.fill();
    // 머리와 귀
    disc(ctx, -2.4, -23.4, 2.4, dark);
    disc(ctx, 5.4, -24.2, 2.4, dark);
    // 볼의 털이 옆으로 퍼져 얼굴이 넓다.
    poly(ctx, [-4.6, -19.6, -7.6, -15.4, -2.6, -13.8], o.color);
    oval(ctx, 2.2, -18.6, 7.2, 6.2, o.color);
    oval(ctx, 5.4, -19, 3.6, 2.5, dark, null, 0, 0.25);
    oval(ctx, 7.4, -16.2, 3.1, 2.3, '#f4e9d8', null);
    disc(ctx, 9.8, -16.8, 1.15, '#17121a', null);
    disc(ctx, 5.8, -19.2, 1.1, '#ffffff', null);
    disc(ctx, 6.1, -19.2, 0.55, '#17121a', null);
    brow(ctx, 5.6, -21.4, 1.9);
    // 팔과 던질 도토리
    const aim = o.state === 'aim' ? 1 : 0;
    const ax = 6.8;
    const ay = -9 - aim * 9;
    limb(ctx, 4.6, -10, ax + 2, ay, 2, dark);
    if (aim) {
      disc(ctx, ax + 2.6, ay - 2.6, 2.7, '#a8743f', LINE, 0.7);
      ctx.fillStyle = '#6b4526';
      ctx.beginPath();
      ctx.arc(ax + 2.6, ay - 3.2, 2.7, Math.PI * 1.08, Math.PI * 1.92);
      ctx.closePath();
      ctx.fill();
    }
    if (o.boss && !o.final) crown(ctx, 1.6, -24.6, 6.6);
    if (o.final) {
      // 마지막 보스는 왕관 대신 별 세 개를 머리 위에 띄운다.
      for (let i = 0; i < 3; i += 1) {
        ctx.save();
        ctx.translate(1.6 + (i - 1) * 6, -29.4 - (i === 1 ? 2 : 0) + Math.sin(o.t * 3 + i) * 0.6);
        ctx.rotate(o.t + i);
        starPath(ctx, i === 1 ? 2.7 : 2);
        ctx.fillStyle = '#ffe46b';
        ctx.fill();
        ctx.strokeStyle = LINE;
        ctx.lineWidth = 0.4;
        ctx.stroke();
        ctx.restore();
      }
    }
  },
};

/*
 * o: { kind, x, y(화면 좌표), dir, t, zone, scale, rot, alpha, boss, final, rage, state, vy, wait }
 */
export function drawCreature(ctx, o) {
  const draw = SPRITES[o.kind];
  if (!draw) return;
  ctx.save();
  ctx.translate(o.x, o.y);
  if (o.alpha !== undefined) ctx.globalAlpha = o.alpha;
  const s = o.scale ?? 1;
  if (o.rot) {
    // 날아갈 때는 몸 가운데를 축으로 돈다.
    ctx.translate(0, -10 * s);
    ctx.rotate(o.rot);
    ctx.translate(0, 10 * s);
  }
  ctx.scale(s * (o.dir || 1), s * (1 - (o.squash || 0) * 0.16));
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  o.color = (TINT[o.kind] ?? TINT.pigeon)[o.zone ?? 0];
  draw(ctx, o);
  ctx.restore();
}
