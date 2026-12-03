// 그림 찾기. AI로 뽑은 그림을 src/art/에 05_AI_이미지_가이드.md의 파일 이름대로 넣으면
// 코드를 고치지 않아도 그쪽이 먼저 쓰인다. 없으면 임시 실루엣과 CSS 배경으로 대신한다.
import type { SpriteState } from './data';

const art = import.meta.glob('./art/*.{png,jpg,jpeg,webp,svg}', {
  eager: true, query: '?url', import: 'default',
}) as Record<string, string>;
const placeholders = import.meta.glob('./placeholders/*.svg', {
  eager: true, query: '?url', import: 'default',
}) as Record<string, string>;

const byName: Record<string, string> = {};
for (const [path, url] of Object.entries(art)) {
  byName[path.replace(/^.*\//, '').replace(/\.[^.]+$/, '')] = url;
}

export const artUrl = (name: string): string | undefined => byName[name];

export interface SpriteArt { url?: string; placeholder: boolean }

/** char_{id}_{state} → char_{id}_neutral → 임시 실루엣 순서로 찾는다. */
export function sprite(id: string, state: SpriteState = 'neutral'): SpriteArt {
  const real = byName[`char_${id}_${state}`] ?? byName[`char_${id}_neutral`];
  if (real) return { url: real, placeholder: false };
  return { url: placeholders[`./placeholders/${id}.svg`], placeholder: true };
}

/** 장소 id → 배경 파일 이름(05의 에셋 목록). 사람과 이야기할 때는 모두가 모인 로비. */
export const PLACE_BG: Record<string, string> = {
  study: 'bg_study',
  theater: 'bg_theater_seats',
  dressing: 'bg_dressing',
  bar: 'bg_kitchen_bar',
  no_room: 'bg_room_no',
  han_room: 'bg_room_han',
  lobby: 'bg_lobby',
};

export const background = (place: string): string | undefined => artUrl(PLACE_BG[place] ?? '');
export const evidenceArt = (id: string): string | undefined => artUrl(`ev_${id}`);
