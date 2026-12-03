import type { CSSProperties } from 'react';
import { CASE } from '../data';
import type { Difficulty } from '../engine';
import { clock } from '../engine';
import type { Snap } from '../save';
import { sprite } from '../assets';

interface Props { saved: Snap | null; onStart(d: Difficulty): void; onResume(): void }

export default function TitleScreen({ saved, onStart, onResume }: Props) {
  return (
    <div className="title-screen">
      <div className="marquee">
        <div className="valance" aria-hidden="true" />
        <div className="curtain l" aria-hidden="true" />
        <div className="curtain r" aria-hidden="true" />
        <div className="title-lineup" aria-hidden="true">
          {CASE.people.map((p, i) => (
            <img key={p.id} src={sprite(p.id).url} alt="" style={{ '--i': i, '--c': p.color } as CSSProperties} />
          ))}
        </div>
        <div className="title-text">
          <p className="title-kicker">폭설에 갇힌 극장 호텔, 여섯 개의 거짓말</p>
          <h1>마지막 커튼콜</h1>
        </div>
      </div>

      <div className="title-menu band">
        <div className="title-menu-in">
          {saved?.game && (
            <button className="btn gold wide" onClick={onResume}>
              이어하기 <span className="cost">{clock(saved.game)} · 행동 {saved.game.used}번 씀</span>
            </button>
          )}
          <div className="diff">
            <button className={`btn ${saved ? 'ghost' : 'gold'} wide`} onClick={() => onStart('normal')}>
              새로 시작 <span className="cost">보통 · 행동 21번</span>
            </button>
            <button className="btn ghost wide" onClick={() => onStart('easy')}>
              새로 시작 <span className="cost">쉬움 · 행동 28번</span>
            </button>
          </div>
          {saved && <p className="note">새로 시작하면 저장된 진행은 지워진다.</p>}
          <p className="note">데모 버전. 인물은 임시 실루엣이고, AI 그림이 들어오면 바뀐다. 진행은 이 브라우저에만 저장된다.</p>
        </div>
      </div>
    </div>
  );
}
