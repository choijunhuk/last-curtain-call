import { useState } from 'react';
import { type GameState, actionsLeft, clock, totalActions } from '../engine';

interface Props {
  game: GameState;
  intro: boolean;
  onNotebook(): void;
  onAccuse(): void;
  onTitle(): void;
}

export default function TopBar({ game, intro, onNotebook, onAccuse, onTitle }: Props) {
  const [menu, setMenu] = useState(false);
  const total = totalActions(game);
  const left = actionsLeft(game);
  return (
    <header className="topbar">
      <div className="topbar-in">
        <div className="brand">
          <span className="brand-name">마지막 커튼콜</span>
          <span className="brand-sub">{game.difficulty === 'easy' ? '쉬움' : '보통'} · 데모</span>
        </div>
        <div className="clock" aria-label={`지금 ${clock(game)}, 남은 행동 ${left}번`}>
          <span className="clock-time">{clock(game)}</span>
          <span className="pips" aria-hidden="true">
            {Array.from({ length: total }, (_, i) => (
              <i key={i} className={i < game.used ? 'used' : i % (total / 7) === 0 ? 'hour' : ''} />
            ))}
          </span>
          <span className="clock-left">남은 행동 <b>{left}</b></span>
        </div>
        <nav className="top-actions">
          <button className="btn ghost" onClick={onNotebook} disabled={intro}>수첩</button>
          <button className="btn velvet" onClick={onAccuse} disabled={intro}>지목</button>
          <div className="menu">
            <button className="btn ghost icon" aria-label="메뉴" aria-expanded={menu} onClick={() => setMenu(!menu)}>⋯</button>
            {menu && (
              <div className="menu-pop" role="menu">
                <p>진행은 이 브라우저에 저장된다.</p>
                <button className="btn ghost" role="menuitem" onClick={() => { setMenu(false); onTitle(); }}>처음 화면으로</button>
              </div>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}
