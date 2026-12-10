import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import {inject} from '@vercel/analytics';
import App from './App.tsx';
import './index.css';

// Page-view analytics only (cookieless; no message text or custom events are sent).
// Needs Web Analytics switched on for the project in the Vercel dashboard.
inject();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
