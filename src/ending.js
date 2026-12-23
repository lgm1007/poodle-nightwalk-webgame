import { TAU, clamp, hash } from './util.js';
import { crescentPath, drawBone, drawKibblePile } from './fx.js';
import { puff } from './sprites.js';

/*
 * 클리어 화면. 산책을 마친 푸들이 집 안 방석 위에서 배를 드러내고 잔다.
 */

const FUR = '#b7743c';
const FUR_SHADE = '#925629';
const FUR_LIGHT = '#d9a063';
const LINE = '#3d2314';

function paw(ctx, x0, y0, x1, y1, shade) {
  const fur = shade ? FUR_SHADE : FUR;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(x0 + (x1 - x0) * 0.2, y1 + 2, x1, y1);
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 6.2;
  ctx.stroke();
  ctx.strokeStyle = fur;
  ctx.lineWidth = 4.5;
  ctx.stroke();
  puff(ctx, x1, y1, 4.6, fur, LINE, 7, x1);
}

// 배를 위로 하고 누워 자는 푸들. 원점은 누운 자리의 바닥 가운데, 머리가 오른쪽이다.
function drawSleepingPoodle(ctx, x, y, t, scale) {
  const breath = Math.sin(t * 1.6);
  const twitch = Math.max(0, Math.sin(t * 0.9 + 1) - 0.9) * 10 * Math.sin(t * 30);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';

  // 꼬리
  puff(ctx, -27, -6 + Math.sin(t * 2.2) * 0.8, 5.4, FUR, LINE, 7, t);
  // 뒤쪽 다리(화면 안쪽)
  paw(ctx, -15, -13, -19, -25 - breath * 0.4, true);
  paw(ctx, 5, -15, 2, -26 - breath * 0.6, true);
  // 몸통
  puff(ctx, -13, -9, 10, FUR, LINE, 9, 0.3);
  puff(ctx, 4, -10 - breath * 0.4, 11 + breath * 0.3, FUR, LINE, 10, 0.1);
  ctx.fillStyle = FUR;
  ctx.beginPath();
  ctx.ellipse(-5, -9, 9, 8, 0, 0, TAU);
  ctx.fill();
  // 드러낸 배
  ctx.fillStyle = FUR_LIGHT;
  ctx.beginPath();
  ctx.ellipse(-4, -15.5 - breath * 0.5, 12, 4.4 + breath * 0.3, -0.03, 0, TAU);
  ctx.fill();
  // 앞쪽 다리
  paw(ctx, -9, -15, -10 + twitch * 0.3, -27 - breath * 0.5, false);
  paw(ctx, 10, -16, 13, -26.5 - breath * 0.6, false);

  // 머리: 뒤로 젖혀 턱이 위를 향한다.
  ctx.save();
  ctx.translate(21, -9);
  puff(ctx, 6.5, 3, 8.4, FUR, LINE, 9, 0.2);
  // 바닥에 늘어진 귀
  puff(ctx, -2, 5.6, 5.2, FUR_SHADE, LINE, 7, 0.5);
  puff(ctx, 11.5, 7.2, 5, FUR_SHADE, LINE, 7, 1);
  ctx.beginPath();
  ctx.arc(0, 0, 7.4, 0, TAU);
  ctx.fillStyle = FUR;
  ctx.fill();
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 0.9;
  ctx.stroke();
  ctx.fillStyle = FUR;
  ctx.beginPath();
  ctx.arc(3.4, 1.6, 6, 0, TAU);
  ctx.fill();
  puff(ctx, 1.5, -8, 4.6, FUR_LIGHT, LINE, 7, 0.4, 0.36);
  ctx.fillStyle = '#22161a';
  ctx.beginPath();
  ctx.ellipse(2.2, -11.6, 2.1, 1.7, 0, 0, TAU);
  ctx.fill();
  // 웃는 입과 살짝 나온 혀
  ctx.fillStyle = '#e0637a';
  ctx.beginPath();
  ctx.ellipse(5.4, -6.6, 1.7, 1.3 + breath * 0.2, 0.5, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 0.7;
  ctx.stroke();
  // 감은 눈: 웃는 모양의 호
  ctx.strokeStyle = '#22161a';
  ctx.lineWidth = 1.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(4.6, -1.6, 2, Math.PI * 0.15, Math.PI * 0.95);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,150,150,0.45)';
  ctx.beginPath();
  ctx.arc(1.4, -3.2, 2, 0, TAU);
  ctx.fill();
  ctx.restore();

  // 목줄
  ctx.beginPath();
  ctx.moveTo(13.6, -17);
  ctx.lineTo(15.4, -3.4);
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 3.6;
  ctx.stroke();
  ctx.strokeStyle = '#e8504f';
  ctx.lineWidth = 2.2;
  ctx.stroke();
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

  drawSleepingPoodle(ctx, cx - 4, by - 6, t, 1.6);
  drawZ(ctx, cx + 54, by - 44, t, calm);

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
