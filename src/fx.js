import { TAU, clamp, easeOut } from './util.js';

/*
 * 공격 이펙트, 상자, 적이 던지는 것, 땅의 예고 표시, 작은 입자 그림.
 * 좌표는 화면 좌표(아래가 +)로 받는다.
 */

// 초승달 윤곽. 오른쪽으로 볼록하다. theta 는 뿔 끝의 각도, d 가 클수록 두껍다.
export function crescentPath(ctx, R, theta = 1.2, d = 0.8) {
  const tx = R * Math.cos(theta);
  const ty = R * Math.sin(theta);
  const dd = R * d;
  const r2 = Math.hypot(tx + dd, ty);
  const phi = Math.atan2(ty, tx + dd);
  ctx.beginPath();
  ctx.arc(0, 0, R, -theta, theta);
  ctx.arc(-dd, 0, r2, phi, -phi, true);
  ctx.closePath();
}

export function starPath(ctx, R, inner = 0.46) {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const a = -Math.PI / 2 + (i / 10) * TAU;
    const r = i % 2 === 0 ? R : R * inner;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
}

// 동그란 사료 한 알
function pellet(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = '#6e3c1c';
  ctx.fill();
  ctx.strokeStyle = '#2a160c';
  ctx.lineWidth = Math.max(0.5, r * 0.22);
  ctx.stroke();
  ctx.fillStyle = '#b9783e';
  ctx.beginPath();
  ctx.arc(x - r * 0.28, y - r * 0.3, r * 0.42, 0, TAU);
  ctx.fill();
}

// 사료 알의 자리(반지름 1 인 원 안). 뭉치와 그릇의 사료에 같이 쓴다.
const CLUMP = [
  [0, 0, 0.5],
  [-0.52, -0.2, 0.42],
  [0.5, -0.28, 0.44],
  [-0.3, 0.5, 0.42],
  [0.36, 0.46, 0.4],
  [0.02, -0.62, 0.38],
  [-0.68, 0.3, 0.3],
  [0.74, 0.14, 0.3],
];

// 사료 뭉치. n 알까지만 그려서 모이는 모습을 나타낸다.
function clump(ctx, x, y, r, rot = 0, n = CLUMP.length) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  for (let i = Math.min(n, CLUMP.length) - 1; i >= 0; i -= 1) {
    const [px, py, pr] = CLUMP[i];
    pellet(ctx, px * r, py * r, pr * r);
  }
  ctx.restore();
}

// 그릇에 담긴 사료(클리어 화면)
export function drawKibblePile(ctx, x, y, w) {
  for (let i = 0; i < 6; i += 1) {
    const k = i / 5 - 0.5;
    pellet(ctx, x + k * w * 1.5, y - 2 - (0.25 - k * k) * w * 0.9 - (i % 2) * 1.5, w * 0.24);
  }
}

// 상자와 화면 표시에 쓰는 공격 그림. s 는 그림의 크기.
export function drawIcon(ctx, type, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  if (type === 'slash') {
    ctx.rotate(-0.5);
    ctx.translate(-s * 0.14, 0);
    crescentPath(ctx, s * 0.5, 1.25, 0.75);
    ctx.fillStyle = '#fff3b0';
    ctx.fill();
  } else if (type === 'kibble') {
    pellet(ctx, -s * 0.22, s * 0.16, s * 0.24);
    pellet(ctx, s * 0.24, s * 0.16, s * 0.24);
    pellet(ctx, 0, -s * 0.2, s * 0.26);
  } else {
    ctx.rotate(-0.6);
    bonePath(ctx, s * 0.6, s * 0.22);
    ctx.fillStyle = '#fff6e0';
    ctx.fill();
  }
  ctx.restore();
}

const BOX = {
  slash: { body: '#3b4288', edge: '#b1baff', dark: '#252a5c' },
  kibble: { body: '#7a4a1e', edge: '#ffc078', dark: '#4a2c12' },
  bone: { body: '#1f5a66', edge: '#86e8da', dark: '#123a44' },
};

// 네모난 상자. wings 가 true 면 작은 날개가 달려 떠 있는 모습으로 그린다.
export function drawBox(ctx, type, x, y, size, t = 0, wings = false) {
  const c = BOX[type] ?? BOX.slash;
  const h = size / 2;
  ctx.save();
  ctx.translate(x, y);
  if (wings) {
    const flap = Math.sin(t * 16) * 0.5;
    ctx.fillStyle = '#f4f1ff';
    ctx.strokeStyle = '#3a3350';
    ctx.lineWidth = 0.7;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * h, -h * 0.3);
      ctx.rotate(side * (-0.5 + flap));
      ctx.beginPath();
      ctx.ellipse(side * h * 0.55, 0, h * 0.62, h * 0.3, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.beginPath();
  ctx.roundRect(-h, -h, size, size, size * 0.16);
  ctx.fillStyle = c.body;
  ctx.fill();
  ctx.strokeStyle = c.edge;
  ctx.lineWidth = Math.max(0.9, size * 0.07);
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(-h + size * 0.14, -h + size * 0.14, size * 0.72, size * 0.72, size * 0.1);
  ctx.fillStyle = c.dark;
  ctx.fill();
  drawIcon(ctx, type, 0, 0, size * 0.62);
  ctx.restore();
}

// 사료를 모을 때 손 위에 쌓이는 뭉치. k 는 모은 정도 0~1.
export function drawKibbleOrb(ctx, x, y, k, t) {
  const r = 2.5 + k * 6;
  ctx.fillStyle = `rgba(255,232,190,${0.26 + k * 0.16})`;
  ctx.beginPath();
  ctx.arc(x, y, r * 1.6, 0, TAU);
  ctx.fill();
  // 모이는 중인 알들이 바깥에서 날아든다.
  for (let i = 0; i < 4; i += 1) {
    const u = (t * 2.2 + i / 4) % 1;
    const a = i * 1.7 + t;
    const d = r * (2.6 - u * 2);
    ctx.globalAlpha *= 1 - u * 0.3;
    pellet(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, 1.5);
    ctx.globalAlpha /= 1 - u * 0.3;
  }
  clump(ctx, x, y, r, t * 1.5, 2 + Math.floor(k * 6.99));
}

// 초승달 타격. cx, cy 는 초승달 원의 중심, r 은 반지름, k 는 진행도 0~1.
export function drawSlash(ctx, cx, cy, dir, r, k) {
  const e = easeOut(clamp(k * 1.6, 0, 1));
  const alpha = k < 0.55 ? 1 : 1 - (k - 0.55) / 0.45;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(dir, 1);
  ctx.rotate(-0.55 + e * 0.75);
  const s = 0.78 + e * 0.24;
  ctx.scale(s, s);
  // 지나간 자리의 잔상
  ctx.globalAlpha = alpha * 0.22;
  ctx.save();
  ctx.rotate(-0.4 * (1 - e) - 0.2);
  crescentPath(ctx, r, 1.2, 0.8);
  ctx.fillStyle = '#ffe9a0';
  ctx.fill();
  ctx.restore();
  ctx.globalAlpha = alpha * 0.3;
  crescentPath(ctx, r * 1.08, 1.25, 0.62);
  ctx.fillStyle = '#ffd76a';
  ctx.fill();
  ctx.globalAlpha = alpha;
  crescentPath(ctx, r, 1.2, 0.8);
  const grad = ctx.createLinearGradient(r * 0.3, 0, r, 0);
  grad.addColorStop(0, '#ffe07a');
  grad.addColorStop(0.6, '#fff6c8');
  grad.addColorStop(1, '#ffffff');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.restore();
}

// 던진 사료 뭉치. 돌면서 날아가고 뒤로 부스러기가 흩어진다.
export function drawKibble(ctx, x, y, dir, r, t) {
  for (let i = 1; i <= 3; i += 1) {
    const wob = Math.sin(t * 26 + i * 1.9) * r * 0.35;
    ctx.globalAlpha = 0.75 - i * 0.18;
    pellet(ctx, x - dir * i * r * 0.95, y + wob, r * (0.34 - i * 0.05));
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(255,232,190,0.34)';
  ctx.beginPath();
  ctx.arc(x, y, r * 1.7, 0, TAU);
  ctx.fill();
  clump(ctx, x, y, r * 1.15, t * 12 * dir);
}

// 뼈다귀 윤곽. 가운데가 원점이고 가로로 길다.
function bonePath(ctx, len, thick) {
  const h = len / 2;
  const r = thick * 0.85;
  ctx.beginPath();
  ctx.rect(-h, -thick / 2, len, thick);
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      ctx.moveTo(sx * h + r, sy * r * 0.75);
      ctx.arc(sx * h, sy * r * 0.75, r, 0, TAU);
    }
  }
}

// 뼈다귀. rot 만큼 돌려 그린다. trail 이 0 이 아니면 그쪽으로 잔상을 남긴다.
export function drawBone(ctx, x, y, rot, len = 15, trail = 0) {
  ctx.save();
  ctx.translate(x, y);
  if (trail) {
    for (let i = 1; i <= 3; i += 1) {
      ctx.fillStyle = `rgba(255,246,224,${0.3 - i * 0.08})`;
      ctx.beginPath();
      ctx.arc(-trail * i * len * 0.42, 0, len * (0.42 - i * 0.07), 0, TAU);
      ctx.fill();
    }
  }
  ctx.rotate(rot);
  bonePath(ctx, len * 0.62, len * 0.24);
  ctx.strokeStyle = '#3a2c36';
  ctx.lineWidth = 1.8;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.fillStyle = '#fff6e0';
  ctx.fill();
  ctx.restore();
}

const DANGER = '255,96,112';

// 떨어질 자리 표시. k 가 1 에 가까울수록 진해진다.
export function drawLandMark(ctx, x, y, r, k) {
  ctx.fillStyle = `rgba(${DANGER},${0.1 + k * 0.22})`;
  ctx.beginPath();
  ctx.ellipse(x, y + 1, r, r * 0.26, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = `rgba(${DANGER},${0.55 + k * 0.4})`;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = `rgba(${DANGER},${0.3 + k * 0.4})`;
  ctx.beginPath();
  ctx.ellipse(x, y + 1, r * k, r * 0.26 * k, 0, 0, TAU);
  ctx.fill();
}

// 돌진 구간 표시
export function drawLaneMark(ctx, x0, x1, y, k) {
  const a = Math.min(x0, x1);
  const b = Math.max(x0, x1);
  ctx.fillStyle = `rgba(${DANGER},${0.12 + k * 0.2})`;
  ctx.fillRect(a, y - 2, b - a, 7);
  ctx.strokeStyle = `rgba(${DANGER},${0.6 + k * 0.4})`;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(a, y - 2, b - a, 7);
  // 달리는 방향을 화살표로 보여 준다.
  const dir = x1 >= x0 ? 1 : -1;
  ctx.beginPath();
  for (let x = a + 10; x < b - 6; x += 18) {
    ctx.moveTo(x - dir * 3, y - 0.5);
    ctx.lineTo(x + dir * 3, y + 1.5);
    ctx.lineTo(x - dir * 3, y + 3.5);
  }
  ctx.stroke();
}

// 던지는 것의 색. nut 은 너구리가 던지는 도토리, 나머지는 보스 종류별 색이다.
const BLOB = {
  nut: ['#a8743f', '#6b4526'],
  pigeon: ['#c9cfdb', '#7f879b'],
  sparrow: ['#eadcc4', '#8a4b26'],
  magpie: ['#f3f0e8', '#24212c'],
  cat: ['#f0c088', '#b06a30'],
  raccoon: ['#a8743f', '#6b4526'],
};

// 적이 던진 것. 둥근 덩어리가 돌면서 날아간다.
export function drawBlob(ctx, kind, x, y, r, t) {
  const c = BLOB[kind] ?? BLOB.nut;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(t * 9);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fillStyle = c[0];
  ctx.fill();
  ctx.strokeStyle = '#43343f';
  ctx.lineWidth = 0.9;
  ctx.stroke();
  ctx.fillStyle = c[1];
  ctx.beginPath();
  ctx.arc(0, -r * 0.2, r * 0.95, Math.PI * 1.08, Math.PI * 1.92);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// 하늘에서 떨어지는 것. 꼬리가 달린 덩어리.
export function drawFalling(ctx, kind, x, y, r) {
  const c = BLOB[kind] ?? BLOB.nut;
  const grad = ctx.createLinearGradient(0, y - r * 7, 0, y);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(1, 'rgba(255,200,220,0.45)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.8, y);
  ctx.lineTo(x, y - r * 7);
  ctx.lineTo(x + r * 0.8, y);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = c[0];
  ctx.fill();
  ctx.strokeStyle = '#43343f';
  ctx.lineWidth = 0.9;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.3, 0, TAU);
  ctx.fill();
}

// 작은 입자와 글자. f 의 y 는 땅에서 잰 높이라 floor 를 받아 화면 좌표로 바꾼다.
export function drawParticle(ctx, f, floor, calm) {
  const k = clamp(f.t / f.life, 0, 1);
  const y = floor - f.y;
  if (f.k === 'pellet') {
    ctx.globalAlpha = 1 - k * k * k;
    pellet(ctx, f.x, y, f.size);
  } else if (f.k === 'dot') {
    ctx.globalAlpha = 1 - k * k;
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(f.x, y, f.size * (1 - k * 0.5), 0, TAU);
    ctx.fill();
  } else if (f.k === 'twinkle') {
    const s = f.size * Math.sin(Math.PI * Math.min(1, k * 1.1));
    ctx.globalAlpha = 1 - k * 0.4;
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.moveTo(f.x, y - s);
    ctx.quadraticCurveTo(f.x, y, f.x + s, y);
    ctx.quadraticCurveTo(f.x, y, f.x, y + s);
    ctx.quadraticCurveTo(f.x, y, f.x - s, y);
    ctx.quadraticCurveTo(f.x, y, f.x, y - s);
    ctx.fill();
  } else if (f.k === 'ring') {
    const e = easeOut(k);
    ctx.globalAlpha = 1 - k;
    ctx.strokeStyle = f.color;
    ctx.lineWidth = f.w * (1 - k * 0.6);
    ctx.beginPath();
    ctx.arc(f.x, y, f.r0 + (f.r1 - f.r0) * e, 0, TAU);
    ctx.stroke();
  } else if (f.k === 'blast') {
    const e = easeOut(k);
    const r = f.r * (0.45 + 0.55 * e);
    if (!calm) {
      const grad = ctx.createRadialGradient(f.x, y, 0, f.x, y, r);
      grad.addColorStop(0, `rgba(255,244,220,${0.7 * (1 - k)})`);
      grad.addColorStop(0.5, `rgba(214,160,100,${0.45 * (1 - k)})`);
      grad.addColorStop(1, 'rgba(150,96,50,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(f.x, y, r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1 - k;
    ctx.strokeStyle = '#f0c890';
    ctx.lineWidth = 2.4 * (1 - k * 0.5);
    ctx.beginPath();
    ctx.arc(f.x, y, f.r * e, 0, TAU);
    ctx.stroke();
  } else if (f.k === 'text') {
    ctx.globalAlpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
    ctx.font = '700 9px system-ui, -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(20,14,30,0.85)';
    ctx.lineWidth = 2.4;
    ctx.strokeText(f.text, f.x, y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, y);
  }
  ctx.globalAlpha = 1;
}
