import { novoJogo, type EstadoJogo } from '@footboss/engine';
import Peer, { type DataConnection, type PeerOptions } from 'peerjs';
import { create } from 'zustand';
import { armazenamentoLocal, SLOT_ONLINE } from '../lib/armazenamento';
import { config } from '../lib/config';
import type { Resposta } from '../lib/comandos';
import { bancoInicial, salaVazia, useJogo, type Op, type Retrato } from '../store/jogo';

/**
 * Modo online, sem servidor de jogo: quem cria a sala hospeda o jogo no próprio
 * navegador (o "anfitrião") e os amigos se conectam direto a ele (WebRTC, via PeerJS).
 *
 * Toda ação que muda o jogo vai ao anfitrião, que a numera e repassa a todos;
 * cada navegador aplica a mesma sequência e chega ao mesmo estado (o motor é
 * determinístico). Quem entra (ou volta) recebe um retrato do jogo inteiro.
 * No fim de cada rodada o anfitrião manda um resumo (hash) para conferir.
 */

const PREFIXO = 'footboss-v1-';
const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export interface JogadorSala {
  token: string;
  nome: string;
  clubeId: string | null;
  tecnico: number | null;
  online: boolean;
  anfitriao: boolean;
}

export interface InfoSala {
  codigo: string;
  fase: 'lobby' | 'jogo';
  /** Jogo salvo (ou já começado): cada um assume um técnico desta lista. */
  tecnicos: { nome: string; clubeId: string }[] | null;
  jogadores: JogadorSala[];
}

type MsgParaAnfitriao =
  | { t: 'ola'; nome: string; token: string }
  | { t: 'clube'; clubeId: string; nome: string }
  | { t: 'assumir'; tecnico: number }
  /** Jogo já começado: entra como técnico novo de um clube sem dono humano. */
  | { t: 'novoTecnico'; clubeId: string; nome: string }
  | { t: 'req'; id: number; op: Op }
  | { t: 'resync' };

type MsgParaConvidado =
  | { t: 'info'; info: InfoSala }
  | { t: 'retrato'; gz: Uint8Array | string }
  | { t: 'op'; seq: number; op: Op; origem: number; req?: { token: string; id: number } }
  | { t: 'hash'; seq: number; h: string }
  | { t: 'erro'; texto: string };

type Status = 'parado' | 'conectando' | 'conectado' | 'caiu';

interface OnlineStore {
  status: Status;
  papel: 'anfitriao' | 'convidado' | null;
  info: InfoSala | null;
  erro: string | null;
  meuToken: string;
  /** Slot onde o anfitrião salva o jogo. */
  slot: number;
  /** Aviso de troca de anfitrião em andamento. */
  migrando: string | null;
}

const token = (() => {
  try {
    const t = sessionStorage.getItem('footboss:token') ?? Math.random().toString(36).slice(2, 12);
    sessionStorage.setItem('footboss:token', t);
    return t;
  } catch {
    return Math.random().toString(36).slice(2, 12);
  }
})();

export const useOnline = create<OnlineStore>(() => ({
  status: 'parado',
  papel: null,
  info: null,
  erro: null,
  meuToken: token,
  slot: 1,
  migrando: null,
}));

const setOnline = (p: Partial<OnlineStore>) => useOnline.setState(p);

/** O navegador consegue jogar online? (WebRTC bloqueado em páginas embutidas.) */
export const temWebRTC = () => typeof RTCPeerConnection !== 'undefined';

/** Servidor de sinalização: o público do PeerJS, ou um próprio com ?peer=host:porta. */
function opcoesPeer(): PeerOptions {
  const ice = {
    iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:global.stun.twilio.com:3478' }],
  };
  let proprio: string | null = null;
  try {
    proprio = new URLSearchParams(location.search).get('peer');
  } catch {
    /* sem location */
  }
  if (!proprio) return { config: ice, debug: 1 };
  const [host, porta] = proprio.split(':');
  return { host, port: Number(porta || 9000), path: '/', secure: location.protocol === 'https:', config: ice, debug: 1 };
}

// ------------------------------------------------------------------ utilidades

/** Resumo do estado para conferir se todos estão iguais. */
export function hashEstado(e: EstadoJogo): string {
  const s = JSON.stringify(e);
  let h1 = 0x811c9dc5;
  let h2 = 0x1b873593;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619);
    h2 = Math.imul(h2 ^ c, 2246822507);
  }
  return `${(h1 >>> 0).toString(16)}${(h2 >>> 0).toString(16)}:${s.length}`;
}

async function comprimir(texto: string): Promise<Uint8Array | string> {
  if (typeof CompressionStream === 'undefined') return texto;
  const fluxo = new Blob([texto]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(fluxo).arrayBuffer());
}

async function descomprimir(dados: Uint8Array | ArrayBuffer | string): Promise<string> {
  if (typeof dados === 'string') return dados;
  const fluxo = new Blob([dados as BlobPart]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(fluxo).text();
}

const gerarCodigo = () => Array.from({ length: 5 }, () => LETRAS[Math.floor(Math.random() * LETRAS.length)]).join('');

// ------------------------------------------------------------------ anfitrião

interface Convidado extends JogadorSala {
  conn: DataConnection | null;
  fila: Promise<void>;
  /** Já recebeu o retrato: passa a receber as operações. */
  sincronizado: boolean;
}

let peer: Peer | null = null;

const anfitriao = {
  codigo: '',
  fase: 'lobby' as 'lobby' | 'jogo',
  jogadores: new Map<string, Convidado>(),
  /** Jogo salvo escolhido para continuar (antes de começar). */
  salvo: null as EstadoJogo | null,
  seq: 0,
  presentes: '',
};

function infoAtual(): InfoSala {
  const a = anfitriao;
  const estado = a.fase === 'jogo' ? useJogo.getState().estado : a.salvo;
  return {
    codigo: a.codigo,
    fase: a.fase,
    tecnicos: estado ? estado.tecnicos.map((t) => ({ nome: t.nome, clubeId: t.clubeId })) : null,
    jogadores: [...a.jogadores.values()].map(({ token, nome, clubeId, tecnico, online, anfitriao }) => ({
      token,
      nome,
      clubeId,
      tecnico,
      online,
      anfitriao,
    })),
  };
}

function enviarA(j: Convidado, msg: MsgParaConvidado | (() => Promise<MsgParaConvidado>)) {
  j.fila = j.fila
    .then(async () => {
      const m = typeof msg === 'function' ? await msg() : msg;
      if (j.conn?.open) await j.conn.send(m);
    })
    .catch((e) => console.warn('envio', e));
}

function divulgarInfo() {
  const info = infoAtual();
  setOnline({ info });
  for (const j of anfitriao.jogadores.values()) if (!j.anfitriao && j.conn) enviarA(j, { t: 'info', info });
}

function enviarRetrato(j: Convidado) {
  if (j.tecnico === null || anfitriao.fase !== 'jogo') return;
  j.sincronizado = true;
  // O texto é montado agora (no número atual); as operações seguintes vão na fila, depois dele.
  const texto = JSON.stringify({ seq: anfitriao.seq, meu: j.tecnico, retrato: useJogo.getState().retrato() });
  enviarA(j, async () => ({ t: 'retrato', gz: await comprimir(texto) }));
}

/** Numera a operação, repassa a todos e aplica aqui. */
function sequenciar(op: Op, origem: number, req?: { token: string; id: number }): Resposta {
  const a = anfitriao;
  a.seq++;
  const msg: MsgParaConvidado = { t: 'op', seq: a.seq, op, origem, req };
  for (const j of a.jogadores.values()) if (!j.anfitriao && j.sincronizado) enviarA(j, msg);
  const r = useJogo.getState().aplicarOnline(op, origem);
  if (op.t !== 'prazo') queueMicrotask(vigiarPrazo);
  if (r.fimDeRodada) {
    const e = useJogo.getState().estado;
    if (e) {
      const h: MsgParaConvidado = { t: 'hash', seq: a.seq, h: hashEstado(e) };
      for (const j of a.jogadores.values()) if (!j.anfitriao && j.sincronizado) enviarA(j, h);
    }
  }
  return { ok: r.ok, texto: r.texto };
}

/** Quem tem técnico na sala (esperados na rodada) e quem está conectado agora. */
function listaPresentes() {
  const com = [...anfitriao.jogadores.values()].filter((j) => j.tecnico !== null);
  const ordem = (l: number[]) => [...new Set(l)].sort((x, y) => x - y);
  return {
    tecnicos: ordem(com.map((j) => j.tecnico!)),
    conectados: ordem(com.filter((j) => j.online).map((j) => j.tecnico!)),
  };
}

function atualizarPresentes() {
  const a = anfitriao;
  if (a.fase !== 'jogo') return;
  const p = listaPresentes();
  const chave = JSON.stringify(p);
  if (chave === a.presentes) return;
  a.presentes = chave;
  sequenciar({ t: 'presentes', ...p }, meuTecnico());
}

const meuTecnico = () => anfitriao.jogadores.get(token)?.tecnico ?? 0;

function tratarNoAnfitriao(conn: DataConnection, msg: MsgParaAnfitriao) {
  const a = anfitriao;
  if (msg.t === 'ola') {
    let j = a.jogadores.get(msg.token);
    if (j) {
      if (j.conn && j.conn !== conn) j.conn.close();
      j.conn = conn;
      j.online = true;
      j.nome = msg.nome.slice(0, 30) || j.nome;
      j.fila = Promise.resolve();
      j.sincronizado = false;
    } else {
      j = {
        token: msg.token,
        nome: msg.nome.slice(0, 30) || 'Técnico',
        clubeId: null,
        tecnico: null,
        online: true,
        anfitriao: false,
        conn,
        fila: Promise.resolve(),
        sincronizado: false,
      };
      a.jogadores.set(msg.token, j);
    }
    (conn as DataConnection & { token?: string }).token = msg.token;
    divulgarInfo();
    if (a.fase === 'jogo' && j.tecnico !== null) {
      enviarRetrato(j);
      atualizarPresentes();
    }
    return;
  }
  const j = a.jogadores.get((conn as DataConnection & { token?: string }).token ?? '');
  if (!j) return;
  if (msg.t === 'clube') {
    if (a.fase !== 'lobby' || a.salvo) return;
    const ocupado = [...a.jogadores.values()].some((o) => o !== j && o.clubeId === msg.clubeId);
    if (ocupado) return enviarA(j, { t: 'erro', texto: 'Outro técnico já escolheu esse clube.' });
    j.clubeId = msg.clubeId;
    if (msg.nome.trim()) j.nome = msg.nome.trim().slice(0, 30);
    divulgarInfo();
  } else if (msg.t === 'assumir') {
    assumirTecnico(j, msg.tecnico);
  } else if (msg.t === 'novoTecnico') {
    novoTecnico(j, msg.clubeId, msg.nome);
  } else if (msg.t === 'req') {
    if (a.fase !== 'jogo' || j.tecnico === null) return;
    sequenciar(msg.op, j.tecnico, { token: j.token, id: msg.id });
  } else if (msg.t === 'resync') {
    enviarRetrato(j);
  }
}

function assumirTecnico(j: Convidado, tecnico: number) {
  const a = anfitriao;
  const estado = a.fase === 'jogo' ? useJogo.getState().estado : a.salvo;
  if (!estado || !estado.tecnicos[tecnico]) return;
  const dono = [...a.jogadores.values()].find((o) => o !== j && o.tecnico === tecnico);
  if (dono?.online) return enviarA(j, { t: 'erro', texto: 'Esse técnico já está com outra pessoa.' });
  if (dono) dono.tecnico = null;
  j.tecnico = tecnico;
  j.clubeId = estado.tecnicos[tecnico]!.clubeId;
  divulgarInfo();
  if (a.fase === 'jogo') {
    if (j.anfitriao) useJogo.setState({ vez: tecnico, online: { meu: tecnico, anfitriao: true } });
    else enviarRetrato(j);
    atualizarPresentes();
  }
}

/** Alguém entra no meio do jogo com um clube que não tem técnico humano. */
function novoTecnico(j: Convidado, clubeId: string, nome: string) {
  const a = anfitriao;
  if (a.fase !== 'jogo' || j.tecnico !== null) return;
  const antes = useJogo.getState().estado?.tecnicos.length ?? 0;
  const r = sequenciar({ t: 'novoTecnico', clubeId, nome: nome.trim().slice(0, 30) || j.nome }, meuTecnico());
  const depois = useJogo.getState().estado?.tecnicos.length ?? 0;
  if (!r.ok || depois === antes) return enviarA(j, { t: 'erro', texto: r.texto || 'Não foi possível entrar com esse clube.' });
  j.tecnico = depois - 1;
  j.clubeId = clubeId;
  j.nome = nome.trim().slice(0, 30) || j.nome;
  divulgarInfo();
  enviarRetrato(j);
  atualizarPresentes();
}

/** Liga os eventos do servidor de salas para quem hospeda. */
function ouvirComoAnfitriao(p: Peer, onAberto: () => void, onIdOcupado: () => boolean) {
  const a = anfitriao;
  p.on('open', () => {
    setOnline({ status: 'conectado' });
    onAberto();
    divulgarInfo();
  });
  p.on('connection', (conn) => {
    conn.on('data', (d) => tratarNoAnfitriao(conn, d as MsgParaAnfitriao));
    conn.on('close', () => {
      const j = [...a.jogadores.values()].find((x) => x.conn === conn);
      if (!j) return;
      j.online = false;
      j.conn = null;
      j.sincronizado = false;
      divulgarInfo();
      atualizarPresentes();
    });
  });
  p.on('error', (e) => {
    if (e.type === 'unavailable-id' && onIdOcupado()) {
      p.destroy();
      return;
    }
    setOnline({ erro: mensagemDeErro(e), status: useOnline.getState().status === 'conectando' ? 'parado' : 'caiu' });
  });
  p.on('disconnected', () => {
    // Perdeu o servidor de sinalização: quem já está conectado continua; tenta voltar.
    if (!p.destroyed) p.reconnect();
  });
}

// ------------------------------------------------------------------ prazo para escalar

let prazoTimer: number | undefined;
let prazoSeq = '';

/** Anfitrião: depois de cada operação, liga (ou desliga) o relógio da escalação. */
function vigiarPrazo() {
  const segundos = config.get().prazoEscalacao;
  const { sala, aoVivo, estado } = useJogo.getState();
  const esperando = !!sala && !aoVivo && !!estado && sala.prontos.length > 0;
  if (!segundos || !esperando) {
    if (prazoTimer !== undefined) {
      window.clearTimeout(prazoTimer);
      prazoTimer = undefined;
      prazoSeq = '';
      if (sala?.prazoAte) sequenciar({ t: 'prazo', ate: null }, meuTecnico());
    }
    return;
  }
  // Um relógio por rodada (ano + data).
  const chave = `${estado!.ano}-${estado!.rodadaAtual}`;
  if (prazoSeq === chave) return;
  prazoSeq = chave;
  window.clearTimeout(prazoTimer);
  const ate = Date.now() + segundos * 1000;
  sequenciar({ t: 'prazo', ate }, meuTecnico());
  prazoTimer = window.setTimeout(() => {
    prazoTimer = undefined;
    const { aoVivo: ao, estado: e } = useJogo.getState();
    if (!ao && e && `${e.ano}-${e.rodadaAtual}` === chave) sequenciar({ t: 'forcar' }, meuTecnico());
  }, segundos * 1000);
}

/** Cria a sala. Com `slotSalvo`, continua aquele jogo; senão, começa um novo e salva em `slot`. */
export function criarSala(nome: string, slot: number, slotSalvo?: number) {
  sair();
  setOnline({ status: 'conectando', papel: 'anfitriao', erro: null, info: null, slot });
  const tentar = async (tentativas: number) => {
    const a = anfitriao;
    a.codigo = gerarCodigo();
    a.fase = 'lobby';
    a.seq = 0;
    a.presentes = '';
    a.salvo = slotSalvo ? await armazenamentoLocal.carregar(slotSalvo) : null;
    a.jogadores = new Map([
      [
        token,
        {
          token,
          nome: nome.trim().slice(0, 30) || 'Anfitrião',
          clubeId: null,
          tecnico: null,
          online: true,
          anfitriao: true,
          conn: null,
          fila: Promise.resolve(),
          sincronizado: true,
        },
      ],
    ]);
    const p = new Peer(PREFIXO + a.codigo, opcoesPeer());
    peer = p;
    ouvirComoAnfitriao(
      p,
      () => undefined,
      () => {
        if (tentativas <= 0) return false;
        void tentar(tentativas - 1);
        return true;
      },
    );
  };
  void tentar(3);
}

/** Anfitrião: escolhe o próprio clube (novo jogo) ou o técnico (jogo salvo). */
export function escolherClube(nome: string, clubeId: string) {
  if (useOnline.getState().papel === 'anfitriao') {
    const j = anfitriao.jogadores.get(token)!;
    const ocupado = [...anfitriao.jogadores.values()].some((o) => o !== j && o.clubeId === clubeId);
    if (ocupado) return setOnline({ erro: 'Outro técnico já escolheu esse clube.' });
    j.clubeId = clubeId;
    j.nome = nome.trim().slice(0, 30) || j.nome;
    divulgarInfo();
  } else enviarAoAnfitriao({ t: 'clube', clubeId, nome });
}

/** Jogo já começado: entra com um clube novo (sem técnico humano). */
export function entrarComClube(nome: string, clubeId: string) {
  enviarAoAnfitriao({ t: 'novoTecnico', clubeId, nome });
}

export function assumir(tecnico: number) {
  if (useOnline.getState().papel === 'anfitriao') assumirTecnico(anfitriao.jogadores.get(token)!, tecnico);
  else enviarAoAnfitriao({ t: 'assumir', tecnico });
}

/** Anfitrião: todos escolheram; começa o jogo. */
export function comecar(): string | null {
  const a = anfitriao;
  let estado: EstadoJogo;
  if (a.salvo) {
    estado = a.salvo;
    if (a.jogadores.get(token)!.tecnico === null) return 'Escolha qual técnico é você.';
  } else {
    const lista = [...a.jogadores.values()].filter((j) => j.online);
    if (lista.some((j) => !j.clubeId)) return 'Todos precisam escolher um clube.';
    try {
      estado = novoJogo(bancoInicial(), {
        tecnicos: lista.map((j) => ({ nome: j.nome, clubeId: j.clubeId! })),
        seed: Date.now(),
      });
    } catch (e) {
      return (e as Error).message;
    }
    lista.forEach((j, i) => (j.tecnico = i));
  }
  a.fase = 'jogo';
  a.salvo = null;
  a.seq = 0;
  const p = listaPresentes();
  a.presentes = JSON.stringify(p);
  const eu = a.jogadores.get(token)!;
  useJogo
    .getState()
    .entrarOnline(
      { meu: eu.tecnico!, anfitriao: true },
      { estado, aoVivo: null, sala: { ...salaVazia(p.tecnicos), conectados: p.conectados } },
      (op) => Promise.resolve(sequenciar(op, meuTecnico())),
      useOnline.getState().slot,
    );
  for (const j of a.jogadores.values()) if (!j.anfitriao && j.online) enviarRetrato(j);
  divulgarInfo();
  return null;
}

// ------------------------------------------------------------------ convidado

let conexao: DataConnection | null = null;
/** Nome usado para entrar (para reconectar sozinho). */
let meuNome = '';
let vigia: number | undefined;
let seqLocal = 0;
let filaConvidado: Promise<void> = Promise.resolve();
let proximoId = 1;
const pendentes = new Map<number, (r: Resposta) => void>();

function enviarAoAnfitriao(msg: MsgParaAnfitriao) {
  if (conexao?.open) void conexao.send(msg);
}

function transmissorConvidado(op: Op): Promise<Resposta> {
  return new Promise((resolve) => {
    if (!conexao?.open) return resolve({ ok: false, texto: 'Sem conexão com o anfitrião.' });
    const id = proximoId++;
    pendentes.set(id, resolve);
    enviarAoAnfitriao({ t: 'req', id, op });
    window.setTimeout(() => {
      if (pendentes.delete(id)) resolve({ ok: false, texto: 'O anfitrião não respondeu.' });
    }, 20_000);
  });
}

async function tratarNoConvidado(msg: MsgParaConvidado) {
  if (msg.t === 'info') return setOnline({ info: msg.info });
  if (msg.t === 'erro') return setOnline({ erro: msg.texto });
  if (msg.t === 'retrato') {
    const dados = JSON.parse(await descomprimir(msg.gz)) as { seq: number; meu: number; retrato: Retrato };
    seqLocal = dados.seq;
    const jogo = useJogo.getState();
    const mesmaTela = jogo.online && jogo.estado;
    jogo.entrarOnline({ meu: dados.meu, anfitriao: false }, dados.retrato, transmissorConvidado, SLOT_ONLINE);
    setOnline({ migrando: null });
    // Numa ressincronização, quem estava no painel continua no painel.
    if (mesmaTela && !dados.retrato.aoVivo) useJogo.setState({ tela: 'painel' });
    return;
  }
  if (!useJogo.getState().online) return;
  if (msg.t === 'op') {
    if (msg.seq <= seqLocal) return;
    if (msg.seq !== seqLocal + 1) {
      enviarAoAnfitriao({ t: 'resync' });
      return;
    }
    seqLocal = msg.seq;
    const r = useJogo.getState().aplicarOnline(msg.op, msg.origem);
    if (msg.req?.token === token) {
      const f = pendentes.get(msg.req.id);
      pendentes.delete(msg.req.id);
      f?.({ ok: r.ok, texto: r.texto });
    }
    return;
  }
  if (msg.t === 'hash' && msg.seq === seqLocal) {
    const e = useJogo.getState().estado;
    if (e && hashEstado(e) !== msg.h) {
      console.warn('Estado diferente do anfitrião: pedindo o jogo de novo.');
      enviarAoAnfitriao({ t: 'resync' });
    }
  }
}

/** Código da sala na geração seguinte (quando outro assume como anfitrião): ABCDE → ABCDE-2 → ABCDE-3… */
const proximoCodigo = (codigo: string) => {
  const [base, g] = codigo.split('-');
  return `${base}-${Number(g ?? 1) + 1}`;
};

/**
 * Entra numa sala pelo código. Se a sala não existe mais, tenta as gerações
 * seguintes (alguém pode ter assumido como anfitrião). `espera` = tentativas
 * no mesmo código (o novo anfitrião ainda está abrindo a sala).
 */
export function entrarSala(nome: string, codigo: string, espera = 0, geracoes = 3) {
  const migrando = useOnline.getState().migrando;
  sair(true);
  meuNome = nome;
  const cod = codigo.trim().toUpperCase();
  setOnline({ status: 'conectando', papel: 'convidado', erro: null, info: null, migrando });
  try {
    sessionStorage.setItem('footboss:sala', JSON.stringify({ nome, codigo: cod }));
  } catch {
    /* sem sessionStorage */
  }
  const p = new Peer(opcoesPeer());
  peer = p;
  p.on('open', () => {
    const c = p.connect(PREFIXO + cod, { reliable: true });
    conexao = c;
    seqLocal = 0;
    filaConvidado = Promise.resolve();
    c.on('open', () => {
      setOnline({ status: 'conectado', erro: null });
      enviarAoAnfitriao({ t: 'ola', nome, token });
      vigiarRetrato();
    });
    c.on('data', (d) => {
      filaConvidado = filaConvidado.then(() => tratarNoConvidado(d as MsgParaConvidado)).catch((e) => console.error(e));
    });
    c.on('close', () => {
      if (conexao !== c) return;
      conexao = null;
      if (migrarAnfitriao(cod)) return;
      setOnline({ status: 'caiu', erro: 'A conexão com o anfitrião caiu.' });
      useJogo.setState({ transmissor: transmissorConvidado });
    });
  });
  p.on('error', (e) => {
    if (e.type === 'peer-unavailable') {
      if (espera > 0) {
        window.setTimeout(() => entrarSala(nome, cod, espera - 1, geracoes), 2500);
        return;
      }
      if (geracoes > 0) {
        entrarSala(nome, proximoCodigo(cod), 0, geracoes - 1);
        return;
      }
    }
    setOnline({
      erro: mensagemDeErro(e),
      migrando: null,
      status: useOnline.getState().status === 'conectado' ? 'caiu' : 'parado',
    });
  });
}

/**
 * Convidado com técnico na sala que não recebeu o jogo (ficou na tela inicial):
 * pede de novo de tempos em tempos.
 */
function vigiarRetrato() {
  window.clearInterval(vigia);
  vigia = window.setInterval(() => {
    const { info, meuToken, papel } = useOnline.getState();
    if (papel !== 'convidado' || !conexao?.open) return window.clearInterval(vigia);
    const eu = info?.jogadores.find((j) => j.token === meuToken);
    const jogo = useJogo.getState();
    if (info?.fase === 'jogo' && eu?.tecnico != null && (!jogo.online || !jogo.estado || jogo.tela === 'online'))
      enviarAoAnfitriao({ t: 'resync' });
  }, 5000);
}

/** Pede o jogo de novo ao anfitrião (botão "Tentar de novo"). */
export function pedirJogo() {
  enviarAoAnfitriao({ t: 'resync' });
}

/**
 * O anfitrião saiu (ou caiu) no meio do jogo: o convidado conectado com o menor
 * técnico vira anfitrião, com o jogo que tem aqui, numa sala nova (código-2,
 * código-3…). Os outros se conectam a ela sozinhos. Devolve false se não dá.
 */
function migrarAnfitriao(codigo: string): boolean {
  const { info } = useOnline.getState();
  const jogo = useJogo.getState();
  if (!info || info.fase !== 'jogo' || !jogo.online || !jogo.estado) return false;
  const candidatos = info.jogadores
    .filter((j) => !j.anfitriao && j.online && j.tecnico !== null)
    .sort((x, y) => x.tecnico! - y.tecnico!);
  const sucessor = candidatos[0];
  if (!sucessor) return false;
  const novo = proximoCodigo(codigo);
  if (sucessor.token === token) {
    setOnline({ migrando: 'O anfitrião saiu: você assumiu a sala. O jogo continua daqui.' });
    virarAnfitriao(novo, info);
  } else {
    setOnline({ migrando: `O anfitrião saiu: ${sucessor.nome} assume a sala. Reconectando…` });
    // Dá tempo ao novo anfitrião de abrir a sala.
    window.setTimeout(() => entrarSala(meuNome || ultimaSala()?.nome || 'Técnico', novo, 6, 0), 2000);
  }
  return true;
}

/** Este navegador passa a hospedar o jogo (depois que o anfitrião saiu). */
function virarAnfitriao(codigo: string, info: InfoSala) {
  const jogo = useJogo.getState();
  const meu = jogo.online!.meu;
  peer?.destroy();
  for (const f of pendentes.values()) f({ ok: false, texto: 'O anfitrião saiu.' });
  pendentes.clear();
  const a = anfitriao;
  a.codigo = codigo;
  a.fase = 'jogo';
  a.salvo = null;
  a.seq = 0;
  a.presentes = '';
  // O antigo anfitrião sai da lista: o técnico dele fica sem dono (e ninguém espera por ele).
  a.jogadores = new Map(
    info.jogadores
      .filter((j) => !j.anfitriao)
      .map((j) => [
        j.token,
        {
          ...j,
          anfitriao: j.token === token,
          online: j.token === token,
          conn: null,
          fila: Promise.resolve(),
          sincronizado: j.token === token,
        } satisfies Convidado,
      ]),
  );
  setOnline({ papel: 'anfitriao', status: 'conectando', slot: SLOT_ONLINE, erro: null });
  try {
    sessionStorage.setItem('footboss:sala', JSON.stringify({ nome: meuNome, codigo }));
  } catch {
    /* sem sessionStorage */
  }
  useJogo.setState({
    online: { meu, anfitriao: true },
    transmissor: (op) => Promise.resolve(sequenciar(op, meuTecnico())),
    slot: SLOT_ONLINE,
  });
  const p = new Peer(PREFIXO + codigo, opcoesPeer());
  peer = p;
  ouvirComoAnfitriao(
    p,
    () => atualizarPresentes(),
    () => false,
  );
}

/** Última sala desta aba (para reconectar depois de recarregar a página). */
export function ultimaSala(): { nome: string; codigo: string } | null {
  try {
    return JSON.parse(sessionStorage.getItem('footboss:sala') ?? 'null');
  } catch {
    return null;
  }
}

/** Sai da sala (e encerra a sala, se for o anfitrião). `interno` = troca de sala, sem limpar o aviso. */
export function sair(interno = false) {
  const c = conexao;
  conexao = null;
  c?.close();
  peer?.destroy();
  peer = null;
  pendentes.clear();
  window.clearInterval(vigia);
  window.clearTimeout(prazoTimer);
  prazoTimer = undefined;
  prazoSeq = '';
  anfitriao.jogadores = new Map();
  anfitriao.fase = 'lobby';
  anfitriao.salvo = null;
  setOnline({ status: 'parado', papel: null, info: null, erro: null, ...(interno ? {} : { migrando: null }) });
}

function mensagemDeErro(e: { type?: string; message?: string }): string {
  switch (e.type) {
    case 'peer-unavailable':
      return 'Sala não encontrada. Confira o código (e se o anfitrião está com a sala aberta).';
    case 'browser-incompatible':
      return 'Este navegador não permite jogar online (WebRTC indisponível).';
    case 'network':
    case 'server-error':
    case 'socket-error':
    case 'socket-closed':
      return 'Sem conexão com o servidor de salas. Verifique a internet e tente de novo. (Pelo link do Claude o online não funciona: use o link do site.)';
    case 'webrtc':
      return 'Não foi possível ligar os navegadores (rede bloqueando WebRTC).';
    default:
      return e.message || 'Erro de conexão.';
  }
}
