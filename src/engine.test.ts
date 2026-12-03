import { describe, expect, it } from 'vitest';
import { CASE, type State, type Step, actionsLeft, ask, clock, ending, investigate, isOver, isValidState, newGame, press } from './engine';

const ok = (step: Step) => {
  expect(step).not.toBeNull();
  return step!;
};

// tools/check_case.py가 계산한 진 엔딩 최단 경로 (14번)
const SHORTEST: [string, ...string[]][] = [
  ['investigate', 'E3'], ['investigate', 'E4'], ['investigate', 'E7'],
  ['investigate', 'E6'], ['investigate', 'E8'], ['investigate', 'E9'],
  ['press', 'S2a', 'M1'], ['press', 'S2b', 'S3b'], ['press', 'S1a', 'E6'], ['press', 'N1b', 'E3'],
  ['press', 'S4a', 'E9'], ['press', 'S3a', 'E8'], ['press', 'S5b', 'E7'], ['press', 'S6a', 'E4'],
];

function play(s: State, steps: [string, ...string[]][]) {
  for (const [kind, a, b] of steps) {
    const step = ok(kind === 'investigate' ? investigate(s, a) : press(s, a, b));
    if (kind === 'press') expect(step.out.kind, `${a} ← ${b}`).toBe('success');
    s = step.s;
  }
  return s;
}

const RIGHT = { A1: 'cha', A2: '21:10~21:35', A3: '한서진', A4: '책장 뒤 통로와 트랩도어' };

describe('최단 경로', () => {
  it('14번 만에 진 엔딩에 닿는다', () => {
    const s = play(newGame('normal'), SHORTEST);
    expect(s.used).toBe(14);
    expect(s.flags).toEqual(expect.arrayContaining(['mask_swap', 'death_moved', 'cha_broken', 'alive_2110']));
    expect(s.known).toContain('E10');
    expect(ending(s, RIGHT).id).toBe('true');
  });

  it('S4a가 깨지면 S4b도 같이 줄이 그어진다', () => {
    const s = play(newGame('normal'), [['investigate', 'E9'], ['press', 'S4a', 'E9']]);
    expect(s.broken).toEqual(expect.arrayContaining(['S4a', 'S4b']));
  });
});

describe('들이밀기 결과', () => {
  it('조건이 모자라면 deflect 첫 대사로 피하고 보류 표시', () => {
    const s = ok(investigate(newGame('normal'), 'E4')).s;
    const { s: s2, out } = ok(press(s, 'S6a', 'E4'));
    const cha = CASE.contradictions.find(c => c.id === 'C_cha')!;
    expect(out).toMatchObject({ kind: 'deflect', who: 'cha', line: cha.deflect!.death_moved });
    expect(s2.held).toContain('S6a|E4');
    expect(s2.broken).not.toContain('S6a');
    expect(s2.used).toBe(2);
  });

  it('대칭 짝은 반대로 내밀어도 성공하고, 착각한 쪽에 줄이 그어진다', () => {
    const { s, out } = ok(press(newGame('normal'), 'S3b', 'S2b'));
    expect(out.kind).toBe('success');
    expect(s.broken).toContain('S2b');
    expect(s.broken).not.toContain('S3b');
    expect(s.known).toContain('N8');
  });

  it('아까운 짝은 ? 표시', () => {
    const s = ok(investigate(newGame('normal'), 'E13')).s;
    const { s: s2, out } = ok(press(s, 'S1a', 'E13'));
    expect(out.kind).toBe('near');
    expect(s2.near).toContain('S1a');
  });

  it('같은 문장에 두 번 틀리면 힌트가 한 번 뜬다', () => {
    let s = newGame('normal');
    const first = ok(press(s, 'S2a', 'M2'));
    expect(first.out).toMatchObject({ kind: 'wrong', hint: undefined });
    s = first.s;
    const second = ok(press(s, 'S2a', 'M3'));
    expect(second.out).toMatchObject({ kind: 'wrong', hint: CASE.contradictions[0].hint });
    expect(second.s.hints).toEqual(['C_baek']);
    const third = ok(press(second.s, 'S2a', 'M2'));
    expect(third.out).toMatchObject({ kind: 'wrong', hint: undefined });
  });

  it('딸려 무너지는 진술(S4b)도 두 번 틀리면 그 모순의 힌트가 뜬다', () => {
    const s = ok(press(newGame('normal'), 'S4b', 'M1')).s;
    const { s: s2, out } = ok(press(s, 'S4b', 'M2'));
    expect(out).toMatchObject({ kind: 'wrong', hint: CASE.contradictions.find(c => c.id === 'C_no')!.hint });
    expect(s2.hints).toEqual(['C_no']);
  });

  it('이미 푼 대칭 짝을 반대로 다시 내밀 수는 없다 (행동을 쓰지 않음)', () => {
    const s = ok(press(newGame('normal'), 'S2b', 'S3b')).s;
    expect(s.broken).toContain('S2b');
    expect(press(s, 'S3b', 'S2b')).toBeNull();
  });

  it('깨진 진술, 없는 증거, 자기 자신은 내밀 수 없다 (행동을 쓰지 않음)', () => {
    const s = ok(press(newGame('normal'), 'S2a', 'M1')).s;
    expect(press(s, 'S2a', 'M2')).toBeNull();
    expect(press(s, 'S1a', 'E6')).toBeNull();
    expect(press(s, 'S1b', 'S1b')).toBeNull();
  });
});

describe('질문', () => {
  it('정해진 조합이면 증언, 다시 물을 수는 없다', () => {
    const { s, out } = ok(ask(newGame('normal'), 'ma', 'gu'));
    expect(out).toMatchObject({ kind: 'testimony', ids: ['T2'] });
    expect(ask(s, 'ma', 'gu')).toBeNull();
  });

  it('조건 전에는 일반 대답만 듣고 행동은 쓴다', () => {
    const { s, out } = ok(ask(newGame('normal'), 'han', 'cha'));
    expect(out.kind).toBe('idle');
    expect(s.known).not.toContain('T5');
    expect(s.used).toBe(1);
  });

  it('빗나간 질문은 반복할 수 없고, 조건이 채워지면 다시 물을 수 있다', () => {
    let s = ok(ask(newGame('normal'), 'han', 'cha')).s;
    expect(ask(s, 'han', 'cha')).toBeNull();
    expect(ask(s, 'gu', 'baek')).not.toBeNull();
    s = play(s, [['investigate', 'E6'], ['press', 'S2b', 'S3b'], ['press', 'S1a', 'E6']]);
    expect(ok(ask(s, 'han', 'cha')).out).toMatchObject({ kind: 'testimony', ids: ['T5'] });
  });

  it('없는 증거에 대해서는 물을 수 없다', () => {
    expect(ask(newGame('normal'), 'ma', 'E1')).toBeNull();
  });
});

describe('시간', () => {
  it('보통은 21번, 20분 단위로 흐르고 07:00에 끝난다', () => {
    let s = newGame('normal');
    expect(clock(s)).toBe('00:00');
    s = ok(investigate(s, 'E1')).s;
    expect(clock(s)).toBe('00:20');
    s = { ...s, used: 21 };
    expect(clock(s)).toBe('07:00');
    expect(isOver(s)).toBe(true);
    expect(investigate(s, 'E2')).toBeNull();
  });

  it('쉬움은 28번, 15분 단위', () => {
    const s = ok(investigate(newGame('easy'), 'E1')).s;
    expect(clock(s)).toBe('00:15');
    expect(actionsLeft(s)).toBe(27);
  });
});

describe('저장', () => {
  it('지금 상태는 통과, 옛 형식이나 없는 ID는 거부', () => {
    const s = ok(investigate(newGame('easy'), 'E1')).s;
    expect(isValidState(JSON.parse(JSON.stringify(s)))).toBe(true);
    const { asked: _asked, ...old } = s;
    expect(isValidState(old)).toBe(false);
    expect(isValidState({ ...s, known: [...s.known, 'E99'] })).toBe(false);
    // 수첩과 진술 목록이 ID로 찾아 쓰는 값도 검사한다 (case.json이 바뀐 뒤 옛 저장으로 화면이 깨지지 않게)
    expect(isValidState({ ...s, hints: ['C_none'] })).toBe(false);
    expect(isValidState({ ...s, held: ['S6a|E99'] })).toBe(false);
    expect(isValidState({ ...s, asked: ['ma|E99'] })).toBe(false);
    expect(isValidState({ ...s, wrong: { S2a: 'x' } })).toBe(false);
    expect(isValidState({ ...s, known: [...s.known, 'constructor'] })).toBe(false);
    expect(isValidState({ ...s, difficulty: 'constructor' })).toBe(false);
    expect(isValidState(null)).toBe(false);
  });
});

describe('엔딩', () => {
  const solved = play(newGame('easy'), SHORTEST.filter(([, a]) => a !== 'S3a'));

  it('다 맞혔지만 고백문이 없으면 정답 엔딩', () => {
    expect(solved.known).not.toContain('E10');
    expect(ending(solved, RIGHT).id).toBe('solved');
  });

  it('차유리를 골랐어도 하나라도 틀리면 박수 소리', () => {
    expect(ending(solved, { ...RIGHT, A3: '백도윤' }).id).toBe('applause');
  });

  it('한서진 지목은 박수 소리, 나머지는 폭로', () => {
    expect(ending(solved, { ...RIGHT, A1: 'han' }).id).toBe('applause');
    for (const who of ['baek', 'gu', 'no', 'ma']) expect(ending(solved, { ...RIGHT, A1: who }).id).toBe('exposed');
  });
});
