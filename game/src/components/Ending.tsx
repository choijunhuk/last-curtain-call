import { CASE } from '../data';
import { type Answers, type GameState, type Verdict, clock } from '../engine';

interface Props { game: GameState; verdict: Verdict; answers: Answers; onRestart(): void }

export default function Ending({ game, verdict, onRestart }: Props) {
  const e = CASE.endings.find((x) => x.id === verdict.endingId)!;
  const good = verdict.allCorrect;
  const twists = Object.keys(CASE.twists).filter((t) => game.flags.includes(t)).length;
  const order = CASE.endings.findIndex((x) => x.id === e.id) + 1;
  return (
    <div className={`ending band ${good ? 'good' : 'bad'}`}>
      <div className="ending-in">
        <p className="ending-n">엔딩 {order} / {CASE.endings.length}</p>
        <h1>{e.title}</h1>
        <p className="ending-text">{e.text}</p>

        <ul className="verdict">
          {CASE.accusation.questions.map((q) => (
            <li key={q.id} className={verdict.correct[q.id] ? 'ok' : 'no'}>
              <span>{q.text}</span>
              <b>{verdict.correct[q.id] ? '맞음' : '틀림'}</b>
            </li>
          ))}
        </ul>

        <dl className="stats">
          <div><dt>지목한 시각</dt><dd>{clock(game)}</dd></div>
          <div><dt>깨뜨린 거짓말</dt><dd>{game.solved.length} / {CASE.contradictions.length}</dd></div>
          <div><dt>반전</dt><dd>{twists} / 3</dd></div>
        </dl>
        {verdict.allCorrect && e.id !== 'true' && (
          <p className="ending-tip">구태성이 숨긴 것을 찾으면 다른 결말이 있다.</p>
        )}
        <button className="btn gold" onClick={onRestart}>처음부터</button>
      </div>
    </div>
  );
}
