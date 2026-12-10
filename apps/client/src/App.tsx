import { useJogo } from './store/jogo';
import { EscolherClube } from './telas/EscolherClube';
import { Menu } from './telas/Menu';
import { Editor } from './telas/Editor';
import { Painel } from './telas/Painel';
import { PartidaAoVivo } from './telas/PartidaAoVivo';
import { Online } from './telas/Online';

export function App() {
  const tela = useJogo((s) => s.tela);
  const temJogo = useJogo((s) => s.estado !== null);

  const aoVivo = useJogo((s) => s.aoVivo !== null);
  if (tela === 'partida' && temJogo && aoVivo) return <PartidaAoVivo />;
  if (tela === 'editor' && temJogo) return <Editor />;
  if ((tela === 'painel' || tela === 'partida') && temJogo) return <Painel />;
  if (tela === 'escolher-clube') return <EscolherClube />;
  if (tela === 'online') return <Online />;
  return <Menu />;
}
