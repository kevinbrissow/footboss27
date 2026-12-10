import { forcaMediaPorReputacao } from '@footboss/engine';
import { ChevronLeft, ChevronRight, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Escudo } from '../components/Escudo';
import { Fundo } from '../components/Fundo';
import { dinheiro, numero } from '../lib/formato';
import { bancoInicial, useJogo } from '../store/jogo';

const MAX_JOGADORES = 8;

/** Novo jogo: quantos técnicos vão jogar e, para cada um, nome e clube. */
export function EscolherClube() {
  const { iniciar, irPara, erro } = useJogo();
  const [quantos, setQuantos] = useState<number | null>(null);
  const [escolhidos, setEscolhidos] = useState<{ nome: string; clubeId: string }[]>([]);

  if (quantos === null) {
    return (
      <Fundo variante="fundo">
        <main className="painel-vidro escolher quantos">
          <h1 className="titulo">QUANTOS TÉCNICOS VÃO JOGAR?</h1>
          <p className="subtitulo">Cada técnico escolhe o seu clube. Na hora da rodada, cada um escala o time na sua vez.</p>
          <div className="opcoes-quantos">
            {Array.from({ length: MAX_JOGADORES }, (_, i) => i + 1).map((n) => (
              <button key={n} className="botao" onClick={() => setQuantos(n)}>
                <Users size={22} />
                <strong>{n}</strong>
                <small>{n === 1 ? 'técnico' : 'técnicos'}</small>
              </button>
            ))}
          </div>
          <div className="rodape-acoes">
            <button type="button" className="botao perigo" onClick={() => irPara('menu')}>
              RETORNAR
            </button>
          </div>
        </main>
      </Fundo>
    );
  }

  const atual = escolhidos.length;
  return (
    <SelecaoDeClube
      key={atual}
      jogador={atual + 1}
      total={quantos}
      ocupados={escolhidos.map((e) => e.clubeId)}
      nomesUsados={escolhidos.map((e) => e.nome.toLowerCase())}
      erro={erro}
      onVoltar={() => (atual === 0 ? setQuantos(null) : setEscolhidos((l) => l.slice(0, -1)))}
      onEscolher={(nome, clubeId) => {
        const lista = [...escolhidos, { nome, clubeId }];
        if (lista.length === quantos) void iniciar(lista);
        else setEscolhidos(lista);
      }}
    />
  );
}

export function SelecaoDeClube({
  jogador,
  total,
  ocupados,
  nomesUsados,
  erro,
  onVoltar,
  onEscolher,
  titulo,
  nomeInicial = '',
  rotulo,
}: {
  titulo?: string;
  nomeInicial?: string;
  rotulo?: string;
  jogador: number;
  total: number;
  ocupados: string[];
  nomesUsados: string[];
  erro: string | null;
  onVoltar: () => void;
  onEscolher: (nome: string, clubeId: string) => void;
}) {
  const db = bancoInicial();
  const [divisao, setDivisao] = useState(db.campeonatos[0]!.id);
  const [indice, setIndice] = useState(0);
  const [tecnico, setTecnico] = useState(nomeInicial);
  const [tentou, setTentou] = useState(false);

  const clubes = useMemo(() => {
    const ids = db.campeonatos.find((c) => c.id === divisao)!.clubeIds;
    return db.clubes.filter((c) => ids.includes(c.id)).sort((a, b) => a.nome.localeCompare(b.nome));
  }, [db, divisao]);
  const clube = clubes[indice % clubes.length]!;
  const mover = (d: number) => setIndice((i) => (i + d + clubes.length) % clubes.length);

  const nome = tecnico.trim();
  const ocupado = ocupados.includes(clube.id);
  const problema = !nome
    ? 'Digite o nome do técnico para começar.'
    : nomesUsados.includes(nome.toLowerCase())
      ? 'Outro técnico já usa esse nome.'
      : ocupado
        ? 'Esse clube já foi escolhido por outro técnico.'
        : null;

  return (
    <Fundo variante="fundo">
      <main className="painel-vidro escolher">
        <h1 className="titulo">
          {titulo ?? (total > 1 ? `TÉCNICO ${jogador} DE ${total}: ESCOLHA SEU CLUBE` : 'ESCOLHA SEU CLUBE PARA TREINAR')}
        </h1>

        <nav className="abas">
          {db.campeonatos.map((c) => (
            <button
              key={c.id}
              className={c.id === divisao ? 'ativa' : ''}
              onClick={() => {
                setDivisao(c.id);
                setIndice(0);
              }}
            >
              {c.nome.replace('Brasileirão ', '')}
            </button>
          ))}
        </nav>

        <div className="carrossel">
          <button className="seta" onClick={() => mover(-1)} aria-label="Anterior">
            <ChevronLeft size={96} />
          </button>
          <div className="carrossel-centro">
            <Escudo clube={clube} tamanho={220} />
            <h2>{clube.nome}</h2>
            <dl className="ficha">
              <dt>Cidade</dt>
              <dd>{clube.cidade}</dd>
              <dt>Estádio</dt>
              <dd>
                {clube.estadio} ({numero(clube.capacidade)})
              </dd>
              <dt>Força do elenco</dt>
              <dd>{Math.round(forcaMediaPorReputacao(clube.reputacao))}</dd>
              <dt>Caixa</dt>
              <dd>{dinheiro(clube.caixa)}</dd>
            </dl>
          </div>
          <button className="seta" onClick={() => mover(1)} aria-label="Próximo">
            <ChevronRight size={96} />
          </button>
        </div>

        {/* Duas linhas: metade dos clubes em cima, metade embaixo. */}
        <div className="miniaturas" style={{ gridTemplateColumns: `repeat(${Math.ceil(clubes.length / 2)}, auto)` }}>
          {clubes.map((c, i) => (
            <button
              key={c.id}
              className={`${c.id === clube.id ? 'ativa' : ''} ${ocupados.includes(c.id) ? 'ocupado' : ''}`}
              onClick={() => setIndice(i)}
              title={ocupados.includes(c.id) ? `${c.nome} (já escolhido)` : c.nome}
            >
              <Escudo clube={c} tamanho={36} />
            </button>
          ))}
        </div>

        <form
          className="rodape-acoes"
          onSubmit={(e) => {
            e.preventDefault();
            setTentou(true);
            if (!problema) onEscolher(nome, clube.id);
          }}
        >
          <button type="button" className="botao perigo" onClick={onVoltar}>
            RETORNAR
          </button>
          <input
            className={`campo ${tentou && !nome ? 'invalido' : ''}`}
            placeholder="Nome do técnico (obrigatório)"
            value={tecnico}
            maxLength={30}
            autoFocus
            required
            onChange={(e) => setTecnico(e.target.value)}
          />
          <button type="submit" className="botao primario" disabled={!!problema}>
            {rotulo ?? (jogador < total ? 'PRÓXIMO TÉCNICO' : 'SELECIONAR')}
          </button>
        </form>
        {(tentou || (nome && problema)) && problema && <p className="aviso centro">{problema}</p>}
        {erro && <p className="erro">{erro}</p>}
      </main>
    </Fundo>
  );
}
