// 무대: 배경(여러 겹, 마우스를 따라 살짝 움직임), 인물 스탠딩, 핫스팟, 막 전환, 핀 조명. 그리고 설해장 지도.
// 그림 파일이 src/art/에 있으면 그것을 쓴다(05_AI_이미지_가이드.md의 파일 이름). 없으면 아래에서 직접 그린 SVG 무대를 쓴다.
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { CASE, person } from './engine';
import type { Expr } from './script';

const ART = import.meta.glob('./art/*.{png,jpg,jpeg,webp}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
export const art = (name: string) => Object.entries(ART).find(([p]) => p.replace(/^.*\/|\.\w+$/g, '') === name)?.[1];

// ponytail: AI 스프라이트가 나오기 전까지 v1 디자인 시트에서 종이 배경과 이름표를 걷어 낸 상반신을 쓴다.
const SHEETS = import.meta.glob('../참고_초기시트/*.svg', { eager: true, query: '?raw', import: 'default' }) as Record<string, string>;
const cutout = (svg: string) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg
  .replace(/viewBox="[^"]*"/, 'viewBox="60 70 280 330"')
  .replace(/<rect width="400" height="520"[^>]*\/>/, '')
  .replace(/<rect x="0" y="0" width="400" height="12"[^>]*\/>/, '')
  .replace(/<circle cx="200" cy="230" r="150"[^>]*\/>/, '')
  .replace(/<rect x="0" y="400"[\s\S]*(?=<\/svg>)/, ''));
const SHEET_SPRITE = Object.fromEntries(Object.entries(SHEETS).map(([p, svg]) => [p.split('/').pop()!.split('_')[0], cutout(svg)]));
export const sprite = (id: string, expr: Expr = 'neutral') => art(`char_${id}_${expr}`) ?? art(`char_${id}_neutral`) ?? SHEET_SPRITE[id];

const BG_ART: Record<string, string> = {
  lobby: 'bg_lobby', study: 'bg_study', theater: 'bg_theater_seats', dressing: 'bg_dressing', bar: 'bg_kitchen_bar',
  no_room: 'bg_room_no', han_room: 'bg_room_han', exterior: 'bg_exterior', stage: 'cg_show',
  exterior_dawn: 'cg_end_true', exterior_police: 'cg_end_solved', stage_award: 'cg_end_applause', theater_empty: 'cg_end_exposed',
};

// 핫스팟 위치 (1600×900 무대 좌표). 그림을 바꾸면 여기만 맞춘다.
const HOTSPOT: Record<string, [number, number]> = {
  E1: [380, 556], E2: [800, 600], E3: [1070, 584], E4: [1320, 430],
  E7: [330, 444], E13: [1010, 596], E6: [800, 380], E8: [640, 546],
  E9: [880, 552], E14: [770, 552], E11: [1190, 255],
};

const INK = { stroke: '#16121a', strokeWidth: 6, strokeLinejoin: 'round' as const };
type Layers = { far: ReactNode; mid: ReactNode; near?: ReactNode };

const Window = ({ x, y, w, h }: { x: number; y: number; w: number; h: number }) => (
  <g {...INK}>
    <rect x={x} y={y} width={w} height={h} fill="#9fb3cc" />
    <rect x={x} y={y + h * 0.62} width={w} height={h * 0.38} fill="#dce6f0" stroke="none" />
    <path d={`M${x + w / 2} ${y} V${y + h} M${x} ${y + h / 2} H${x + w}`} />
  </g>
);

const Books = ({ x, y, w }: { x: number; y: number; w: number }) => {
  const colors = ['#6b2a3c', '#2c4a5e', '#7a5a2a', '#3a2a4a', '#5a3424', '#2c5a4a'];
  const books: ReactNode[] = [];
  for (let bx = x + 8, i = 0; bx < x + w - 24; i++) {
    const bw = 14 + ((i * 7) % 12);
    const bh = 64 + ((i * 13) % 26);
    books.push(<rect key={i} x={bx} y={y - bh} width={bw} height={bh} fill={colors[i % colors.length]} strokeWidth={3} />);
    bx += bw + 3;
  }
  return <g stroke="#16121a">{books}</g>;
};

const Seats = ({ y, h, w, skipFrom = 0 }: { y: number; h: number; w: number; skipFrom?: number }) => (
  <g {...INK} strokeWidth={4}>
    {Array.from({ length: Math.ceil(1600 / (w + 10)) }, (_, i) => skipFrom + i * (w + 10))
      .filter(x => x > 440 || skipFrom > 0)
      .map(x => <rect key={x} x={x} y={y} width={w} height={h} rx={14} fill="#5a2347" />)}
  </g>
);

function theaterBase(curtainOpen: boolean): ReactNode {
  return (
    <>
      <rect width="1600" height="900" fill="#121828" />
      <g {...INK}>
        <rect x="360" y="60" width="880" height="400" fill="#b8923f" />
        <rect x="392" y="92" width="816" height="360" fill={curtainOpen ? '#08060a' : '#4a1236'} />
      </g>
      {!curtainOpen && (
        <g stroke="#2e0a22" strokeWidth={5}>
          {Array.from({ length: 13 }, (_, i) => <path key={i} d={`M${420 + i * 62} 96 Q${440 + i * 62} 270 ${420 + i * 62} 450`} fill="none" />)}
        </g>
      )}
      <rect x="360" y="450" width="880" height="26" fill="#3b2216" stroke="#16121a" strokeWidth={6} />
      <rect width="1600" height="900" fill="#6f86b8" opacity="0.07" />
    </>
  );
}

const spotlight = (
  <g>
    <path d="M760 0 L560 470 L1040 470 L840 0 Z" fill="#fff6dc" opacity="0.16" />
    <ellipse cx="800" cy="468" rx="240" ry="26" fill="#fff6dc" opacity="0.25" />
  </g>
);

function exterior(variant: 'night' | 'dawn' | 'police'): Layers {
  const sky = variant === 'night' ? ['#0b1022', '#27304a'] : ['#33405e', '#c99aa0'];
  return {
    far: (
      <>
        <defs>
          <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={sky[0]} /><stop offset="1" stopColor={sky[1]} />
          </linearGradient>
        </defs>
        <rect width="1600" height="900" fill="url(#sky)" />
        <path d="M0 520 L260 300 L420 420 L640 240 L900 430 L1120 260 L1380 420 L1600 300 V900 H0 Z" fill="#161d33" />
        <path d="M640 240 L700 290 L660 300 L620 270 Z M1120 260 L1170 300 L1130 306 L1100 285 Z" fill="#dce6f0" opacity="0.7" />
      </>
    ),
    mid: (
      <g {...INK}>
        <rect x="460" y="330" width="680" height="380" fill="#2a2030" />
        <path d="M420 344 L800 170 L1180 344 Z" fill="#3a2a3a" />
        <path d="M420 344 L800 170 L1180 344 L1150 358 L800 198 L450 358 Z" fill="#e6edf4" />
        <rect x="600" y="392" width="400" height="84" fill="#b8923f" />
        {[0, 1, 2, 3].map(i => <rect key={i} x={618 + i * 96} y="408" width="80" height="52" fill="#f4efe6" strokeWidth={3} />)}
        {[520, 1000].map(x => <rect key={x} x={x} y="520" width="80" height="100" fill="#f2c27b" />)}
        <rect x="740" y="540" width="120" height="170" fill="#4a2a1c" />
      </g>
    ),
    near: (
      <>
        <path d="M0 720 Q400 680 800 722 T1600 708 V900 H0 Z" fill="#d6dfea" stroke="#16121a" strokeWidth={6} />
        <g fill="#121a2c" stroke="#16121a" strokeWidth={4}>
          <path d="M60 760 L150 420 L240 760 Z" /><path d="M1380 750 L1470 380 L1560 750 Z" /><path d="M1260 770 L1320 540 L1380 770 Z" />
        </g>
        {variant !== 'night' && (
          <g stroke="none">
            <path d="M330 700 L-100 900 L-100 560 Z" fill="#fff6dc" opacity="0.22" />
            <circle cx="300" cy="700" r="20" fill="#fff6dc" /><circle cx="370" cy="702" r="20" fill="#fff6dc" />
          </g>
        )}
        {variant === 'police' && (
          <g className="police" stroke="none">
            <circle cx="300" cy="700" r="160" fill="#e0303a" opacity="0.35" />
            <circle cx="420" cy="700" r="160" fill="#3050e0" opacity="0.35" />
          </g>
        )}
      </>
    ),
  };
}

const SCENES: Record<string, () => Layers> = {
  exterior: () => exterior('night'),
  exterior_dawn: () => exterior('dawn'),
  exterior_police: () => exterior('police'),

  lobby: () => ({
    far: (
      <>
        <rect width="1600" height="900" fill="#3a1430" />
        {Array.from({ length: 8 }, (_, i) => <rect key={i} x={i * 200 + 20} y="70" width="160" height="450" fill="#41183a" />)}
        <rect y="560" width="1600" height="340" fill="#28101f" />
        <rect y="552" width="1600" height="10" fill="#b8923f" />
        <rect y="770" width="1600" height="130" fill="#1e0c18" />
        <ellipse cx="800" cy="840" rx="560" ry="60" fill="#5a2347" />
      </>
    ),
    mid: (
      <g {...INK}>
        {[['1992', '#6b4a5e'], ['1993', '#4b5a6e'], ['1994', '#7a5a3a'], ['1995', '#3f5a4e'], ['1996', ''], ['1998', '#6e3a3a']].map(([year, c], i) => {
          const x = 580 + i * 140;
          return (
            <g key={year}>
              <rect x={x} y="180" width="100" height="150" fill="#b8923f" />
              <rect x={x + 10} y="190" width="80" height="130" fill={c || '#3a1430'} />
              {!c && <rect x={x + 18} y="198" width="64" height="114" fill="none" stroke="#7a5070" strokeWidth={3} strokeDasharray="8 8" />}
              {c && <ellipse cx={x + 50} cy="240" rx="18" ry="24" fill="#f2f0ea" strokeWidth={3} />}
              <text x={x + 50} y="360" textAnchor="middle" fill="#b8923f" stroke="none" fontSize="20" fontFamily="serif">{year}</text>
            </g>
          );
        })}
        <rect x="250" y="300" width="230" height="150" fill="#4a2a1c" />
        {[0, 1, 2, 3, 4].map(i => <circle key={i} cx={280 + i * 42} cy="340" r="7" fill="#b8923f" strokeWidth={3} />)}
        <rect x="200" y="550" width="480" height="230" fill="#5a3424" />
        <rect x="180" y="526" width="520" height="34" fill="#6e4430" />
        <path d="M560 526 a26 26 0 0 1 52 0 z" fill="#b8923f" strokeWidth={4} />
      </g>
    ),
    near: (
      <g {...INK}>
        <path d="M0 0 H1600 V60 Q1400 120 1200 60 Q1000 120 800 60 Q600 120 400 60 Q200 120 0 60 Z" fill="#4a1236" />
        <path d="M0 60 Q200 120 400 60 Q600 120 800 60 Q1000 120 1200 60 Q1400 120 1600 60" fill="none" stroke="#b8923f" strokeWidth={4} />
        <path d="M0 0 H110 Q80 450 130 900 H0 Z" fill="#4a1236" />
        <path d="M1600 0 H1490 Q1520 450 1470 900 H1600 Z" fill="#4a1236" />
      </g>
    ),
  }),

  study: () => ({
    far: (
      <>
        <defs>
          <radialGradient id="fire-glow" cx="0.5" cy="0.7" r="0.6">
            <stop offset="0" stopColor="#f2c27b" stopOpacity="0.55" /><stop offset="1" stopColor="#f2c27b" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="1600" height="900" fill="#4a1a26" />
        <Window x={130} y={120} w={170} h={230} />
        <rect width="1600" height="900" fill="url(#fire-glow)" />
        <rect y="740" width="1600" height="160" fill="#2a120e" />
      </>
    ),
    mid: (
      <g {...INK}>
        <rect x="1180" y="130" width="280" height="640" fill="#3b2216" />
        {[0, 1, 2, 3, 4].map(i => <g key={i}><Books x={1180} y={230 + i * 105} w={280} /><rect x="1180" y={230 + i * 105} width="280" height="12" fill="#2a160e" /></g>)}
        <rect x="620" y="360" width="360" height="42" fill="#2a1a14" />
        <rect x="650" y="400" width="300" height="340" fill="#3a2620" />
        <path d="M700 740 V530 Q800 460 900 530 V740 Z" fill="#120a08" />
        <path d="M720 716 L880 700 L884 724 L724 740 Z" fill="#4a2f22" strokeWidth={4} />
        <g className="flame" stroke="none">
          <path d="M740 712 Q760 600 800 560 Q790 630 830 600 Q860 660 860 712 Z" fill="#e07a2a" />
          <path d="M770 712 Q780 650 805 620 Q805 670 830 660 Q840 690 836 712 Z" fill="#f2c27b" />
        </g>
        <rect x="300" y="590" width="170" height="22" fill="#5a3424" />
        <path d="M320 612 V760 M450 612 V760" />
        <path d="M352 586 Q350 548 380 540 Q404 530 412 552 L430 540 L420 566 Q410 590 380 588 Z" fill="#b8923f" strokeWidth={4} />
        <rect x="960" y="610" width="230" height="30" fill="#5a3424" />
        <rect x="980" y="640" width="190" height="130" fill="#4a2a1c" />
        <rect x="1040" y="526" width="60" height="44" fill="#f4efe6" strokeWidth={3} />
        <rect x="1008" y="566" width="124" height="46" rx="8" fill="#26222a" />
      </g>
    ),
    near: <rect width="1600" height="900" fill="#f2c27b" opacity="0.06" />,
  }),

  theater: () => ({
    far: theaterBase(false),
    mid: (
      <g>
        <Seats y={520} h={48} w={78} />
        <Seats y={592} h={58} w={92} />
        <g {...INK}>
          <path d="M330 472 L286 610 M330 472 L330 620 M330 472 L374 610" />
          <rect x="286" y="416" width="92" height="58" fill="#26222a" />
          <circle cx="386" cy="444" r="16" fill="#6f86b8" />
        </g>
        <path d="M972 586 h76 l14 70 h-104 z" fill="#1a1620" stroke="#16121a" strokeWidth={6} strokeLinejoin="round" />
        <Seats y={672} h={74} w={110} />
        <Seats y={772} h={96} w={132} skipFrom={-40} />
      </g>
    ),
    near: <rect width="1600" height="900" fill="#0a1020" opacity="0.18" />,
  }),

  stage: () => ({
    far: theaterBase(true),
    mid: (
      <g>
        {spotlight}
        <g {...INK}>
          <path d="M760 460 L770 330 Q800 300 830 330 L840 460 Z" fill="#f2f0ea" />
          <ellipse cx="800" cy="290" rx="30" ry="38" fill="#f2f0ea" />
          <path d="M813 302 q4 8 0 12 q-4 -4 0 -12 Z" fill="#b8923f" strokeWidth={2} />
        </g>
        <Seats y={600} h={64} w={96} skipFrom={-20} />
        <Seats y={700} h={90} w={124} skipFrom={-60} />
      </g>
    ),
  }),

  stage_award: () => ({
    far: theaterBase(true),
    mid: (
      <g>
        {spotlight}
        <g {...INK}>
          <path d="M770 460 V360 Q800 330 830 360 V460 Z" fill="#a8452f" />
          <path d="M786 330 l14 -40 l14 40 Z" fill="#b8923f" strokeWidth={4} />
          <circle cx="1196" cy="452" r="14" fill="#08060a" stroke="#5b6370" strokeWidth={4} />
        </g>
      </g>
    ),
  }),

  theater_empty: () => ({
    far: theaterBase(false),
    mid: (
      <g>
        <Seats y={560} h={60} w={92} skipFrom={-10} />
        <ellipse cx="800" cy="600" rx="34" ry="42" fill="#f2f0ea" stroke="#16121a" strokeWidth={5} />
        <Seats y={680} h={90} w={124} skipFrom={-50} />
      </g>
    ),
    near: <rect width="1600" height="900" fill="#dce6f0" opacity="0.08" />,
  }),

  dressing: () => ({
    far: (
      <>
        <rect width="1600" height="900" fill="#2e1a2a" />
        <rect y="720" width="1600" height="180" fill="#1e1018" />
      </>
    ),
    mid: (
      <g {...INK}>
        <rect x="250" y="170" width="380" height="330" fill="#b8923f" />
        <rect x="276" y="196" width="328" height="278" fill="#3d4660" />
        {[0, 1, 2, 3, 4, 5].map(i => <circle key={`t${i}`} cx={290 + i * 60} cy="182" r="11" fill="#f2c27b" strokeWidth={3} />)}
        {[0, 1, 2, 3].map(i => <circle key={`s${i}`} cx="262" cy={240 + i * 70} r="11" fill="#f2c27b" strokeWidth={3} />)}
        {[0, 1, 2, 3].map(i => <circle key={`r${i}`} cx="618" cy={240 + i * 70} r="11" fill="#f2c27b" strokeWidth={3} />)}
        <rect x="220" y="500" width="440" height="40" fill="#5a3424" />
        <path d="M1040 200 H1390 M1060 200 V720 M1370 200 V720" />
        <path d="M1150 210 l-40 40 v260 l40 60 l20 -60 l20 60 l40 -60 v-260 l-40 -40 z" fill="#f2f0ea" />
        <rect x="792" y="450" width="16" height="250" fill="#3b2216" />
        <rect x="740" y="690" width="120" height="20" fill="#3b2216" />
        <ellipse cx="800" cy="380" rx="58" ry="74" fill="#f2f0ea" />
        <ellipse cx="778" cy="366" rx="12" ry="7" fill="#16121a" strokeWidth={2} />
        <ellipse cx="822" cy="366" rx="12" ry="7" fill="#16121a" strokeWidth={2} />
        <path d="M824 384 q5 9 0 14 q-5 -5 0 -14 Z" fill="#b8923f" strokeWidth={2} />
      </g>
    ),
    near: <rect width="1600" height="900" fill="#f2c27b" opacity="0.04" />,
  }),

  bar: () => ({
    far: (
      <>
        <rect width="1600" height="900" fill="#2f1b14" />
        <rect x="960" y="220" width="300" height="220" fill="#e9d9b0" stroke="#16121a" strokeWidth={6} />
        <Window x={1330} y={160} w={180} h={260} />
        <path d="M1340 400 h40 v-40 h40 v-40 h40 v-40 h40" fill="none" stroke="#16121a" strokeWidth={6} />
      </>
    ),
    mid: (
      <g {...INK}>
        <rect x="260" y="180" width="600" height="250" fill="#4a2a1c" />
        <path d="M260 300 H860 M260 420 H860" />
        {[0, 1, 2, 3, 4, 5, 6].map(i => (
          <path key={i} d={`M${300 + i * 78} 296 v-60 q0 -16 12 -22 v-26 h16 v26 q12 6 12 22 v60 z`} fill={['#8a5a1a', '#2c5a3a', '#c9b88a'][i % 3]} strokeWidth={4} />
        ))}
        <rect x="160" y="580" width="1000" height="200" fill="#4a2a1c" />
        <rect x="140" y="556" width="1040" height="34" fill="#6e4430" />
        <path d="M570 552 L640 532 L710 552 L640 566 Z" fill="#f4efe6" strokeWidth={4} />
        <path d="M800 556 v-34 h40 v34 z" fill="#c98a3a" opacity="0.8" strokeWidth={4} />
      </g>
    ),
  }),

  no_room: () => ({
    far: (
      <>
        <rect width="1600" height="900" fill="#20303a" />
        <Window x={1120} y={160} w={280} h={300} />
        <rect y="760" width="1600" height="140" fill="#162228" />
      </>
    ),
    mid: (
      <g {...INK}>
        <rect x="460" y="430" width="60" height="330" fill="#3b2a22" />
        <rect x="480" y="560" width="640" height="200" fill="#e9e6df" />
        <rect x="520" y="520" width="160" height="50" rx="16" fill="#f4f2ee" />
        <rect x="1000" y="548" width="90" height="26" fill="#8a8a8e" />
        <path d="M824 518 h112 l16 70 h-144 z" fill="#18151c" />
        <path d="M852 518 q28 -30 56 0" fill="none" />
        <rect x="872" y="540" width="16" height="10" fill="#b8923f" strokeWidth={3} />
        <rect x="300" y="600" width="120" height="160" fill="#3b2a22" />
      </g>
    ),
  }),

  han_room: () => ({
    far: (
      <>
        <rect width="1600" height="900" fill="#1f2338" />
        <Window x={1180} y={160} w={240} h={280} />
        <rect y="760" width="1600" height="140" fill="#151828" />
      </>
    ),
    mid: (
      <g {...INK}>
        <rect x="500" y="580" width="560" height="30" fill="#4a2a1c" />
        <path d="M530 610 V760 M1030 610 V760" />
        {[0, 1, 2].map(i => <rect key={i} x={716 + i * 4} y={548 - i * 10} width="104" height="34" fill="#efe4c8" strokeWidth={3} />)}
        <path d="M768 528 V582 M716 556 H824" stroke="#a8452f" strokeWidth={4} />
        {[0, 1, 2].map(i => <circle key={i} cx={900 + i * 26} cy="570" r="11" fill="#d8b23a" strokeWidth={3} />)}
        <rect x="580" y="556" width="60" height="26" fill="#f4efe6" strokeWidth={3} transform="rotate(-8 610 569)" />
        <rect x="1160" y="600" width="140" height="160" fill="#2a2234" />
        <rect x="1170" y="580" width="120" height="30" fill="#16121a" />
      </g>
    ),
  }),
};

export interface Hotspot { id: string; label: string; found: boolean }

export function Stage({ bg, show, expr, spot, hotspots, onHotspot, lineup, children }: {
  bg: string; show: string | null; expr: Expr; spot: number;
  hotspots?: Hotspot[]; onHotspot?: (id: string) => void; lineup?: boolean; children?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(bg);
  const [closing, setClosing] = useState(false);

  // 장소가 바뀌면 막이 닫혔다 열린다.
  useEffect(() => {
    // 닫히는 도중 원래 배경으로 돌아오면(빠르게 넘긴 대사) 막을 다시 연다
    if (bg === shown) { setClosing(false); return; }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setShown(bg); return; }
    setClosing(true);
    const t = setTimeout(() => { setShown(bg); setClosing(false); }, 420);
    return () => clearTimeout(t);
  }, [bg, shown]);

  const move = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    ref.current!.style.setProperty('--mx', String(((e.clientX - r.left) / r.width) * 2 - 1));
    ref.current!.style.setProperty('--my', String(((e.clientY - r.top) / r.height) * 2 - 1));
  };

  const image = BG_ART[shown] && art(BG_ART[shown]);
  const scene = (SCENES[shown] ?? SCENES.lobby)();
  const layer = (depth: string, content: ReactNode) => (
    <svg className={`layer ${depth}`} viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden={depth !== 'mid'}>
      {content}
    </svg>
  );
  const snowy = shown.startsWith('exterior');

  return (
    <div className="stage" ref={ref} onPointerMove={move}>
      {image ? <img className="layer far" src={image} alt="" /> : layer('far', scene.far)}
      {layer('mid', (
        <>
          {!image && scene.mid}
          {hotspots?.map(h => {
            const [x, y] = HOTSPOT[h.id] ?? [800, 450];
            const act = () => onHotspot?.(h.id);
            return (
              <g key={h.id} className={`hotspot${h.found ? ' found' : ''}`} transform={`translate(${x} ${y})`}
                role="button" tabIndex={0} aria-label={h.found ? `${h.label} 다시 보기` : `${h.label} 살펴보기`}
                onClick={e => { e.stopPropagation(); act(); }}
                onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); } }}>
                <circle className="hit" r="64" />
                <circle className="ring" r="24" />
                <circle className="dot" r="6" />
                {/* 세로 화면은 무대 가장자리가 잘리므로, 가장자리 핫스팟의 이름은 안쪽으로 펼친다 */}
                <text y="-44" x={x < 500 ? -30 : x > 1100 ? 30 : 0} textAnchor={x < 500 ? 'start' : x > 1100 ? 'end' : 'middle'}>{h.label}</text>
              </g>
            );
          })}
        </>
      ))}
      {/* 인물은 배경과 핫스팟 앞, 근경(막 주름, 앞쪽 눈더미) 뒤에 선다 */}
      {lineup && (
        <div className="lineup" aria-hidden>
          {CASE.people.map(p => <img key={p.id} src={sprite(p.id)} alt="" />)}
        </div>
      )}
      {show && (
        <img key={show} className={`sprite ${expr}`} src={sprite(show, expr)} alt={person(show).name} />
      )}
      {!image && scene.near && layer('near', scene.near)}
      {snowy && <div className="snow" aria-hidden />}
      {spot > 0 && <div key={spot} className="spot" aria-hidden />}
      {children}
      <div className={`curtain left${closing ? ' closed' : ''}`} aria-hidden />
      <div className={`curtain right${closing ? ' closed' : ''}`} aria-hidden />
    </div>
  );
}

/** 받침이 없거나 ㄹ이면 '로', 그 밖의 받침이면 '으로'. */
const toward = (word: string) => {
  const jong = (word.charCodeAt(word.length - 1) - 0xac00) % 28;
  return jong === 0 || jong === 8 ? '로' : '으로';
};

type Room = { label: string; loc?: string; x: number; y: number; w: number; h: number };
const ROOMS: Room[] = [
  { label: '소극장', loc: 'theater', x: 20, y: 120, w: 270, h: 250 },
  { label: '분장실', loc: 'dressing', x: 20, y: 380, w: 270, h: 110 },
  { label: '만찬장', x: 300, y: 120, w: 220, h: 150 },
  { label: '로비와 프런트', loc: 'lobby', x: 300, y: 280, w: 220, h: 210 },
  { label: '주방과 바', loc: 'bar', x: 530, y: 120, w: 210, h: 190 },
  { label: '마길자의 방', x: 530, y: 320, w: 210, h: 80 },
  { label: '101호 (나)', x: 530, y: 410, w: 210, h: 80 },
  { label: '한서진의 방', loc: 'han_room', x: 820, y: 120, w: 180, h: 150 },
  { label: '구태성의 방', x: 1010, y: 120, w: 180, h: 150 },
  { label: '노은채의 방', loc: 'no_room', x: 1200, y: 120, w: 180, h: 150 },
  { label: '2층 복도', x: 820, y: 280, w: 560, h: 60 },
  { label: '차유리의 방', x: 820, y: 350, w: 180, h: 140 },
  { label: '중앙 계단', x: 1010, y: 350, w: 180, h: 140 },
  { label: '침실', x: 1200, y: 350, w: 180, h: 140 },
  { label: '서재', loc: 'study', x: 1390, y: 120, w: 190, h: 370 },
];

/** 설해장 도면 (01_세계관.md 건물 배치). 조사할 수 있는 곳만 누를 수 있다. */
export function FloorPlan({ here, known, onPick }: { here: string; known: string[]; onPick: (loc: string) => void }) {
  return (
    <svg className="plan" viewBox="0 0 1600 520" role="group" aria-label="설해장 지도">
      <text x="20" y="90" className="floor">1층</text>
      <text x="820" y="90" className="floor">2층</text>
      {ROOMS.map(r => {
        const loc = r.loc ? CASE.locations.find(l => l.id === r.loc)! : undefined;
        const found = loc ? loc.hotspots.filter(e => known.includes(e)).length : 0;
        const body = (
          <>
            <rect x={r.x} y={r.y} width={r.w} height={r.h} />
            <text x={r.x + r.w / 2} y={r.y + r.h / 2} textAnchor="middle">{r.label}</text>
            {loc && <text x={r.x + r.w / 2} y={r.y + r.h / 2 + 30} textAnchor="middle" className="count">{found}/{loc.hotspots.length}</text>}
          </>
        );
        if (!loc) return <g key={r.label} className="room off">{body}</g>;
        return (
          <g key={r.label} className={`room${r.loc === here ? ' here' : ''}`} role="button" tabIndex={0} aria-label={`${r.label}${toward(r.label)} 간다`}
            onClick={() => onPick(r.loc!)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(r.loc!); } }}>
            {body}
          </g>
        );
      })}
    </svg>
  );
}
