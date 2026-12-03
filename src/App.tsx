// 미연시 화면. 무대 위에 대사가 한 줄씩 흐르고, 대사가 끝나면 대화창이 명령 메뉴가 된다.
// 판정은 전부 engine.ts, 대사는 script.ts, 그림은 Scene.tsx가 맡는다. 여기는 흐름만 다룬다.
import { type CSSProperties, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import {
  CASE, type Difficulty, type Entry, type State, type Step,
  actionsLeft, ask, budget, clock, describe, ending, investigate, isOver, isValidState, newGame, person, press, pressable,
} from './engine';
import * as script from './script';
import type { Expr, Line } from './script';
import { FloorPlan, Stage, art } from './Scene';

const SAVE = 'last-curtain-call/save-v1';
const PLACES = CASE.locations.map(l => l.id);
const placeName = (id: string) => CASE.locations.find(l => l.id === id)?.name ?? id;

type Phase = 'title' | 'intro' | 'play' | 'timeup' | 'accuse' | 'ending';
type Menu =
  | { kind: 'root' | 'move' | 'talk' }
  | { kind: 'person' | 'claims' | 'ask'; who: string }
  | { kind: 'present'; who: string; claim: string };
type Save = { game: State; place: string };

// 저장소가 막힌 브라우저(쿠키 차단 등)에서는 저장 없이 메모리로만 이어 간다.
const store = {
  get: () => { try { return localStorage.getItem(SAVE); } catch { return null; } },
  set: (v: string) => { try { localStorage.setItem(SAVE, v); } catch { /* 저장 없이 진행 */ } },
  clear: () => { try { localStorage.removeItem(SAVE); } catch { /* 지울 것도 없음 */ } },
};

/** 저장을 읽는다. 지금 case.json과 맞지 않는 저장은 지운다. */
function loadSave(): Save | null {
  try {
    const v = JSON.parse(store.get() ?? 'null');
    if (v === null) return null;
    if (isValidState(v.game)) return { game: v.game, place: PLACES.includes(v.place) ? v.place : 'lobby' };
  } catch { /* 깨진 JSON도 아래에서 지운다 */ }
  store.clear();
  return null;
}

export default function App() {
  const [phase, setPhase] = useState<Phase>('title');
  const [game, setGame] = useState<State>(() => newGame('normal'));
  const [place, setPlace] = useState('lobby');
  const [menu, setMenu] = useState<Menu>({ kind: 'root' });
  const [queue, setQueue] = useState<Line[]>([]);
  const [at, setAt] = useState(0);
  const [serial, setSerial] = useState(0);
  const [notebook, setNotebook] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string>>({});

  const resume = useMemo(() => (phase === 'title' ? loadSave() : null), [phase]);

  useEffect(() => {
    if (phase === 'play' || phase === 'timeup' || phase === 'accuse') store.set(JSON.stringify({ game, place }));
  }, [phase, game, place]);

  const play = (lines: Line[]) => { setQueue(lines); setAt(0); setSerial(n => n + 1); };

  const start = (d: Difficulty) => {
    setGame(newGame(d));
    setPlace('lobby');
    setMenu({ kind: 'root' });
    setAnswers({});
    setPhase('intro');
    play([...script.intro(), ...script.gathering()]);
  };

  const proceed = (save: Save) => {
    setGame(save.game);
    setPlace(save.place);
    setMenu({ kind: 'root' });
    setAnswers({});
    setQueue([]);
    setPhase(isOver(save.game) ? 'accuse' : 'play');
  };

  /** 다음 대사. 묶음이 끝나면 단계를 넘긴다. */
  const next = () => {
    if (at < queue.length - 1) return setAt(at + 1);
    setQueue([]);
    if (phase === 'intro') setPhase('play');
    else if (phase === 'play' && isOver(game)) {
      setPlace('lobby');
      setMenu({ kind: 'root' });
      setPhase('timeup');
      play(script.timeUp);
    } else if (phase === 'timeup') setPhase('accuse');
    else if (phase === 'ending') setPhase('title');
  };

  /** 행동 하나: 상태를 바꾸고 결과 대사를 흘린다. 할 수 없는 행동(null)이면 아무 일도 없다. */
  const act = (step: Step, preface: Line[] = [], after?: Menu) => {
    if (!step) return;
    setGame(step.s);
    play([...preface, ...script.outcome(step.out)]);
    if (after) setMenu(after);
  };

  const onHotspot = (id: string) =>
    game.known.includes(id) ? play([{ card: id, text: describe(id).text }]) : act(investigate(game, id));

  const accuse = () => {
    const e = ending(game, answers);
    store.clear();
    setPhase('ending');
    play(script.ending(e));
  };

  // 무대에 보이는 것: 지금 장소와 대화 상대에서 시작해, 지금까지 흐른 대사가 바꾼 배경과 인물을 차례로 덮는다.
  const talking = 'who' in menu ? menu.who : null;
  const base = {
    bg: phase === 'title' ? 'exterior' : place,
    show: phase === 'accuse' ? answers.A1 ?? null : phase === 'play' ? talking : null,
    expr: 'neutral' as Expr,
  };
  const view = queue.slice(0, at + 1).reduce((v, l) => ({
    bg: l.bg ?? v.bg,
    show: l.show !== undefined ? l.show : v.show,
    expr: l.show !== undefined ? l.expr ?? 'neutral' : l.expr ?? v.expr,
  }), base);
  const line = queue.length ? queue[at] : null;

  const loc = CASE.locations.find(l => l.id === place);
  const hotspots = phase === 'play' && !line && menu.kind === 'root' && loc
    ? loc.hotspots.map(id => {
      const found = game.known.includes(id);
      const ev = CASE.evidence[id];
      return { id, found, label: found ? ev.name : ev.hotspot ?? ev.name };
    })
    : undefined;
  const inGame = phase === 'play' || phase === 'timeup' || phase === 'accuse';

  return (
    <main className="vn">
      <div className="frame" inert={notebook}>
        <Stage
          bg={view.bg} show={view.show} expr={view.expr}
          spot={line?.fx ? serial * 1000 + at + 1 : 0}
          hotspots={hotspots} onHotspot={onHotspot}
          lineup={!line && ((phase === 'play' && menu.kind === 'talk') || (phase === 'accuse' && !answers.A1))}
        >
          {line?.card && <CardView id={line.card} />}
          {phase === 'play' && !line && menu.kind === 'move' && (
            <div className="plan-wrap">
              <FloorPlan here={place} known={game.known} onPick={loc => { setPlace(loc); setMenu({ kind: 'root' }); }} />
            </div>
          )}
        </Stage>

        {phase !== 'title' && (
          <header className="hud">
            {inGame && (
              <p className="clockplate">
                <b>{clock(game)}</b>
                <span>{phase === 'play' ? placeName(place) : '로비'}</span>
                <span>남은 행동 {actionsLeft(game)}/{budget(game)}</span>
              </p>
            )}
            {phase === 'intro' && <button onClick={() => { setQueue([]); setPhase('play'); }}>건너뛰기</button>}
            {inGame && <button onClick={() => setNotebook(true)}>수첩</button>}
          </header>
        )}

        {phase === 'title' ? (
          <Title resume={resume} onResume={proceed} onStart={start} />
        ) : line ? (
          <Dialogue key={`${serial}-${at}`} line={line} onNext={next} paused={notebook}
            big={phase === 'ending' && at === 0} last={phase === 'ending' && at === queue.length - 1} />
        ) : phase === 'accuse' ? (
          <AccuseBox
            forced={isOver(game)} answers={answers} setAnswers={setAnswers} onSubmit={accuse}
            onCancel={() => { setAnswers({}); setPhase('play'); }}
          />
        ) : phase === 'play' ? (
          <MenuBox
            menu={menu} setMenu={setMenu} game={game} place={place}
            onGather={() => { setPlace('lobby'); setMenu({ kind: 'talk' }); }}
            onTalk={who => setMenu({ kind: 'person', who })}
            onMove={loc => { setPlace(loc); setMenu({ kind: 'root' }); }}
            onReplay={who => play(script.replay(who, pressable(game)))}
            onPress={(who, claim, item) => act(press(game, claim, item), script.pressPreface(claim, item), { kind: 'person', who })}
            onAsk={(who, about) => act(ask(game, who, about), script.askPreface(who, about), { kind: 'person', who })}
            onNotebook={() => setNotebook(true)}
            onAccuse={() => { setAnswers({}); setPlace('lobby'); setPhase('accuse'); }}
          />
        ) : null}
      </div>

      {notebook && <Notebook game={game} onClose={() => setNotebook(false)} />}
    </main>
  );
}

function Title({ resume, onResume, onStart }: { resume: Save | null; onResume: (s: Save) => void; onStart: (d: Difficulty) => void }) {
  return (
    <section className="titlecard">
      <p className="place">설해장, 동짓날 밤</p>
      <h1>마지막 커튼콜</h1>
      <p className="lead">폭설로 고립된 극장식 산장 호텔에서 은퇴한 마술사가 죽었다. 용의자 여섯 명은 모두 거짓말을 한다.</p>
      <Choices items={[
        ...(resume ? [{ label: `이어서 한다 (${clock(resume.game)}부터)`, onPick: () => onResume(resume) }] : []),
        ...(['normal', 'easy'] as const).map(d => ({
          label: `처음부터 · ${d === 'normal' ? '보통' : '쉬움'}`,
          note: `행동 ${CASE.rules.difficulty[d].actions}번`,
          onPick: () => onStart(d),
        })),
      ]} />
    </section>
  );
}

/** 대사 한 줄. 한 글자씩 찍히고, 누르면 다 보이고, 다 보인 뒤 누르면 다음 줄. */
function Dialogue({ line, onNext, paused, big, last }: { line: Line; onNext: () => void; paused: boolean; big?: boolean; last?: boolean }) {
  const ref = useRef<HTMLButtonElement>(null);
  const reduce = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  const [n, setN] = useState(reduce ? line.text.length : 0);
  const done = n >= line.text.length;
  const click = () => (done ? onNext() : setN(line.text.length));

  useEffect(() => {
    if (done) return;
    const t = setTimeout(() => setN(n + 2), 30);
    return () => clearTimeout(t);
  }, [n, done]);

  useEffect(() => { ref.current?.focus({ preventScroll: true }); }, []);

  // 대화창 버튼은 Enter와 스페이스를 스스로 받는다. 포커스가 빈 곳에 있을 때는 여기서 받고, 오른쪽 화살표는 어디서든 받는다.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (paused || !['Enter', ' ', 'ArrowRight'].includes(e.key)) return;
      const target = e.target as HTMLElement;
      if (e.key !== 'ArrowRight' || target !== ref.current) {
        if (target.closest('button, [role=button], input, [role=dialog]')) return;
      }
      e.preventDefault();
      click();
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  });

  const who = line.who ? person(line.who) : null;
  return (
    <button ref={ref} className={`box say${who ? '' : ' narration'}${big ? ' big' : ''}`} onClick={click}>
      {who && <span className="nameplate" style={{ '--c': who.color } as CSSProperties}>{who.name}</span>}
      <span className="sr">{line.text}{line.aside && ` (${line.aside})`}</span>
      <span className="text" aria-hidden>
        {line.text.slice(0, n)}
        {done && line.aside && <span className="aside"> ({line.aside})</span>}
      </span>
      {done && <span className="more" aria-hidden>{last ? '처음으로' : '▼'}</span>}
    </button>
  );
}

type Choice = { label: ReactNode; note?: string; onPick: () => void; disabled?: boolean; className?: string };

/** 대화창 안의 선택지. 열릴 때 첫 선택지에 포커스를 준다. */
function Choices({ items, wide, focus = true }: { items: Choice[]; wide?: boolean; focus?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (focus) ref.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true }); }, [focus]);
  return (
    <div ref={ref} className={`choices${wide ? ' wide' : ''}`}>
      {items.map((c, i) => (
        <button key={i} className={c.className} disabled={c.disabled} onClick={c.onPick}>
          <span>{c.label}</span>
          {c.note && <small>{c.note}</small>}
        </button>
      ))}
    </div>
  );
}

const FREE = '시간 들지 않음';
const COST = '행동 1번';

function MenuBox({ menu, setMenu, game, place, onGather, onTalk, onMove, onReplay, onPress, onAsk, onNotebook, onAccuse }: {
  menu: Menu; setMenu: (m: Menu) => void; game: State; place: string;
  onGather: () => void; onTalk: (who: string) => void; onMove: (loc: string) => void; onReplay: (who: string) => void;
  onPress: (who: string, claim: string, item: string) => void; onAsk: (who: string, about: string) => void;
  onNotebook: () => void; onAccuse: () => void;
}) {
  const back = (to: Menu): Choice => ({ label: '돌아간다', onPick: () => setMenu(to), className: 'back' });
  const key = JSON.stringify(menu);
  let prompt: ReactNode;
  let items: Choice[];
  let wide = false;

  switch (menu.kind) {
    case 'root': {
      const loc = CASE.locations.find(l => l.id === place)!;
      const left = loc.hotspots.filter(e => !game.known.includes(e)).length;
      prompt = left
        ? `${loc.name}. 빛나는 곳을 누르면 살펴본다. 한 곳에 행동 1번.`
        : `${loc.name}. 여기서 더 볼 것은 없다.`;
      items = [
        { label: '다른 곳으로 간다', note: FREE, onPick: () => setMenu({ kind: 'move' }) },
        { label: '이야기한다', note: place === 'lobby' ? undefined : '로비로 간다', onPick: onGather },
        { label: '수첩을 본다', note: FREE, onPick: onNotebook },
        { label: '범인을 지목한다', onPick: onAccuse },
      ];
      break;
    }
    case 'move':
      prompt = '어디로 갈까. 걸어가는 데는 시간이 들지 않는다.';
      items = [
        ...CASE.locations.map(l => ({
          label: l.name,
          note: `${l.hotspots.filter(e => game.known.includes(e)).length}/${l.hotspots.length}`,
          onPick: () => onMove(l.id),
          disabled: l.id === place,
          className: 'only-narrow',
        })),
        back({ kind: 'root' }),
      ];
      break;
    case 'talk':
      prompt = '모두 로비에 있다. 누구와 이야기할까.';
      items = [...CASE.people.map(p => ({ label: p.name, note: p.role, onPick: () => onTalk(p.id) })), back({ kind: 'root' })];
      break;
    case 'person': {
      const p = person(menu.who);
      prompt = `${p.name}. ${p.role}.`;
      items = [
        { label: '진술을 다시 듣는다', note: FREE, onPick: () => onReplay(menu.who) },
        { label: '모순을 들이민다', note: COST, onPick: () => setMenu({ kind: 'claims', who: menu.who }) },
        { label: '질문한다', note: COST, onPick: () => setMenu({ kind: 'ask', who: menu.who }) },
        { label: '다른 사람과 이야기한다', onPick: () => setMenu({ kind: 'talk' }) },
        back({ kind: 'root' }),
      ];
      break;
    }
    case 'claims': {
      const claims = game.known.filter(k => k in CASE.claims && CASE.claims[k].who === menu.who);
      const open = pressable(game);
      prompt = '어느 말이 수상한가.';
      wide = true;
      items = [
        ...claims.map(k => {
          const broken = !open.includes(k);
          return {
            label: <>“{CASE.claims[k].text}” <Marks game={game} id={k} /></>,
            note: broken ? '이미 무너졌다' : undefined,
            disabled: broken,
            className: broken ? 'struck' : undefined,
            onPick: () => setMenu({ kind: 'present', who: menu.who, claim: k }),
          };
        }),
        back({ kind: 'person', who: menu.who }),
      ];
      break;
    }
    case 'present': {
      prompt = `“${CASE.claims[menu.claim].text}” 여기에 무엇을 내밀까. 행동 1번.`;
      const es = game.known.filter(k => k !== menu.claim).map(describe);
      return (
        <section className="box menu present">
          <p className="prompt">{prompt}</p>
          <Tray key={key} es={es} game={game} can={item => press(game, menu.claim, item) !== null} onPick={item => onPress(menu.who, menu.claim, item)} />
          <Choices focus={false} items={[back({ kind: 'claims', who: menu.who })]} />
        </section>
      );
    }
    case 'ask': {
      const p = person(menu.who);
      prompt = `${p.name}에게 무엇을 물을까. 행동 1번.`;
      const topics = [...CASE.people.map(q => q.id), ...game.known.filter(k => k in CASE.evidence)];
      items = [
        ...topics.filter(t => t !== menu.who).map(t => ({
          label: t in CASE.evidence ? CASE.evidence[t].name : person(t).name,
          note: t in CASE.evidence ? '증거' : '사람',
          disabled: ask(game, menu.who, t) === null,
          onPick: () => onAsk(menu.who, t),
        })),
        back({ kind: 'person', who: menu.who }),
      ];
      break;
    }
  }

  return (
    <section className="box menu">
      <p className="prompt">{prompt}</p>
      <Choices key={key} items={items} wide={wide} />
    </section>
  );
}

/** 진술 옆의 표시: 보류(짝은 맞지만 아직 결정적이지 않음)와 ?(반쯤 인정). */
function Marks({ game, id }: { game: State; id: string }) {
  if (game.broken.includes(id)) return null;
  const held = game.held.filter(h => h.startsWith(`${id}|`)).map(h => describe(h.split('|')[1]).title);
  return (
    <>
      {held.length > 0 && <span className="mark">보류: {held.join(', ')}</span>}
      {game.near.includes(id) && <span className="mark">?</span>}
    </>
  );
}

const KINDS = ['증거', '증언', '진술', '메모'] as const;

/** 내밀 것을 고르는 쟁반. 증거부터. */
function Tray({ es, game, can, onPick }: { es: Entry[]; game: State; can: (id: string) => boolean; onPick: (id: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true }); }, []);
  return (
    <div ref={ref} className="tray">
      {KINDS.map(kind => {
        const group = es.filter(e => e.kind === kind);
        return group.length > 0 && (
          <section key={kind}>
            <h3>{kind}</h3>
            <div className="items">
              {group.map(e => (
                <button key={e.id} className={game.broken.includes(e.id) ? 'struck' : undefined} disabled={!can(e.id)} onClick={() => onPick(e.id)}>
                  <b>{e.title}</b>
                  {e.kind !== '증거' && <span>{e.text}</span>}
                </button>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

/** 무대 가운데 크게 보여 주는 증거, 진술, 메모. */
function CardView({ id }: { id: string }) {
  const e = describe(id);
  const img = art(`ev_${id}`);
  return (
    <figure className={`showcard ${e.kind === '증거' ? 'evidence' : 'words'}`}>
      {img && <img src={img} alt="" />}
      <figcaption><small>{e.kind}</small>{e.title}</figcaption>
      {e.kind !== '증거' && <p>{e.text}</p>}
      {e.overlay && <p className="note">{e.overlay}</p>}
    </figure>
  );
}

function AccuseBox({ forced, answers, setAnswers, onSubmit, onCancel }: {
  forced: boolean; answers: Record<string, string>; setAnswers: (a: Record<string, string>) => void;
  onSubmit: () => void; onCancel: () => void;
}) {
  const qs = CASE.accusation.questions;
  const q = qs.find(q => !answers[q.id]);
  const label = (qid: string, o: string) => (qid === 'A1' ? person(o).name : o);
  const cancel: Choice[] = forced ? [] : [{ label: '아직 아니다', onPick: onCancel, className: 'back' }];

  if (q) {
    return (
      <section className="box menu">
        <p className="prompt">
          {q.id === 'A1' && (forced ? '시간이 됐다. 모두를 로비에 불러 모은다. ' : '모두를 로비에 불러 모은다. ')}
          {q.text}
        </p>
        <Choices key={q.id} items={[...q.options.map(o => ({ label: label(q.id, o), onPick: () => setAnswers({ ...answers, [q.id]: o }) })), ...cancel]} />
      </section>
    );
  }
  return (
    <section className="box menu">
      <p className="prompt">이렇게 말한다. 지목하면 되돌릴 수 없다.</p>
      <ul className="answers">
        {qs.map(q => <li key={q.id}>{q.text} <b>{label(q.id, answers[q.id])}</b></li>)}
      </ul>
      <Choices key="confirm" items={[
        { label: '이대로 지목한다', onPick: onSubmit },
        { label: '처음부터 다시 고른다', onPick: () => setAnswers({}) },
        ...cancel,
      ]} />
    </section>
  );
}

function Notebook({ game, onClose }: { game: State; onClose: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  // 열 때 포커스를 가져오고, 닫을 때 원래 자리로 돌려준다. 뒤 화면이 inert가 되면 포커스가 빠지므로 렌더 중에 미리 기억한다.
  const [before] = useState(() => document.activeElement as HTMLElement | null);
  useEffect(() => {
    ref.current?.focus();
    return () => before?.focus({ preventScroll: true });
  }, [before]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [onClose]);

  const byKind = (kind: Entry['kind']) => game.known.map(describe).filter(e => e.kind === kind);
  return (
    <div className="overlay" onClick={onClose}>
      <div className="notebook" role="dialog" aria-modal="true" aria-label="기연우의 수첩" onClick={e => e.stopPropagation()}>
        <header>
          <h2>기연우의 수첩</h2>
          <span>{clock(game)}, 남은 행동 {actionsLeft(game)}번</span>
          <button ref={ref} onClick={onClose}>닫는다</button>
        </header>
        {game.flags.length > 0 && (
          <section><h3>알아낸 것</h3><ul className="facts">{game.flags.map(f => <li key={f}>{CASE.flags[f]}</li>)}</ul></section>
        )}
        {game.hints.length > 0 && (
          <section><h3>귀퉁이에 적은 것</h3>{game.hints.map(h => <p key={h} className="hint">{CASE.contradictions.find(c => c.id === h)!.hint}</p>)}</section>
        )}
        <section>
          <h3>진술</h3>
          {byKind('진술').map(e => (
            <p key={e.id} className={game.broken.includes(e.id) ? 'struck' : ''}>
              <b>{e.title}</b> “{e.text}”
              {e.tell && !game.broken.includes(e.id) && <span className="aside"> ({person(e.who!).tell})</span>}
              <Marks game={game} id={e.id} />
            </p>
          ))}
        </section>
        {byKind('증언').length > 0 && (
          <section><h3>증언</h3>{byKind('증언').map(e => <p key={e.id}><b>{e.title}</b> “{e.text}”</p>)}</section>
        )}
        {byKind('증거').length > 0 && (
          <section>
            <h3>증거</h3>
            {byKind('증거').map(e => (
              <p key={e.id}><b>{e.title}</b> {e.text}{e.overlay && <span className="note"> “{e.overlay}”</span>}</p>
            ))}
          </section>
        )}
        <section><h3>그날 밤 내가 본 것</h3>{byKind('메모').map(e => <p key={e.id}>{e.text}</p>)}</section>
      </div>
    </div>
  );
}
