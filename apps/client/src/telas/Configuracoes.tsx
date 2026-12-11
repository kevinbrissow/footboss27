import { X } from 'lucide-react';
import { useEffect, useSyncExternalStore } from 'react';
import { config, PRAZOS, VELOCIDADES, type Velocidade } from '../lib/config';

/** Configurações gerais: velocidade das partidas e som dos botões. */
export function Configuracoes({ onFechar }: { onFechar: () => void }) {
  const cfg = useSyncExternalStore(config.ouvir, config.get);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && onFechar();
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [onFechar]);

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="Configurações">
      <div className="modal-caixa configuracoes">
        <header className="pre-jogo-topo">
          <div>
            <h2>Configurações</h2>
          </div>
          <button className="botao icone" title="Fechar" onClick={onFechar}>
            <X size={20} />
          </button>
        </header>

        <fieldset>
          <legend>Velocidade das partidas</legend>
          <p className="dica">Quanto tempo de verdade duram os 90 minutos. Dá para mudar também durante o jogo.</p>
          <div className="opcoes-velocidade">
            {(Object.keys(VELOCIDADES) as Velocidade[]).map((v) => (
              <label key={v} className={cfg.velocidade === v ? 'ativa' : ''}>
                <input
                  type="radio"
                  name="velocidade"
                  checked={cfg.velocidade === v}
                  onChange={() => config.mudar({ velocidade: v })}
                />
                <strong>{VELOCIDADES[v].nome}</strong>
                <small>{VELOCIDADES[v].descricao}</small>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend>Som</legend>
          <label className="opcao-check">
            <input type="checkbox" checked={cfg.somBotoes} onChange={(e) => config.mudar({ somBotoes: e.target.checked })} />
            Som de clique nos botões
          </label>
          <label className="opcao-check">
            <input type="checkbox" checked={cfg.somPartida} onChange={(e) => config.mudar({ somPartida: e.target.checked })} />
            Apito e grito de gol nas partidas
          </label>
        </fieldset>

        <fieldset>
          <legend>Aparência</legend>
          <label className="opcao-check">
            <input type="checkbox" checked={cfg.corDoClube} onChange={(e) => config.mudar({ corDoClube: e.target.checked })} />
            Menus nas cores do meu clube
          </label>
        </fieldset>

        <fieldset>
          <legend>Online: tempo para escalar</legend>
          <p className="dica">
            Vale quando você cria a sala. Quem não confirmar a escalação a tempo joga com o time que estiver montado (ou o
            automático) e a rodada segue.
          </p>
          <select
            className="campo"
            value={cfg.prazoEscalacao}
            onChange={(e) => config.mudar({ prazoEscalacao: Number(e.target.value) })}
          >
            {PRAZOS.map((s) => (
              <option key={s} value={s}>
                {s === 0 ? 'Sem limite' : s < 120 ? `${s} segundos` : `${s / 60} minutos`}
              </option>
            ))}
          </select>
        </fieldset>

        <footer className="acoes">
          <button className="botao primario" onClick={onFechar}>
            PRONTO
          </button>
        </footer>
      </div>
    </div>
  );
}
