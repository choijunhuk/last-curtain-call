// 사건 데이터. 내용은 저장소 루트의 data/case.json 하나뿐이고, 여기서는 타입만 붙인다.
import raw from '../../data/case.json';

export type Id = string;
export type SpriteState = 'neutral' | 'tell' | 'pressed' | 'broken';

export interface Person {
  id: string;
  name: string;
  role: string;
  color: string;
  silhouette: string;
  tell: string;
  rebuttal: string;
  greet: string;
  idle: string;
}
export interface CastMember { id: string; name: string; role: string; color: string }
export interface Claim { who: string; text: string; initial?: boolean; lie?: boolean; mistake?: boolean; tell?: boolean; resolvedBy?: string }
export interface Memo { text: string }
export interface Testimony { who: string; text: string; tell?: boolean }
export interface Evidence { name: string; place: string; text: string; overlayText?: string; unlockOnly?: boolean }
export interface Place { id: string; name: string; hotspots: Id[] }
export interface Question { id: string; ask: string; about: string; requires?: string[]; gives: Id[] }
export interface Contradiction {
  id: string;
  press: Id;
  present: Id[];
  symmetric?: boolean;
  requires?: string[];
  deflect?: Record<string, string>;
  unlock?: Id[];
  set?: string[];
  hint?: string;
}
export interface NearMiss { press: Id; present: Id[]; who: string; line: string }
export interface AccuseQuestion { id: string; text: string; options: string[]; answer: string }
export interface Ending {
  id: string;
  title: string;
  when: { allCorrect?: boolean; has?: Id[]; culpritAnswer?: string[] };
  text: string;
}
export interface Twist { label: string; title: string; text: string }
export interface IntroLine { who?: string; text: string }

export interface CaseData {
  meta: { title: string; version: string; culprit: string; deathWindow: [string, string] };
  rules: {
    start: string;
    end: string;
    difficulty: Record<'normal' | 'easy', { actionsPerHour: number; actions: number }>;
    hintAfterWrong: number;
  };
  intro: IntroLine[];
  twists: Record<string, Twist>;
  people: Person[];
  cast: CastMember[];
  claims: Record<Id, Claim>;
  memos: Record<Id, Memo>;
  testimonies: Record<Id, Testimony>;
  evidence: Record<Id, Evidence>;
  locations: Place[];
  questions: Question[];
  contradictions: Contradiction[];
  nearMiss: NearMiss[];
  flags: Record<string, string>;
  accusation: { questions: AccuseQuestion[] };
  endings: Ending[];
}

export const CASE = raw as unknown as CaseData;

export const personById = (id: string): Person | undefined => CASE.people.find((p) => p.id === id);

/** 화자 이름. 용의자, 기연우, 그 밖의 인물, 내레이션 순서로 찾는다. */
export function speakerName(id?: string): string {
  if (!id || id === 'narr') return '';
  return personById(id)?.name ?? CASE.cast.find((c) => c.id === id)?.name ?? id;
}

export function speakerColor(id?: string): string {
  if (!id || id === 'narr') return 'var(--gold)';
  return personById(id)?.color ?? CASE.cast.find((c) => c.id === id)?.color ?? 'var(--gold)';
}

export type ItemKind = 'claim' | 'memo' | 'testimony' | 'evidence';

export function kindOf(id: Id): ItemKind {
  if (id in CASE.claims) return 'claim';
  if (id in CASE.memos) return 'memo';
  if (id in CASE.testimonies) return 'testimony';
  return 'evidence';
}

/** 수첩과 대사에 쓰는 짧은 이름. */
export function itemLabel(id: Id): string {
  switch (kindOf(id)) {
    case 'claim':
      return `${speakerName(CASE.claims[id].who)}의 말`;
    case 'memo':
      return '내 수첩 메모';
    case 'testimony':
      return `${speakerName(CASE.testimonies[id].who)}의 증언`;
    default:
      return CASE.evidence[id]?.name ?? id;
  }
}

export function itemText(id: Id): string {
  switch (kindOf(id)) {
    case 'claim':
      return CASE.claims[id].text;
    case 'memo':
      return CASE.memos[id].text;
    case 'testimony':
      return CASE.testimonies[id].text;
    default:
      return CASE.evidence[id]?.text ?? '';
  }
}
