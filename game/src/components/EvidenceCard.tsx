import { CASE } from '../data';
import { evidenceArt } from '../assets';

const TYPED = new Set(['E3', 'E5']);

export default function EvidenceCard({ id }: { id: string }) {
  const ev = CASE.evidence[id];
  if (!ev) return null;
  const art = evidenceArt(id);
  const place = CASE.locations.find((l) => l.id === ev.place)?.name;
  return (
    <figure className={`ev-card${art ? ' has-art' : ''}`}>
      {art && <img src={art} alt="" />}
      <figcaption>
        <span className="ev-tag">증거 {id.slice(1)}{place ? ` · ${place}` : ''}</span>
        <span className="ev-name">{ev.name}</span>
        {ev.overlayText && (
          <span className={`ev-scrap ${TYPED.has(id) ? 'typed' : 'hand'}`}>{ev.overlayText}</span>
        )}
      </figcaption>
    </figure>
  );
}
