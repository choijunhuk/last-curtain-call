// 게임 판정 로직. 모든 규칙은 data/case.json에서 온다 (04_진술과_모순.md와 같은 내용).
// 함수는 모두 순수 함수다: 상태를 받아 새 상태와 결과를 돌려주고, 할 수 없는 행동이면 null.
import raw from '../data/case.json';

export type Difficulty = 'normal' | 'easy';

export interface Person { id: string; name: string; role: string; color: string; silhouette?: string; tell?: string; rebuttal?: string }
interface Claim { who: string; text: string; initial?: boolean; lie?: boolean; mistake?: boolean; tell?: boolean; resolvedBy?: string }
interface Testimony { who: string; text: string; tell?: boolean }
// hotspot: 조사 전 핫스팟 이름이 증거 이름과 다를 때 (E9: 왕진 가방 → 진통제 병)
interface Evidence { name: string; hotspot?: string; place: string; text: string; unlockOnly?: boolean; overlayText?: string }
interface Contradiction {
  id: string; press: string; present: string[]; symmetric?: boolean;
  requires?: string[]; deflect?: Record<string, string>; unlock?: string[]; set?: string[]; hint: string;
}
interface Question { id: string; ask: string; about: string; requires?: string[]; gives: string[] }
export interface Ending { id: string; title: string; text: string; when: { allCorrect?: boolean; has?: string[]; culpritAnswer?: string[] } }

interface CaseData {
  meta: { title: string };
  rules: { start: string; difficulty: Record<Difficulty, { actionsPerHour: number; actions: number }>; hintAfterWrong: number };
  people: Person[];
  cast: Person[];
  claims: Record<string, Claim>;
  memos: Record<string, { text: string }>;
  testimonies: Record<string, Testimony>;
  evidence: Record<string, Evidence>;
  locations: { id: string; name: string; hotspots: string[] }[];
  questions: Question[];
  contradictions: Contradiction[];
  nearMiss: { press: string; present: string[]; who: string; line: string }[];
  flags: Record<string, string>;
  accusation: { questions: { id: string; text: string; options: string[]; answer: string }[] };
  endings: Ending[];
}

export const CASE = raw as unknown as CaseData;

export interface State {
  difficulty: Difficulty;
  used: number;                   // 쓴 행동 수
  known: string[];                // 가진 진술, 메모, 증언, 증거 ID
  flags: string[];
  broken: string[];               // 줄이 그어진 진술
  held: string[];                 // '보류' 표시된 짝, "진술|내민것"
  near: string[];                 // '?' 표시된 진술
  wrong: Record<string, number>;  // 진술별 틀린 횟수
  hints: string[];                // 수첩에 뜬 힌트 (모순 ID)
  asked: string[];                // 이미 한 질문, "누구에게|무엇을"
}

export type Outcome =
  | { kind: 'found'; id: string }
  | { kind: 'testimony'; who: string; ids: string[] }
  | { kind: 'success'; who: string; unlocked: string[]; facts: string[] }
  | { kind: 'idle' | 'deflect' | 'near' | 'wrong'; who: string; line: string; hint?: string };

export type Step = { s: State; out: Outcome } | null;

const add = (xs: string[], ...ys: string[]) => [...new Set([...xs, ...ys])];
const spend = (s: State, patch: Partial<State>): State => ({ ...s, ...patch, used: s.used + 1 });
const has = (s: State, flags: string[] = []) => flags.every(f => s.flags.includes(f));
const done = (s: State, c: Contradiction) => !!c.set?.length && has(s, c.set);

export const person = (id: string): Person => [...CASE.people, ...CASE.cast].find(p => p.id === id)!;
export const hotspots = CASE.locations.flatMap(l => l.hotspots);

export function newGame(difficulty: Difficulty): State {
  const initial = Object.keys(CASE.claims).filter(k => CASE.claims[k].initial);
  return {
    difficulty, used: 0, known: [...initial, ...Object.keys(CASE.memos)],
    flags: [], broken: [], held: [], near: [], wrong: {}, hints: [], asked: [],
  };
}

/** 저장에서 읽은 값이 지금 case.json으로 이어서 할 수 있는 상태인가. */
export function isValidState(v: unknown): v is State {
  const s = v as State;
  // 'constructor' 같은 상속 키가 통과하지 않게 자기 키만 본다
  const own = (o: object, k: string) => Object.hasOwn(o, k);
  const ids = (xs: unknown, ok: (x: string) => boolean) => Array.isArray(xs) && xs.every(x => typeof x === 'string' && ok(x));
  const item = (x: string) => own(CASE.claims, x) || own(CASE.memos, x) || own(CASE.testimonies, x) || own(CASE.evidence, x);
  const claim = (x: string) => own(CASE.claims, x);
  const who = (x: string) => CASE.people.some(p => p.id === x);
  const pair = (x: string, ok: (a: string, b: string) => boolean) => { const [a, b = ''] = x.split('|'); return ok(a, b); };
  return !!s && typeof s === 'object' && typeof s.difficulty === 'string' && own(CASE.rules.difficulty, s.difficulty)
    && Number.isInteger(s.used) && s.used >= 0
    && ids(s.known, item) && ids(s.flags, x => own(CASE.flags, x)) && ids(s.broken, claim) && ids(s.near, claim)
    && ids(s.held, x => pair(x, (c, i) => claim(c) && item(i)))
    && ids(s.hints, x => CASE.contradictions.some(c => c.id === x))
    && ids(s.asked, x => pair(x, (w, a) => who(w) && (who(a) || own(CASE.evidence, a))))
    && !!s.wrong && typeof s.wrong === 'object' && Object.entries(s.wrong).every(([k, n]) => claim(k) && Number.isInteger(n));
}

const plan = (s: State) => CASE.rules.difficulty[s.difficulty];
export const budget = (s: State) => plan(s).actions;
export const actionsLeft = (s: State) => budget(s) - s.used;
export const isOver = (s: State) => actionsLeft(s) <= 0;

export function clock(s: State): string {
  const mins = Number(CASE.rules.start.split(':')[0]) * 60 + Math.round((s.used * 60) / plan(s).actionsPerHour);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(Math.floor(mins / 60) % 24)}:${pad(mins % 60)}`;
}

/** 장소 조사: 핫스팟 하나를 골라 증거 1개. */
export function investigate(s: State, ev: string): Step {
  if (isOver(s) || !hotspots.includes(ev) || s.known.includes(ev)) return null;
  return { s: spend(s, { known: [...s.known, ev] }), out: { kind: 'found', id: ev } };
}

const questionFor = (who: string, about: string) => CASE.questions.find(q => q.ask === who && q.about === about);

/** 이미 증언을 들은 질문인가. 같은 질문을 다시 해서 행동을 날리지 않게 막는 데 쓴다. */
export const heard = (s: State, who: string, about: string) =>
  !!questionFor(who, about)?.gives.every(g => s.known.includes(g));

/** 정해진 질문이 아닐 때 인물이 하는 짧은 대답. */
export function idleLine(who: string, _about: string): string {
  return person(who).rebuttal ?? '...';
}

/**
 * 질문: 인물에게 다른 인물이나 가진 증거에 대해 묻는다.
 * 같은 질문은 대답이 달라질 때(조건이 새로 채워졌을 때)만 다시 할 수 있다. 화면은 null이면 버튼을 끈다.
 */
export function ask(s: State, who: string, about: string): Step {
  const aboutPerson = CASE.people.some(p => p.id === about);
  const aboutEvidence = about in CASE.evidence && s.known.includes(about);
  if (isOver(s) || who === about || !CASE.people.some(p => p.id === who)) return null;
  if (!aboutPerson && !aboutEvidence) return null;
  const pair = `${who}|${about}`;
  const q = questionFor(who, about);
  const answerable = !!q && has(s, q.requires) && !heard(s, who, about);
  if (s.asked.includes(pair) && !answerable) return null;
  const asked = add(s.asked, pair);
  if (answerable) {
    return { s: spend(s, { asked, known: add(s.known, ...q!.gives) }), out: { kind: 'testimony', who, ids: q!.gives } };
  }
  if (q && heard(s, who, about)) return null;
  return { s: spend(s, { asked }), out: { kind: 'idle', who, line: idleLine(who, about) } };
}

/** 지금 들이밀 수 있는 진술: 가진 진술 중 아직 깨지지 않은 것. */
export const pressable = (s: State) => s.known.filter(k => k in CASE.claims && !s.broken.includes(k));

/** 모순 들이밀기: 진술 하나에 가진 것 하나를 내민다. 결과는 성공, 보류, 아까움, 틀림. */
export function press(s: State, claim: string, item: string): Step {
  if (isOver(s) || claim === item || !pressable(s).includes(claim) || !s.known.includes(item)) return null;

  const pairs = (c: Contradiction) =>
    (c.press === claim && c.present.includes(item)) || (!!c.symmetric && c.press === item && c.present.includes(claim));
  const c = CASE.contradictions.find(c => !done(s, c) && pairs(c));

  if (c) {
    const who = CASE.claims[c.press].who;
    const missing = (c.requires ?? []).find(f => !s.flags.includes(f));
    if (missing) {
      return {
        s: spend(s, { held: add(s.held, `${claim}|${item}`) }),
        out: { kind: 'deflect', who, line: c.deflect?.[missing] ?? idleLine(who, item) },
      };
    }
    const struck = [c.press, ...Object.keys(CASE.claims).filter(k => CASE.claims[k].resolvedBy === c.id)];
    const unlocked = (c.unlock ?? []).filter(x => !s.known.includes(x));
    return {
      s: spend(s, {
        known: [...s.known, ...unlocked],
        flags: add(s.flags, ...(c.set ?? [])),
        broken: add(s.broken, ...struck),
        held: s.held.filter(k => !struck.includes(k.split('|')[0])),
      }),
      out: { kind: 'success', who, unlocked, facts: c.set ?? [] },
    };
  }

  // 이미 푼 짝(대칭 모순을 반대로 다시 내민 경우)은 행동을 쓰지 않는다. 화면은 null이면 고를 수 없게 한다.
  if (CASE.contradictions.some(c => done(s, c) && pairs(c))) return null;

  const nm = CASE.nearMiss.find(n => n.press === claim && n.present.includes(item));
  if (nm) return { s: spend(s, { near: add(s.near, claim) }), out: { kind: 'near', who: nm.who, line: nm.line } };

  const who = CASE.claims[claim].who;
  // 04: 같은 문장에 두 번 틀리면 힌트. S4b처럼 다른 모순에 딸려 무너지는 진술은 그 모순(resolvedBy)의 힌트를 받는다.
  const count = (s.wrong[claim] ?? 0) + 1;
  const hintFor = count >= CASE.rules.hintAfterWrong
    ? CASE.contradictions.find(c => !done(s, c) &&
      (c.press === claim || (c.symmetric && c.present.includes(claim)) || c.id === CASE.claims[claim].resolvedBy))
    : undefined;
  const newHint = hintFor && !s.hints.includes(hintFor.id) ? hintFor : undefined;
  return {
    s: spend(s, { wrong: { ...s.wrong, [claim]: count }, hints: newHint ? [...s.hints, newHint.id] : s.hints }),
    out: { kind: 'wrong', who, line: person(who).rebuttal ?? '...', hint: newHint?.hint },
  };
}

/** 지목: 4문항 답으로 엔딩을 고른다. endings는 위에서부터 처음 맞는 것. */
export function ending(s: State, answers: Record<string, string>): Ending {
  const allCorrect = CASE.accusation.questions.every(q => answers[q.id] === q.answer);
  return CASE.endings.find(({ when }) =>
    (!when.allCorrect || allCorrect) &&
    (when.has ?? []).every(x => s.known.includes(x)) &&
    (!when.culpritAnswer || when.culpritAnswer.includes(answers.A1)))!;
}

export interface Entry { id: string; kind: '진술' | '메모' | '증언' | '증거'; title: string; text: string; who?: string; tell?: boolean; overlay?: string }

/** 화면과 수첩에 보여 줄 형태로 바꾼다. */
export function describe(id: string): Entry {
  if (id in CASE.claims) {
    const c = CASE.claims[id];
    return { id, kind: '진술', who: c.who, title: person(c.who).name, text: c.text, tell: c.tell };
  }
  if (id in CASE.memos) return { id, kind: '메모', who: 'gi', title: '기연우의 메모', text: CASE.memos[id].text };
  if (id in CASE.testimonies) {
    const t = CASE.testimonies[id];
    return { id, kind: '증언', who: t.who, title: person(t.who).name, text: t.text, tell: t.tell };
  }
  const e = CASE.evidence[id];
  return { id, kind: '증거', title: e.name, text: e.text, overlay: e.overlayText };
}
