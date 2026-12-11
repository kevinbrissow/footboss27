import { useJogo } from './store/jogo';
import { useTemaDoClube } from './lib/tema';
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
  // Cores do clube do técnico da vez nos menus (só com um jogo aberto).
  const clubeDaVez = useJogo((s) => {
    const e = s.estado;
    if (!e || !['painel', 'partida', 'editor'].includes(s.tela)) return undefined;
    const t = e.tecnicos[Math.min(s.vez, e.tecnicos.length - 1)];
    return t ? e.clubes[t.clubeId]?.cores.join('|') : undefined;
  });
  useTemaDoClube(clubeDaVez ? { cores: clubeDaVez.split('|') as [string, string] } : undefined);
  if (tela === 'partida' && temJogo && aoVivo) return <PartidaAoVivo />;
  if (tela === 'editor' && temJogo) return <Editor />;
  if ((tela === 'painel' || tela === 'partida') && temJogo) return <Painel />;
  if (tela === 'escolher-clube') return <EscolherClube />;
  if (tela === 'online') return <Online />;
  return <Menu />;
}
