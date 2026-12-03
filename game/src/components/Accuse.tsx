import { useState } from 'react';
import { CASE, personById } from '../data';
import { type Answers, type GameState, clock } from '../engine';
import { sprite } from '../assets';

interface Props {
  game: GameState;
  forced: boolean;
  initial: Answers;
  onBack(): void;
  onSubmit(a: Answers): void;
}

export default function Accuse({ game, forced, initial, onBack, onSubmit }: Props) {
  const [a, setA] = useState<Answers>(initial);
  const [sure, setSure] = useState(false);
  const qs = CASE.accusation.questions;
  const done = qs.every((q) => a[q.id]);

  return (
    <div className="accuse band">
      <header className="accuse-head">
        <p className="accuse-time">{forced ? '07:00. 제설차와 경찰이 도착했다.' : `${clock(game)}. 모두를 로비로 불러 모은다.`}</p>
        <h1>지목</h1>
        <p className="accuse-lead">네 가지를 모두 말해야 한다. 하나라도 틀리면 범인은 빠져나간다.</p>
      </header>

      <ol className="qs">
        {qs.map((q, i) => (
          <li key={q.id} className="q">
            <h2><span className="q-n">{i + 1}</span>{q.text}</h2>
            <div className={`opts${q.id === 'A1' ? ' people' : ''}`} role="radiogroup" aria-label={q.text}>
              {q.options.map((o) => {
                const p = q.id === 'A1' ? personById(o) : undefined;
                const on = a[q.id] === o;
                return (
                  <button
                    key={o}
                    role="radio"
                    aria-checked={on}
                    className={`opt${on ? ' on' : ''}`}
                    onClick={() => { setA({ ...a, [q.id]: o }); setSure(false); }}
                  >
                    {p && <img src={sprite(p.id).url} alt="" />}
                    <span>{p ? p.name : o}</span>
                  </button>
                );
              })}
            </div>
          </li>
        ))}
      </ol>

      <footer className="accuse-foot">
        {!forced && <button className="btn ghost" onClick={onBack}>아직 아니다</button>}
        {sure ? (
          <div className="sure">
            <p>지목하면 되돌릴 수 없다.</p>
            <button className="btn gold" onClick={() => onSubmit(a)}>이대로 말한다</button>
          </div>
        ) : (
          <button className="btn gold" disabled={!done} onClick={() => setSure(true)}>
            {done ? '지목한다' : `${qs.filter((q) => !a[q.id]).length}개 남음`}
          </button>
        )}
      </footer>
    </div>
  );
}
