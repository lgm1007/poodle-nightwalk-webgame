import { TAU, clamp, hash } from './util.js';
import { crescentPath, drawBone, drawKibblePile } from './fx.js';

/*
 * 클리어 화면. 산책을 마친 푸들이 집 안 방석 위에 옆으로 누워 잔다.
 */

const FUR = '#b7743c';
const FUR_SHADE = '#925629';
const FUR_LIGHT = '#d9a063';
const LINE = '#3d2314';

const PAD = '#e58f9c';

// 곱슬한 털로 덮인 부드러운 덩어리. 점들을 이은 안쪽을 채우고 점마다 둥근 털 뭉치를 얹는다.
function fluff(ctx, pts, r, fill, line = LINE) {
  if (line) {
    ctx.fillStyle = line;
    ctx.beginPath();
    for (const [x, y, k = 1] of pts) {
      ctx.moveTo(x + r * k + 0.9, y);
      ctx.arc(x, y, r * k + 0.9, 0, TAU);
    }
    ctx.fill();
  }
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (const [x, y] of pts) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  for (const [x, y, k = 1] of pts) {
    ctx.moveTo(x + r * k, y);
    ctx.arc(x, y, r * k, 0, TAU);
  }
  ctx.fill();
}

function curls(ctx, marks, color, lw = 0.8) {
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const [x, y, r, a] of marks) {
    ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    ctx.arc(x, y, r, a, a + 2.5);
  }
  ctx.stroke();
}

// 털로 덮인 다리. 점들을 따라 굵기가 줄어드는 털 뭉치를 촘촘히 이어 윤곽이 곱슬하게 울퉁불퉁하다.
function limb(ctx, pts, r0, r1, fill, seed = 0) {
  const blobs = [];
  let total = 0;
  for (let i = 1; i < pts.length; i += 1) total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  let run = 0;
  let n = 0;
  for (let i = 1; i < pts.length; i += 1) {
    const [ax, ay] = pts[i - 1];
    const [bx, by] = pts[i];
    const len = Math.hypot(bx - ax, by - ay);
    const steps = Math.max(1, Math.round(len / 2.4));
    for (let s = i === 1 ? 0 : 1; s <= steps; s += 1) {
      const k = (run + (len * s) / steps) / total;
      const wob = (hash(seed * 31 + n * 7 + 3) - 0.5) * 1.1;
      const off = (hash(seed * 17 + n * 13 + 1) - 0.5) * 1.2;
      const nx = -(by - ay) / len;
      const ny = (bx - ax) / len;
      blobs.push([ax + ((bx - ax) * s) / steps + nx * off, ay + ((by - ay) * s) / steps + ny * off, r0 + (r1 - r0) * k + wob]);
      n += 1;
    }
    run += len;
  }
  ctx.fillStyle = '#5b3419';
  ctx.beginPath();
  for (const [x, y, r] of blobs) {
    ctx.moveTo(x + r + 0.7, y);
    ctx.arc(x, y, r + 0.7, 0, TAU);
  }
  ctx.fill();
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (const [x, y, r] of blobs) {
    ctx.moveTo(x + r, y);
    ctx.arc(x, y, r, 0, TAU);
  }
  ctx.fill();
  // 털 결
  const light = [];
  const dark = [];
  blobs.forEach(([x, y, r], i) => {
    if (i % 3 === 1) light.push([x - r * 0.2, y - r * 0.35, r * 0.42, 3.2 + hash(seed + i) * 2]);
    if (i % 3 === 2) dark.push([x + r * 0.15, y + r * 0.4, r * 0.4, 0.2 + hash(seed + i * 5) * 1.5]);
  });
  curls(ctx, light, FUR_LIGHT, 0.7);
  curls(ctx, dark, 'rgba(90,50,22,0.55)', 0.7);
}

// 힘이 빠져 놓인 발. rot 방향이 발끝이다. sole이면 분홍 발바닥이 보인다.
function paw(ctx, x, y, rot, fur, sole = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  fluff(
    ctx,
    [
      [-1.5, 0, 1],
      [2, -1.5, 0.82],
      [2.6, 0.6, 0.82],
      [1.6, 2, 0.78],
    ],
    3.5,
    fur,
  );
  if (sole) {
    ctx.fillStyle = PAD;
    ctx.beginPath();
    ctx.ellipse(-0.6, 0.3, 1.9, 2.2, 0, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    for (const [px, py] of [
      [2.9, -2],
      [3.9, 0.4],
      [2.7, 2.6],
    ]) {
      ctx.moveTo(px + 0.95, py);
      ctx.arc(px, py, 0.95, 0, TAU);
    }
    ctx.fill();
  } else {
    ctx.strokeStyle = 'rgba(61,35,20,0.55)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(2.6, -0.9);
    ctx.lineTo(5, -0.6);
    ctx.moveTo(2.8, 1.2);
    ctx.lineTo(5, 1.5);
    ctx.stroke();
  }
  ctx.restore();
}

// 옆으로 누워 배를 내보이고 자는 푸들. 원점은 누운 자리의 바닥 가운데, 머리가 오른쪽이다.
// 다리는 힘을 빼고 왼쪽으로 길게 뻗었고 머리는 뺨을 방석에 대고 얼굴을 이쪽으로 돌렸다.
function drawSleepingPoodle(ctx, x, y, t, scale) {
  const b = Math.sin(t * 1.5); // 숨
  const up = b * 0.9;
  const kick = Math.max(0, Math.sin(t * 0.8 + 1) - 0.86) * 7 * Math.sin(t * 26); // 가끔 뒷발을 움찔한다
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // 방석에 눌린 그림자
  ctx.fillStyle = 'rgba(10,30,36,0.35)';
  ctx.beginPath();
  ctx.ellipse(-6, 2, 58, 7, 0, 0, TAU);
  ctx.fill();

  // 꼬리
  const wag = Math.sin(t * 2) * 1;
  fluff(
    ctx,
    [
      [-36, -20, 0.8],
      [-41, -23 + wag * 0.5, 0.9],
      [-45, -25 + wag, 1],
    ],
    4.2,
    FUR_SHADE,
  );

  // 등 쪽 윤곽을 따라 곱슬한 털이 삐져나온다.
  fluff(
    ctx,
    [
      [16, -27 - up * 0.8, 0.9],
      [6, -31 - up, 1],
      [-5, -32 - up, 0.9],
      [-16, -31 - up, 1],
      [-26, -28 - up * 0.7, 0.9],
    ],
    3.4,
    FUR,
  );
  // 몸통: 옆으로 누워 등이 위쪽, 배가 보는 쪽이다. 숨을 쉴 때 옆구리가 오르내린다.
  fluff(
    ctx,
    [
      [-30, -3],
      [-20, -1],
      [-8, -0.5],
      [4, -1],
      [14, -3],
      [22, -8],
      [24, -15],
      [20, -22 - up * 0.5],
      [11, -26 - up],
      [0, -27.5 - up],
      [-12, -27 - up],
      [-23, -24.5 - up * 0.6],
      [-32, -19],
      [-36, -12],
      [-35, -6],
    ],
    5.2,
    FUR,
  );
  // 털이 얇은 배
  ctx.fillStyle = FUR_LIGHT;
  ctx.beginPath();
  ctx.ellipse(-11, -8.5, 17, 6.6, 0.03, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(240,185,168,0.7)';
  ctx.beginPath();
  ctx.ellipse(-13, -7, 10, 3.6, 0.03, 0, TAU);
  ctx.fill();
  curls(
    ctx,
    [
      [-28, -16, 2.6, 2.6],
      [-20, -21 - up * 0.5, 2.4, 3.6],
      [-10, -19 - up * 0.5, 2.6, 4.4],
      [1, -21 - up * 0.6, 2.4, 3.2],
      [11, -19 - up * 0.5, 2.6, 4],
      [18, -12, 2.4, 5],
      [-4, -25 - up, 2.2, 3.4],
      [-16, -27 - up, 2, 4.2],
      [8, -27 - up, 2, 2.8],
      [-31, -9, 2.2, 1.4],
    ],
    FUR_LIGHT,
  );
  curls(
    ctx,
    [
      [-24, -12, 2.2, 0.4],
      [-14, -15, 2.2, 0.9],
      [-3, -15, 2.4, 0.2],
      [7, -13, 2.2, 1.2],
      [15, -6, 2, 0.6],
      [-27, -4, 1.8, 0.2],
      [6, -3, 1.8, 0.6],
    ],
    'rgba(90,50,22,0.5)',
  );

  // 바닥 쪽 뒷다리: 방석 위로 길게 뻗고 발바닥이 보인다.
  limb(
    ctx,
    [
      [-30, -5],
      [-40, -1],
      [-49, 2 + kick * 0.3],
      [-56, 3.5 + kick],
    ],
    6,
    3.5,
    FUR_SHADE,
    1,
  );
  paw(ctx, -59.5, 4 + kick, Math.PI - 0.15, FUR_SHADE, true);
  // 위쪽 뒷다리: 엉덩이에서 느슨하게 뻗어 아래 다리 위에 걸친다.
  limb(
    ctx,
    [
      [-27, -15 - up * 0.3],
      [-37, -11],
      [-46, -7.5],
      [-54, -6],
    ],
    7.2,
    3.5,
    FUR,
    2,
  );
  paw(ctx, -57.5, -5.8, Math.PI + 0.12, FUR);

  // 바닥 쪽 앞다리: 가슴 아래에서 앞으로 놓였다.
  limb(
    ctx,
    [
      [13, -4],
      [6, 2],
      [-2, 5.5],
      [-9, 7],
    ],
    5.4,
    3.4,
    FUR_SHADE,
    3,
  );
  paw(ctx, -12.5, 7.6, Math.PI - 0.2, FUR_SHADE);
  // 위쪽 앞다리: 어깨에서 늘어져 배 위에 걸친다.
  limb(
    ctx,
    [
      [12, -15 - up * 0.4],
      [4, -9],
      [-5, -4.5],
      [-12, -2.5],
    ],
    6.6,
    3.4,
    FUR,
    4,
  );
  paw(ctx, -15.5, -1.8, Math.PI - 0.25, FUR);

  // 머리 뒤로 넘어간 위쪽 귀
  fluff(
    ctx,
    [
      [34, -27, 0.9],
      [41, -30, 1],
      [49, -29, 1.05],
      [55, -24, 0.95],
    ],
    4.8,
    FUR_SHADE,
  );

  // 목줄
  ctx.beginPath();
  ctx.moveTo(24, -25);
  ctx.quadraticCurveTo(20, -15, 23.5, -4);
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 3.4;
  ctx.stroke();
  ctx.strokeStyle = '#e8504f';
  ctx.lineWidth = 2;
  ctx.stroke();

  // 방석에 펼쳐진 아래쪽 귀
  fluff(
    ctx,
    [
      [40, -3, 0.9],
      [47, -0.5, 1],
      [54, 0.5, 1.05],
      [60, -1, 0.85],
      [57, -5, 0.8],
    ],
    4.8,
    FUR_SHADE,
  );
  curls(
    ctx,
    [
      [46, -1.5, 2.2, 3.4],
      [54, -1, 2.2, 0.4],
      [59, -3, 1.8, 4.4],
      [42, -29, 2.2, 3.4],
      [50, -27, 2.2, 4.6],
    ],
    FUR,
  );

  // 머리: 뺨을 방석에 대고 얼굴을 이쪽으로 돌렸다.
  ctx.save();
  ctx.translate(37, -13.5 + up * 0.12);
  ctx.rotate(1.02 + b * 0.01);
  ctx.scale(1.32, 1.32);
  // 정수리의 풍성한 털
  fluff(
    ctx,
    [
      [-7.5, -8, 0.95],
      [-4.5, -12.6, 1],
      [0.5, -14.4, 1.05],
      [5.5, -12.2, 1],
      [8, -7.6, 0.95],
      [0, -8, 1],
    ],
    4.6,
    FUR,
  );
  // 볼까지 덮은 곱슬한 얼굴 털
  fluff(
    ctx,
    [
      [-8.5, -3, 0.8],
      [-9.5, 2, 0.85],
      [-7, 6.5, 0.8],
      [0, 0, 2.6],
      [7, 6.5, 0.8],
      [9.5, 2, 0.85],
      [8.5, -3, 0.8],
      [0, -5.5, 2.2],
    ],
    3.9,
    FUR,
  );
  fluff(
    ctx,
    [
      [-7.5, -8, 0.95],
      [-4.5, -12.6, 1],
      [0.5, -14.4, 1.05],
      [5.5, -12.2, 1],
      [8, -7.6, 0.95],
      [0, -8, 1],
    ],
    4.6,
    FUR,
    null,
  );
  curls(
    ctx,
    [
      [-4.5, -12, 2.6, 3.6],
      [3.5, -13, 2.4, 4.6],
      [-7.5, -6.5, 2, 2.4],
      [7.5, -6, 2, 5.6],
      [0, -8, 1.8, 1],
      [-9.5, 3, 1.7, 2],
      [9.5, 3, 1.7, 5.4],
    ],
    FUR_LIGHT,
  );
  // 볼의 홍조
  ctx.fillStyle = 'rgba(255,140,140,0.38)';
  ctx.beginPath();
  ctx.ellipse(-7, 2.4, 2.6, 1.9, 0, 0, TAU);
  ctx.ellipse(7, 2.4, 2.6, 1.9, 0, 0, TAU);
  ctx.fill();
  // 감은 눈: 웃는 듯 아래로 휜 선과 속눈썹
  ctx.strokeStyle = '#22161a';
  ctx.lineWidth = 1.35;
  ctx.beginPath();
  ctx.arc(-4.9, -3.4, 2.5, Math.PI * 0.12, Math.PI * 0.88);
  ctx.moveTo(4.9 + 2.5 * Math.cos(Math.PI * 0.12), -3.4 + 2.5 * Math.sin(Math.PI * 0.12));
  ctx.arc(4.9, -3.4, 2.5, Math.PI * 0.12, Math.PI * 0.88);
  ctx.stroke();
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-7.2, -2.4);
  ctx.lineTo(-8.4, -1.6);
  ctx.moveTo(7.2, -2.4);
  ctx.lineTo(8.4, -1.6);
  ctx.stroke();
  // 눈 위로 내려온 털
  curls(
    ctx,
    [
      [-5, -5.4, 2.4, 3.5],
      [5, -5.4, 2.4, 3.4],
    ],
    FUR_SHADE,
    1,
  );
  // 주둥이
  fluff(
    ctx,
    [
      [-3, 4.6, 1],
      [3, 4.6, 1],
      [0, 3, 1],
      [0, 6.6, 0.9],
    ],
    3.9,
    FUR_LIGHT,
  );
  // 살짝 벌어진 입과 혀끝
  const open = 1.1 + b * 0.3;
  ctx.fillStyle = '#6e2434';
  ctx.beginPath();
  ctx.ellipse(0, 6.8, 2.4, open, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 0.6;
  ctx.stroke();
  ctx.fillStyle = '#f08aa0';
  ctx.beginPath();
  ctx.ellipse(0.9, 7.6, 1.6, 1.6 + b * 0.15, 0.25, 0, TAU);
  ctx.fill();
  ctx.stroke();
  // 입꼬리
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(0, 3.2);
  ctx.quadraticCurveTo(-0.4, 5.6, -3.6, 5.6);
  ctx.moveTo(0, 3.2);
  ctx.quadraticCurveTo(0.4, 5.6, 3.6, 5.6);
  ctx.stroke();
  // 코
  ctx.fillStyle = '#22161a';
  ctx.beginPath();
  ctx.moveTo(-2.4, 0.6);
  ctx.quadraticCurveTo(0, -0.6, 2.4, 0.6);
  ctx.quadraticCurveTo(2.2, 3, 0, 3.4);
  ctx.quadraticCurveTo(-2.2, 3, -2.4, 0.6);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.beginPath();
  ctx.ellipse(-0.8, 1, 0.8, 0.5, 0, 0, TAU);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

function drawZ(ctx, x, y, t, calm) {
  ctx.font = '800 10px system-ui, -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 3; i += 1) {
    const k = calm ? (i + 1) / 3.2 : (t * 0.35 + i / 3) % 1;
    ctx.globalAlpha = Math.sin(k * Math.PI) * 0.9;
    ctx.save();
    ctx.translate(x + k * 16 + Math.sin(k * 6 + i) * 3, y - k * 34);
    ctx.scale(0.6 + k * 0.8, 0.6 + k * 0.8);
    ctx.fillStyle = '#dfe6ff';
    ctx.fillText('z', 0, 0);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

export function drawEnding(ctx, g, calm) {
  const { w, h } = g;
  const floor = g.floor;
  const t = calm ? 0 : g.time;
  const cx = w / 2;

  // 벽
  const wall = ctx.createLinearGradient(0, 0, 0, floor);
  wall.addColorStop(0, '#231c30');
  wall.addColorStop(1, '#3a2b3c');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, w, floor);
  ctx.fillStyle = 'rgba(255,255,255,0.025)';
  for (let x = (w % 44) / 2; x < w; x += 44) ctx.fillRect(x, 0, 14, floor);

  // 창문: 밤하늘과 초승달
  const ww = clamp(w * 0.2, 70, 110);
  const wh = ww * 0.86;
  const wx = Math.min(w - ww - 24, cx + w * 0.2);
  const wy = Math.max(18, floor - 150);
  ctx.fillStyle = '#4a3840';
  ctx.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
  const sky = ctx.createLinearGradient(0, wy, 0, wy + wh);
  sky.addColorStop(0, '#0a1030');
  sky.addColorStop(1, '#2a3f78');
  ctx.fillStyle = sky;
  ctx.fillRect(wx, wy, ww, wh);
  for (let i = 0; i < 14; i += 1) {
    const tw = calm ? 0.7 : 0.6 + 0.4 * Math.sin(t * (1 + hash(i)) + i);
    ctx.fillStyle = `rgba(255,250,235,${0.7 * tw})`;
    ctx.fillRect(wx + 4 + hash(i * 7 + 1) * (ww - 8), wy + 4 + hash(i * 13 + 5) * (wh - 8), 1.2, 1.2);
  }
  ctx.save();
  ctx.translate(wx + ww * 0.66, wy + wh * 0.36);
  ctx.fillStyle = 'rgba(236,242,255,0.12)';
  ctx.beginPath();
  ctx.arc(0, 0, 17, 0, TAU);
  ctx.fill();
  ctx.rotate(-0.6);
  crescentPath(ctx, 9, 1.9, 0.55);
  ctx.fillStyle = '#eef3ff';
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#4a3840';
  ctx.fillRect(wx + ww / 2 - 1.5, wy, 3, wh);
  ctx.fillRect(wx, wy + wh / 2 - 1.5, ww, 3);
  ctx.fillRect(wx - 8, wy + wh + 4, ww + 16, 4);
  // 달빛이 바닥에 비친다.
  ctx.fillStyle = 'rgba(190,205,255,0.07)';
  ctx.beginPath();
  ctx.moveTo(wx, wy + wh);
  ctx.lineTo(wx + ww, wy + wh);
  ctx.lineTo(wx + ww - 60, h);
  ctx.lineTo(wx - 110, h);
  ctx.closePath();
  ctx.fill();

  // 벽에 걸어 둔 산책 줄
  const hx = Math.max(26, cx - w * 0.32);
  const hy = Math.max(30, floor - 118);
  ctx.strokeStyle = '#e8504f';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.bezierCurveTo(hx - 12, hy + 30, hx + 14, hy + 44, hx + 3, hy + 62);
  ctx.moveTo(hx, hy);
  ctx.bezierCurveTo(hx + 12, hy + 22, hx + 16, hy + 40, hx + 3, hy + 62);
  ctx.stroke();
  ctx.fillStyle = '#c9b48a';
  ctx.beginPath();
  ctx.arc(hx, hy, 3, 0, TAU);
  ctx.fill();

  // 바닥
  const wood = ctx.createLinearGradient(0, floor, 0, h);
  wood.addColorStop(0, '#5a3d2e');
  wood.addColorStop(1, '#2a1b18');
  ctx.fillStyle = wood;
  ctx.fillRect(0, floor, w, h - floor);
  ctx.fillStyle = '#2c1f24';
  ctx.fillRect(0, floor - 5, w, 5);
  ctx.strokeStyle = 'rgba(20,10,10,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let y = floor + 14; y < h; y += 16) {
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
  }
  ctx.stroke();

  // 따뜻한 조명
  const glow = ctx.createRadialGradient(cx, floor - 10, 10, cx, floor - 10, Math.max(170, w * 0.42));
  glow.addColorStop(0, 'rgba(255,196,120,0.26)');
  glow.addColorStop(1, 'rgba(255,196,120,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // 방석
  const by = floor + 10;
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(cx, by + 9, 100, 12, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#2f6f78';
  ctx.strokeStyle = '#173a42';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(cx, by, 96, 17, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#4a98a0';
  ctx.beginPath();
  ctx.ellipse(cx, by - 5, 84, 11.5, 0, 0, TAU);
  ctx.fill();

  drawSleepingPoodle(ctx, cx + 4, by - 5, t, 1.35);
  drawZ(ctx, cx + 84, by - 62, t, calm);

  // 밥그릇과 뼈다귀
  const bx = cx - 132;
  if (bx > 24) {
    drawKibblePile(ctx, bx, by + 1, 13);
    ctx.fillStyle = '#c94f4f';
    ctx.strokeStyle = '#5a1f24';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(bx - 15, by);
    ctx.lineTo(bx + 15, by);
    ctx.lineTo(bx + 11, by + 10);
    ctx.lineTo(bx - 11, by + 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  if (cx + 128 < w - 16) drawBone(ctx, cx + 128, by + 8, 0.35, 17);

  // 들어올 때 서서히 밝아진다.
  const fade = calm ? 0 : 1 - clamp(g.overT / 0.9, 0, 1);
  if (fade > 0) {
    ctx.fillStyle = `rgba(10,10,11,${fade})`;
    ctx.fillRect(0, 0, w, h);
  }
}
