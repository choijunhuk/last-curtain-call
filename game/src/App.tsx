import { useCallback, useEffect, useRef, useState } from 'react';
import { CASE, type Id, type SpriteState, personById } from './data';
import {
  type Answers, type Difficulty, type GameState, type Line, type Outcome,
  ask, canAct, investigate, judge, newGame, present,
} from './engine';
import { FRESH, type Snap, type Target, loadSave, writeSave } from './save';
import { PLACE_MOOD } from './ui-text';
import TitleScreen from './components/TitleScreen';
import TopBar from './components/TopBar';
import Stage from './components/Stage';
import Panel from './components/Panel';
import Notebook, { type Tab } from './components/Notebook';
import Accuse from './components/Accuse';
import Ending from './components/Ending';
import { TutorialCard, TwistCard } from './components/Overlays';

interface Hot { snapshot?: (fn: () => unknown) => void }
const hot = (): Hot | undefined => (window as unknown as { claude?: { hot?: Hot } }).claude?.hot;

const introLines: Line[] = CASE.intro.map((l) => ({ who: l.who, text: l.text, kind: l.who ? undefined : 'system' }));

function greet(t: Target): Line[] {
  if (t.kind === 'person') {
    const p = personById(t.id)!;
    return [{ who: p.id, text: p.greet, state: 'neutral' }];
  }
  return [{ text: PLACE_MOOD[t.id] ?? '', kind: 'system' }];
}

export default function App({ boot }: { boot: Snap | null }) {
  const [snap, setSnap] = useState<Snap>(() => boot ?? FRESH);
  const [saved] = useState<Snap | null>(() => loadSave());
  const [queue, setQueue] = useState<Line[]>(() => (boot?.phase === 'play' ? greet(boot.target) : []));
  const [qi, setQi] = useState(0);
  const [twistDone, setTwistDone] = useState(-1);
  const [nb, setNb] = useState<{ open: boolean; tab: Tab; pressing: Id | null }>({ open: false, tab: 'claims', pressing: null });
  const [fx, setFx] = useState<{ kind: string; n: number }>({ kind: '', n: 0 });

  const latest = useRef(snap);
  latest.current = snap;
  useEffect(() => { hot()?.snapshot?.(() => ({ snap: latest.current })); }, []);
  useEffect(() => { if (snap.phase !== 'title' && snap.game) writeSave(snap); }, [snap]);

  const line = queue[qi];
  const busy = qi < queue.length - 1;
  const twistOpen = !!line?.twist && twistDone !== qi;
  const game = snap.game;

  const stageRef = useRef<HTMLElement>(null);
  const play = useCallback((lines: Line[], reveal = false) => {
    setQueue(lines);
    setQi(0);
    setTwistDone(-1);
    // 휴대폰에서는 패널이 무대 아래에 있어서, 결과를 보려면 무대로 올라가야 한다
    if (reveal && window.innerWidth < 900) {
      const el = stageRef.current;
      if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  }, []);

  const advance = useCallback(() => {
    if (line?.twist && twistDone !== qi) { setTwistDone(qi); return; }
    if (qi < queue.length - 1) setQi(qi + 1);
    else if (snap.phase === 'intro') {
      setSnap((s) => ({ ...s, phase: 'play' }));
      play(greet(snap.target));
    }
  }, [line, twistDone, qi, queue.length, snap.phase, snap.target, play]);

  const skip = useCallback(() => {
    // 반전 카드는 건너뛰지 않는다
    const t = queue.findIndex((l, i) => i > qi && l.twist);
    if (twistOpen) setTwistDone(qi);
    else setQi(t > -1 ? t : queue.length - 1);
  }, [queue, qi, twistOpen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'BUTTON' || tag === 'INPUT' || tag === 'TEXTAREA') return;
      if ((e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') && (busy || twistOpen || snap.phase === 'intro')) {
        e.preventDefault();
        advance();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, twistOpen, advance, snap.phase]);

  // ---------- 진행 ----------

  const startNew = (d: Difficulty) => {
    setSnap({ ...FRESH, phase: 'intro', game: newGame(d) });
    play(introLines);
  };
  const resume = () => {
    if (!saved) return;
    setSnap(saved);
    play(saved.phase === 'intro' ? introLines : saved.phase === 'play' ? greet(saved.target) : []);
  };

  const apply = ([next, o]: [GameState, Outcome]) => {
    setSnap((s) => ({ ...s, game: next }));
    play(o.lines, true);
    setFx((f) => ({ kind: o.kind, n: f.n + 1 }));
  };

  const choose = (t: Target) => {
    setSnap((s) => ({ ...s, target: t }));
    play(greet(t), true);
  };

  const listen = (claim: Id) => {
    const c = CASE.claims[claim];
    const p = personById(c.who)!;
    play([{ who: c.who, text: c.text, state: c.tell ? 'tell' : 'neutral', tell: c.tell ? p.tell : undefined }], true);
  };

  const openPress = (claim: Id) => setNb({
    open: true, pressing: claim,
    tab: game?.known.some((k) => k in CASE.evidence) ? 'evidence' : 'words',
  });
  const doPresent = (item: Id) => {
    if (!game || !nb.pressing) return;
    const claim = nb.pressing;
    setNb((n) => ({ ...n, open: false, pressing: null }));
    const owner = CASE.claims[claim].who;
    if (snap.target.kind !== 'person' || snap.target.id !== owner) setSnap((s) => ({ ...s, target: { kind: 'person', id: owner } }));
    apply(present(game, claim, item));
  };

  const view = (ev: Id) => {
    if (!game) return;
    setNb((n) => ({ ...n, open: false }));
    apply(investigate(game, ev));
  };

  const toAccuse = () => {
    setNb((n) => ({ ...n, open: false, pressing: null }));
    setSnap((s) => ({ ...s, phase: 'accuse' }));
  };
  const submit = (answers: Answers) => {
    if (!game) return;
    setSnap((s) => ({ ...s, phase: 'ending', answers, verdict: judge(game, answers) }));
  };
  const toTitle = () => {
    setNb((n) => ({ ...n, open: false, pressing: null }));
    setSnap((s) => ({ ...s, phase: 'title' }));
    setQueue([]);
  };

  // ---------- 화면 ----------

  if (snap.phase === 'title' || !game) {
    return <TitleScreen saved={saved && saved.phase !== 'ending' ? saved : null} onStart={startNew} onResume={resume} />;
  }

  if (snap.phase === 'ending' && snap.verdict) {
    return <Ending game={game} verdict={snap.verdict} answers={snap.answers} onRestart={() => setSnap({ ...FRESH })} />;
  }

  if (snap.phase === 'accuse') {
    return (
      <Accuse
        game={game}
        forced={!canAct(game)}
        initial={snap.answers}
        onBack={() => { setSnap((s) => ({ ...s, phase: 'play' })); play(greet(snap.target)); }}
        onSubmit={submit}
      />
    );
  }

  const intro = snap.phase === 'intro';
  const fallback = !intro && snap.target.kind === 'person' ? snap.target.id : undefined;
  let who: string | undefined = fallback;
  let state: SpriteState = 'neutral';
  if (line?.who && line.who !== 'narr' && (intro || line.who !== 'gi')) {
    who = line.who;
    state = line.state ?? 'neutral';
  }
  const place = intro ? 'lobby' : snap.target.kind === 'place' ? snap.target.id : 'lobby';
  const outOfTime = !intro && !canAct(game) && !busy && !twistOpen;

  return (
    <div className="app">
      <TopBar
        game={game}
        intro={intro}
        onNotebook={() => setNb({ open: true, tab: 'claims', pressing: null })}
        onAccuse={toAccuse}
        onTitle={toTitle}
      />
      <main className={`board${intro ? ' is-intro' : ''}`}>
        <Stage
          ref={stageRef}
          place={place}
          who={who}
          state={state}
          line={line}
          lineKey={`${fx.n}-${qi}`}
          more={busy || (intro && qi < queue.length)}
          fx={fx}
          onNext={advance}
          onSkip={busy ? skip : undefined}
        >
          {outOfTime && (
            <div className="dawn">
              <p>07:00. 제설차 불빛이 고개를 올라온다.</p>
              <button className="btn gold" onClick={toAccuse}>지목하러 간다</button>
            </div>
          )}
        </Stage>
        {!intro && (
          <Panel
            game={game}
            target={snap.target}
            busy={busy || twistOpen}
            onTarget={choose}
            onListen={listen}
            onPress={openPress}
            onAsk={(p, t) => apply(ask(game, p, t))}
            onInvestigate={(ev) => apply(investigate(game, ev))}
          />
        )}
      </main>

      {nb.open && (
        <Notebook
          game={game}
          tab={nb.tab}
          pressing={nb.pressing}
          onTab={(tab) => setNb((n) => ({ ...n, tab }))}
          onPress={(claim) => setNb((n) => ({ ...n, pressing: claim, tab: n.tab === 'claims' ? 'evidence' : n.tab }))}
          onCancelPress={() => setNb((n) => ({ ...n, pressing: null }))}
          onPresent={doPresent}
          onView={view}
          onClose={() => setNb((n) => ({ ...n, open: false, pressing: null }))}
        />
      )}
      {twistOpen && line?.twist && <TwistCard flag={line.twist} onClose={advance} />}
      {!intro && !snap.tutorialSeen && !busy && (
        <TutorialCard onClose={() => setSnap((s) => ({ ...s, tutorialSeen: true }))} />
      )}
    </div>
  );
}
