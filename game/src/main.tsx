import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { type Snap, isSnap } from './save';
import './styles.css';

// Artifact로 올렸을 때 페이지가 새로 배포돼도 진행 중인 판을 이어 가도록 한다.
interface Hot { ready?: (fn: (d: unknown) => void) => void; data?: unknown }
const hot = (window as unknown as { claude?: { hot?: Hot } }).claude?.hot;

function start(data: unknown) {
  const snap = (data as { snap?: unknown } | null)?.snap;
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App boot={isSnap(snap) ? (snap as Snap) : null} />
    </StrictMode>,
  );
}

if (hot?.ready) hot.ready(start);
else start(hot?.data ?? {});
