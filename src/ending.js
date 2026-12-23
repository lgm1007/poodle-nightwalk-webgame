import { TAU, clamp, hash } from './util.js';
import { crescentPath, drawBone, drawKibblePile } from './fx.js';

/*
 * 클리어 화면. 산책을 마친 푸들이 집 안 방석 위에서 배를 드러내고 잔다.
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

// 굽은 다리. 어깨(엉덩이)에서 관절을 지나 발목까지 부드럽게 휜다.
function bentLeg(ctx, x0, y0, kx, ky, x1, y1, w, fur) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(kx, ky, x1, y1);
  ctx.strokeStyle = LINE;
  ctx.lineWidth = w + 1.8;
  ctx.stroke();
  ctx.strokeStyle = fur;
  ctx.lineWidth = w;
  ctx.stroke();
}

// 발. rot 방향으로 발바닥이 보이고 분홍 발바닥 젤리가 있다.
function foot(ctx, x, y, rot, fur, size = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(size, size);
  fluff(
    ctx,
    [
      [-2.6, 1.6, 0.9],
      [2.6, 1.6, 0.9],
      [-3, -2.2, 0.8],
      [0, -3.4, 0.8],
      [3, -2.2, 0.8],
    ],
    3.6,
    fur,
  );
  ctx.fillStyle = PAD;
  ctx.beginPath();
  ctx.ellipse(0, 1.6, 2.5, 2, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  for (const [px, py] of [
    [-2.9, -2.2],
    [0, -3.5],
    [2.9, -2.2],
  ]) {
    ctx.moveTo(px + 1.1, py);
    ctx.arc(px, py, 1.1, 0, TAU);
  }
  ctx.fill();
  ctx.restore();
}

// 손목에 힘이 빠져 늘어진 앞발
function limpPaw(ctx, x, y, rot, fur) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  fluff(
    ctx,
    [
      [0, 0, 1],
      [0.6, 4.4, 0.86],
      [-1.4, 7.4, 0.7],
      [2.2, 7.6, 0.7],
    ],
    3.9,
    fur,
  );
  ctx.strokeStyle = 'rgba(61,35,20,0.5)';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(0.2, 7);
  ctx.lineTo(0.4, 10);
  ctx.stroke();
  ctx.restore();
}

// 배를 위로 하고 누워 자는 푸들. 원점은 누운 자리의 바닥 가운데, 머리가 오른쪽이고 얼굴은 보는 쪽으로 돌렸다.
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
  ctx.ellipse(-2, -1, 52, 5, 0, 0, TAU);
  ctx.fill();

  // 꼬리
  const wag = Math.sin(t * 2) * 1.2;
  bentLeg(ctx, -34, -9, -41, -10, -45, -8 + wag * 0.4, 3.4, FUR_SHADE);
  fluff(
    ctx,
    [
      [-48, -8 + wag, 1],
      [-52, -10 + wag, 0.8],
      [-50, -5 + wag, 0.8],
    ],
    4.6,
    FUR,
  );

  // 안쪽 다리(어두운 쪽)
  bentLeg(ctx, -31, -24, -41, -33, -38, -43 - up * 0.4, 7.5, FUR_SHADE);
  foot(ctx, -37, -47 - up * 0.4, -0.5, FUR_SHADE, 0.95);
  bentLeg(ctx, 3, -26 - up * 0.5, -3, -38, 1, -42 - up, 6.5, FUR_SHADE);
  limpPaw(ctx, 2, -44 - up, 2.5, FUR_SHADE);

  // 머리 뒤로 늘어진 귀
  fluff(
    ctx,
    [
      [47, -31, 0.9],
      [54, -26, 1],
      [58, -18, 1.05],
      [59, -9, 1],
    ],
    5.2,
    FUR_SHADE,
  );

  // 몸통: 등은 방석에 닿고 배가 위로 불룩하다.
  fluff(
    ctx,
    [
      [-34, -9],
      [-25, -5],
      [-14, -4],
      [-3, -4],
      [8, -4.5],
      [16, -7],
      [21, -13],
      [21, -20 - up * 0.3],
      [16, -26 - up * 0.6],
      [7, -29 - up],
      [-4, -30.5 - up],
      [-15, -29.5 - up],
      [-25, -27 - up * 0.6],
      [-33, -22],
      [-37, -15],
    ],
    5.4,
    FUR,
  );
  // 털이 얇은 배
  ctx.fillStyle = FUR_LIGHT;
  ctx.beginPath();
  ctx.ellipse(-6, -23.5 - up, 18, 8.6, -0.02, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(240,185,168,0.75)';
  ctx.beginPath();
  ctx.ellipse(-7, -25.5 - up, 11, 4.6, -0.02, 0, TAU);
  ctx.fill();
  curls(
    ctx,
    [
      [-28, -14, 2.6, 2.6],
      [-18, -10, 2.4, 0.6],
      [-6, -12, 2.6, 3.4],
      [6, -10, 2.4, 1.2],
      [14, -16, 2.4, 4.2],
      [-26, -22, 2.2, 5],
      [12, -24 - up * 0.6, 2.2, 3],
    ],
    FUR_LIGHT,
  );
  curls(
    ctx,
    [
      [-19, -22 - up, 2, 0.4],
      [6, -21 - up, 2, 2.2],
    ],
    FUR,
  );

  // 앞쪽 뒷다리: 무릎을 굽혀 벌리고 발바닥이 보인다.
  bentLeg(ctx, -24, -25 - up * 0.4, -32, -38, -22 + kick * 0.4, -43 - up * 0.5 + kick, 8.5, FUR);
  fluff(
    ctx,
    [
      [-24, -25 - up * 0.4, 1],
      [-28, -30 - up * 0.4, 0.9],
    ],
    6,
    FUR,
  );
  foot(ctx, -19 + kick * 0.5, -46.5 - up * 0.5 + kick, 0.55, FUR, 1.1);
  // 앞쪽 앞다리: 가슴 위에서 손목을 늘어뜨린다.
  bentLeg(ctx, 11, -27 - up * 0.6, 9, -40, 15, -41 - up, 7, FUR);
  limpPaw(ctx, 17, -42 - up, -0.9, FUR);

  // 목줄
  ctx.beginPath();
  ctx.moveTo(24, -26);
  ctx.quadraticCurveTo(20.5, -16, 24.5, -6);
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 3.4;
  ctx.stroke();
  ctx.strokeStyle = '#e8504f';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(21, -15 + up * 0.2, 1.8, 0, TAU);
  ctx.fillStyle = '#ffd257';
  ctx.fill();
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 0.7;
  ctx.stroke();

  // 방석에 펼쳐진 아래쪽 귀
  fluff(
    ctx,
    [
      [36, -5, 0.9],
      [44, -3.5, 1],
      [52, -3.5, 1],
      [58, -5, 0.85],
    ],
    5,
    FUR_SHADE,
  );
  curls(
    ctx,
    [
      [44, -4, 2.2, 3.4],
      [53, -4, 2, 0.4],
      [56, -20, 2.2, 5],
    ],
    FUR,
  );

  // 머리: 턱을 가슴 쪽에 두고 얼굴을 이쪽으로 돌렸다.
  ctx.save();
  ctx.translate(38, -19 + up * 0.15);
  ctx.rotate(0.82 + b * 0.012);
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
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, TAU);
  ctx.fillStyle = LINE;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, 10.1, 0, TAU);
  ctx.fillStyle = FUR;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -5.5, 8.6, 0, TAU);
  ctx.fill();
  curls(
    ctx,
    [
      [-4.5, -12, 2.6, 3.6],
      [3.5, -13, 2.4, 4.6],
      [-7.5, -6.5, 2, 2.4],
      [7.5, -6, 2, 5.6],
      [0, -8, 1.8, 1],
    ],
    FUR_LIGHT,
  );
  // 볼의 홍조
  ctx.fillStyle = 'rgba(255,140,140,0.42)';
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
  // 편안히 풀린 눈썹
  ctx.strokeStyle = FUR_SHADE;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(-5, -4.4, 3.6, Math.PI * 1.25, Math.PI * 1.7);
  ctx.moveTo(5 + 3.6 * Math.cos(Math.PI * 1.3), -4.4 + 3.6 * Math.sin(Math.PI * 1.3));
  ctx.arc(5, -4.4, 3.6, Math.PI * 1.3, Math.PI * 1.75);
  ctx.stroke();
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
  // 벌어진 입과 혀
  const open = 1.5 + b * 0.35;
  ctx.fillStyle = '#6e2434';
  ctx.beginPath();
  ctx.ellipse(0, 7, 3, open, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 0.6;
  ctx.stroke();
  ctx.fillStyle = '#f08aa0';
  ctx.beginPath();
  ctx.ellipse(1.3, 8.2, 2, 2.3 + b * 0.2, 0.25, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(1.2, 7.2);
  ctx.lineTo(1.5, 9.4);
  ctx.strokeStyle = 'rgba(150,60,80,0.6)';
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
  ctx.ellipse(cx, by + 9, 84, 11, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#2f6f78';
  ctx.strokeStyle = '#173a42';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(cx, by, 80, 16, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#4a98a0';
  ctx.beginPath();
  ctx.ellipse(cx, by - 5, 68, 10.5, 0, 0, TAU);
  ctx.fill();

  drawSleepingPoodle(ctx, cx - 10, by - 5, t, 1.35);
  drawZ(ctx, cx + 70, by - 62, t, calm);

  // 밥그릇과 뼈다귀
  const bx = cx - 122;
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
  if (cx + 116 < w - 16) drawBone(ctx, cx + 116, by + 8, 0.35, 17);

  // 들어올 때 서서히 밝아진다.
  const fade = calm ? 0 : 1 - clamp(g.overT / 0.9, 0, 1);
  if (fade > 0) {
    ctx.fillStyle = `rgba(10,10,11,${fade})`;
    ctx.fillRect(0, 0, w, h);
  }
}
