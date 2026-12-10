import {
  ampliarEstadio,
  CAPACIDADE_MAX,
  CUSTO_POR_LUGAR,
  definirPrecoIngresso,
  dispensarJunior,
  duracaoObra,
  NOME_POSICAO,
  ocupacaoEsperada,
  PRECO_MAX,
  PRECO_MIN,
  precoDoIngresso,
  precoPadrao,
  promoverJunior,
  lancarUniformes,
  NOME_CAMISA,
  PADROES,
  podeLancarUniformes,
  uniformesDo,
  uniformesPadrao,
  type PadraoCamisa,
  type Uniforme,
} from '@footboss/engine';
import { Building2, GraduationCap, Shirt, Trophy } from 'lucide-react';
import { GaleriaTrofeus, totalTrofeus } from '../../components/GaleriaTrofeus';
import { useState } from 'react';
import { Camisa } from '../../components/Camisa';
import { EstadioIlustrado } from '../../components/EstadioIlustrado';
import { dinheiro, numero } from '../../lib/formato';
import { useJogo, useTecnico } from '../../store/jogo';

const AMPLIACOES = [2_000, 5_000, 10_000, 20_000];

/** Estádio (ingresso e ampliação) e categorias de base. */
export function AbaClube() {
  return (
    <div className="aba-clube">
      <Estadio />
      <div className="coluna">
        <Camisas />
        <Juniores />
      </div>
    </div>
  );
}

function Estadio() {
  const estado = useJogo((s) => s.estado)!;
  const { executar } = useJogo();
  const { clubeId } = useTecnico();
  const clube = estado.clubes[clubeId]!;
  const [preco, setPreco] = useState(precoDoIngresso(clube));
  const [aviso, setAviso] = useState('');
  const [galeria, setGaleria] = useState(false);
  const simulado = { ...clube, precoIngresso: preco };
  const publico = Math.round(clube.capacidade * ocupacaoEsperada(simulado));
  const ultimoEmCasa = estado.partidas
    .filter((p) => p.mandanteId === clubeId && p.publico !== null)
    .reduce<(typeof estado.partidas)[number] | undefined>((m, p) => (!m || p.rodada > m.rodada ? p : m), undefined);
  const ocupacaoVista = ultimoEmCasa ? Math.min(1, (ultimoEmCasa.publico ?? 0) / clube.capacidade) : ocupacaoEsperada(clube);
  const emCasa = estado.partidas
    .filter((p) => p.mandanteId === clubeId && p.publico !== null)
    .sort((a, b) => b.rodada - a.rodada)
    .slice(0, 5);

  const aplicar = async () => {
    await executar((e, vez) => definirPrecoIngresso(e, vez, preco));
    setAviso(`Ingresso agora custa ${dinheiro(preco)}.`);
  };
  const ampliar = async (lugares: number) => {
    const r = await executar((e, vez) => ampliarEstadio(e, vez, lugares));
    setAviso(r.texto);
  };

  return (
    <div className="cartao estadio-cartao">
      {galeria && <GaleriaTrofeus estado={estado} clubeId={clubeId} onFechar={() => setGaleria(false)} />}
      <h2 className="com-icone">
        <Building2 size={22} /> {clube.estadio}
        <small className="suave">
          {' '}
          · {ultimoEmCasa ? `último jogo em casa: ${numero(ultimoEmCasa.publico ?? 0)} torcedores` : 'ocupação esperada'}
        </small>
        <button className="botao pequeno botao-trofeus" onClick={() => setGaleria(true)}>
          <Trophy size={16} /> Sala de troféus ({totalTrofeus(estado, clubeId)})
        </button>
      </h2>
      <div className="estadio-corpo">
        <div className="estadio-desenho">
          <EstadioIlustrado clube={clube} ocupacao={ocupacaoVista} />
        </div>
        <div className="estadio-controles">
          <div className="resumo-numeros">
            <div className="numero-resumo">
              <small>Capacidade</small>
              <strong>{numero(clube.capacidade)}</strong>
            </div>
            <div className="numero-resumo">
              <small>Público esperado</small>
              <strong>{numero(publico)}</strong>
              <small className="detalhe">{Math.round(ocupacaoEsperada(simulado) * 100)}% de ocupação</small>
            </div>
            <div className="numero-resumo">
              <small>Renda esperada por jogo</small>
              <strong>{dinheiro(publico * preco)}</strong>
            </div>
          </div>

          <h3>Preço do ingresso</h3>
          <div className="linha-preco">
            <input
              type="range"
              min={PRECO_MIN}
              max={PRECO_MAX}
              value={preco}
              onChange={(e) => setPreco(Number(e.target.value))}
              aria-label="Preço do ingresso"
            />
            <strong>{dinheiro(preco)}</strong>
            <button className="botao pequeno" onClick={() => setPreco(precoPadrao(clube.reputacao))}>
              Padrão ({dinheiro(precoPadrao(clube.reputacao))})
            </button>
            <button className="botao primario pequeno" disabled={preco === precoDoIngresso(clube)} onClick={() => void aplicar()}>
              Aplicar
            </button>
          </div>
          <small className="suave">Ingresso barato enche o estádio; caro rende mais por torcedor, mas afasta o público.</small>

          <h3>Ampliação</h3>
          {clube.obra ? (
            <p>
              Obra em andamento: +{numero(clube.obra.lugares)} lugares, falta(m) {clube.obra.restantes} data(s).
            </p>
          ) : (
            <div className="botoes-obra">
              {AMPLIACOES.filter((l) => clube.capacidade + l <= CAPACIDADE_MAX).map((l) => (
                <button key={l} className="botao" disabled={l * CUSTO_POR_LUGAR > clube.caixa} onClick={() => void ampliar(l)}>
                  +{numero(l)} lugares
                  <small>
                    {dinheiro(l * CUSTO_POR_LUGAR)} · {duracaoObra(l)} datas
                  </small>
                </button>
              ))}
            </div>
          )}
          {aviso && <p className="aviso-bloco">{aviso}</p>}

          <h3>Últimos jogos em casa</h3>
          <ul className="lista-simples">
            {emCasa.map((p) => (
              <li key={p.id}>
                <span>{estado.clubes[p.visitanteId]!.nome}</span>
                <span>
                  <strong>{numero(p.publico ?? 0)}</strong> torcedores
                </span>
              </li>
            ))}
            {emCasa.length === 0 && <li className="vazio">Nenhum jogo em casa ainda.</li>}
          </ul>
        </div>
      </div>
    </div>
  );
}

const CORES_RAPIDAS = [
  '#ffffff',
  '#111827',
  '#dc2626',
  '#16a34a',
  '#1d4ed8',
  '#facc15',
  '#f97316',
  '#7c3aed',
  '#0ea5e9',
  '#7f1d1d',
  '#9ca3af',
];

/** Camisas da temporada: no início de cada temporada o técnico cria a 1ª, a 2ª e a 3ª. */
function Camisas() {
  const estado = useJogo((s) => s.estado)!;
  const { executar } = useJogo();
  const { clubeId } = useTecnico();
  const clube = estado.clubes[clubeId]!;
  const pode = podeLancarUniformes(estado, clubeId);
  const [rascunho, setRascunho] = useState<[Uniforme, Uniforme, Uniforme]>(() => structuredClone(uniformesDo(clube)));
  const [aberta, setAberta] = useState(0);
  const [aviso, setAviso] = useState('');
  const mostradas = pode ? rascunho : uniformesDo(clube);
  const u = rascunho[aberta]!;

  const mudar = (parte: Partial<Uniforme>) =>
    setRascunho((r) => r.map((x, i) => (i === aberta ? { ...x, ...parte } : x)) as [Uniforme, Uniforme, Uniforme]);
  const lancar = async () => {
    const r = await executar((e, vez) => lancarUniformes(e, vez, rascunho));
    setAviso(r.texto);
  };

  return (
    <div className="cartao camisas-cartao">
      <h2 className="com-icone">
        <Shirt size={22} /> Camisas de {estado.ano}
      </h2>
      <div className="camisas-vitrine">
        {mostradas.map((x, i) => (
          <button
            key={i}
            className={`camisa-vitrine${pode && aberta === i ? ' ativa' : ''}`}
            disabled={!pode}
            onClick={() => setAberta(i)}
            title={pode ? `Editar a ${NOME_CAMISA[i]}` : NOME_CAMISA[i]}
          >
            <Camisa uniforme={x} numero={10} tamanho={64} />
            <small>{NOME_CAMISA[i]}</small>
          </button>
        ))}
      </div>
      {pode ? (
        <div className="camisa-editor">
          <div className="padroes">
            {(Object.keys(PADROES) as PadraoCamisa[]).map((p) => (
              <button key={p} className={u.padrao === p ? 'ativo' : ''} title={PADROES[p]} onClick={() => mudar({ padrao: p })}>
                <Camisa uniforme={{ ...u, padrao: p }} tamanho={28} />
              </button>
            ))}
          </div>
          {(['cor1', 'cor2'] as const).map((k) => (
            <div key={k} className="linha-cor">
              <small>{k === 'cor1' ? 'Cor principal' : 'Detalhe'}</small>
              <input type="color" value={u[k]} onChange={(e) => mudar({ [k]: e.target.value })} aria-label={k} />
              {[...new Set([...clube.cores.map((c) => c.toLowerCase()), ...CORES_RAPIDAS])].slice(0, 11).map((c) => (
                <button
                  key={c}
                  className={`amostra${u[k].toLowerCase() === c ? ' ativa' : ''}`}
                  style={{ background: c }}
                  title={c}
                  onClick={() => mudar({ [k]: c })}
                />
              ))}
            </div>
          ))}
          <div className="acoes-camisa">
            <button className="botao pequeno" onClick={() => setRascunho(uniformesPadrao(clube))}>
              Padrão do clube
            </button>
            <button className="botao primario pequeno" onClick={() => void lancar()}>
              Lançar camisas de {estado.ano}
            </button>
          </div>
          <small className="suave">Só até a 1ª rodada: depois do lançamento, as camisas valem a temporada inteira.</small>
        </div>
      ) : (
        <p className="suave texto-curto">
          {clube.uniformesAno === estado.ano ? `Camisas de ${estado.ano} lançadas.` : 'A temporada já começou.'} Novas camisas só
          no início da próxima temporada. Escolha qual usar em cada jogo na Tática.
        </p>
      )}
      {aviso && <p className="aviso-bloco">{aviso}</p>}
    </div>
  );
}

function Juniores() {
  const estado = useJogo((s) => s.estado)!;
  const { executar } = useJogo();
  const { clubeId } = useTecnico();
  const base = estado.juniores?.[clubeId] ?? [];
  const [aviso, setAviso] = useState('');
  const [confirmar, setConfirmar] = useState<string | null>(null);

  const promover = async (id: string) => {
    const r = await executar((e, vez) => promoverJunior(e, vez, id));
    setAviso(r.texto);
  };
  const dispensar = async (id: string) => {
    await executar((e, vez) => dispensarJunior(e, vez, id));
    setConfirmar(null);
  };
  const potencial = (p: number) => (p >= 80 ? 'Craque em potencial' : p >= 70 ? 'Alto' : p >= 60 ? 'Bom' : 'Limitado');

  return (
    <div className="cartao">
      <h2 className="com-icone">
        <GraduationCap size={22} /> Juniores
      </h2>
      <p className="suave texto-curto">
        Garotos chegam à base a cada temporada, evoluem treinando e sobem ao profissional aos 21 anos.
      </p>
      <table className="tabela compacta">
        <thead>
          <tr>
            <th>Pos</th>
            <th className="esq">Nome</th>
            <th>Idade</th>
            <th>Força</th>
            <th className="esq">Potencial</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {[...base]
            .sort((a, b) => b.potencial - a.potencial)
            .map((j) => (
              <tr key={j.id}>
                <td>
                  <span className="pos" title={NOME_POSICAO[j.posicao]}>
                    {j.posicao}
                  </span>
                </td>
                <td className="esq">{j.nome}</td>
                <td>{estado.ano - j.nascimento}</td>
                <td>
                  <strong>{j.forca}</strong>
                </td>
                <td className="esq">{potencial(j.potencial)}</td>
                <td className="acoes-linha">
                  <button className="botao pequeno primario" onClick={() => void promover(j.id)}>
                    Promover
                  </button>
                  {confirmar === j.id ? (
                    <button className="botao pequeno perigo" onClick={() => void dispensar(j.id)}>
                      Confirmar
                    </button>
                  ) : (
                    <button className="botao pequeno" onClick={() => setConfirmar(j.id)}>
                      Dispensar
                    </button>
                  )}
                </td>
              </tr>
            ))}
          {base.length === 0 && (
            <tr>
              <td colSpan={6} className="vazio">
                A base está vazia. Novos garotos chegam na próxima temporada.
              </td>
            </tr>
          )}
        </tbody>
      </table>
      {aviso && <p className="aviso-bloco">{aviso}</p>}
    </div>
  );
}
