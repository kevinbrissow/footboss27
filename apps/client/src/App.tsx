import { useJogo } from './store/jogo';
import { EscolherClube } from './telas/EscolherClube';
import { Menu } from './telas/Menu';
import { Painel } from './telas/Painel';

export function App() {
  const tela = useJogo((s) => s.tela);
  const temJogo = useJogo((s) => s.estado !== null);

  if (tela === 'painel' && temJogo) return <Painel />;
  if (tela === 'escolher-clube') return <EscolherClube />;
  return <Menu />;
}
