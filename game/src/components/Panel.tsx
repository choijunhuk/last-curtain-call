import type { CSSProperties } from 'react';
import { CASE, type Id, itemLabel, personById } from '../data';
import { type GameState, canAct, claimsOf, has, isBroken, isStruck, topicsFor } from '../engine';
import type { Target } from '../save';
import { PLACE_MOOD } from '../ui-text';

interface Props {
  game: GameState;
  target: Target;
  busy: boolean;
  onTarget(t: Target): void;
  onListen(claim: Id): void;
  onPress(claim: Id): void;
  onAsk(person: string, topic: Id): void;
  onInvestigate(ev: Id): void;
}

export default function Panel({ game, target, busy, onTarget, onListen, onPress, onAsk, onInvestigate }: Props) {
  const act = canAct(game);
  const tutorial = !game.solved.includes('C_baek') && game.used < 4;
  return (
    <aside className="panel">
      <nav className="who-where" aria-label="사람과 장소">
        <div className="chips" role="group" aria-label="사람">
          {CASE.people.map((p) => (
            <button
              key={p.id}
              className={`chip person${target.kind === 'person' && target.id === p.id ? ' on' : ''}${isBroken(game, p.id) ? ' broken' : ''}${tutorial && p.id === 'baek' ? ' pulse' : ''}`}
              style={{ '--c': p.color } as CSSProperties}
              aria-pressed={target.kind === 'person' && target.id === p.id}
              onClick={() => onTarget({ kind: 'person', id: p.id })}
            >
              <i aria-hidden="true" />{p.name}
            </button>
          ))}
        </div>
        <div className="chips" role="group" aria-label="장소">
          {CASE.locations.map((l) => (
            <button
              key={l.id}
              className={`chip place${target.kind === 'place' && target.id === l.id ? ' on' : ''}`}
              aria-pressed={target.kind === 'place' && target.id === l.id}
              onClick={() => onTarget({ kind: 'place', id: l.id })}
            >
              {l.name}
            </button>
          ))}
        </div>
      </nav>

      <div className={`actions${busy ? ' busy' : ''}`} aria-busy={busy}>
        {busy && <p className="busy-note">대사를 넘기려면 무대를 누르세요.</p>}
        {target.kind === 'person'
          ? <PersonActions game={game} id={target.id} act={act} busy={busy} tutorial={tutorial} onListen={onListen} onPress={onPress} onAsk={onAsk} />
          : <PlaceActions game={game} id={target.id} act={act} busy={busy} onInvestigate={onInvestigate} />}
      </div>
    </aside>
  );
}

function PersonActions({ game, id, act, busy, tutorial, onListen, onPress, onAsk }: {
  game: GameState; id: string; act: boolean; busy: boolean; tutorial: boolean;
  onListen(c: Id): void; onPress(c: Id): void; onAsk(p: string, t: Id): void;
}) {
  const p = CASE.people.find((x) => x.id === id)!;
  const claims = claimsOf(game, id);
  const topics = topicsFor(game, id);
  return (
    <>
      <header className="sec-head">
        <h2>{p.name}</h2>
        <span className="role">{p.role}</span>
        {isBroken(game, id) && <span className="tag broken">거짓말이 깨졌다</span>}
      </header>

      <h3 className="sub">이 사람의 말 <small>듣기는 공짜</small></h3>
      <ul className="claims">
        {claims.map((c) => {
          const struck = isStruck(game, c);
          const held = !struck && Object.entries(game.tried).some(([k, v]) => v === 'deflect' && k.startsWith(`${c}|`));
          const hint = game.hints.includes(c) && !struck;
          const pulse = tutorial && c === 'S2a';
          return (
            <li key={c} className={`claim${struck ? ' struck' : ''}`}>
              <button className="claim-text" onClick={() => onListen(c)} disabled={busy}>
                「{CASE.claims[c].text}」
              </button>
              <div className="claim-row">
                {struck && <span className="tag broken">무너짐</span>}
                {held && <span className="tag held">보류</span>}
                {hint && <span className="tag hint">힌트 있음</span>}
                {!struck && (
                  <button className={`btn velvet small${pulse ? ' pulse' : ''}`} onClick={() => onPress(c)} disabled={busy || !act}>
                    들이밀기 <span className="cost">행동 1</span>
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <h3 className="sub">물어보기 <small>행동 1 · 같은 질문은 다시 공짜</small></h3>
      <div className="topics">
        {topics.map((t) => {
          const asked = game.asked.some((k) => k.startsWith(`${id}|${t}|`));
          const person = personById(t);
          return (
            <button key={t} className={`topic${asked ? ' asked' : ''}`} onClick={() => onAsk(id, t)} disabled={busy || (!act && !asked)}>
              <span className="topic-kind">{person ? '사람' : '증거'}</span>
              {person ? person.name : itemLabel(t)}
              {asked && <span className="topic-done">들음</span>}
            </button>
          );
        })}
      </div>
    </>
  );
}

function PlaceActions({ game, id, act, busy, onInvestigate }: {
  game: GameState; id: string; act: boolean; busy: boolean; onInvestigate(ev: Id): void;
}) {
  const place = CASE.locations.find((l) => l.id === id)!;
  return (
    <>
      <header className="sec-head">
        <h2>{place.name}</h2>
      </header>
      <p className="mood">{PLACE_MOOD[id]}</p>
      <h3 className="sub">살펴볼 곳 <small>한 곳에 행동 1</small></h3>
      <ul className="spots">
        {place.hotspots.map((ev) => {
          const known = has(game, ev);
          return (
            <li key={ev}>
              <button className={`spot-btn${known ? ' known' : ''}`} onClick={() => onInvestigate(ev)} disabled={busy || (!known && !act)}>
                <span className="spot-name">{CASE.evidence[ev].name}</span>
                <span className="spot-act">{known ? '다시 보기' : <>살펴보기 <span className="cost">행동 1</span></>}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
