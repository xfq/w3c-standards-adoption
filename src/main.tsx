import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';

/*
 * Match the W3C Design System's font-loading behaviour: the base stylesheet
 * uses a system font stack until the Noto Sans files are ready, then the
 * `.fonts-loaded` class switches the document to the web font.
 */
if ('fonts' in document) {
  Promise.all([
    document.fonts.load('400 1rem "Noto Sans"'),
    document.fonts.load('600 1rem "Noto Sans"'),
  ])
    .then(() => {
      document.documentElement.classList.add('fonts-loaded');
    })
    .catch(() => {
      /* Keep the system font stack if the web font cannot be loaded. */
    });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
