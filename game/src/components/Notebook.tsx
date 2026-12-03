import { type CSSProperties, useEffect } from 'react';
import { CASE, type Id, itemLabel, itemText, kindOf, speakerName } from '../data';
import { type GameState, canAct, has, hintFor, isStruck, pairState } from '../engine';
import { KIND_NOTE } from '../ui-text';

export type Tab = 'claims' | 'evidence' | 'words' | 'facts';
const TABS: Array<[Tab, string]> = [['claims', '진술'], ['evidence', '증거'], ['words', '증언·메모'], ['facts', '알아낸 것']];
const TYPED = new Set(['E3', 'E5']);

interface Props {
  game: GameState;
  tab: Tab;
  pressing: Id | null;
  onTab(t: Tab): void;
  onPress(claim: Id): void;
  onCancelPress(): void;
  onPresent(item: Id): void;
  onView(ev: Id): void;
  onClose(): void;
}

export default function Notebook({ game, tab, pressing, onTab, onPress, onCancelPress, onPresent, onView, onClose }: Props) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);

  const known = (kind: string) => game.known.filter((k) => kindOf(k) === kind);
  const act = canAct(game);

  const row = (id: Id) => {
    const kind = kindOf(id);
    const struck = kind === 'claim' && isStruck(game, id);
    const tried = pressing ? pairState(game, pressing, id) : undefined;
    const ev = kind === 'evidence' ? CASE.evidence[id] : undefined;
    return (
      <li key={id} className={`nb-item k-${kind}${struck ? ' struck' : ''}`}>
        <div className="nb-body">
          <span className="nb-label">{itemLabel(id)}</span>
          <p className="nb-text">{kind === 'claim' || kind === 'testimony' ? `「${itemText(id)}」` : itemText(id)}</p>
          {ev?.overlayText && <span className={`ev-scrap ${TYPED.has(id) ? 'typed' : 'hand'}`}>{ev.overlayText}</span>}
          {kind === 'claim' && game.hints.includes(id) && !struck && <p className="nb-hint">{hintFor(id)}</p>}
        </div>
        <div className="nb-act">
          {pressing ? (
            id !== pressing && (
              <button className="btn gold small" onClick={() => onPresent(id)} disabled={!act && !tried}>
                {tried ? KIND_NOTE[tried] : <>내밀기 <span className="cost">행동 1</span></>}
              </button>
            )
          ) : (
            <>
              {kind === 'claim' && !struck && (
                <button className="btn velvet small" onClick={() => onPress(id)} disabled={!act}>들이밀기</button>
              )}
              {kind === 'claim' && struck && <span className="tag broken">무너짐</span>}
              {kind === 'evidence' && <button className="btn ghost small" onClick={() => onView(id)}>보기</button>}
            </>
          )}
        </div>
      </li>
    );
  };

  const byPerson = CASE.people
    .map((p) => ({ p, list: known('claim').filter((c) => CASE.claims[c].who === p.id) }))
    .filter((g) => g.list.length);

  const flags = game.flags.filter((f) => CASE.flags[f]);

  return (
    <div className="sheet-wrap" role="dialog" aria-modal="true" aria-label="수첩" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <header className="sheet-head">
          <h2>수첩</h2>
          <button className="btn ghost small" onClick={onClose}>닫기</button>
        </header>

        {pressing && (
          <div className="press-banner">
            <p>
              <b>{speakerName(CASE.claims[pressing].who)}</b>의 말 「{CASE.claims[pressing].text}」
            </p>
            <p className="press-ask">이 말과 부딪히는 것을 고른다.</p>
            <button className="btn ghost small" onClick={onCancelPress}>그만두기</button>
          </div>
        )}

        <div className="tabs" role="tablist">
          {TABS.filter(([t]) => !(pressing && t === 'facts')).map(([t, label]) => (
            <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => onTab(t)}>
              {label}
            </button>
          ))}
        </div>

        <div className="nb-list">
          {tab === 'claims' && byPerson.map(({ p, list }) => (
            <section key={p.id}>
              <h3 className="nb-group person" style={{ '--c': p.color } as CSSProperties}>{p.name}</h3>
              <ul>{list.map(row)}</ul>
            </section>
          ))}
          {tab === 'evidence' && (known('evidence').length
            ? <ul>{known('evidence').sort((a, b) => +a.slice(1) - +b.slice(1)).map(row)}</ul>
            : <p className="empty">아직 손에 넣은 증거가 없다. 장소를 살펴보자.</p>)}
          {tab === 'words' && (
            <>
              <h3 className="nb-group">그날 밤 내 행적</h3>
              <ul>{known('memo').map(row)}</ul>
              <h3 className="nb-group">들은 증언</h3>
              {known('testimony').length
                ? <ul>{known('testimony').map(row)}</ul>
                : <p className="empty">사람들에게 물어보면 여기에 적힌다.</p>}
            </>
          )}
          {tab === 'facts' && (
            <>
              <p className="facts-count">
                깨뜨린 거짓말 <b>{game.solved.length}</b> / {CASE.contradictions.length}
                {' · '}반전 <b>{Object.keys(CASE.twists).filter((t) => has(game, t) || game.flags.includes(t)).length}</b> / 3
              </p>
              {flags.length ? (
                <ul className="facts">
                  {flags.map((f) => (
                    <li key={f} className={CASE.twists[f] ? 'twist' : ''}>
                      {CASE.twists[f] && <span className="tag gold">{CASE.twists[f].label}</span>}
                      {CASE.flags[f].replace(/\s*\(반전 \d\)$/, '')}
                    </li>
                  ))}
                </ul>
              ) : <p className="empty">거짓말을 깨면 알아낸 사실이 여기에 쌓인다.</p>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
