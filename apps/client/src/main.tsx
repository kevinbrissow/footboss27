import '@fontsource/squada-one';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './estilos.css';
import { clique } from './lib/sons';
import { useJogo } from './store/jogo';

// Só em desenvolvimento: acesso ao estado para testes automatizados.
if (import.meta.env.DEV) (window as unknown as { __jogo: typeof useJogo }).__jogo = useJogo;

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
