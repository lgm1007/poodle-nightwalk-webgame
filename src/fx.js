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

function flamePath(ctx, s) {
  ctx.beginPath();
  ctx.moveTo(0, -0.58 * s);
  ctx.bezierCurveTo(0.12 * s, -0.26 * s, 0.5 * s, -0.1 * s, 0.44 * s, 0.2 * s);
  ctx.bezierCurveTo(0.4 * s, 0.46 * s, 0.2 * s, 0.56 * s, 0, 0.56 * s);
  ctx.bezierCurveTo(-0.24 * s, 0.56 * s, -0.46 * s, 0.42 * s, -0.44 * s, 0.14 * s);
  ctx.bezierCurveTo(-0.42 * s, -0.04 * s, -0.26 * s, -0.1 * s, -0.24 * s, -0.3 * s);
  ctx.bezierCurveTo(-0.14 * s, -0.2 * s, -0.04 * s, -0.3 * s, 0, -0.58 * s);
  ctx.closePath();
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
  } else if (type === 'fire') {
    flamePath(ctx, s * 0.95);
    ctx.fillStyle = '#ff8a3d';
    ctx.fill();
    ctx.translate(0, s * 0.16);
    flamePath(ctx, s * 0.5);
    ctx.fillStyle = '#ffe07a';
    ctx.fill();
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
  fire: { body: '#7a2e27', edge: '#ffa474', dark: '#4d1b18' },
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

// 불을 시전할 때 손 위에 맺히는 불덩이
export function drawFlameOrb(ctx, x, y, r, t) {
  const flick = 1 + Math.sin(t * 40) * 0.08;
  ctx.fillStyle = 'rgba(255,120,40,0.28)';
  ctx.beginPath();
  ctx.arc(x, y, r * 1.7 * flick, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ff7a2e';
  ctx.beginPath();
  ctx.arc(x, y, r * flick, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ffd25a';
  ctx.beginPath();
  ctx.arc(x, y + r * 0.1, r * 0.62, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#fff6d0';
  ctx.beginPath();
  ctx.arc(x, y + r * 0.15, r * 0.3, 0, TAU);
  ctx.fill();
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

export function drawFireball(ctx, x, y, dir, r, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  // 꼬리
  for (let i = 3; i >= 1; i -= 1) {
    const wob = Math.sin(t * 30 + i * 1.7) * r * 0.18;
    ctx.fillStyle = `rgba(255,${110 + i * 20},40,${0.5 - i * 0.1})`;
    ctx.beginPath();
    ctx.arc(-i * r * 0.85, wob, r * (1 - i * 0.2), 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,120,40,0.3)';
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.6, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ff6a26';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ffc44a';
  ctx.beginPath();
  ctx.arc(r * 0.12, 0, r * 0.66, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#fff6d0';
  ctx.beginPath();
  ctx.arc(r * 0.22, 0, r * 0.32, 0, TAU);
  ctx.fill();
  ctx.restore();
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
  if (f.k === 'dot') {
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
      grad.addColorStop(0, `rgba(255,250,220,${0.95 * (1 - k)})`);
      grad.addColorStop(0.45, `rgba(255,170,70,${0.8 * (1 - k)})`);
      grad.addColorStop(1, 'rgba(255,80,30,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(f.x, y, r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1 - k;
    ctx.strokeStyle = '#ffcf7a';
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
