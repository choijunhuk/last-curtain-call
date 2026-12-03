import { describe, expect, it } from 'vitest';
import {
  type GameState, actionsLeft, ask, canAct, clock, investigate, isStruck, judge, newGame, present,
} from '../src/engine';

const RIGHT = { A1: 'cha', A2: '21:10~21:35', A3: '한서진', A4: '책장 뒤 통로와 트랩도어' };

function run(s: GameState, steps: Array<(s: GameState) => [GameState, { kind: string }]>, expectKinds?: string[]) {
  const kinds: string[] = [];
  for (const step of steps) {
    const [n, o] = step(s);
    kinds.push(o.kind);
    s = n;
  }
  if (expectKinds) expect(kinds).toEqual(expectKinds);
  return s;
}

const shortest = [
  (s: GameState) => present(s, 'S2a', 'M1'),
  (s: GameState) => present(s, 'S2b', 'S3b'),
  (s: GameState) => investigate(s, 'E6'),
  (s: GameState) => present(s, 'S1a', 'E6'),
  (s: GameState) => investigate(s, 'E3'),
  (s: GameState) => present(s, 'N1b', 'E3'),
  (s: GameState) => investigate(s, 'E9'),
  (s: GameState) => present(s, 'S4a', 'E9'),
  (s: GameState) => investigate(s, 'E7'),
  (s: GameState) => present(s, 'S5b', 'E7'),
  (s: GameState) => investigate(s, 'E4'),
  (s: GameState) => present(s, 'S6a', 'E4'),
  (s: GameState) => investigate(s, 'E8'),
  (s: GameState) => present(s, 'S3a', 'E8'),
];

describe('최단 경로', () => {
  it('14번 만에 진 엔딩에 닿는다', () => {
    const s = run(newGame(), shortest);
    expect(s.used).toBe(14);
    expect(s.flags).toEqual(expect.arrayContaining(['mask_swap', 'death_moved', 'cha_broken', 'alive_2110']));
    expect(s.known).toEqual(expect.arrayContaining(['E10', 'E12', 'N7']));
    expect(judge(s, RIGHT).endingId).toBe('true');
    expect(clock(s)).toBe('04:40');
  });

  it('고백문 없이 다 맞히면 정답 엔딩', () => {
    const s = run(newGame(), shortest.slice(0, 12));
    expect(judge(s, RIGHT).endingId).toBe('solved');
  });
});

describe('반전 잠금', () => {
  it('처음부터 차유리에게 렌즈 덮개를 내밀면 피하고 행동은 1 쓴다', () => {
    let s = newGame();
    [s] = investigate(s, 'E4');
    const [n, o] = present(s, 'S6a', 'E4');
    expect(o.kind).toBe('deflect');
    expect(o.lines.some((l) => l.text.includes('11시쯤'))).toBe(true);
    expect(n.used).toBe(2);
    // 같은 짝을 조건 없이 다시 내면 공짜로 안내만
    const [n2, o2] = present(n, 'S6a', 'E4');
    expect(o2.kind).toBe('free');
    expect(n2.used).toBe(2);
  });

  it('객석 인원 모순 전에는 가면을 내밀어도 한서진이 버틴다', () => {
    let s = newGame();
    [s] = investigate(s, 'E6');
    const [, o] = present(s, 'S1a', 'E6');
    expect(o.kind).toBe('deflect');
  });

  it('객석 인원 모순은 반대 방향으로도 성립한다', () => {
    const [s, o] = present(newGame(), 'S3b', 'S2b');
    expect(o.kind).toBe('success');
    expect(s.flags).toContain('empty_seat');
    expect(isStruck(s, 'S2b')).toBe(true);
  });

  it('노은채를 깨면 사망 시각 진술도 같이 무너진다', () => {
    let s = newGame();
    [s] = investigate(s, 'E9');
    [s] = present(s, 'S4a', 'E9');
    expect(isStruck(s, 'S4b')).toBe(true);
  });
});

describe('실패와 힌트', () => {
  it('같은 문장에 두 번 틀리면 힌트가 나온다', () => {
    let s = newGame();
    let o;
    [s, o] = present(s, 'S2a', 'S6b');
    expect(o.kind).toBe('wrong');
    [s, o] = present(s, 'S2a', 'S1b');
    expect(o.lines.at(-1)?.text).toContain('벨 소리');
    expect(s.hints).toContain('S2a');
    expect(s.used).toBe(2);
  });

  it('아까운 짝은 반쯤 인정하는 대사가 나온다', () => {
    const [, o] = present(newGame(), 'S1a', 'S3b');
    expect(o.kind).toBe('near');
  });

  it('질문은 정해진 조합만 증언을 주고, 같은 질문은 다시 묻지 않는다', () => {
    let s = newGame();
    let o;
    [s, o] = ask(s, 'ma', 'gu');
    expect(o.gained).toEqual(['T2']);
    [s, o] = ask(s, 'ma', 'gu');
    expect(o.kind).toBe('free');
    expect(s.used).toBe(1);
    [s, o] = ask(s, 'han', 'cha'); // 반전 1 전에는 일반 대답
    expect(o.gained).toEqual([]);
  });
});

describe('시간', () => {
  it('행동을 다 쓰면 07:00이고 더 할 수 없다', () => {
    let s = newGame();
    const tries = ['S1b', 'S2c', 'S3b', 'S5a', 'S6b', 'M2', 'M3'];
    const claims = ['S1a', 'S2a', 'S3a', 'S4a', 'S4b', 'S5b', 'S6a'];
    for (const c of claims) for (const t of tries.slice(0, 3)) [s] = present(s, c, t);
    expect(s.used).toBe(21);
    expect(clock(s)).toBe('07:00');
    expect(canAct(s)).toBe(false);
    expect(actionsLeft(s)).toBe(0);
    const [, o] = investigate(s, 'E1');
    expect(o.kind).toBe('blocked');
  });

  it('쉬움은 28번, 15분 단위', () => {
    const s = newGame('easy');
    expect(actionsLeft(s)).toBe(28);
    expect(clock(s, 1)).toBe('00:15');
  });
});

describe('엔딩', () => {
  const s = newGame();
  it('한서진 지목은 박수 소리', () => expect(judge(s, { ...RIGHT, A1: 'han' }).endingId).toBe('applause'));
  it('차유리를 찍었지만 시각이 틀리면 박수 소리', () => expect(judge(s, { ...RIGHT, A2: '22:30~23:40' }).endingId).toBe('applause'));
  it('다른 사람 지목은 폭로', () => expect(judge(s, { ...RIGHT, A1: 'gu' }).endingId).toBe('exposed'));
});
