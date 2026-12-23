import { clamp, lerp } from './util.js';

/*
 * 게임의 수치를 한곳에 모았다. 길이 단위는 "칸"이고 가로로 넓은 화면의 높이가 270칸이다.
 * 푸들의 키는 46칸쯤, 일반 적은 20칸쯤이다. 속도는 초당 칸 수다.
 *
 * 난이도 곡선(roundConfig 가 만드는 값)
 *
 *  라운드 | 구역         | 적 수 | 무리 간격 | 적 속도 | 한 무리 | 왼쪽 등장 | 보스         | 체력 | 보스 패턴
 *  -------+--------------+-------+-----------+---------+---------+-----------+--------------+------+--------------------------------
 *     1   | 초저녁 들판  |  15   |  1.35초   |  1.16배 |    1마리  |   38%     | 대장 비둘기  |   12 | 내려찍기
 *     3   |              |  16   |  1.34초   |  1.17배 |    1마리  |   39%     |              |   16 | + 던지기
 *     6   |              |  17   |  1.32초   |  1.18배 |   ~2마리  |   40%     |              |   22 | + 돌진
 *    10   |              |  19   |  1.29초   |  1.20배 |   ~2마리  |   42%     |              |   38 | + 졸개 소환
 *    16   | 밤 숲        |  22   |  1.26초   |  1.22배 |   ~2마리  |   44%     | 대장 참새    |   42 | + 낙하, 내려찍기 2번
 *    24   | 달빛 호숫가  |  26   |  1.21초   |  1.25배 |   ~3마리  |   48%     | 대장 까치    |   58 | + 장막(여섯 가지 모두)
 *    25   |              |  27   |  1.20초   |  1.26배 |   ~3마리  |   48%     |              |   60 |
 *    32   | 단풍 고개    |  30   |  1.16초   |  1.29배 |   ~3마리  |   50%     | 골목대장 고양이|   74 | 패턴을 쉬지 않고 잇기도 한다
 *    40   |              |  34   |  1.11초   |  1.32배 |   ~3마리  |   50%     |              |  113 | 체력 절반 아래에서 빨라진다, 내려찍기 3번
 *    50   | 별밤 설원    |  39   |  1.05초   |  1.36배 |   ~3마리  |   50%     | 두목 너구리  |  138 | 체력에 따라 세 단계로 빨라진다
 *
 *  - 적 수 = 14 + 라운드 × 0.5 (반올림). 적은 1라운드부터 좌우 양쪽에서 나온다.
 *  - 보스 체력 = 12 + 2 × (라운드 − 1), 10·20·30·40·50라운드는 1.25배
 *  - 한 번에 주는 피해: 타격 4, 사료 5, 뼈다귀 5 (일반 적은 무엇이든 한 방)
 *  - 일반 적 종류: 비둘기(1~), 참새(3~), 까치(6~), 길고양이(9~), 너구리(14~)
 *  - 보스가 던지는 개수, 부르는 졸개 수, 떨어뜨리는 개수도 라운드에 따라 늘고 예고 시간은 1.00 → 0.82배로 줄어든다.
 */

export const MAX_ROUND = 50;
export const MAX_LEVEL = 10;
export const STEP = 1 / 120; // 한 번에 진행하는 시간(초). 화면 주사율과 상관없이 같은 속도로 움직인다.

// 보이는 범위. 화면 비율에 따라 가로 360~900칸, 세로 270칸 이상을 보여 준다.
export const VIEW = { minW: 360, minH: 270, maxW: 900 };

export const PLAYER = {
  speed: 150,
  hearts: 3,
  invuln: 1.5, // 맞은 뒤 무적 시간
  margin: 18, // 화면 가장자리까지 갈 수 있는 거리
  halfW: 8,
  height: 40,
};

// 배경이 흐르는 속도
export const SCROLL = { walk: 40, boss: 22 };

// 상자: 적을 무찌를 때마다 chance 확률로 떨어지고, pity 마리째에는 반드시 떨어진다.
export const DROP = { chance: 0.07, pity: 18, life: 5, max: 3 };

export const ATTACK_TYPES = ['slash', 'kibble', 'bone'];
export const ATTACK_NAMES = { slash: '타격', kibble: '사료', bone: '뼈다귀' };

/*
 * 공격 수치. level 은 1~10.
 *  타격: 1초마다. 단계마다 초승달이 커진다(반지름 20 → 60.5칸).
 *  사료: 2초마다. 끝의 0.75초 동안 동그란 사료를 모은 뒤 뭉치를 던진다. 단계마다 뭉치와 터지는 범위가 커진다(44 → 98칸).
 *  뼈다귀: 부메랑처럼 던진다. 적에게 맞거나 화면 끝에 닿으면 푸들에게 돌아오고, 받은 뒤 0.5초 후에 다시 던진다.
 *          단계마다 날아가는 속도가 빨라진다(초당 290 → 434칸). 돌아오는 길에 닿은 적도 무찌른다.
 *  10단계가 되면 타격과 사료는 양쪽으로 나가고, 뼈다귀는 0.5초 간격으로 두 개를 던진다.
 */
export function attackStats(type, level) {
  const k = clamp(Math.round(level), 1, MAX_LEVEL) - 1;
  const both = k >= MAX_LEVEL - 1;
  if (type === 'kibble') {
    return { period: 2, cast: 0.75, radius: 7 + 1.1 * k, blast: 44 + 6 * k, speed: 250, damage: 5, both };
  }
  if (type === 'bone') {
    return { period: 0.5, wait: 0.5, speed: 290 + 16 * k, radius: 11, damage: 5, count: both ? 2 : 1, both: false };
  }
  return { period: 1, radius: 20 + 4.5 * k, damage: 4, both };
}

// 초승달 원의 중심이 푸들에게서 떨어진 거리. 판정과 그림이 같은 값을 쓴다.
export const slashOffset = (radius) => 22 + radius * 0.5;
// 초승달 원의 중심 높이. 큰 초승달은 땅에 묻히지 않게 위로 올린다.
export const slashHeight = (radius) => Math.max(22, radius * 0.7);

export const ZONE_NAMES = ['초저녁 들판', '밤 숲', '달빛 호숫가', '단풍 고개', '별밤 설원'];

// 일반 적. 산책길에서 만나는 동물들이다. from 은 처음 나오는 라운드, r 은 몸 반지름, speed 는 기본 속도.
export const ENEMIES = {
  pigeon: { name: '비둘기', from: 1, r: 10, speed: 38 }, // 걸어온다
  sparrow: { name: '참새', from: 3, r: 10, speed: 84 }, // 통통 뛰어온다
  magpie: { name: '까치', from: 6, r: 9, speed: 48 }, // 낮게 날아오다가 내려온다
  cat: { name: '길고양이', from: 9, r: 10, speed: 38 }, // 웅크렸다가 달려든다
  raccoon: { name: '너구리', from: 14, r: 9, speed: 40 }, // 멀리서 도토리를 던진다
};
const ENEMY_ORDER = ['pigeon', 'sparrow', 'magpie', 'cat', 'raccoon'];

// 보스. 구역(10라운드)마다 종류가 바뀐다. 일반 적과 같은 동물의 큰 모습이다.
export const BOSS_KINDS = ['pigeon', 'sparrow', 'magpie', 'cat', 'raccoon'];
export const BOSS_NAMES = {
  pigeon: '대장 비둘기',
  sparrow: '대장 참새',
  magpie: '대장 까치',
  cat: '골목대장 고양이',
  raccoon: '두목 너구리',
};

// 보스 패턴. from 라운드부터 쓴다.
export const BOSS_PATTERNS = [
  { id: 'hop', name: '내려찍기', from: 1 }, // 푸들 자리로 뛰어올라 내려찍는다
  { id: 'lob', name: '던지기', from: 3 }, // 포물선으로 던진다
  { id: 'charge', name: '돌진', from: 6 }, // 예고한 구간을 빠르게 달린다
  { id: 'summon', name: '졸개 소환', from: 10 }, // 일반 적을 부른다
  { id: 'rain', name: '낙하', from: 16 }, // 푸들을 따라 하나씩 떨어뜨린다
  { id: 'curtain', name: '장막', from: 24 }, // 빈틈 한 곳만 남기고 줄지어 떨어뜨린다
];
// 보스 종류마다 더 자주 쓰는 패턴
export const BOSS_FAVORITE = { pigeon: 'hop', sparrow: 'lob', magpie: 'rain', cat: 'charge', raccoon: 'curtain' };

// 라운드마다 나오는 적의 비율. 새로 나온 종류와 그 라운드의 주인공 종류가 더 자주 나온다.
function enemyMix(r) {
  const kinds = ENEMY_ORDER.filter((k) => r >= ENEMIES[k].from);
  const featured = kinds[r % kinds.length];
  return kinds.map((kind) => {
    let weight = kind === 'pigeon' ? Math.max(0.6, 1.6 - r * 0.03) : 1;
    if (r - ENEMIES[kind].from < 2) weight += 1.6;
    if (kind === featured) weight += 1.4;
    return { kind, weight };
  });
}

export function roundConfig(round) {
  const r = clamp(Math.round(round), 1, MAX_ROUND);
  const t = (r - 1) / (MAX_ROUND - 1);
  const zone = Math.min(4, Math.floor((r - 1) / 10));
  const milestone = r % 10 === 0;
  const kind = BOSS_KINDS[zone];

  return {
    round: r,
    zone,
    count: Math.round(14 + r * 0.5), // 이 라운드에 나오는 일반 적 수
    interval: lerp(1.35, 1.05, t), // 무리 사이의 기본 간격(초)
    speed: lerp(1.16, 1.36, t), // 적 속도 배율
    maxAlive: Math.min(10, 5 + Math.floor(r / 8)), // 화면에 함께 있을 수 있는 적 수
    groupMax: r < 4 ? 1 : r < 20 ? 2 : 3, // 한 무리의 최대 마릿수
    leftChance: Math.min(0.5, 0.38 + r * 0.004), // 처음부터 좌우 양쪽에서 나온다 // 왼쪽에서 나올 확률
    mix: enemyMix(r),
    boss: {
      kind,
      name: BOSS_NAMES[kind],
      final: r === MAX_ROUND,
      hp: Math.round((12 + 2 * (r - 1)) * (milestone ? 1.25 : 1)),
      scale: 2.2 + 0.008 * r + (milestone ? 0.25 : 0), // 일반 적 대비 크기
      patterns: BOSS_PATTERNS.filter((p) => r >= p.from).map((p) => p.id),
      favorite: BOSS_FAVORITE[kind],
      rest: lerp(1.6, 0.8, t), // 패턴 사이에 쉬는 시간(초)
      tele: lerp(1, 0.82, t), // 예고 시간 배율
      hops: r < 15 ? 1 : r < 40 ? 2 : 3, // 내려찍기 횟수
      lobs: Math.min(5, 1 + Math.floor(r / 10)), // 던지는 개수
      minions: 2 + Math.floor(r / 20), // 부르는 졸개 수
      drops: Math.min(7, 3 + Math.floor(Math.max(0, r - 16) / 8)), // 낙하 개수
      combo: r >= 32, // 패턴을 쉬지 않고 잇는다
      rage: r >= 40, // 체력이 절반 아래면 빨라진다
    },
  };
}
