import { useEffect, useState } from 'react';
import { sprite } from '../assets';

// E7 카메라 영상. 새 그림 없이 객석 화면에 흑백, 노이즈, 타임코드를 얹어 21:04~21:39를 빨리 감는다.
const START = 21 * 60 + 4;
const END = 35;
const EVENTS: Array<[number, string]> = [
  [0, '검은 장갑 낀 손이 구도를 맞춘다.'],
  [1, '화면이 고정된다. 객석과 내려진 막.'],
  [26, '마길자가 차 쟁반을 들고 들어온다.'],
  [27, '두리번거리다 아무와도 말하지 않고 나간다.'],
  [34, '막 뒤에서 쿵.'],
  [35, '처음으로 화면이 흔들린다.'],
];

const still = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const tc = (m: number) => {
  const t = START + m;
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}:00`;
};

export default function VideoViewer() {
  const [m, setM] = useState(() => (still() ? END : 0));
  useEffect(() => {
    if (m >= END) return;
    const id = setTimeout(() => setM(m + 1), m === 0 || m === 26 || m === 33 ? 900 : 180);
    return () => clearTimeout(id);
  }, [m]);
  const caption = [...EVENTS].reverse().find(([t]) => t <= m)?.[1];
  const ma = sprite('ma').url;

  return (
    <figure className={`cam${m === END ? ' shake' : ''}`} aria-label="카메라 영상 21:04부터 21:39까지">
      <div className="cam-screen">
        <div className="cam-seats" aria-hidden="true" />
        {m < 1 && <div className="cam-glove" aria-hidden="true" />}
        {m >= 26 && m <= 27 && ma && <img className={`cam-ma${m === 27 ? ' out' : ''}`} src={ma} alt="" />}
        {m === 34 && <span className="cam-thud" aria-hidden="true">쿵</span>}
        <span className="cam-rec">● REC</span>
        <span className="cam-tc">{tc(m)}</span>
        <span className="cam-id">CAM 1 · 객석</span>
      </div>
      <figcaption className="cam-cap">
        <span>{caption}</span>
        {m >= END && <button className="btn ghost small" onClick={() => setM(0)}>다시 보기</button>}
      </figcaption>
    </figure>
  );
}
