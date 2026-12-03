import { type CSSProperties, useEffect, useRef, useState } from 'react';
import {
  CASE, type Difficulty, type Ending, type Entry, type Outcome, type State, type Step,
  actionsLeft, ask, budget, clock, describe, ending, heard, investigate, isOver, newGame, person, press, pressable,
} from './engine';

const SAVE = 'last-curtain-call/save-v1';

// ponytail: 최종 AI 그림이 나오기 전까지 v1 디자인 시트를 초상화로 쓴다. char_{id}_{표정}.png가 생기면 여기만 바꾼다.
const SHEETS = import.meta.glob('../참고_초기시트/*.svg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const portrait = (id: string) => Object.entries(SHEETS).find(([path]) => path.split('/').pop()!.startsWith(`${id}_`))?.[1];

type Screen = 'title' | 'intro' | 'gather' | 'play' | 'accuse' | 'ending';
type Save = { screen: Screen; game: State };

function loadSave(): Save | null {
  try {
    const v = JSON.parse(localStorage.getItem(SAVE) ?? 'null');
    return Array.isArray(v?.game?.known) ? v : null;
  } catch {
    return null;
  }
}

const INTRO = [
  '2026년 12월 21일, 동짓날 밤. 강원도 깊은 산속의 극장식 산장 호텔 설해장. 저녁 8시부터 쏟아진 눈에 고갯길이 끊겼고, 통신 중계기도 고장 났다.',
  '밤 10시, 흰 가면을 쓴 미스터 화이트가 소극장 마지막 공연 무대에 섰다가 연기 속으로 사라졌다.',
  '밤 11시 40분, 지배인 백하윤이 잠긴 서재 문을 마스터키로 열었다. 은퇴한 마술사 백도윤이 책상에 엎드려 죽어 있었다. 흉기는 서재의 놋쇠 비둘기 상. 주치의 노은채는 사망 시각을 11시 전후로 봤다.',
  '나는 기연우. 101호에 묵던 전직 보험조사원이다. 만찬에도 공연에도 초대받지 못했다. 제설차와 경찰은 아침 7시에 온다.',
];

export default function App() {
  const [screen, setScreen] = useState<Screen>('title');
  const [game, setGame] = useState<State>(() => newGame('normal'));
  const [out, setOut] = useState<Outcome | null>(null);
  const [result, setResult] = useState<Ending | null>(null);

  useEffect(() => {
    if (screen === 'gather' || screen === 'play' || screen === 'accuse') localStorage.setItem(SAVE, JSON.stringify({ screen, game }));
  }, [screen, game]);

  const start = (d: Difficulty) => {
    setGame(newGame(d));
    setOut(null);
    setScreen('intro');
  };
  const apply = (step: Step) => {
    if (!step) return;
    setGame(step.s);
    setOut(step.out);
  };

  if (screen === 'title') {
    const resume = loadSave();
    return (
      <main className="title">
        <p className="kicker">설해장, 동짓날 밤</p>
        <h1>마지막 커튼콜</h1>
        <p className="lead">폭설로 고립된 극장식 산장 호텔에서 은퇴한 마술사가 죽었다. 용의자 여섯 명은 모두 거짓말을 한다.</p>
        <div className="menu">
          {resume && (
            <button className="primary" onClick={() => { setGame(resume.game); setOut(null); setScreen(resume.screen); }}>
              이어하기 · {clock(resume.game)}
            </button>
          )}
          {(['normal', 'easy'] as const).map(d => (
            <button key={d} onClick={() => start(d)}>
              새로 시작 · {d === 'normal' ? '보통' : '쉬움'} (행동 {CASE.rules.difficulty[d].actions}번)
            </button>
          ))}
        </div>
      </main>
    );
  }

  if (screen === 'intro') {
    return (
      <main className="page">
        <p className="kicker">23:40</p>
        {INTRO.map(p => <p key={p} className="prose">{p}</p>)}
        <button className="primary" onClick={() => setScreen('gather')}>자정, 로비로 간다</button>
      </main>
    );
  }

  if (screen === 'gather') return <Gather onDone={() => setScreen('play')} />;

  if (screen === 'accuse') {
    return (
      <Accuse
        forced={isOver(game)}
        onCancel={() => setScreen('play')}
        onSubmit={answers => { setResult(ending(game, answers)); localStorage.removeItem(SAVE); setScreen('ending'); }}
      />
    );
  }

  if (screen === 'ending' && result) {
    return (
      <main className={`page ending ${result.id}`}>
        <p className="kicker">엔딩</p>
        <h1>{result.title}</h1>
        <p className="prose">{result.text}</p>
        <button className="primary" onClick={() => setScreen('title')}>처음으로</button>
      </main>
    );
  }

  return <Play game={game} out={out} apply={apply} onAccuse={() => setScreen('accuse')} />;
}

function Face({ id, size = 'm' }: { id: string; size?: 's' | 'm' | 'l' }) {
  const p = person(id);
  const src = portrait(id);
  return (
    <div className={`face ${size}`} style={{ borderColor: p.color }}>
      {src ? <img src={src} alt={p.name} /> : <span>{p.name[0]}</span>}
    </div>
  );
}

function Tell({ who }: { who: string }) {
  return <em className="tell">({person(who).tell})</em>;
}

function Card({ e }: { e: Entry }) {
  return (
    <article className={`card ${e.kind}`}>
      <header><span className="badge">{e.kind} {e.id}</span> {e.title}</header>
      <p>{e.text} {e.tell && e.who && <Tell who={e.who} />}</p>
      {e.overlay && <p className="paper">{e.overlay}</p>}
    </article>
  );
}

function Gather({ onDone }: { onDone: () => void }) {
  return (
    <main className="page">
      <p className="kicker">00:00 · 로비</p>
      <h2>모두가 로비에 모였다. 한 사람씩 말을 꺼낸다.</h2>
      {CASE.people.map(p => (
        <section key={p.id} className="speaker">
          <Face id={p.id} />
          <div>
            <h3 className="name" style={{ '--c': p.color } as CSSProperties}>{p.name} <small>{p.role}</small></h3>
            {Object.entries(CASE.claims).filter(([, c]) => c.initial && c.who === p.id).map(([id, c]) => (
              <p key={id}>“{c.text}” {c.tell && <Tell who={p.id} />}</p>
            ))}
          </div>
        </section>
      ))}
      <h3>수첩에 적어 둔 그날 밤</h3>
      {Object.entries(CASE.memos).map(([id, m]) => <p key={id} className="memo">{m.text}</p>)}
      <p className="rules">
        행동 한 번에 할 수 있는 것: <b>장소 조사</b>(핫스팟 하나), <b>질문</b>, <b>모순 들이밀기</b>.
        수첩 보기는 행동을 쓰지 않는다. 지목은 언제든 할 수 있고, 07:00이 되면 지목해야 한다.
      </p>
      <button className="primary" onClick={onDone}>조사를 시작한다</button>
    </main>
  );
}

function Play({ game, out, apply, onAccuse }: { game: State; out: Outcome | null; apply: (s: Step) => void; onAccuse: () => void }) {
  const [tab, setTab] = useState<'places' | 'people'>('places');
  const [place, setPlace] = useState(CASE.locations[0].id);
  const [who, setWho] = useState(CASE.people[0].id);
  const [notebook, setNotebook] = useState(false);
  const over = isOver(game);
  const loc = CASE.locations.find(l => l.id === place)!;
  const stage = useRef<HTMLElement>(null);
  // 좁은 화면에서는 결과 패널이 아래에 있어서, 행동하면 결과로 내려 준다. 넓은 화면에선 이미 보여서 움직이지 않는다.
  useEffect(() => { if (out) stage.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [out]);

  return (
    <div className="play">
      <header className="bar">
        <strong>마지막 커튼콜</strong>
        <span className="clock">{clock(game)}</span>
        <span>남은 행동 <b>{actionsLeft(game)}</b> / {budget(game)}</span>
        <span className="spacer" />
        <button onClick={() => setNotebook(true)}>수첩</button>
        <button className="primary" onClick={onAccuse}>지목하기</button>
      </header>

      {over && (
        <p className="banner">
          07:00. 제설차 불빛이 고개를 올라온다. 이제 지목해야 한다.
          <button className="primary" onClick={onAccuse}>지목하러 간다</button>
        </p>
      )}

      <div className="columns">
        <section className="panel">
          <nav className="tabs">
            <button className={tab === 'places' ? 'on' : ''} onClick={() => setTab('places')}>장소 조사</button>
            <button className={tab === 'people' ? 'on' : ''} onClick={() => setTab('people')}>인물</button>
          </nav>

          {tab === 'places' ? (
            <>
              <div className="chips">
                {CASE.locations.map(l => {
                  const found = l.hotspots.filter(e => game.known.includes(e)).length;
                  return (
                    <button key={l.id} className={l.id === place ? 'on' : ''} onClick={() => setPlace(l.id)}>
                      {l.name} <small>{found}/{l.hotspots.length}</small>
                    </button>
                  );
                })}
              </div>
              <ul className="list">
                {loc.hotspots.map(e => {
                  const found = game.known.includes(e);
                  const ev = CASE.evidence[e];
                  return (
                    <li key={e}>
                      <button disabled={found || over} onClick={() => apply(investigate(game, e))}>
                        {found ? `✓ ${ev.name}` : `살펴본다: ${ev.hotspot ?? ev.name}`}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : (
            <>
              <div className="chips faces">
                {CASE.people.map(p => (
                  <button key={p.id} className={p.id === who ? 'on' : ''} onClick={() => setWho(p.id)} aria-label={p.name}>
                    <Face id={p.id} size="s" />
                    <span>{p.name}</span>
                  </button>
                ))}
              </div>
              <PersonPanel key={who} id={who} game={game} apply={apply} />
            </>
          )}
        </section>

        <section ref={stage} className="panel stage" aria-live="polite">
          <Result key={game.used} out={out} />
        </section>
      </div>

      {notebook && <Notebook game={game} onClose={() => setNotebook(false)} />}
    </div>
  );
}

function PersonPanel({ id, game, apply }: { id: string; game: State; apply: (s: Step) => void }) {
  const [claim, setClaim] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const p = person(id);
  const over = isOver(game);
  const claims = game.known.filter(k => k in CASE.claims && CASE.claims[k].who === id);

  if (claim) {
    return (
      <Picker
        title={`“${CASE.claims[claim].text}” 여기에 무엇을 내밀까?`}
        items={game.known.filter(k => k !== claim)}
        onPick={item => { apply(press(game, claim, item)); setClaim(null); }}
        onCancel={() => setClaim(null)}
      />
    );
  }

  if (asking) {
    const topics = [...CASE.people.filter(q => q.id !== id).map(q => q.id), ...game.known.filter(k => k in CASE.evidence)];
    return (
      <div className="picker">
        <p className="prompt">{p.name}에게 무엇을 물을까? <small>(행동 1번)</small></p>
        <ul className="list">
          {topics.map(t => {
            const label = t in CASE.evidence ? `증거 ${t} ${CASE.evidence[t].name}` : person(t).name;
            const done = heard(game, id, t);
            return (
              <li key={t}>
                <button disabled={done || over} onClick={() => { apply(ask(game, id, t)); setAsking(false); }}>
                  {label} {done && <small>(들음)</small>}
                </button>
              </li>
            );
          })}
        </ul>
        <button onClick={() => setAsking(false)}>돌아가기</button>
      </div>
    );
  }

  const open = pressable(game);
  return (
    <div>
      <h3 className="name" style={{ '--c': p.color } as CSSProperties}>{p.name} <small>{p.role} · {p.silhouette}</small></h3>
      <p className="prompt">진술을 골라 모순을 들이민다 <small>(행동 1번)</small></p>
      <ul className="list">
        {claims.map(k => {
          const c = CASE.claims[k];
          const isBroken = !open.includes(k);
          const held = game.held.filter(h => h.startsWith(`${k}|`)).map(h => h.split('|')[1]);
          return (
            <li key={k}>
              <button className={isBroken ? 'broken' : ''} disabled={isBroken || over} onClick={() => setClaim(k)}>
                <span className="badge">{k}</span> “{c.text}” {c.tell && !isBroken && <Tell who={id} />}
                {held.length > 0 && <span className="mark">보류: {held.join(', ')}</span>}
                {game.near.includes(k) && !isBroken && <span className="mark">?</span>}
              </button>
            </li>
          );
        })}
      </ul>
      <button disabled={over} onClick={() => setAsking(true)}>{p.name}에게 질문한다</button>
    </div>
  );
}

function Picker({ title, items, onPick, onCancel }: { title: string; items: string[]; onPick: (id: string) => void; onCancel: () => void }) {
  const groups = (['진술', '메모', '증언', '증거'] as const).map(kind => [kind, items.map(describe).filter(e => e.kind === kind)] as const);
  return (
    <div className="picker">
      <p className="prompt">{title}</p>
      {groups.filter(([, es]) => es.length).map(([kind, es]) => (
        <div key={kind}>
          <h4>{kind}</h4>
          <ul className="list">
            {es.map(e => (
              <li key={e.id}>
                <button onClick={() => onPick(e.id)}>
                  <span className="badge">{e.id}</span> {e.kind === '증거' ? e.title : `${e.title}: ${e.text}`}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <button onClick={onCancel}>돌아가기</button>
    </div>
  );
}

const VERDICT: Record<Outcome['kind'], string> = {
  found: '증거를 찾았다',
  testimony: '새 증언',
  success: '탁! 조명이 켜진다',
  deflect: '그럴듯하게 피한다 · 보류',
  near: '반쯤 인정하며 피한다 · ?',
  wrong: '헛짚었다',
  idle: '별 대답이 없다',
};

function Result({ out }: { out: Outcome | null }) {
  if (!out) return <p className="muted">장소를 살피거나 인물을 골라 진술을 들여다보자.</p>;
  return (
    <div className={`result ${out.kind}`}>
      <p className="verdict">{VERDICT[out.kind]}</p>
      {'who' in out && (
        <div className="speaker">
          <Face id={out.who} />
          <div>
            <h3 className="name" style={{ '--c': person(out.who).color } as CSSProperties}>{person(out.who).name}</h3>
            {'line' in out && <p>“{out.line}”</p>}
          </div>
        </div>
      )}
      {out.kind === 'found' && <Card e={describe(out.id)} />}
      {out.kind === 'testimony' && out.ids.map(id => <Card key={id} e={describe(id)} />)}
      {out.kind === 'success' && (
        <>
          {out.unlocked.map(id => <Card key={id} e={describe(id)} />)}
          <ul className="facts">{out.facts.map(f => <li key={f}>{CASE.flags[f]}</li>)}</ul>
        </>
      )}
      {out.kind === 'wrong' && out.hint && <p className="hint">수첩에 한 줄이 떠오른다: {out.hint}</p>}
    </div>
  );
}

function Notebook({ game, onClose }: { game: State; onClose: () => void }) {
  const byKind = (kind: Entry['kind']) => game.known.map(describe).filter(e => e.kind === kind);
  return (
    <div className="overlay" role="dialog" aria-label="수첩" onClick={onClose}>
      <div className="notebook" onClick={e => e.stopPropagation()}>
        <header><h2>기연우의 수첩</h2><button onClick={onClose}>닫기</button></header>
        {game.flags.length > 0 && (
          <section><h3>알아낸 것</h3><ul className="facts">{game.flags.map(f => <li key={f}>{CASE.flags[f]}</li>)}</ul></section>
        )}
        {game.hints.length > 0 && (
          <section><h3>힌트</h3>{game.hints.map(h => <p key={h} className="hint">{CASE.contradictions.find(c => c.id === h)!.hint}</p>)}</section>
        )}
        <section><h3>메모</h3>{byKind('메모').map(e => <p key={e.id} className="memo">{e.text}</p>)}</section>
        <section>
          <h3>진술</h3>
          {byKind('진술').map(e => (
            <p key={e.id} className={game.broken.includes(e.id) ? 'broken' : ''}>
              <span className="badge">{e.id}</span> {e.title}: “{e.text}” {e.tell && !game.broken.includes(e.id) && <Tell who={e.who!} />}
              {game.near.includes(e.id) && !game.broken.includes(e.id) && <span className="mark">?</span>}
            </p>
          ))}
        </section>
        {byKind('증언').length > 0 && <section><h3>증언</h3>{byKind('증언').map(e => <Card key={e.id} e={e} />)}</section>}
        {byKind('증거').length > 0 && <section><h3>증거</h3>{byKind('증거').map(e => <Card key={e.id} e={e} />)}</section>}
      </div>
    </div>
  );
}

function Accuse({ forced, onCancel, onSubmit }: { forced: boolean; onCancel: () => void; onSubmit: (a: Record<string, string>) => void }) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const qs = CASE.accusation.questions;
  return (
    <main className="page">
      <p className="kicker">{forced ? '07:00' : '지목'}</p>
      <h2>{forced ? '제설차가 도착했다. 이제 말해야 한다.' : '모두를 다시 로비로 불러 모은다.'}</h2>
      {qs.map(q => (
        <fieldset key={q.id}>
          <legend>{q.text}</legend>
          {q.options.map(o => (
            <label key={o}>
              <input type="radio" name={q.id} checked={answers[q.id] === o} onChange={() => setAnswers({ ...answers, [q.id]: o })} />
              {q.id === 'A1' ? person(o).name : o}
            </label>
          ))}
        </fieldset>
      ))}
      <p className="rules">지목하면 되돌릴 수 없다.</p>
      <div className="menu">
        <button className="primary" disabled={qs.some(q => !answers[q.id])} onClick={() => onSubmit(answers)}>이대로 지목한다</button>
        {!forced && <button onClick={onCancel}>아직 아니다</button>}
      </div>
    </main>
  );
}
