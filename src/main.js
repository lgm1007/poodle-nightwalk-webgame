import { clamp } from './util.js';
import { ATTACK_TYPES, MAX_ROUND, STEP, VIEW } from './config.js';
import { createGame } from './game.js';
import { render } from './render.js';

const MESSAGE_READY = 'poodle-game:ready';
const MESSAGE_CHANGE = 'poodle-game:change';

const MAX_PIXELS = 2200000; // 캔버스 해상도 상한(가로×세로)

const stage = document.getElementById('stage');
const canvas = document.getElementById('view');
const ctx = canvas.getContext('2d');
const panel = document.getElementById('panel');
const panelTitle = document.getElementById('panel-title');
const panelLead = document.getElementById('panel-lead');
const panelHint = document.getElementById('panel-hint');
const live = document.getElementById('live');

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const TITLE = panelTitle.textContent;
const HINT = panelHint.textContent;

/* ---------- 시작 값 ---------- */

// 확인용 주소 옵션: ?round=25 로 시작 라운드를, ?attack=kibble&level=10 으로 시작 공격을 정한다.
const params = new URLSearchParams(window.location.search);

function toRound(raw) {
  const n = Number(raw);
  return Number.isFinite(n) && raw !== null && raw !== '' ? clamp(Math.round(n), 1, MAX_ROUND) : 1;
}

const startRound = toRound(params.get('round'));
const startAttack = ATTACK_TYPES.includes(params.get('attack'))
  ? { type: params.get('attack'), level: Number(params.get('level')) || 1 }
  : null;

const game = createGame();
game.showRound(startRound);

let view = { k: 1, ratio: 1, hud: 1, cssW: 1, cssH: 1 };
let paused = false;
let dirty = true;
let raf = 0;
let last = 0;
let acc = 0;
let onScreen = true;
let sentRound = startRound;

/* ---------- 바깥 화면에 알리기 ---------- */

function notify(type, value) {
  // 같은 페이지에서는 이벤트로, iframe 안에서는 메시지로 알린다.
  stage.dispatchEvent(new CustomEvent(type, { bubbles: true, detail: { value } }));
  if (window.parent !== window) window.parent.postMessage({ type, value }, '*');
}

/* ---------- 안내 ---------- */

function state() {
  return paused ? 'paused' : game.mode;
}

function showPanel() {
  const s = state();
  stage.classList.toggle('is-playing', s === 'play');
  stage.classList.toggle('is-title', s === 'title');
  if (s === 'play') {
    panel.hidden = true;
    return;
  }
  panel.hidden = false;
  panel.dataset.mode = s;
  if (s === 'title') {
    panelTitle.textContent = TITLE;
    panelLead.textContent = startRound > 1 ? `누르면 ${startRound}라운드부터 시작` : '누르면 시작';
    panelHint.textContent = HINT;
  } else if (s === 'paused') {
    panelTitle.textContent = '일시 정지';
    panelLead.textContent = '누르면 계속';
    panelHint.textContent = '';
  } else if (s === 'over') {
    panelTitle.textContent = '게임 오버';
    panelLead.textContent = '누르면 1라운드부터 다시';
    panelHint.textContent = '';
  } else {
    panelTitle.textContent = '산책 완료';
    panelLead.textContent = `${MAX_ROUND}라운드를 모두 지나 집에 돌아왔습니다`;
    panelHint.textContent = '누르면 처음부터 다시 시작합니다';
  }
}

function say(text) {
  live.textContent = text;
}

/* ---------- 크기 ---------- */

function fit() {
  const cw = stage.clientWidth;
  const ch = stage.clientHeight;
  if (cw < 2 || ch < 2) return;
  // 세로 270칸, 가로 360칸 이상이 보이게 맞춘다. 아주 넓은 화면은 900칸까지만 쓰고 양옆을 비운다.
  const scale = Math.min(cw / VIEW.minW, ch / VIEW.minH);
  const cssW = cw / scale > VIEW.maxW ? Math.round(VIEW.maxW * scale) : cw;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const ratio = Math.min(dpr, Math.sqrt(MAX_PIXELS / (cssW * ch)));
  canvas.style.width = `${cssW}px`;
  canvas.style.height = `${ch}px`;
  canvas.width = Math.max(2, Math.round(cssW * ratio));
  canvas.height = Math.max(2, Math.round(ch * ratio));
  const w = cssW / scale;
  view = {
    cssW,
    cssH: ch,
    ratio: canvas.width / cssW,
    k: canvas.width / w,
    hud: clamp(Math.min(cssW / 420, ch / 290), 0.8, 1.3),
  };
  game.resize(w, ch / scale);
  dirty = true;
}

new ResizeObserver(fit).observe(stage);
window.addEventListener('resize', fit);

/* ---------- 입력 ---------- */

const keys = { left: false, right: false, last: 0 };
let pointer = null; // 누르고 있는 자리 { id, x }
const input = { dir: 0 };

function inputDir() {
  let dir = 0;
  if (keys.left && keys.right) dir = keys.last;
  else if (keys.left) dir = -1;
  else if (keys.right) dir = 1;
  if (dir !== 0 || !pointer) return dir;
  // 누른 자리가 푸들보다 왼쪽이면 왼쪽으로, 오른쪽이면 오른쪽으로 간다.
  const dx = pointer.x - game.player.x;
  return Math.abs(dx) > 6 ? Math.sign(dx) : 0;
}

function releaseAll() {
  keys.left = false;
  keys.right = false;
  pointer = null;
}

function pause() {
  if (game.mode !== 'play' || paused) return;
  paused = true;
  releaseAll();
  dirty = true;
  showPanel();
}

function resume() {
  if (!paused) return;
  paused = false;
  last = 0;
  acc = 0;
  showPanel();
}

function begin(round, attack) {
  paused = false;
  last = 0;
  acc = 0;
  game.begin(round, attack);
  showPanel();
}

// 화면을 누르거나 키를 눌렀을 때. 대기·일시 정지·게임 오버·클리어 화면을 넘긴다.
function press() {
  if (paused) resume();
  else if (game.mode === 'title') begin(startRound, startAttack);
  else if (game.mode === 'over' && game.overT > 0.7) {
    game.retry();
    showPanel();
  } else if (game.mode === 'clear' && game.overT > 1.5) begin(1, null);
}

function pointerX(e) {
  const rect = canvas.getBoundingClientRect();
  return ((e.clientX - rect.left) / rect.width) * game.w;
}

stage.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  stage.focus({ preventScroll: true });
  const playing = state() === 'play';
  press();
  pointer = { id: e.pointerId, x: pointerX(e) };
  if (playing) e.preventDefault();
  try {
    stage.setPointerCapture(e.pointerId);
  } catch {
    // 포인터가 이미 사라진 경우. 무시한다.
  }
});

stage.addEventListener('pointermove', (e) => {
  if (pointer && pointer.id === e.pointerId) pointer.x = pointerX(e);
});

function endPointer(e) {
  if (pointer && pointer.id === e.pointerId) pointer = null;
}
stage.addEventListener('pointerup', endPointer);
stage.addEventListener('pointercancel', endPointer);
stage.addEventListener('contextmenu', (e) => e.preventDefault());

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const START = new Set(['Enter', 'Space', 'NumpadEnter']);

window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const left = LEFT.has(e.code);
  const right = RIGHT.has(e.code);
  if (left || right) {
    // 방향키로 바깥 페이지가 스크롤되지 않게 한다.
    e.preventDefault();
    if (left) keys.left = true;
    else keys.right = true;
    keys.last = left ? -1 : 1;
    if (!e.repeat) press();
  } else if (START.has(e.code)) {
    e.preventDefault();
    if (!e.repeat) press();
  } else if (e.code === 'Escape' || e.code === 'KeyP') {
    if (paused) resume();
    else pause();
  }
});

window.addEventListener('keyup', (e) => {
  if (LEFT.has(e.code)) keys.left = false;
  else if (RIGHT.has(e.code)) keys.right = false;
});

/* ---------- 진행 ---------- */

function handleEvents() {
  if (game.events.length === 0) return;
  for (const ev of game.events) {
    if (ev.type === 'round') {
      say(`라운드 ${ev.value}`);
      if (ev.value !== sentRound) {
        sentRound = ev.value;
        notify(MESSAGE_CHANGE, ev.value);
      }
    } else if (ev.type === 'boss') {
      say(`보스 등장. ${game.cfg.boss.name}`);
    } else if (ev.type === 'over') {
      say(`게임 오버. ${ev.value}라운드`);
      releaseAll();
      showPanel();
    } else if (ev.type === 'clear') {
      say(`산책 완료. ${MAX_ROUND}라운드를 모두 지나 집에 돌아왔습니다`);
      releaseAll();
      showPanel();
    }
  }
  game.events.length = 0;
}

function frame(now) {
  raf = requestAnimationFrame(frame);
  if (!last) last = now;
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (paused) {
    if (dirty) {
      render(ctx, game, view, reduceMotion.matches);
      dirty = false;
    }
    return;
  }
  // 화면 주사율과 상관없이 같은 간격으로 진행한다.
  acc += dt;
  input.dir = inputDir();
  while (acc >= STEP) {
    game.step(STEP, input);
    acc -= STEP;
  }
  handleEvents();
  render(ctx, game, view, reduceMotion.matches);
  dirty = false;
}

// 탭이나 iframe 이 보이지 않으면 멈춘다.
function syncLoop() {
  const visible = !document.hidden && onScreen;
  if (visible && !raf) {
    last = 0;
    raf = requestAnimationFrame(frame);
  } else if (!visible && raf) {
    cancelAnimationFrame(raf);
    raf = 0;
    pause();
  }
}

document.addEventListener('visibilitychange', syncLoop);
new IntersectionObserver((entries) => {
  onScreen = entries[entries.length - 1].isIntersecting;
  syncLoop();
}).observe(stage);

// 초점을 잃으면 일시 정지한다. 다시 누르면 이어서 한다.
window.addEventListener('blur', () => {
  releaseAll();
  pause();
});

reduceMotion.addEventListener('change', () => {
  dirty = true;
});

/* ---------- 작은 API ---------- */

// 콘솔이나 같은 출처의 바깥 화면에서 쓴다. 확인과 시연에 쓰는 것이라 화면에는 드러내지 않는다.
window.poodleGame = {
  get round() {
    return game.round;
  },
  get state() {
    return state();
  },
  get hearts() {
    return game.player.hp;
  },
  get attack() {
    return { type: game.attack.type, level: game.attack.level };
  },
  start(round = startRound, attack = startAttack) {
    begin(toRound(round), attack);
  },
  setAttack(type, level = 1) {
    game.setAttack(type, level);
  },
  pause,
  resume,
  // 진행 상태를 그대로 돌려준다. 읽기만 한다.
  peek() {
    return game;
  },
};

fit();
showPanel();
notify(MESSAGE_READY, startRound);
syncLoop();
