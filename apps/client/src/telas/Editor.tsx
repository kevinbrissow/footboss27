import {
  editarClube,
  editarJogador,
  elencoDo,
  gerarElencoAleatorio,
  NOME_POSICAO,
  novoJogadorAleatorio,
  removerJogador,
  Rng,
  type Clube,
  type EstadoJogo,
  type Jogador,
  type Posicao,
} from '@footboss/engine';
import { ArrowLeft, Dices, Plus, Save, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Escudo } from '../components/Escudo';
import { useJogo, useTecnico } from '../store/jogo';

const POSICOES = Object.keys(NOME_POSICAO) as Posicao[];
const ORDEM: Record<Posicao, number> = Object.fromEntries(POSICOES.map((p, i) => [p, i])) as Record<Posicao, number>;
const rngNovo = () => new Rng(Math.floor(Math.random() * 2 ** 31));

/** Editor do save: clubes, elencos e jogadores aleatórios. */
export function Editor() {
  const estado = useJogo((s) => s.estado)!;
  const { irPara } = useJogo();
  const meuId = useTecnico().clubeId;
  const [clubeId, setClubeId] = useState(meuId);
  const clube = estado.clubes[clubeId]!;

  return (
    <div className="painel editor">
      <header className="topo">
        <div className="topo-clube">
          <Escudo clube={clube} tamanho={64} />
          <div>
            <h1>Editor</h1>
            <span>As mudanças valem só para este save e são salvas na hora.</span>
          </div>
        </div>
        <div className="topo-botoes">
          <button className="botao" onClick={() => irPara('painel')}>
            <ArrowLeft size={20} /> Voltar ao jogo
          </button>
        </div>
      </header>

      <div className="editor-grade">
        <div className="pilha">
          <div className="cartao">
            <h2>Clube</h2>
            <select className="campo" value={clubeId} onChange={(e) => setClubeId(e.target.value)} aria-label="Clube">
              {estado.campeonatos.map((c) => (
                <optgroup key={c.id} label={c.nome}>
                  {[...c.clubeIds]
                    .sort((a, b) => estado.clubes[a]!.nome.localeCompare(estado.clubes[b]!.nome))
                    .map((id) => (
                      <option key={id} value={id}>
                        {estado.clubes[id]!.nome}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
          </div>
          <FormClube key={clubeId} clube={clube} />
        </div>
        <Elenco key={clubeId} estado={estado} clube={clube} />
      </div>
    </div>
  );
}

function FormClube({ clube }: { clube: Clube }) {
  const { executar } = useJogo();
  const [f, setF] = useState({ ...clube });
  const [ok, setOk] = useState(false);
  const campo = <K extends keyof Clube>(k: K, v: Clube[K]) => {
    setF((x) => ({ ...x, [k]: v }));
    setOk(false);
  };
  const salvar = async () => {
    await executar((e) =>
      editarClube(e, clube.id, {
        nome: f.nome,
        sigla: f.sigla,
        cidade: f.cidade,
        estadio: f.estadio,
        capacidade: Number(f.capacidade),
        reputacao: Number(f.reputacao),
        cores: f.cores,
      }),
    );
    setOk(true);
  };
  return (
    <div className="cartao form-editor">
      <label>
        Nome <input className="campo" value={f.nome} onChange={(e) => campo('nome', e.target.value)} />
      </label>
      <label>
        Sigla <input className="campo" maxLength={3} value={f.sigla} onChange={(e) => campo('sigla', e.target.value)} />
      </label>
      <label>
        Cidade <input className="campo" value={f.cidade} onChange={(e) => campo('cidade', e.target.value)} />
      </label>
      <label>
        Estádio <input className="campo" value={f.estadio} onChange={(e) => campo('estadio', e.target.value)} />
      </label>
      <label>
        Capacidade
        <input
          className="campo"
          type="number"
          min={1000}
          step={500}
          value={f.capacidade}
          onChange={(e) => campo('capacidade', Number(e.target.value))}
        />
      </label>
      <label>
        Reputação (1–100)
        <input
          className="campo"
          type="number"
          min={1}
          max={100}
          value={f.reputacao}
          onChange={(e) => campo('reputacao', Number(e.target.value))}
        />
      </label>
      <label>
        Cores
        <span className="cores">
          <input
            type="color"
            value={f.cores[0]}
            onChange={(e) => campo('cores', [e.target.value, f.cores[1]])}
            aria-label="Cor principal"
          />
          <input
            type="color"
            value={f.cores[1]}
            onChange={(e) => campo('cores', [f.cores[0], e.target.value])}
            aria-label="Cor secundária"
          />
        </span>
      </label>
      <button className="botao primario" onClick={() => void salvar()}>
        <Save size={18} /> Salvar clube
      </button>
      {ok && <p className="aviso-bloco sucesso">Clube atualizado.</p>}
    </div>
  );
}

function Elenco({ estado, clube }: { estado: EstadoJogo; clube: Clube }) {
  const { executar } = useJogo();
  const [posNova, setPosNova] = useState<Posicao | ''>('');
  const [confirmar, setConfirmar] = useState(false);
  const elenco = elencoDo(estado, clube.id).sort((a, b) => ORDEM[a.posicao] - ORDEM[b.posicao] || b.forca - a.forca);

  return (
    <div className="cartao">
      <h2>
        Elenco · {clube.nome} ({elenco.length})
      </h2>
      <div className="acoes editor-acoes">
        <select
          className="campo"
          value={posNova}
          onChange={(e) => setPosNova(e.target.value as Posicao | '')}
          aria-label="Posição do novo jogador"
        >
          <option value="">Posição aleatória</option>
          {POSICOES.map((p) => (
            <option key={p} value={p}>
              {NOME_POSICAO[p]}
            </option>
          ))}
        </select>
        <button
          className="botao"
          onClick={() => void executar((e) => novoJogadorAleatorio(e, clube.id, rngNovo(), posNova || undefined))}
        >
          <Plus size={18} /> Jogador aleatório
        </button>
        {confirmar ? (
          <button
            className="botao perigo"
            onClick={() => {
              void executar((e) => gerarElencoAleatorio(e, clube.id, rngNovo()));
              setConfirmar(false);
            }}
          >
            Confirmar: trocar o elenco todo
          </button>
        ) : (
          <button className="botao" onClick={() => setConfirmar(true)}>
            <Dices size={18} /> Gerar elenco aleatório
          </button>
        )}
      </div>
      <table className="tabela compacta tabela-editor">
        <thead>
          <tr>
            <th>Pos</th>
            <th className="esq">Nome</th>
            <th>Idade</th>
            <th>Força</th>
            <th>Potencial</th>
            <th>Nº</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {elenco.map((j) => (
            <LinhaJogador key={j.id} estado={estado} jogador={j} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function LinhaJogador({ estado, jogador: j }: { estado: EstadoJogo; jogador: Jogador }) {
  const { executar } = useJogo();
  const [f, setF] = useState({
    nome: j.nome,
    posicao: j.posicao,
    idade: estado.ano - j.nascimento,
    forca: j.forca,
    potencial: j.potencial,
    numero: j.numero,
  });
  const mudou =
    f.nome !== j.nome ||
    f.posicao !== j.posicao ||
    f.idade !== estado.ano - j.nascimento ||
    f.forca !== j.forca ||
    f.potencial !== j.potencial ||
    f.numero !== j.numero;
  const salvar = () =>
    void executar((e) =>
      editarJogador(e, j.id, {
        nome: f.nome,
        posicao: f.posicao,
        nascimento: e.ano - Math.min(45, Math.max(15, f.idade)),
        forca: f.forca,
        potencial: Math.max(f.forca, f.potencial),
        numero: Math.min(99, Math.max(1, f.numero)),
      }),
    );
  const num = (k: 'idade' | 'forca' | 'potencial' | 'numero') => (
    <input
      className="campo num"
      type="number"
      value={f[k]}
      onChange={(e) => setF({ ...f, [k]: Number(e.target.value) })}
      onKeyDown={(e) => e.key === 'Enter' && mudou && salvar()}
    />
  );
  return (
    <tr className={mudou ? 'alterada' : ''}>
      <td>
        <select
          className="campo"
          value={f.posicao}
          onChange={(e) => setF({ ...f, posicao: e.target.value as Posicao })}
          aria-label="Posição"
        >
          {POSICOES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </td>
      <td className="esq">
        <input
          className="campo"
          value={f.nome}
          onChange={(e) => setF({ ...f, nome: e.target.value })}
          onKeyDown={(e) => e.key === 'Enter' && mudou && salvar()}
          aria-label="Nome"
        />
      </td>
      <td>{num('idade')}</td>
      <td>{num('forca')}</td>
      <td>{num('potencial')}</td>
      <td>{num('numero')}</td>
      <td className="acoes-linha">
        <button className="botao pequeno primario" disabled={!mudou} title="Salvar" onClick={salvar}>
          <Save size={16} />
        </button>
        <button className="botao pequeno" title="Remover do elenco" onClick={() => void executar((e) => removerJogador(e, j.id))}>
          <Trash2 size={16} />
        </button>
      </td>
    </tr>
  );
}
