// 이어하기. localStorage는 막혀 있거나 비어 있을 수 있으니 실패해도 게임은 돈다.
import type { Answers, GameState, Verdict } from './engine';

export type Phase = 'title' | 'intro' | 'play' | 'accuse' | 'ending';
export interface Target { kind: 'person' | 'place'; id: string }

export interface Snap {
  v: 1;
  phase: Phase;
  game: GameState | null;
  target: Target;
  introIdx: number;
  tutorialSeen: boolean;
  answers: Answers;
  verdict: Verdict | null;
}

export const FRESH: Snap = {
  v: 1, phase: 'title', game: null, target: { kind: 'person', id: 'baek' },
  introIdx: 0, tutorialSeen: false, answers: {}, verdict: null,
};

const KEY = 'last-curtain-call/demo/v1';

export function isSnap(x: unknown): x is Snap {
  const s = x as Snap | null;
  return !!s && s.v === 1 && typeof s.phase === 'string' && (s.game === null || s.game?.v === 1);
}

export function loadSave(): Snap | null {
  try {
    const raw = localStorage.getItem(KEY);
    const s: unknown = raw ? JSON.parse(raw) : null;
    return isSnap(s) && s.game ? s : null;
  } catch {
    return null;
  }
}

export function writeSave(s: Snap): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* 저장 못 해도 진행에는 지장 없음 */
  }
}
