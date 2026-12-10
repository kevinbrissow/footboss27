import { campeonatoDo, ehUsuario, classificacaoDe, metaDaDiretoria, temporadaEncerrada } from '@footboss/engine';
import { Briefcase, Clock } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Escudo } from '../components/Escudo';
import { dinheiro } from '../lib/formato';
import { useJogo, useTecnico } from '../store/jogo';
import { Noticias } from './painel/Noticias';

/** O técnico foi demitido: escolhe uma proposta ou aguarda a próxima rodada. */
export function Demissao({ seletor, botoesTopo }: { seletor?: ReactNode; botoesTopo?: ReactNode }) {
  const estado = useJogo((s) => s.estado)!;
  const { aceitarProposta, comecarRodada, encerrarTemporada } = useJogo();
  const { tecnico } = useTecnico();
  const [ocupado, setOcupado] = useState(false);
  const d = tecnico.demissao!;
  const varios = estado.tecnicos.length > 1;
  const antigo = estado.clubes[d.clubeId]!;
  const encerrada = temporadaEncerrada(estado);

  const executar = async (f: () => Promise<void>) => {
    setOcupado(true);
    try {
      await f();
    } finally {
      setOcupado(false);
    }
  };

  return (
    <div className="painel">
      {seletor}
      <div className="pilha">
        <div className="cartao demissao">
          <Escudo clube={antigo} tamanho={72} />
          <div>
            <h1>{varios ? `${tecnico.nome} foi demitido` : 'Você foi demitido'}</h1>
            <p>
              {d.motivo === 'diretoria'
                ? `A diretoria ${antigo.feminino ? 'da' : 'do'} ${antigo.nome} perdeu a confiança no seu trabalho.`
                : `A pressão da torcida ${antigo.feminino ? 'da' : 'do'} ${antigo.nome}, somada à insatisfação da diretoria, custou o seu cargo.`}{' '}
              ({d.rodada > 0 ? `${d.rodada}ª rodada de ${d.ano}` : `fim de ${d.ano}`})
            </p>
          </div>
          {botoesTopo}
        </div>

        <div className="cartao">
          <h2>
            <Briefcase size={22} /> Propostas
          </h2>
          <div className="propostas">
            {d.propostas.map((id) => {
              const c = estado.clubes[id]!;
              const camp = campeonatoDo(estado, id);
              const tabela = camp ? classificacaoDe(estado, camp.id) : [];
              const pos = tabela.findIndex((l) => l.clubeId === id) + 1;
              const jogou = (tabela[pos - 1]?.jogos ?? 0) > 0;
              const meta = metaDaDiretoria(estado, id);
              return (
                <div key={id} className="proposta">
                  <Escudo clube={c} tamanho={64} />
                  <strong>{c.nome}</strong>
                  <small>
                    {camp?.nome}
                    {jogou && !encerrada ? ` · ${pos}º lugar` : ''}
                  </small>
                  <dl className="ficha">
                    <dt>Meta</dt>
                    <dd>{meta?.texto}</dd>
                    <dt>Caixa</dt>
                    <dd className={c.caixa < 0 ? 'negativo' : ''}>{dinheiro(c.caixa)}</dd>
                    <dt>Torcida</dt>
                    <dd>{Math.round(c.torcida)}%</dd>
                  </dl>
                  <button
                    className="botao primario"
                    disabled={ocupado || ehUsuario(estado, id)}
                    onClick={() => void executar(() => aceitarProposta(id))}
                  >
                    Assumir
                  </button>
                </div>
              );
            })}
            {d.propostas.length === 0 && <p className="vazio">Nenhuma proposta por enquanto.</p>}
          </div>
          <div className="acoes">
            <button
              className="botao"
              disabled={ocupado}
              onClick={() => void executar(encerrada ? encerrarTemporada : comecarRodada)}
              title="Novas propostas chegam a cada rodada"
            >
              <Clock size={18} /> {encerrada ? 'Aguardar a próxima temporada' : 'Aguardar a próxima rodada'}
            </button>
          </div>
        </div>

        <Noticias estado={estado} />
      </div>
    </div>
  );
}
