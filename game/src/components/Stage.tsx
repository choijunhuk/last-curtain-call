import type { CSSProperties, ReactNode, Ref } from 'react';
import { type SpriteState, personById, speakerColor, speakerName } from '../data';
import type { Line } from '../engine';
import { background, sprite } from '../assets';
import EvidenceCard from './EvidenceCard';
import VideoViewer from './VideoViewer';

interface Props {
  ref?: Ref<HTMLElement>;
  place: string;
  who?: string;
  state: SpriteState;
  line?: Line;
  lineKey: string;
  more: boolean;
  fx: { kind: string; n: number };
  onNext(): void;
  onSkip?: () => void;
  children?: ReactNode;
}

export default function Stage({ ref, place, who, state, line, lineKey, more, fx, onNext, onSkip, children }: Props) {
  const bg = background(place);
  const art = who ? sprite(who, state) : undefined;
  const name = line?.who ? speakerName(line.who) : '';
  const color = speakerColor(line?.who);
  const tellOwner = line?.tell && line.who ? personById(line.who)?.name : undefined;
  const kind = line?.kind ?? (line?.who === 'gi' ? 'think' : line?.who ? 'say' : 'system');

  return (
    <section ref={ref} className={`stage bg-${place}${bg ? ' has-art' : ''}`} style={bg ? { backgroundImage: `url(${bg})` } : undefined}>
      <div key={fx.n} className={`stage-in fx-${fx.kind}`}>
        <div className="spot" aria-hidden="true" />
        {art?.url && (
          <img
            key={who}
            className={`sprite st-${state}${art.placeholder ? ' ph' : ''}`}
            src={art.url}
            alt={speakerName(who)}
            draggable={false}
          />
        )}
        <div className="valance" aria-hidden="true" />
        <div className="curtain l" aria-hidden="true" />
        <div className="curtain r" aria-hidden="true" />
      </div>

      {line?.evidence && (
        <div className="focus">
          {line.evidence === 'E7' ? <VideoViewer key={lineKey} /> : <EvidenceCard id={line.evidence} />}
        </div>
      )}

      {line && (
        <div
          className={`dialog k-${kind}`}
          role="button"
          tabIndex={0}
          aria-label={more ? '다음 대사' : undefined}
          onClick={onNext}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onNext(); } }}
        >
          {name && kind !== 'think' && (
            <span className="nameplate" style={{ '--c': color } as CSSProperties}>{name}</span>
          )}
          <p key={lineKey} className="say">{line.text}</p>
          {tellOwner && <p className="tell">{tellOwner}이(가) {line.tell}.</p>}
          {more && <span className="more" aria-hidden="true">▾</span>}
        </div>
      )}
      {onSkip && <button className="skip" onClick={onSkip}>넘기기</button>}
      {children}
    </section>
  );
}
