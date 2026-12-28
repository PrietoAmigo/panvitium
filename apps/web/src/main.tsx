import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.js';
import { ErrorBoundary } from './ui/ErrorBoundary.js';
import { preloadRoomArt } from './menus/roomArt.js';
import './styles/index.css';
import './menus/menus.css';
import './menus/degradation.css';
import './menus/orbis-tenebrarum/orbis.css';

const rootEl = document.getElementById('root');
if (!rootEl) throw new Error('Root element #root not found');

// Behind the title menu, so the rooms are ready by the time the player walks them.
preloadRoomArt();

createRoot(rootEl).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
