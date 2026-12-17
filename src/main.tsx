import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/600-italic.css';
import '@fontsource/barlow-condensed/700-italic.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import './ui/theme/tokens.css';
import './index.css';
import { applyAmbient, readAmbient } from './ui/ambient.ts';
import { App } from './ui/App.tsx';
import { BadgeGallery } from './ui/BadgeGallery.tsx';

applyAmbient(readAmbient(), false);

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

createRoot(root).render(
  <StrictMode>
    {new URLSearchParams(window.location.search).get('gallery') === 'badges' ? (
      <BadgeGallery />
    ) : (
      <App />
    )}
  </StrictMode>,
);

// The load-in sequence plays once: the page carries `data-intro` until it has finished.
document.documentElement.dataset.intro = '';
window.setTimeout(() => delete document.documentElement.dataset.intro, 2500);
