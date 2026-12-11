import { ArrowLeft, FolderOpen, Gamepad2, Globe, LogIn, Pencil, Play, Plus, Trash2, Wifi } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Fundo } from '../components/Fundo';
import { armazenamentoLocal, SLOTS, type ResumoSave } from '../lib/armazenamento';
import { useJogo } from '../store/jogo';
import { abrirOnline } from './Online';

type Etapa = 'inicio' | 'jogar' | 'offline' | 'salvos' | 'editar';

const TITULOS: Record<Etapa, string> = {
  inicio: 'FOOTBOSS',
  jogar: 'JOGAR',
  offline: 'NOVO JOGO OFFLINE',
  salvos: 'JOGO SALVO',
  editar: 'EDITAR UM JOGO',
};

/** Menu inicial: Jogar (offline, criar sala, entrar em sala), Jogo salvo e Editar. */
export function Menu() {
  const { novoJogoNoSlot, carregar, erro, irPara } = useJogo();
  const [etapa, setEtapa] = useState<Etapa>('inicio');
  const [saves, setSaves] = useState<ResumoSave[]>([]);
  const [apagando, setApagando] = useState<number | null>(null);

  const atualizar = () => void armazenamentoLocal.listar().then(setSaves);
  useEffect(atualizar, []);
  const ir = (e: Etapa) => {
    setApagando(null);
    setEtapa(e);
  };

  const editar = async (slot: number) => {
    await carregar(slot);
    if (useJogo.getState().estado) irPara('editor');
  };

  const listaDeSlots = (modo: 'offline' | 'salvos' | 'editar') => (
    <div className="slots">
      {SLOTS.map((slot) => {
        const save = saves.find((s) => s.slot === slot);
        if (!save && modo !== 'offline') return null;
        return (
          <section key={slot} className="slot">
            <span className="slot-numero">{slot}</span>
            {save ? (
              <div className="slot-info">
                <strong>{save.clube}</strong>
                <span>
                  {save.tecnico} · {save.ano} · rodada {save.rodada}
                </span>
                <small>salvo em {new Date(save.salvoEm).toLocaleString('pt-BR')}</small>
              </div>
            ) : (
              <div className="slot-info slot-vazio">Vazio</div>
            )}
            <div className="slot-acoes">
              {modo === 'offline' &&
                (apagando === slot ? (
                  <>
                    <button className="botao perigo" onClick={() => novoJogoNoSlot(slot)}>
                      SUBSTITUIR?
                    </button>
                    <button className="botao" onClick={() => setApagando(null)}>
                      NÃO
                    </button>
                  </>
                ) : (
                  <button className="botao primario" onClick={() => (save ? setApagando(slot) : novoJogoNoSlot(slot))}>
                    <Plus size={20} /> NOVO JOGO
                  </button>
                ))}
              {modo === 'salvos' && (
                <>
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
                </>
              )}
              {modo === 'editar' && (
                <button className="botao primario" onClick={() => void editar(slot)}>
                  <Pencil size={20} /> EDITAR
                </button>
              )}
            </div>
          </section>
        );
      })}
      {modo !== 'offline' && !saves.length && <p className="subtitulo">Nenhum jogo salvo ainda.</p>}
    </div>
  );

  return (
    <Fundo>
      <main className="menu">
        <h1 className="titulo">{TITULOS[etapa]}</h1>
        {etapa === 'inicio' && (
          <div className="menu-principal">
            <button className="botao primario grande" onClick={() => ir('jogar')}>
              <Gamepad2 size={24} /> JOGAR
            </button>
            <button className="botao primario grande" onClick={() => ir('salvos')}>
              <FolderOpen size={24} /> JOGO SALVO
            </button>
            <button className="botao primario grande" onClick={() => ir('editar')}>
              <Pencil size={24} /> EDITAR
            </button>
          </div>
        )}
        {etapa === 'jogar' && (
          <div className="menu-principal">
            <button className="botao primario grande" onClick={() => ir('offline')}>
              <Play size={24} /> OFFLINE
            </button>
            <button className="botao primario grande" onClick={() => abrirOnline('criar')}>
              <Wifi size={24} /> CRIAR SALA
            </button>
            <button className="botao primario grande" onClick={() => abrirOnline('entrar')}>
              <LogIn size={24} /> ENTRAR EM SALA
            </button>
          </div>
        )}
        {etapa === 'offline' && listaDeSlots('offline')}
        {etapa === 'salvos' && listaDeSlots('salvos')}
        {etapa === 'editar' && (
          <>
            <p className="subtitulo">Escolha o jogo salvo para editar clubes e jogadores.</p>
            {listaDeSlots('editar')}
          </>
        )}
        {etapa !== 'inicio' && (
          <div className="rodape-acoes">
            <button className="botao perigo" onClick={() => ir(etapa === 'offline' ? 'jogar' : 'inicio')}>
              <ArrowLeft size={20} /> VOLTAR
            </button>
          </div>
        )}
        {etapa === 'inicio' && (
          <p className="menu-dica">
            <Globe size={14} /> Para jogar com amigos: Jogar → Criar sala ou Entrar em sala.
          </p>
        )}
        {erro && <p className="erro">{erro}</p>}
      </main>
    </Fundo>
  );
}
