import '@fontsource/squada-one';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './estilos.css';
import { clique } from './lib/sons';

// Som de clique nos botões, como no FootBoss original.
document.addEventListener('click', (e) => {
  const alvo = e.target as Element | null;
  if (alvo?.closest?.('.seta, .miniaturas button, .abas button, .segmentado button, .botao')) clique();
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
