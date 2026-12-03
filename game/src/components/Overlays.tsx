import { CASE } from '../data';

export function TwistCard({ flag, onClose }: { flag: string; onClose(): void }) {
  const t = CASE.twists[flag];
  if (!t) return null;
  return (
    <div className="veil twist" role="dialog" aria-modal="true" aria-label={t.label} onClick={onClose}>
      <div className="twist-card">
        <span className="twist-label">{t.label}</span>
        <h2>{t.title}</h2>
        <p>{t.text}</p>
        <button className="btn gold" autoFocus onClick={onClose}>계속</button>
      </div>
    </div>
  );
}

export function TutorialCard({ onClose }: { onClose(): void }) {
  return (
    <div className="veil" role="dialog" aria-modal="true" aria-label="하는 법">
      <div className="tut-card">
        <h2>거짓말은 시각으로 깬다</h2>
        <ol>
          <li>자정부터 아침 7시까지 <b>행동 21번</b>. 한 번에 20분이 흐른다.</li>
          <li>장소를 살펴보거나, 사람에게 묻거나, 말에 무언가를 <b>들이밀 때</b> 행동을 쓴다. 말을 다시 듣거나 수첩을 보는 건 공짜다.</li>
          <li>
            첫 거짓말은 이미 손에 있다. 백하윤은 「만찬 끝나고는 쭉 프런트에 있었어요」라고 했다.
            그런데 당신은 20:50에 프런트 벨을 누르고 5분을 기다렸다.
          </li>
          <li><b>백하윤</b> → 그 말에 <b>들이밀기</b> → 수첩 <b>증언·메모</b>에서 20:50 메모를 고른다.</li>
        </ol>
        <p className="tut-end">다 풀었다 싶으면 위의 <b>지목</b>을 누른다. 범인, 사망 시각, 가면 뒤, 빠져나간 길을 모두 맞혀야 한다.</p>
        <button className="btn gold" autoFocus onClick={onClose}>시작한다</button>
      </div>
    </div>
  );
}
