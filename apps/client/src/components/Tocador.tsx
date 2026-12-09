import { Music, Pause, Play, Plus, SkipBack, SkipForward, Trash2, Volume2, VolumeX } from 'lucide-react';
import { useRef, useSyncExternalStore } from 'react';
import { adicionarMusicas, anterior, pausar, proxima, removerAtual, tocador, tocar } from '../lib/musica';
import { alternarSom, aoMudarSom, somLigado } from '../lib/sons';

/** Liga/desliga os efeitos sonoros (clique, apito, torcida). */
export function BotaoSom() {
  const ligado = useSyncExternalStore(aoMudarSom, somLigado);
  return (
    <button
      className="botao icone"
      title={ligado ? 'Desligar efeitos sonoros' : 'Ligar efeitos sonoros'}
      aria-pressed={ligado}
      onClick={alternarSom}
    >
      {ligado ? <Volume2 size={20} /> : <VolumeX size={20} />}
    </button>
  );
}

/** Mini tocador com as músicas que o usuário escolheu no próprio aparelho. */
export function Tocador() {
  const { faixas, atual, tocando, persistente } = useSyncExternalStore(tocador.ouvir, tocador.get);
  const entrada = useRef<HTMLInputElement>(null);
  const faixa = faixas[atual];

  return (
    <div className="tocador">
      <Music size={18} className="tocador-icone" />
      {faixa ? (
        <>
          <button className="botao icone pequeno" title="Anterior" onClick={anterior}>
            <SkipBack size={16} />
          </button>
          <button className="botao icone pequeno" title={tocando ? 'Pausar' : 'Tocar'} onClick={() => (tocando ? pausar() : tocar())}>
            {tocando ? <Pause size={16} /> : <Play size={16} />}
          </button>
          <button className="botao icone pequeno" title="Próxima" onClick={proxima}>
            <SkipForward size={16} />
          </button>
          <span className="tocador-nome" title={faixa.nome}>
            {faixa.nome}
            <small>
              {atual + 1}/{faixas.length}
            </small>
          </span>
          <button className="botao icone pequeno" title="Tirar esta música da lista" onClick={() => void removerAtual()}>
            <Trash2 size={16} />
          </button>
        </>
      ) : (
        <span className="tocador-nome vazio">Coloque suas músicas para tocar no jogo</span>
      )}
      <button
        className="botao icone pequeno"
        title={`Adicionar músicas do seu aparelho${persistente ? ' (ficam salvas só neste navegador)' : ''}`}
        onClick={() => entrada.current?.click()}
      >
        <Plus size={16} />
      </button>
      <input
        ref={entrada}
        type="file"
        accept="audio/*"
        multiple
        hidden
        onChange={(e) => {
          if (e.target.files) void adicionarMusicas(e.target.files);
          e.target.value = '';
        }}
      />
    </div>
  );
}
