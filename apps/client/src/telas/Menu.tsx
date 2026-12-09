import { Play, Plus, Settings, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Fundo } from '../components/Fundo';
import { armazenamentoLocal, SLOTS, type ResumoSave } from '../lib/armazenamento';
import { useJogo } from '../store/jogo';
import { Configuracoes } from './Configuracoes';

export function Menu() {
  const { novoJogoNoSlot, carregar, erro } = useJogo();
  const [saves, setSaves] = useState<ResumoSave[]>([]);
  const [apagando, setApagando] = useState<number | null>(null);
  const [configurando, setConfigurando] = useState(false);

  const atualizar = () => void armazenamentoLocal.listar().then(setSaves);
  useEffect(atualizar, []);

  return (
    <Fundo>
      <main className="menu">
        <h1 className="titulo">ESCOLHA UM JOGO</h1>
        <div className="slots">
          {SLOTS.map((slot) => {
            const save = saves.find((s) => s.slot === slot);
            return (
              <section key={slot} className="slot">
                <span className="slot-numero">{slot}</span>
                {save ? (
                  <>
                    <div className="slot-info">
                      <strong>{save.clube}</strong>
                      <span>
                        {save.tecnico} · {save.ano} · rodada {save.rodada}
                      </span>
                      <small>salvo em {new Date(save.salvoEm).toLocaleString('pt-BR')}</small>
                    </div>
                    <div className="slot-acoes">
                      <button className="botao primario" onClick={() => carregar(slot)}>
                        <Play size={20} /> CONTINUAR
                      </button>
                      {apagando === slot ? (
                        <>
                          <button
                            className="botao perigo"
                            onClick={async () => {
                              await armazenamentoLocal.apagar(slot);
                              setApagando(null);
                              atualizar();
                            }}
                          >
                            APAGAR?
                          </button>
                          <button className="botao" onClick={() => setApagando(null)}>
                            NÃO
                          </button>
                        </>
                      ) : (
                        <button className="botao perigo" title="Apagar" onClick={() => setApagando(slot)}>
                          <Trash2 size={20} />
                        </button>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="slot-info slot-vazio">Vazio</div>
                    <button className="botao primario" onClick={() => novoJogoNoSlot(slot)}>
                      <Plus size={20} /> NOVO JOGO
                    </button>
                  </>
                )}
              </section>
            );
          })}
        </div>
        {erro && <p className="erro">{erro}</p>}
        <div className="rodape-acoes menu-rodape">
          <button className="botao" onClick={() => setConfigurando(true)}>
            <Settings size={20} /> CONFIGURAÇÕES
          </button>
        </div>
      </main>
      {configurando && <Configuracoes onFechar={() => setConfigurando(false)} />}
    </Fundo>
  );
}
