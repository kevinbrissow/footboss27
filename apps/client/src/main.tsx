import '@fontsource/squada-one';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './estilos.css';
import { carregarMusicas } from './lib/musica';
import { clique } from './lib/sons';

void carregarMusicas();
// Som de clique nos botões de navegação (setas do carrossel, miniaturas e abas), como no FootBoss original.
document.addEventListener('click', (e) => {
  const alvo = e.target as Element | null;
  if (alvo?.closest?.('.barra-som')) return;
  if (alvo?.closest?.('.seta, .miniaturas button, .abas button, .segmentado button')) clique();
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
