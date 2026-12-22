import { TAU, clamp, hash, mix, rgb } from './util.js';
import { crescentPath } from './fx.js';

/*
 * 배경. 구역(10라운드)마다 색과 풍경이 다르다. 모두 어두운 밤 풍경이다.
 * 상태를 따로 두지 않고 흐른 거리(scroll)와 시간만으로 같은 자리에 같은 것을 그린다.
 */

const ZONES = [
  {
    // 초저녁 들판
    sky: [[36, 28, 74], [84, 54, 108], [196, 112, 108]],
    far: [58, 44, 96],
    mid: [42, 38, 82],
    thing: [30, 44, 72],
    thingLight: [48, 70, 96],
    grass: [58, 96, 92],
    soil: [34, 44, 66],
    deep: [16, 18, 34],
    moon: [255, 232, 190],
    decor: 'bush',
  },
  {
    // 밤 숲
    sky: [[8, 18, 36], [14, 40, 58], [32, 78, 86]],
    far: [14, 40, 54],
    mid: [10, 30, 42],
    thing: [7, 22, 32],
    thingLight: [20, 50, 56],
    grass: [36, 84, 70],
    soil: [18, 40, 44],
    deep: [6, 14, 20],
    moon: [214, 244, 232],
    decor: 'pine',
  },
  {
    // 달빛 호숫가
    sky: [[12, 18, 54], [28, 42, 100], [88, 114, 176]],
    far: [30, 42, 96],
    mid: [22, 32, 78],
    thing: [14, 22, 56],
    thingLight: [54, 72, 130],
    grass: [52, 76, 124],
    soil: [26, 36, 72],
    deep: [10, 14, 34],
    moon: [236, 242, 255],
    decor: 'reed',
  },
  {
    // 단풍 고개
    sky: [[38, 16, 40], [84, 32, 52], [176, 86, 60]],
    far: [74, 32, 52],
    mid: [58, 26, 44],
    thing: [140, 62, 40],
    thingLight: [196, 104, 52],
    grass: [104, 66, 50],
    soil: [50, 30, 34],
    deep: [20, 10, 16],
    moon: [255, 214, 170],
    decor: 'maple',
  },
  {
    // 별밤 설원
    sky: [[5, 8, 28], [12, 24, 58], [40, 74, 106]],
    far: [52, 70, 112],
    mid: [78, 98, 140],
    thing: [18, 34, 56],
    thingLight: [214, 228, 246],
    grass: [146, 168, 204],
    soil: [74, 90, 128],
    deep: [16, 22, 44],
    moon: [226, 240, 255],
    decor: 'snowpine',
  },
];

function palette(a, b, t) {
  if (t >= 1) return ZONES[b];
  if (t <= 0) return ZONES[a];
  const A = ZONES[a];
  const B = ZONES[b];
  const out = { sky: [0, 1, 2].map((i) => mix(A.sky[i], B.sky[i], t)) };
  for (const key of ['far', 'mid', 'thing', 'thingLight', 'grass', 'soil', 'deep', 'moon']) {
    out[key] = mix(A[key], B[key], t);
  }
  return out;
}

function ridge(ctx, w, floor, offset, base, amp, seed, color) {
  ctx.beginPath();
  ctx.moveTo(0, floor);
  for (let x = 0; x <= w + 8; x += 8) {
    const X = x + offset;
    const y =
      floor - base - amp * (0.5 + 0.5 * Math.sin(X * 0.013 + seed)) - amp * 0.35 * Math.sin(X * 0.031 + seed * 2.3);
    ctx.lineTo(x, y);
  }
  ctx.lineTo(w + 8, floor);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

const DECOR = {
  bush(ctx, x, y, s, z) {
    ctx.fillStyle = rgb(z.thing);
    ctx.beginPath();
    ctx.arc(x - 9 * s, y - 5 * s, 9 * s, 0, TAU);
    ctx.arc(x + 2 * s, y - 10 * s, 12 * s, 0, TAU);
    ctx.arc(x + 13 * s, y - 5 * s, 8 * s, 0, TAU);
    ctx.rect(x - 18 * s, y - 5 * s, 39 * s, 6 * s);
    ctx.fill();
    ctx.fillStyle = rgb(z.thingLight, 0.5);
    ctx.beginPath();
    ctx.arc(x - 1 * s, y - 14 * s, 5 * s, 0, TAU);
    ctx.arc(x - 11 * s, y - 8 * s, 3.4 * s, 0, TAU);
    ctx.fill();
  },
  pine(ctx, x, y, s, z) {
    ctx.fillStyle = rgb(z.thing);
    ctx.fillRect(x - 2 * s, y - 12 * s, 4 * s, 13 * s);
    ctx.beginPath();
    for (let i = 0; i < 4; i += 1) {
      const top = y - (58 - i * 4) * s + i * 12 * s;
      const half = (9 + i * 5) * s;
      ctx.moveTo(x, top - 16 * s);
      ctx.lineTo(x + half, top + 8 * s);
      ctx.lineTo(x - half, top + 8 * s);
      ctx.closePath();
    }
    ctx.fill();
  },
  snowpine(ctx, x, y, s, z) {
    DECOR.pine(ctx, x, y, s, z);
    ctx.fillStyle = rgb(z.thingLight, 0.85);
    ctx.beginPath();
    for (let i = 0; i < 4; i += 1) {
      const top = y - (58 - i * 4) * s + i * 12 * s;
      const half = (9 + i * 5) * s * 0.55;
      ctx.moveTo(x, top - 16 * s);
      ctx.lineTo(x + half, top - 3 * s);
      ctx.quadraticCurveTo(x, top - 7 * s, x - half, top - 3 * s);
      ctx.closePath();
    }
    ctx.fill();
  },
  reed(ctx, x, y, s, z) {
    ctx.strokeStyle = rgb(z.thing);
    ctx.lineWidth = 1.5 * s;
    ctx.lineCap = 'round';
    ctx.fillStyle = rgb(z.thing);
    for (let i = -2; i <= 2; i += 1) {
      const lean = i * 2.4 * s;
      const top = y - (30 + ((i + 5) * 7) % 16) * s;
      ctx.beginPath();
      ctx.moveTo(x + i * 4 * s, y + 1);
      ctx.quadraticCurveTo(x + i * 4 * s, (y + top) / 2, x + i * 4 * s + lean, top);
      ctx.stroke();
      if (i % 2 === 0) {
        ctx.beginPath();
        ctx.ellipse(x + i * 4 * s + lean, top - 4 * s, 2 * s, 5.5 * s, lean * 0.03, 0, TAU);
        ctx.fill();
      }
    }
  },
  maple(ctx, x, y, s, z) {
    ctx.fillStyle = 'rgb(40,20,26)';
    ctx.fillRect(x - 2.4 * s, y - 26 * s, 4.8 * s, 27 * s);
    ctx.fillStyle = rgb(z.thing);
    ctx.beginPath();
    ctx.arc(x - 11 * s, y - 30 * s, 11 * s, 0, TAU);
    ctx.arc(x + 1 * s, y - 40 * s, 14 * s, 0, TAU);
    ctx.arc(x + 12 * s, y - 29 * s, 10 * s, 0, TAU);
    ctx.arc(x, y - 27 * s, 11 * s, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgb(z.thingLight, 0.55);
    ctx.beginPath();
    ctx.arc(x - 3 * s, y - 45 * s, 6 * s, 0, TAU);
    ctx.arc(x - 13 * s, y - 33 * s, 4 * s, 0, TAU);
    ctx.arc(x + 9 * s, y - 36 * s, 3.5 * s, 0, TAU);
    ctx.fill();
  },
};

// 풍경이 바뀌는 자리. 층마다 흐르는 빠르기(k)가 달라서 층별로 계산한다.
function zoneAt(g, k, layerX) {
  if (!g.zoneEdge) return g.zone;
  return layerX >= g.zoneEdge.s0 * k + g.zoneEdge.w0 + 60 ? g.zone : g.zonePrev;
}

function decorLayer(ctx, g, floor, k, cell, scaleBase, alpha, seed) {
  const X0 = g.scroll * k;
  const first = Math.floor((X0 - 60) / cell);
  const last = Math.floor((X0 + g.w + 60) / cell);
  ctx.globalAlpha = alpha;
  for (let i = first; i <= last; i += 1) {
    const h = hash(i * 7919 + seed);
    if (h < 0.3) continue;
    const layerX = i * cell + hash(i * 31 + seed) * cell * 0.6;
    const z = ZONES[zoneAt(g, k, layerX)];
    const s = scaleBase * (0.75 + hash(i * 53 + seed) * 0.6);
    DECOR[z.decor](ctx, layerX - X0, floor + 1, s, z);
  }
  ctx.globalAlpha = 1;
}

function drawMoon(ctx, x, y, r, color) {
  for (let i = 3; i >= 1; i -= 1) {
    ctx.fillStyle = rgb(color, 0.045 * (4 - i));
    ctx.beginPath();
    ctx.arc(x, y, r * (1 + i * 0.9), 0, TAU);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.6);
  crescentPath(ctx, r, 1.9, 0.55);
  ctx.fillStyle = rgb(color);
  ctx.fill();
  ctx.restore();
}

function drawLake(ctx, g, floor, alpha, moonX, t, calm) {
  const top = floor - 20;
  const grad = ctx.createLinearGradient(0, top, 0, floor);
  grad.addColorStop(0, `rgba(120,150,220,${0.85 * alpha})`);
  grad.addColorStop(1, `rgba(44,64,136,${0.95 * alpha})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, top, g.w, 20);
  ctx.fillStyle = `rgba(236,242,255,${0.2 * alpha})`;
  ctx.fillRect(0, top, g.w, 1);
  ctx.fillStyle = `rgba(236,242,255,${0.55 * alpha})`;
  for (let i = 0; i < 5; i += 1) {
    const wob = calm ? 0 : Math.sin(t * 1.6 + i * 1.9) * 3;
    const half = 5 + i * 3.6;
    ctx.fillRect(moonX - half + wob, top + 3 + i * 3.6, half * 2, 1.2);
  }
}

function drawAurora(ctx, g, floor, alpha, t, calm) {
  const bands = [
    [90, 240, 190, 0.16],
    [120, 150, 255, 0.13],
    [190, 120, 255, 0.1],
  ];
  const tt = calm ? 0 : t;
  bands.forEach(([r, gr, b, a], i) => {
    const base = floor * (0.16 + i * 0.1);
    const grad = ctx.createLinearGradient(0, base - 20, 0, base + 60);
    grad.addColorStop(0, `rgba(${r},${gr},${b},0)`);
    grad.addColorStop(0.35, `rgba(${r},${gr},${b},${a * alpha})`);
    grad.addColorStop(1, `rgba(${r},${gr},${b},0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, base + 70);
    for (let x = 0; x <= g.w + 16; x += 16) {
      ctx.lineTo(x, base + Math.sin(x * 0.012 + tt * 0.35 + i * 2) * 14 + Math.sin(x * 0.03 - tt * 0.2 + i) * 6);
    }
    ctx.lineTo(g.w + 16, base + 70);
    ctx.closePath();
    ctx.fill();
  });
}

// 공기 중에 떠다니는 것. 구역마다 반딧불, 낙엽, 눈.
function drawAmbient(ctx, g, floor, zone, alpha, calm) {
  if (alpha <= 0) return;
  const t = calm ? 0 : g.time;
  const n = Math.round((g.w * floor) / 9000);
  if (zone === 0 || zone === 1 || zone === 2) {
    const count = zone === 1 ? n : Math.ceil(n / 2);
    for (let i = 0; i < count; i += 1) {
      const span = g.w + 60;
      const x = ((hash(i * 17 + 3) * span - g.scroll * 0.5 + Math.sin(t * 0.7 + i) * 12) % span + span) % span - 30;
      const y = floor - 14 - hash(i * 29 + 5) * floor * 0.45 + Math.sin(t * 1.1 + i * 2.1) * 6;
      const glow = 0.5 + 0.5 * Math.sin(t * 2.4 + i * 1.7);
      ctx.fillStyle = `rgba(210,255,150,${0.16 * glow * alpha})`;
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, TAU);
      ctx.fill();
      ctx.fillStyle = `rgba(236,255,190,${(0.35 + 0.6 * glow) * alpha})`;
      ctx.beginPath();
      ctx.arc(x, y, 1.1, 0, TAU);
      ctx.fill();
    }
  } else {
    const leaf = zone === 3;
    const count = leaf ? n : n * 3;
    for (let i = 0; i < count; i += 1) {
      const span = g.w + 40;
      const fall = leaf ? 26 : 34 + hash(i * 7) * 22;
      const x =
        ((hash(i * 13 + 1) * span - g.scroll * 0.9 - t * (leaf ? 18 : 8) + Math.sin(t * 1.3 + i) * 8) % span + span) %
          span -
        20;
      const y = (hash(i * 41 + 9) * floor + t * fall) % floor;
      if (leaf) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(t * 2 + i);
        ctx.fillStyle = `rgba(${220 - (i % 3) * 20},${110 + (i % 4) * 14},50,${0.75 * alpha})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, 2.6, 1.3, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.fillStyle = `rgba(240,246,255,${(0.35 + hash(i * 3) * 0.5) * alpha})`;
        ctx.beginPath();
        ctx.arc(x, y, 0.7 + hash(i * 5) * 0.9, 0, TAU);
        ctx.fill();
      }
    }
  }
}

export function drawBackground(ctx, g, calm) {
  const { w, h, floor } = g;
  const blend = g.zoneEdge ? clamp((g.scroll - g.zoneEdge.s0) / (g.zoneEdge.w0 + 60), 0, 1) : 1;
  const z = palette(g.zonePrev, g.zone, blend);
  const t = g.time;

  // 하늘
  const sky = ctx.createLinearGradient(0, 0, 0, floor);
  sky.addColorStop(0, rgb(z.sky[0]));
  sky.addColorStop(0.6, rgb(z.sky[1]));
  sky.addColorStop(1, rgb(z.sky[2]));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, floor + 1);

  // 별
  const stars = Math.round((w * floor) / 2200);
  for (let i = 0; i < stars; i += 1) {
    const x = hash(i * 3 + 11) * w;
    const y = hash(i * 5 + 23) * floor * 0.78;
    const tw = calm ? 0.7 : 0.55 + 0.45 * Math.sin(t * (0.8 + hash(i) * 1.6) + i);
    ctx.fillStyle = `rgba(255,250,235,${(0.25 + hash(i * 9) * 0.6) * tw})`;
    ctx.fillRect(x, y, hash(i * 13) > 0.85 ? 1.6 : 1, hash(i * 13) > 0.85 ? 1.6 : 1);
  }

  const auroraA = (g.zone === 4 ? blend : 0) + (g.zonePrev === 4 && g.zone !== 4 ? 1 - blend : 0);
  if (auroraA > 0) drawAurora(ctx, g, floor, auroraA, t, calm);

  const moonX = w * 0.78;
  const moonY = Math.max(26, floor * 0.24);
  drawMoon(ctx, moonX, moonY, 13, z.moon);

  ridge(ctx, w, floor, g.scroll * 0.06, 30, 34, 1.3, rgb(z.far));
  ridge(ctx, w, floor, g.scroll * 0.16, 6, 26, 4.1, rgb(z.mid));
  const lakeA = (g.zone === 2 ? blend : 0) + (g.zonePrev === 2 && g.zone !== 2 ? 1 - blend : 0);
  if (lakeA > 0) drawLake(ctx, g, floor, lakeA, moonX, t, calm);

  decorLayer(ctx, g, floor, 0.3, 96, 0.8, 0.55, 101);
  decorLayer(ctx, g, floor, 0.55, 150, 1.15, 1, 211);

  // 땅
  const ground = ctx.createLinearGradient(0, floor, 0, h);
  ground.addColorStop(0, rgb(z.grass));
  ground.addColorStop(Math.min(0.5, 9 / Math.max(10, h - floor)), rgb(z.soil));
  ground.addColorStop(1, rgb(z.deep));
  ctx.fillStyle = ground;
  ctx.fillRect(0, floor, w, h - floor);
  ctx.fillStyle = rgb(mix(z.grass, [255, 255, 255], 0.22));
  ctx.fillRect(0, floor, w, 1.6);

  // 땅 위의 풀과 흙 무늬. 배경과 같은 빠르기로 흘러서 걷는 느낌을 준다.
  const X0 = g.scroll;
  const first = Math.floor((X0 - 20) / 26);
  const last = Math.floor((X0 + w + 20) / 26);
  ctx.lineCap = 'round';
  for (let i = first; i <= last; i += 1) {
    const hv = hash(i * 97 + 7);
    const x = i * 26 + hash(i * 3) * 18 - X0;
    if (hv > 0.45) {
      ctx.strokeStyle = rgb(mix(z.grass, [255, 255, 255], 0.12));
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(x - 2.4, floor + 0.5);
      ctx.lineTo(x - 3.4, floor - 3.4 - hv * 2);
      ctx.moveTo(x, floor + 0.5);
      ctx.lineTo(x + 0.4, floor - 4.6 - hv * 2);
      ctx.moveTo(x + 2.4, floor + 0.5);
      ctx.lineTo(x + 3.8, floor - 3 - hv * 2);
      ctx.stroke();
    }
    ctx.fillStyle = rgb(z.deep, 0.35);
    const depth = h - floor;
    ctx.fillRect(x, floor + 8 + hv * Math.min(30, depth * 0.5), 7 + hv * 8, 1.6);
    if (depth > 70) ctx.fillRect(x + 9, floor + 40 + hash(i * 19) * (depth - 60), 5 + hv * 9, 1.6);
  }

  const ambA = blend;
  if (g.zoneEdge && blend < 1) drawAmbient(ctx, g, floor, g.zonePrev, 1 - ambA, calm);
  drawAmbient(ctx, g, floor, g.zone, ambA, calm);
}
