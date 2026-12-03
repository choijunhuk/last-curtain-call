// 게임 규칙. 화면을 모르는 순수 함수만 둔다.
// 모든 함수는 (상태, 입력) → [새 상태, 결과]이고 상태를 직접 바꾸지 않는다.
import { CASE, type Contradiction, type Id, type SpriteState, kindOf, itemLabel } from './data';

export type Difficulty = 'normal' | 'easy';

export interface GameState {
  v: 1;
  difficulty: Difficulty;
  used: number;
  known: Id[];
  flags: string[];
  solved: string[];
  /** 같은 짝을 다시 냈을 때 행동을 또 쓰지 않도록 기억한다. "문장|내민것" → 결과 */
  tried: Record<string, 'wrong' | 'near' | 'deflect'>;
  /** 질문 기록. "인물|주제|얻은것" */
  asked: string[];
  wrong: Record<Id, number>;
  hints: Id[];
}

export interface Line {
  who?: string; // 인물 id, 'gi'(기연우), 없으면 내레이션
  text: string;
  state?: SpriteState;
  tell?: string; // 버릇 묘사
  evidence?: Id; // 이 줄과 함께 보여 줄 증거
  twist?: string; // 반전 플래그
  kind?: 'think' | 'found' | 'system';
}

export type OutcomeKind = 'found' | 'review' | 'answer' | 'success' | 'deflect' | 'near' | 'wrong' | 'free' | 'blocked';

export interface Outcome {
  kind: OutcomeKind;
  cost: 0 | 1;
  lines: Line[];
  gained: Id[];
  flags: string[];
}

// ---------- 시간과 행동 ----------

export function totalActions(s: GameState): number {
  return CASE.rules.difficulty[s.difficulty].actions;
}
export function actionsLeft(s: GameState): number {
  return Math.max(0, totalActions(s) - s.used);
}
export function canAct(s: GameState): boolean {
  return actionsLeft(s) > 0;
}
export function clock(s: GameState, used = s.used): string {
  const [h, m] = CASE.rules.start.split(':').map(Number);
  const per = 60 / CASE.rules.difficulty[s.difficulty].actionsPerHour;
  const t = h * 60 + m + used * per;
  return `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(Math.round(t % 60)).padStart(2, '0')}`;
}

// ---------- 시작 ----------

export function newGame(difficulty: Difficulty = 'normal'): GameState {
  const known = [
    ...Object.keys(CASE.claims).filter((k) => CASE.claims[k].initial),
    ...Object.keys(CASE.memos),
  ];
  return { v: 1, difficulty, used: 0, known, flags: [], solved: [], tried: {}, asked: [], wrong: {}, hints: [] };
}

// ---------- 조회 ----------

export const has = (s: GameState, id: Id) => s.known.includes(id);
export const hasFlag = (s: GameState, f: string) => s.flags.includes(f);

/** 깨진 문장인가. 그 문장을 겨눈 모순이 풀렸거나, resolvedBy 모순이 풀렸으면 깨진 것이다. */
export function isStruck(s: GameState, claim: Id): boolean {
  const c = CASE.claims[claim];
  if (!c) return false;
  if (c.resolvedBy && s.solved.includes(c.resolvedBy)) return true;
  return CASE.contradictions.some((x) => x.press === claim && s.solved.includes(x.id));
}

export function isBroken(s: GameState, person: string): boolean {
  return hasFlag(s, `${person}_broken`);
}

export function claimsOf(s: GameState, person: string): Id[] {
  return s.known.filter((k) => kindOf(k) === 'claim' && CASE.claims[k].who === person);
}

export function pairState(s: GameState, claim: Id, item: Id) {
  return s.tried[`${claim}|${item}`];
}

// ---------- 행동: 장소 조사 ----------

export function investigate(s: GameState, evidence: Id): [GameState, Outcome] {
  const ev = CASE.evidence[evidence];
  if (has(s, evidence)) {
    return [s, { kind: 'review', cost: 0, gained: [], flags: [], lines: [{ text: ev.text, evidence, kind: 'found' }] }];
  }
  if (!canAct(s)) return [s, blocked()];
  const next = { ...s, used: s.used + 1, known: [...s.known, evidence] };
  return [next, {
    kind: 'found', cost: 1, gained: [evidence], flags: [],
    lines: [{ text: `${ev.name}. ${ev.text}`, evidence, kind: 'found' }],
  }];
}

// ---------- 행동: 질문 ----------

/** 물어볼 수 있는 주제: 다른 용의자들과 손에 넣은 증거. */
export function topicsFor(s: GameState, person: string): Id[] {
  const people = CASE.people.map((p) => p.id).filter((p) => p !== person);
  const evidence = s.known.filter((k) => kindOf(k) === 'evidence');
  return [...people, ...evidence];
}

export function ask(s: GameState, person: string, topic: Id): [GameState, Outcome] {
  const p = CASE.people.find((x) => x.id === person)!;
  const q = CASE.questions.find((x) => x.ask === person && x.about === topic);
  const ok = q && (q.requires ?? []).every((f) => hasFlag(s, f));
  const gives = ok ? q!.gives : [];
  const key = `${person}|${topic}|${gives.join(',') || 'idle'}`;
  const lines: Line[] = gives.length
    ? gives.map((t) => {
      const tm = CASE.testimonies[t];
      return { who: tm.who, text: tm.text, state: tm.tell ? 'tell' : 'neutral', tell: tm.tell ? p.tell : undefined };
    })
    : [{ who: person, text: p.idle, state: 'neutral' }];

  if (s.asked.includes(key)) return [s, { kind: 'free', cost: 0, gained: [], flags: [], lines }];
  if (!canAct(s)) return [s, blocked()];
  const gained = gives.filter((g) => !has(s, g));
  const next = { ...s, used: s.used + 1, asked: [...s.asked, key], known: [...s.known, ...gained] };
  return [next, { kind: 'answer', cost: 1, gained, flags: [], lines }];
}

// ---------- 행동: 모순 들이밀기 ----------

function findContradiction(claim: Id, item: Id): Contradiction | undefined {
  return CASE.contradictions.find(
    (c) => (c.press === claim && c.present.includes(item)) || (c.symmetric && c.press === item && c.present.includes(claim)),
  );
}

export function present(s: GameState, claim: Id, item: Id): [GameState, Outcome] {
  const cl = CASE.claims[claim];
  const owner = cl.who;
  const person = CASE.people.find((x) => x.id === owner)!;
  const key = `${claim}|${item}`;
  const empty = { gained: [] as Id[], flags: [] as string[] };

  if (isStruck(s, claim)) {
    return [s, { kind: 'free', cost: 0, ...empty, lines: [{ who: 'gi', text: '이 말은 이미 무너졌다.', kind: 'think' }] }];
  }

  const c = findContradiction(claim, item);
  const missing = c ? (c.requires ?? []).filter((f) => !hasFlag(s, f)) : [];
  const nm = CASE.nearMiss.find((x) => x.press === claim && x.present.includes(item));
  const prev = s.tried[key];

  // 이미 해 본 짝은 행동을 쓰지 않는다
  if (prev === 'wrong' || prev === 'near') {
    return [s, { kind: 'free', cost: 0, ...empty, lines: [{ who: 'gi', text: '이 조합은 아까 해 봤다. 다른 걸 찾아야 한다.', kind: 'think' }] }];
  }
  if (prev === 'deflect' && c && missing.length) {
    return [s, { kind: 'free', cost: 0, ...empty, lines: [{ who: 'gi', text: '짝은 맞는 것 같은데, 아직 결정적이지 않다. 다른 쪽부터 무너뜨려야 한다.', kind: 'think' }] }];
  }
  if (!canAct(s)) return [s, blocked()];

  const spent = { ...s, used: s.used + 1 };
  const said: Line = { who: 'gi', text: `${itemLabel(item)}를 내민다.`, kind: 'think' };

  if (c && missing.length === 0) {
    const unlock = (c.unlock ?? []).filter((u) => !has(s, u));
    const flags = (c.set ?? []).filter((f) => !hasFlag(s, f));
    const lines: Line[] = [said];
    for (const u of unlock) {
      if (kindOf(u) === 'claim') {
        const n = CASE.claims[u];
        lines.push({ who: n.who, text: n.text, state: 'broken' });
      } else {
        lines.push({ text: `${CASE.evidence[u].name}을(를) 손에 넣었다. ${CASE.evidence[u].text}`, evidence: u, kind: 'found' });
      }
    }
    for (const f of flags) if (CASE.twists[f]) lines.push({ text: CASE.twists[f].title, twist: f, kind: 'system' });
    const next = { ...spent, solved: [...s.solved, c.id], known: [...s.known, ...unlock], flags: [...s.flags, ...flags] };
    return [next, { kind: 'success', cost: 1, gained: unlock, flags, lines }];
  }

  if (c) {
    const first = (c.requires ?? []).find((f) => missing.includes(f))!;
    const line = c.deflect?.[first] ?? person.rebuttal;
    const next = { ...spent, tried: { ...s.tried, [key]: 'deflect' as const } };
    return [next, {
      kind: 'deflect', cost: 1, ...empty,
      lines: [said, { who: owner, text: line, state: 'pressed' }, { who: 'gi', text: '짝은 맞는 것 같은데, 아직 결정적이지 않다.', kind: 'think' }],
    }];
  }

  if (nm) {
    const next = { ...spent, tried: { ...s.tried, [key]: 'near' as const } };
    return [next, {
      kind: 'near', cost: 1, ...empty,
      lines: [said, { who: nm.who, text: nm.line, state: 'pressed' }, { who: 'gi', text: '뭔가 걸리는데, 이걸로는 부족하다.', kind: 'think' }],
    }];
  }

  const count = (s.wrong[claim] ?? 0) + 1;
  let next: GameState = { ...spent, tried: { ...s.tried, [key]: 'wrong' }, wrong: { ...s.wrong, [claim]: count } };
  const lines: Line[] = [said, { who: owner, text: person.rebuttal, state: 'neutral' }];
  const target = CASE.contradictions.find((x) => x.press === claim && !s.solved.includes(x.id) && x.hint);
  if (target && count >= CASE.rules.hintAfterWrong && !s.hints.includes(claim)) {
    next = { ...next, hints: [...next.hints, claim] };
    lines.push({ who: 'gi', text: target.hint!, kind: 'think' });
  }
  return [next, { kind: 'wrong', cost: 1, ...empty, lines }];
}

export function hintFor(claim: Id): string | undefined {
  return CASE.contradictions.find((x) => x.press === claim && x.hint)?.hint;
}

function blocked(): Outcome {
  return { kind: 'blocked', cost: 0, gained: [], flags: [], lines: [{ text: '아침 7시. 멀리서 제설차 소리가 들린다. 이제 지목해야 한다.', kind: 'system' }] };
}

// ---------- 지목 ----------

export type Answers = Record<string, string>;

export interface Verdict {
  endingId: string;
  correct: Record<string, boolean>;
  allCorrect: boolean;
}

export function judge(s: GameState, answers: Answers): Verdict {
  const qs = CASE.accusation.questions;
  const correct = Object.fromEntries(qs.map((q) => [q.id, answers[q.id] === q.answer]));
  const allCorrect = qs.every((q) => correct[q.id]);
  const ending = CASE.endings.find((e) => {
    const w = e.when;
    if (w.allCorrect && !allCorrect) return false;
    if (w.has && !w.has.every((x) => has(s, x))) return false;
    if (w.culpritAnswer && !w.culpritAnswer.includes(answers.A1)) return false;
    return true;
  });
  return { endingId: ending?.id ?? CASE.endings[CASE.endings.length - 1].id, correct, allCorrect };
}
