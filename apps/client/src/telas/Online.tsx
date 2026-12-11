import { Copy, Crown, LogIn, Plus, Users, Wifi, WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Escudo } from '../components/Escudo';
import { Fundo } from '../components/Fundo';
import { armazenamentoLocal, SLOTS, type ResumoSave } from '../lib/armazenamento';
import {
  assumir,
  comecar,
  criarSala,
  entrarComClube,
  entrarSala,
  escolherClube,
  pedirJogo,
  sair,
  temWebRTC,
  ultimaSala,
  useOnline,
} from '../online/rede';
import { bancoInicial, useJogo } from '../store/jogo';
import { SelecaoDeClube } from './EscolherClube';

const NOME = 'footboss:nome-online';
const lerNome = () => {
  try {
    return localStorage.getItem(NOME) ?? '';
  } catch {
    return '';
  }
};

let opcaoOnline: 'criar' | 'entrar' | null = null;
/** Abre a tela online já na opção escolhida no menu. */
export function abrirOnline(opcao: 'criar' | 'entrar') {
  opcaoOnline = opcao;
  useJogo.getState().irPara('online');
}

/** Jogar online: criar uma sala (e hospedar o jogo) ou entrar com o código de um amigo. */
export function Online() {
  const { status, papel, info } = useOnline();
  if (status === 'parado' || !papel) return <Entrada />;
  return <Saguao key={papel} anfitriao={papel === 'anfitriao'} carregando={status === 'conectando' || !info} />;
}

function Entrada() {
  const irPara = useJogo((s) => s.irPara);
  const erro = useOnline((s) => s.erro);
  const [nome, setNome] = useState(lerNome);
  const [codigo, setCodigo] = useState(() => ultimaSala()?.codigo ?? '');
  const [saves, setSaves] = useState<ResumoSave[] | null>(null);
  // "novo-N" = novo jogo salvo no slot N; "salvo-N" = continua o jogo do slot N.
  const [modo, setModo] = useState('');
  const [opcao] = useState(() => opcaoOnline);
  useEffect(
    () =>
      void armazenamentoLocal.listar().then((lista) => {
        setSaves(lista);
        const livre = SLOTS.find((s) => !lista.some((x) => x.slot === s));
        setModo((m) => m || `novo-${livre ?? SLOTS[SLOTS.length - 1]}`);
      }),
    [],
  );

  const lembrar = () => {
    try {
      localStorage.setItem(NOME, nome.trim());
    } catch {
      /* sem localStorage */
    }
  };
  const semNome = !nome.trim();
  const [tipo, n] = modo.split('-');
  const ocupado = tipo === 'novo' && !!saves?.some((s) => s.slot === Number(n));

  if (!temWebRTC()) {
    return (
      <Fundo variante="fundo">
        <main className="painel-vidro online">
          <h1 className="titulo">JOGAR ONLINE</h1>
          <p className="aviso-bloco">
            Esta página não permite conexão entre navegadores. Abra o FootBoss pelo link do site (GitHub Pages) para jogar online
            com os amigos.
          </p>
          <div className="rodape-acoes">
            <button className="botao perigo" onClick={() => irPara('menu')}>
              RETORNAR
            </button>
          </div>
        </main>
      </Fundo>
    );
  }

  return (
    <Fundo variante="fundo">
      <main className="painel-vidro online">
        <h1 className="titulo">{opcao === 'criar' ? 'CRIAR SALA' : opcao === 'entrar' ? 'ENTRAR EM SALA' : 'JOGAR ONLINE'}</h1>
        <p className="subtitulo">
          Quem cria a sala hospeda o jogo no próprio navegador e passa o código para os amigos. Deixe a aba aberta enquanto jogam.
        </p>
        <label className="campo-rotulo largo">
          Seu nome de técnico
          <input
            className={`campo ${semNome ? 'invalido' : ''}`}
            value={nome}
            maxLength={30}
            placeholder="Obrigatório"
            onChange={(e) => setNome(e.target.value)}
          />
        </label>

        <div className="online-opcoes">
          {opcao !== 'entrar' && (
            <section className="cartao">
              <h2 className="com-icone">
                <Crown size={22} /> Criar sala
              </h2>
              <label className="campo-rotulo">
                Jogo
                <select className="campo" value={modo} onChange={(e) => setModo(e.target.value)}>
                  {SLOTS.map((s) => {
                    const save = saves?.find((x) => x.slot === s);
                    return (
                      <option key={`n${s}`} value={`novo-${s}`}>
                        Novo jogo, salvo no slot {s}
                        {save ? ' (apaga o jogo que está lá)' : ''}
                      </option>
                    );
                  })}
                  {saves?.map((s) => (
                    <option key={`s${s.slot}`} value={`salvo-${s.slot}`}>
                      Continuar slot {s.slot}: {s.clube} · {s.ano}, rodada {s.rodada}
                    </option>
                  ))}
                </select>
              </label>
              {ocupado && <small className="aviso">O jogo salvo nesse slot será substituído.</small>}
              <button
                className="botao primario"
                disabled={semNome || !modo}
                onClick={() => {
                  lembrar();
                  if (tipo === 'salvo') criarSala(nome, Number(n), Number(n));
                  else criarSala(nome, Number(n));
                }}
              >
                <Plus size={20} /> CRIAR SALA
              </button>
            </section>
          )}
          {opcao !== 'criar' && (
            <section className="cartao">
              <h2 className="com-icone">
                <LogIn size={22} /> Entrar numa sala
              </h2>
              <label className="campo-rotulo">
                Código da sala
                <input
                  className="campo codigo-sala"
                  value={codigo}
                  maxLength={5}
                  placeholder="ABCDE"
                  onChange={(e) => setCodigo(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                />
              </label>
              <button
                className="botao primario"
                disabled={semNome || codigo.length !== 5}
                onClick={() => {
                  lembrar();
                  entrarSala(nome, codigo);
                }}
              >
                <LogIn size={20} /> ENTRAR
              </button>
            </section>
          )}
        </div>
        {erro && <p className="erro">{erro}</p>}
        <div className="rodape-acoes">
          <button className="botao perigo" onClick={() => irPara('menu')}>
            RETORNAR
          </button>
        </div>
      </main>
    </Fundo>
  );
}

/** Sala antes do jogo: código, quem está, escolha de clube (ou de técnico, num jogo salvo). */
function Saguao({ anfitriao, carregando }: { anfitriao: boolean; carregando: boolean }) {
  const { info, erro, status, meuToken, migrando } = useOnline();
  const [novoClube, setNovoClube] = useState(false);
  const irPara = useJogo((s) => s.irPara);
  const [escolhendo, setEscolhendo] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const eu = info?.jogadores.find((j) => j.token === meuToken);
  const db = bancoInicial();
  const clubeDe = (id: string | null) => (id ? db.clubes.find((c) => c.id === id) : undefined);
  const sairDaSala = () => {
    sair();
    irPara('menu');
  };

  if (carregando || !info) {
    return (
      <Fundo variante="fundo">
        <main className="painel-vidro online">
          <h1 className="titulo">{anfitriao ? 'CRIANDO A SALA…' : 'ENTRANDO NA SALA…'}</h1>
          {erro ? <p className="erro">{erro}</p> : <p className="subtitulo">Conectando ao servidor de salas.</p>}
          <div className="rodape-acoes">
            <button className="botao perigo" onClick={sairDaSala}>
              {erro ? 'VOLTAR' : 'CANCELAR'}
            </button>
          </div>
        </main>
      </Fundo>
    );
  }

  if (novoClube && info.fase === 'jogo' && info.tecnicos) {
    return (
      <SelecaoDeClube
        jogador={1}
        total={1}
        titulo="ENTRAR COM UM CLUBE"
        rotulo="ENTRAR"
        nomeInicial={eu?.nome ?? ''}
        ocupados={info.tecnicos.map((t) => t.clubeId)}
        nomesUsados={info.tecnicos.map((t) => t.nome.toLowerCase())}
        erro={erro}
        onVoltar={() => setNovoClube(false)}
        onEscolher={(nome, clubeId) => {
          entrarComClube(nome, clubeId);
          setNovoClube(false);
        }}
      />
    );
  }

  if (escolhendo && !info.tecnicos) {
    const outros = info.jogadores.filter((j) => j.token !== meuToken);
    return (
      <SelecaoDeClube
        jogador={1}
        total={1}
        titulo="ESCOLHA SEU CLUBE"
        rotulo="ESCOLHER"
        nomeInicial={eu?.nome ?? ''}
        ocupados={outros.map((j) => j.clubeId).filter((c): c is string => !!c)}
        nomesUsados={outros.map((j) => j.nome.toLowerCase())}
        erro={erro}
        onVoltar={() => setEscolhendo(false)}
        onEscolher={(nome, clubeId) => {
          escolherClube(nome, clubeId);
          setEscolhendo(false);
        }}
      />
    );
  }

  const copiar = () => {
    void navigator.clipboard?.writeText(info.codigo).then(
      () => setCopiado(true),
      () => setCopiado(false),
    );
  };
  const todosComClube = info.jogadores.filter((j) => j.online).every((j) => j.clubeId);

  return (
    <Fundo variante="fundo">
      <main className="painel-vidro online">
        <h1 className="titulo">SALA ONLINE</h1>
        <div className="codigo-grande">
          <small>Código da sala</small>
          <strong>{info.codigo}</strong>
          <button className="botao pequeno" onClick={copiar}>
            <Copy size={16} /> {copiado ? 'Copiado!' : 'Copiar'}
          </button>
        </div>
        <p className="subtitulo">
          {info.fase === 'jogo'
            ? 'O jogo já começou: escolha qual técnico é você para entrar.'
            : info.tecnicos
              ? 'Jogo salvo: cada um assume um dos técnicos. Quem ficar sem dono é esperado só se estiver conectado.'
              : anfitriao
                ? 'Passe o código para os amigos. Quando todos tiverem escolhido o clube, comece o jogo.'
                : 'Escolha o seu clube e espere o anfitrião começar.'}
        </p>

        {info.tecnicos ? (
          <ul className="lista-sala">
            {info.tecnicos.map((t, i) => {
              const dono = info.jogadores.find((j) => j.tecnico === i);
              const c = clubeDe(t.clubeId);
              const meu = dono?.token === meuToken;
              return (
                <li key={i} className={meu ? 'meu' : ''}>
                  {c && <Escudo clube={c} tamanho={36} />}
                  <div>
                    <strong>{t.nome}</strong>
                    <small>{c?.nome ?? t.clubeId}</small>
                  </div>
                  <span className="dono">
                    {dono ? (
                      <>
                        {dono.online ? <Wifi size={16} /> : <WifiOff size={16} />} {meu ? 'Você' : dono.nome}
                      </>
                    ) : (
                      'livre'
                    )}
                  </span>
                  {!meu && !dono?.online && (
                    <button className="botao pequeno" onClick={() => assumir(i)}>
                      Sou eu
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <ul className="lista-sala">
            {info.jogadores.map((j) => {
              const c = clubeDe(j.clubeId);
              const meu = j.token === meuToken;
              return (
                <li key={j.token} className={`${meu ? 'meu' : ''} ${j.online ? '' : 'offline'}`}>
                  {c ? <Escudo clube={c} tamanho={36} /> : <Users size={36} />}
                  <div>
                    <strong>
                      {j.nome} {j.anfitriao && <Crown size={14} />}
                    </strong>
                    <small>{c ? c.nome : 'escolhendo o clube…'}</small>
                  </div>
                  <span className="dono">{j.online ? <Wifi size={16} /> : <WifiOff size={16} />}</span>
                  {meu && (
                    <button className="botao pequeno" onClick={() => setEscolhendo(true)}>
                      {c ? 'Trocar clube' : 'Escolher clube'}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {info.fase === 'jogo' && eu && eu.tecnico === null && (
          <p className="subtitulo">
            Chegou agora?{' '}
            <button className="botao" onClick={() => setNovoClube(true)}>
              <Plus size={18} /> Entrar com outro clube
            </button>
          </p>
        )}
        {info.fase === 'jogo' && eu?.tecnico != null && !anfitriao && (
          <p className="subtitulo">
            Recebendo o jogo do anfitrião…{' '}
            <button className="botao pequeno" onClick={pedirJogo}>
              Tentar de novo
            </button>
          </p>
        )}
        {migrando && <p className="subtitulo">{migrando}</p>}
        {(erro || aviso) && <p className="erro">{aviso ?? erro}</p>}
        {status === 'caiu' && <p className="erro">Conexão perdida.</p>}
        <div className="rodape-acoes">
          <button className="botao perigo" onClick={sairDaSala}>
            SAIR DA SALA
          </button>
          {anfitriao && info.fase === 'lobby' && (
            <button
              className="botao primario"
              disabled={info.tecnicos ? eu?.tecnico === null : !todosComClube}
              onClick={() => setAviso(comecar())}
            >
              COMEÇAR O JOGO
            </button>
          )}
        </div>
      </main>
    </Fundo>
  );
}
