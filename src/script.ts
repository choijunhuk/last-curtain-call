// 대사 대본. 게임 사건(Outcome)과 도입, 엔딩을 화면에 한 줄씩 흘릴 대사로 바꾼다.
import { CASE, type Ending, type Outcome, describe, person } from './engine';

export type Expr = 'neutral' | 'tell' | 'pressed' | 'broken';

export interface Line {
  who?: string;           // 말하는 사람. 없으면 지문(기연우의 속생각)
  text: string;
  aside?: string;         // 버릇 지문, 대사 끝에 붙는다
  bg?: string;            // 배경을 바꾼다
  show?: string | null;   // 세울 인물. null이면 내린다. 없으면 그대로
  expr?: Expr;
  card?: string;          // 가운데 크게 보여 줄 증거, 진술, 메모
  fx?: 'spot';            // 모순 성공의 핀 조명
}

/** 받침이 있으면 '을', 없으면 '를'. */
const objectParticle = (word: string) => {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return code >= 0 && code < 11172 && code % 28 !== 0 ? '을' : '를';
};

const claimLine = (id: string): Line => {
  const c = CASE.claims[id];
  return { who: c.who, show: c.who, expr: c.tell ? 'tell' : 'neutral', text: c.text, aside: c.tell ? person(c.who).tell : undefined };
};

export function intro(): Line[] {
  return [
    { bg: 'exterior', show: null, text: '2026년 12월 21일, 동짓날 밤. 강원도 깊은 산속의 극장식 산장 호텔, 설해장.' },
    { text: '저녁 8시부터 쏟아진 눈에 고갯길이 끊겼다. 통신 중계기도 고장 났다.' },
    { bg: 'stage', text: '밤 10시. 흰 가면을 쓴 미스터 화이트가 소극장 마지막 공연 무대에 섰다가, 연기 속으로 사라졌다.' },
    { bg: 'study', text: '밤 11시 40분. 지배인 백하윤이 잠긴 서재 문을 마스터키로 열었다.' },
    { text: '은퇴한 마술사 백도윤이 책상에 엎드려 죽어 있었다. 흉기는 서재의 놋쇠 비둘기 상. 주치의 노은채는 사망 시각을 밤 11시 전후로 봤다.' },
    { bg: 'lobby', who: 'gi', text: '나는 기연우. 101호에 묵던 전직 보험조사원이다. 만찬에도, 공연에도 초대받지 못했다.' },
    { who: 'gi', text: '제설차와 경찰은 아침 7시에 온다. 그 전에 앞뒤가 안 맞는 말을 찾는다.' },
  ];
}

export function gathering(): Line[] {
  const initial = Object.keys(CASE.claims).filter(id => CASE.claims[id].initial);
  return [
    { bg: 'lobby', show: null, text: '자정. 모두가 로비에 모였다. 한 사람씩 말을 꺼낸다.' },
    ...CASE.people.flatMap(p => initial.filter(id => CASE.claims[id].who === p.id).map(claimLine)),
    { show: null, who: 'gi', text: '수첩을 펼친다. 그날 밤 내가 본 것.' },
    ...Object.values(CASE.memos).map(m => ({ who: 'gi', text: m.text })),
    { text: '한 번에 하나씩이다. 빛나는 곳을 살펴보거나, 누군가에게 묻거나, 진술에 모순을 들이민다. 걸어 다니는 것과 수첩을 넘기는 것은 시간이 들지 않는다.' },
    { text: '거짓말하는 사람은 버릇이 나온다. 그 문장부터 파 보자.' },
  ];
}

/** 진술을 다시 듣는다 (행동을 쓰지 않음). */
export function replay(who: string, open: string[]): Line[] {
  const ids = open.filter(id => CASE.claims[id].who === who);
  return ids.length ? ids.map(claimLine) : [{ who, show: who, text: '더 드릴 말씀은 없어요.' }];
}

export function pressPreface(claim: string, item: string): Line[] {
  return [{ who: 'gi', text: `“${CASE.claims[claim].text}” 그 말, 이것과 맞지 않습니다.`, card: item }];
}

export function askPreface(who: string, about: string): Line[] {
  const label = about in CASE.evidence ? CASE.evidence[about].name : person(about).name;
  return [{ who: 'gi', show: who, text: `${label}에 대해 여쭤보겠습니다.` }];
}

export function outcome(out: Outcome): Line[] {
  switch (out.kind) {
    case 'found':
      return [{ card: out.id, text: describe(out.id).text }];
    case 'testimony':
      return out.ids.map(id => {
        const t = CASE.testimonies[id];
        return { who: out.who, show: out.who, expr: t.tell ? 'tell' : 'neutral', text: t.text, aside: t.tell ? person(out.who).tell : undefined };
      });
    case 'success': {
      const lines: Line[] = [{ who: out.who, show: out.who, expr: 'pressed', fx: 'spot', text: '……!' }];
      for (const id of out.unlocked) {
        const e = describe(id);
        lines.push(e.kind === '진술'
          ? { who: e.who, show: e.who, expr: 'broken', text: e.text }
          : { card: id, text: `${e.title}${objectParticle(e.title)} 손에 넣었다.` });
      }
      lines.push(...out.facts.map(f => ({ who: 'gi', text: `수첩에 적는다. ${CASE.flags[f]}.` })));
      return lines;
    }
    case 'deflect':
      return [
        { who: out.who, show: out.who, expr: 'tell', text: out.line },
        { text: '짝은 맞다. 하지만 아직 결정적이지 않다. 수첩의 그 짝 옆에 ‘보류’라고 적는다.' },
      ];
    case 'near':
      return [
        { who: out.who, show: out.who, expr: 'pressed', text: out.line },
        { text: '반쯤은 인정했다. 그 문장 옆에 물음표를 그린다.' },
      ];
    case 'wrong':
      return [
        { who: out.who, show: out.who, expr: 'neutral', text: out.line },
        ...(out.hint ? [{ who: 'gi', text: `수첩 귀퉁이에 한 줄 적는다. ${out.hint}` }] : []),
      ];
    case 'idle':
      return [{ who: out.who, show: out.who, text: out.line }];
  }
}

const ENDING_BG: Record<string, string> = { true: 'exterior_dawn', solved: 'exterior_police', applause: 'stage_award', exposed: 'theater_empty' };

export function ending(e: Ending): Line[] {
  return [
    { bg: ENDING_BG[e.id] ?? 'exterior_dawn', show: null, text: e.title },
    ...e.text.split(/(?<=\.)\s+/).map(text => ({ text })),
  ];
}

export const timeUp: Line[] = [
  { bg: 'exterior_dawn', show: null, text: '07:00. 제설차 불빛이 고개를 올라온다.' },
  { bg: 'lobby', who: 'gi', text: '시간이 됐다. 이제 말해야 한다.' },
];
