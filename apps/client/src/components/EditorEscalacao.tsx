import {
  CARACTERISTICAS,
  NOME_POSICAO,
  disponivel,
  ESTILOS,
  FOCOS,
  GRAMADOS,
  MARCACOES,
  VAGAS_LIVRES,
  escalarAutomatico,
  FORMACOES,
  MAX_RESERVAS,
  montarBanco,
  NOME_CAMISA,
  fatorPosicao,
  forcaDoTime,
  completarEscalacao,
  POSICOES_ALTERNATIVAS,
  posicoesDa,
  quemExerce,
  type Posicao,
  nivelEnergia,
  rendimento,
  type Escalacao,
  type EstadoJogo,
  type Estilo,
  type FocoAtaque,
  type Gramado,
  type Marcacao,
  type Formacao,
  type Jogador,
} from '@footboss/engine';
import { Save, Trash2, Wand2 } from 'lucide-react';
import { Camisa } from './Camisa';
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { createPortal } from 'react-dom';

/** Posição (x, y em %) de cada vaga no campinho, na mesma ordem de FORMACOES. Ataque para cima. */
const COORDENADAS: Record<Formacao, [number, number][]> = {
  '4-4-2': [
    [50, 91],
    [85, 71],
    [62, 76],
    [38, 76],
    [15, 71],
    [50, 60],
    [76, 47],
    [24, 47],
    [50, 37],
    [63, 17],
    [37, 17],
  ],
  '4-3-3': [
    [50, 91],
    [85, 71],
    [62, 76],
    [38, 76],
    [15, 71],
    [50, 58],
    [69, 44],
    [31, 42],
    [17, 21],
    [83, 21],
    [50, 14],
  ],
  '3-5-2': [
    [50, 91],
    [73, 76],
    [50, 78],
    [27, 76],
    [88, 50],
    [12, 50],
    [50, 60],
    [68, 43],
    [32, 40],
    [63, 17],
    [37, 17],
  ],
  '4-2-3-1': [
    [50, 91],
    [85, 71],
    [62, 76],
    [38, 76],
    [15, 71],
    [63, 58],
    [37, 58],
    [17, 34],
    [50, 36],
    [83, 34],
    [50, 14],
  ],
  '5-3-2': [
    [50, 91],
    [90, 62],
    [71, 76],
    [50, 78],
    [29, 76],
    [10, 62],
    [50, 55],
    [71, 43],
    [29, 41],
    [63, 17],
    [37, 17],
  ],
};

/** Altura (y %) de cada função no campinho, para quando a vaga muda de posição. */
const ALTURA: Record<Posicao, number> = { GOL: 91, ZAG: 76, LD: 71, LE: 71, VOL: 60, MC: 50, MEI: 37, PE: 21, PD: 21, ATA: 15 };

function coordenadaDa(base: Posicao, atual: Posicao, padrao: [number, number]): [number, number] {
  if (base === atual) return padrao;
  const x =
    atual === 'LD' || atual === 'PD'
      ? Math.max(padrao[0], 80)
      : atual === 'LE' || atual === 'PE'
        ? Math.min(padrao[0], 20)
        : padrao[0];
  return [x, ALTURA[atual]];
}

type Funcao = 'capitao' | 'falta' | 'escanteio';
/** Funções escolhidas no botão direito da camisa. Pênalti não: o técnico escolhe na hora, durante o jogo. */
const FUNCOES: { f: Funcao; campo: 'capitao' | 'cobradorFalta' | 'cobradorEscanteio'; nome: string; sigla: string }[] = [
  { f: 'falta', campo: 'cobradorFalta', nome: 'Batedor de faltas', sigla: 'F' },
  { f: 'capitao', campo: 'capitao', nome: 'Capitão', sigla: 'C' },
  { f: 'escanteio', campo: 'cobradorEscanteio', nome: 'Batedor de escanteios', sigla: 'E' },
];

interface TaticaSalva {
  nome: string;
  esc: Escalacao;
}
const chaveTaticas = (clubeId: string) => `footboss:taticas:${clubeId}`;
function lerTaticas(clubeId: string): TaticaSalva[] {
  try {
    return JSON.parse(localStorage.getItem(chaveTaticas(clubeId)) ?? '[]') as TaticaSalva[];
  } catch {
    return [];
  }
}
const gravarTaticas = (clubeId: string, lista: TaticaSalva[]) =>
  localStorage.setItem(chaveTaticas(clubeId), JSON.stringify(lista));

const ORDEM_POSICAO = ['GOL', 'LD', 'ZAG', 'LE', 'VOL', 'MC', 'MEI', 'PE', 'PD', 'ATA'];

type Origem =
  | { tipo: 'vaga'; i: number }
  | { tipo: 'reserva'; id: string }
  | { tipo: 'zona'; zona: 'banco' | 'fora' }
  /** Vaga livre do campinho (posicionamento livre). */
  | { tipo: 'livre'; id: string };

/** Vaga livre mais próxima de cada titular (mesma posição primeiro), sem repetir. */
function vagasDe(coords: [number, number][], posicoes: readonly Posicao[]): string[] {
  const usadas = new Set<string>(['G']);
  const ids = Object.keys(VAGAS_LIVRES);
  return coords.map(([x, y], i) => {
    if (i === 0) return 'G';
    const dist = (id: string) => Math.hypot(VAGAS_LIVRES[id]!.x - x, VAGAS_LIVRES[id]!.y - y);
    const livres = ids.filter((id) => !usadas.has(id));
    const mesmas = livres.filter((id) => VAGAS_LIVRES[id]!.pos === posicoes[i]);
    const id = (mesmas.length ? mesmas : livres).reduce((a, b) => (dist(b) < dist(a) ? b : a));
    usadas.add(id);
    return id;
  });
}
interface Arrasto {
  origem: Origem;
  x0: number;
  y0: number;
  ativo: boolean;
  x: number;
  y: number;
}

const classeEncaixe = (j: Jogador, pos: Parameters<typeof fatorPosicao>[1]) => {
  const f = fatorPosicao(j, pos);
  // Posição secundária também conta como encaixe.
  return f >= 0.95 ? 'encaixe-ok' : f >= 0.85 ? 'encaixe-medio' : 'encaixe-ruim';
};

/**
 * Escalação no campinho: arraste um jogador para uma vaga (ou de uma vaga para
 * outra) para trocar. No celular, toque em um e depois no outro.
 */
/** Regras extras quando a escalação é mexida com a bola rolando. */
export interface ModoPartida {
  /** Quem pode entrar (aptos que ainda não jogaram nem saíram). */
  reservas: Jogador[];
  /** 11 menos os expulsos. */
  maxEmCampo: number;
  /** Quem estava em campo ao abrir as alterações. */
  emCampoAntes: Set<string>;
  substituicoesRestantes: number;
  /** Muda o esquema só reposicionando quem está em campo. */
  reorganizar: (formacao: Formacao) => Escalacao;
  /** Energia de cada jogador neste momento do jogo. */
  energia: Record<string, number>;
  /** Machucados ainda em campo, esperando substituição (aparecem com ✚). */
  lesionados: string[];
  /** Ícones do que cada um fez no jogo (⚽ 🟨 🟥 ✚). */
  marcas: Record<string, string>;
}

/** Barrinha de energia (verde → amarelo → vermelho). */
export function BarraEnergia({ valor, comNumero = false }: { valor: number; comNumero?: boolean }) {
  const v = Math.max(0, Math.min(100, Math.round(valor)));
  return (
    <span className={`barra-energia energia-${nivelEnergia(v)}`} title={`Energia ${v}%`}>
      <span className="trilho">
        <i style={{ width: `${v}%` }} />
      </span>
      {comNumero && <small>{v}%</small>}
    </span>
  );
}

export function EditorEscalacao({
  estado,
  clubeId,
  esc,
  onChange,
  partida,
  gramado,
}: {
  estado: EstadoJogo;
  clubeId: string;
  esc: Escalacao;
  onChange: (esc: Escalacao) => void;
  partida?: ModoPartida;
  /** Gramado do jogo, quando já se sabe. */
  gramado?: Gramado;
}) {
  const elenco = Object.values(estado.jogadores)
    .filter((j) => j.clubeId === clubeId)
    .sort((a, b) => ORDEM_POSICAO.indexOf(a.posicao) - ORDEM_POSICAO.indexOf(b.posicao) || b.forca - a.forca);
  const base = FORMACOES[esc.formacao];
  const posicoes = posicoesDa(esc);
  const livre = !!esc.vagas && esc.vagas.length === 11;
  const coords: [number, number][] = livre
    ? esc.vagas!.map((v) => [VAGAS_LIVRES[v]?.x ?? 50, VAGAS_LIVRES[v]?.y ?? 50])
    : base.map((b, i) => coordenadaDa(b, posicoes[i]!, COORDENADAS[esc.formacao][i]!));
  const vagasAtuais = livre ? esc.vagas! : vagasDe(coords, posicoes);
  const ocupadas = new Set(vagasAtuais);
  const titulares = new Set(esc.titulares);
  // Banco: só quem está nele vai para o jogo; o resto do elenco fica fora da partida.
  const banco = partida
    ? partida.reservas.map((j) => j.id)
    : (esc.reservas ?? montarBanco(elenco, esc.titulares)).filter((id) => !titulares.has(id));
  const noBanco = new Set(banco);
  const reservas = partida
    ? partida.reservas.filter((j) => !titulares.has(j.id))
    : banco.map((id) => estado.jogadores[id]).filter((j): j is Jogador => !!j);
  const foraDoJogo = partida ? [] : elenco.filter((j) => !titulares.has(j.id) && !noBanco.has(j.id));
  const emCampo = esc.titulares.filter(Boolean).length;
  const entraram = partida ? esc.titulares.filter((id) => id && !partida.emCampoAntes.has(id)).length : 0;
  const forca = forcaDoTime(esc, estado.jogadores, partida?.energia);
  const energiaDe = (j: Jogador) => partida?.energia[j.id] ?? j.energia ?? 100;
  const estilo = esc.estilo ?? 'equilibrado';

  const [selecionado, setSelecionado] = useState<Origem | null>(null);
  const [arrasto, setArrasto] = useState<Arrasto | null>(null);
  const [alvo, setAlvo] = useState<Origem | null>(null);
  const arrastoRef = useRef<Arrasto | null>(null);
  const [foco, setFoco] = useState<string | null>(null);
  const [menuFuncao, setMenuFuncao] = useState<{ x: number; y: number; id: string } | null>(null);
  useEffect(() => {
    if (!menuFuncao) return;
    const fechar = () => setMenuFuncao(null);
    window.addEventListener('pointerdown', fechar);
    window.addEventListener('keydown', fechar);
    return () => {
      window.removeEventListener('pointerdown', fechar);
      window.removeEventListener('keydown', fechar);
    };
  }, [menuFuncao]);
  const clube = estado.clubes[clubeId]!;
  const [taticas, setTaticas] = useState<TaticaSalva[]>(() => lerTaticas(clubeId));
  const [nomeTatica, setNomeTatica] = useState('');

  /** Muda a função de uma vaga (entre as opções permitidas para ela). */
  const moverVaga = (i: number, pos: Posicao) => {
    const nova = [...posicoes];
    nova[i] = pos;
    const igual = nova.every((p, k) => p === base[k]);
    onChange({ ...esc, posicoes: igual ? undefined : nova });
    setSelecionado(null);
  };
  const vagaSelecionada = selecionado?.tipo === 'vaga' ? selecionado.i : null;

  const salvarTatica = () => {
    const nome = nomeTatica.trim() || `Tática ${taticas.length + 1}`;
    const lista = [...taticas.filter((t) => t.nome !== nome), { nome, esc: { ...esc, reservas: banco } }];
    gravarTaticas(clubeId, lista);
    setTaticas(lista);
    setNomeTatica('');
  };
  const carregarTatica = (t: TaticaSalva) => {
    // Quem saiu do clube ou está fora (lesão, suspensão) é trocado pelo melhor disponível.
    const doElenco = new Set(elenco.filter(disponivel).map((j) => j.id));
    const completa = completarEscalacao(
      { ...t.esc, titulares: t.esc.titulares.map((id) => (doElenco.has(id) ? id : '')) },
      elenco,
    );
    const usados = new Set(completa.titulares);
    const reservas = (t.esc.reservas ?? []).filter((id) => doElenco.has(id) && !usados.has(id)).slice(0, MAX_RESERVAS);
    onChange({ ...completa, reservas: reservas.length ? reservas : undefined });
  };
  const apagarTatica = (nome: string) => {
    const lista = taticas.filter((t) => t.nome !== nome);
    gravarTaticas(clubeId, lista);
    setTaticas(lista);
  };
  const emCampoIds = esc.titulares.filter(Boolean);

  const trocar = (a: Origem, b: Origem) => {
    // Para uma vaga livre do campinho: o titular muda de lugar (e de posição).
    const livreAlvo = a.tipo === 'livre' ? a : b.tipo === 'livre' ? b : null;
    if (livreAlvo) {
      const outro = livreAlvo === a ? b : a;
      if (outro.tipo !== 'vaga' || outro.i === 0 || ocupadas.has(livreAlvo.id)) return;
      const vagas = [...vagasAtuais];
      vagas[outro.i] = livreAlvo.id;
      const { posicoes: _p, ...resto } = esc;
      return onChange({ ...resto, vagas });
    }
    const nova = [...esc.titulares];
    let bancoNovo = [...banco];
    const salvar = () => onChange(partida ? { ...esc, titulares: nova } : { ...esc, titulares: nova, reservas: bancoNovo });
    // Soltar numa área da lista: entra no banco (se couber) ou sai dele.
    const zona = a.tipo === 'zona' ? a : b.tipo === 'zona' ? b : null;
    if (zona) {
      if (partida) return;
      const outro = (zona === a ? b : a) as Exclude<Origem, { tipo: 'zona' }>;
      // O time precisa de 11: para tirar um titular, troque-o por alguém da lista.
      if (outro.tipo === 'vaga') return;
      const id = outro.id;
      if (zona.zona === 'banco') {
        if (noBanco.has(id) || bancoNovo.length >= MAX_RESERVAS) return;
        bancoNovo.push(id);
      } else bancoNovo = bancoNovo.filter((x) => x !== id);
      return salvar();
    }
    if (a.tipo === 'vaga' && b.tipo === 'vaga') {
      if (a.i === b.i) return;
      [nova[a.i], nova[b.i]] = [nova[b.i]!, nova[a.i]!];
    } else if (a.tipo === 'reserva' && b.tipo === 'reserva') {
      // Troca entre banco e fora do jogo.
      if (partida || noBanco.has(a.id) === noBanco.has(b.id)) return;
      const [sai, entra] = noBanco.has(a.id) ? [a.id, b.id] : [b.id, a.id];
      bancoNovo = bancoNovo.map((x) => (x === sai ? entra : x));
    } else {
      const vaga = a.tipo === 'vaga' ? a.i : (b as { i: number }).i;
      const entra = a.tipo === 'reserva' ? a.id : (b as { id: string }).id;
      // Com expulsos, não dá para pôr alguém numa vaga vazia além do limite.
      if (partida && !nova[vaga] && emCampo >= partida.maxEmCampo) return;
      const sai = nova[vaga];
      nova[vaga] = entra;
      // Quem sai do time ocupa o lugar de quem entrou, no banco.
      if (noBanco.has(entra))
        bancoNovo = sai ? bancoNovo.map((x) => (x === entra ? sai : x)) : bancoNovo.filter((x) => x !== entra);
    }
    salvar();
  };

  /** Botão +/− da lista: põe no banco ou tira dele. */
  const alternarBanco = (id: string) =>
    trocar({ tipo: 'reserva', id }, { tipo: 'zona', zona: noBanco.has(id) ? 'fora' : 'banco' });

  const iguais = (a: Origem | null, b: Origem | null) =>
    !!a &&
    !!b &&
    a.tipo === b.tipo &&
    (a.tipo === 'vaga'
      ? a.i === (b as typeof a).i
      : a.tipo === 'reserva' || a.tipo === 'livre'
        ? a.id === (b as typeof a).id
        : a.zona === (b as typeof a).zona);

  /** Clique (sem arrastar): seleciona e, no segundo clique, troca. */
  const clicar = (o: Origem) => {
    if (!selecionado) return setSelecionado(o);
    if (iguais(selecionado, o)) return setSelecionado(null);
    if (o.tipo === 'zona') return;
    if (o.tipo === 'livre' && selecionado.tipo !== 'vaga') return;
    if (selecionado.tipo === 'reserva' && o.tipo === 'reserva' && (partida || noBanco.has(selecionado.id) === noBanco.has(o.id)))
      return setSelecionado(o);
    trocar(selecionado, o);
    setSelecionado(null);
  };

  const alvoEm = (x: number, y: number): Origem | null => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-vaga],[data-reserva],[data-zona],[data-livre]');
    if (!el) return null;
    if (el.dataset.livre !== undefined) return { tipo: 'livre', id: el.dataset.livre };
    if (el.dataset.vaga !== undefined) return { tipo: 'vaga', i: Number(el.dataset.vaga) };
    if (el.dataset.reserva !== undefined) return { tipo: 'reserva', id: el.dataset.reserva };
    return { tipo: 'zona', zona: el.dataset.zona as 'banco' | 'fora' };
  };

  const iniciar = (o: Origem) => (ev: ReactPointerEvent) => {
    if (ev.button !== 0) return;
    if (ev.pointerType === 'mouse') ev.preventDefault(); // evita selecionar texto ao arrastar
    const a: Arrasto = { origem: o, x0: ev.clientX, y0: ev.clientY, ativo: false, x: ev.clientX, y: ev.clientY };
    arrastoRef.current = a;

    const mover = (e: PointerEvent) => {
      const atual = arrastoRef.current;
      if (!atual) return;
      if (!atual.ativo && Math.hypot(e.clientX - atual.x0, e.clientY - atual.y0) < 6) return;
      if (!atual.ativo && e.pointerType === 'touch' && atual.origem.tipo === 'reserva') return; // deixa a lista rolar
      const novo = { ...atual, ativo: true, x: e.clientX, y: e.clientY };
      arrastoRef.current = novo;
      setArrasto(novo);
      setAlvo(alvoEm(e.clientX, e.clientY));
      document.body.classList.add('arrastando');
    };
    const soltar = (e: PointerEvent) => {
      window.removeEventListener('pointermove', mover);
      window.removeEventListener('pointerup', soltar);
      window.removeEventListener('pointercancel', soltar);
      document.body.classList.remove('arrastando');
      const atual = arrastoRef.current;
      arrastoRef.current = null;
      setArrasto(null);
      setAlvo(null);
      if (!atual) return;
      if (!atual.ativo) {
        if (e.type === 'pointerup') clicar(atual.origem);
        return;
      }
      const destino = alvoEm(e.clientX, e.clientY);
      if (destino) trocar(atual.origem, destino);
      setSelecionado(null);
    };
    window.addEventListener('pointermove', mover);
    window.addEventListener('pointerup', soltar);
    window.addEventListener('pointercancel', soltar);
  };

  const jogadorDe = (o: Origem) =>
    estado.jogadores[o.tipo === 'vaga' ? (esc.titulares[o.i] ?? '') : o.tipo === 'reserva' ? o.id : ''];
  const fantasma = arrasto?.ativo ? jogadorDe(arrasto.origem) : undefined;
  const marcado = (o: Origem) =>
    `${iguais(selecionado, o) ? ' selecionado' : ''}${iguais(alvo, o) ? ' alvo' : ''}${arrasto?.ativo && iguais(arrasto.origem, o) ? ' origem' : ''}`;

  const linhaReserva = (j: Jogador) => {
    const o: Origem = { tipo: 'reserva', id: j.id };
    const relacionado = partida || noBanco.has(j.id);
    return (
      <li
        key={j.id}
        data-reserva={j.id}
        className={`reserva${marcado(o)}${!disponivel(j) ? ' fora' : ''}${relacionado ? '' : ' nao-relacionado'}`}
        onPointerDown={disponivel(j) ? iniciar(o) : undefined}
        onPointerEnter={() => setFoco(j.id)}
        title={!disponivel(j) ? (j.lesao > 0 ? `Lesionado (${j.lesao} rodada(s))` : 'Suspenso') : 'Arraste para uma posição'}
      >
        <span className="pos">{j.posicao}</span>
        <span className="nome">{j.nome}</span>
        <span className="siglas">{j.caracteristicas?.map((c) => CARACTERISTICAS[c].sigla).join(' ')}</span>
        {partida?.marcas[j.id] && <span className="marcas-jogo">{partida.marcas[j.id]}</span>}
        {j.lesao > 0 && <span className="situacao">✚{j.lesao}</span>}
        {j.suspensao > 0 && <span className="situacao">🟥</span>}
        <BarraEnergia valor={energiaDe(j)} comNumero />
        <strong>{j.forca}</strong>
        {!partida && disponivel(j) && (
          <button
            className="mini-botao"
            title={relacionado ? 'Tirar do banco' : 'Pôr no banco'}
            disabled={!relacionado && banco.length >= MAX_RESERVAS}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => alternarBanco(j.id)}
          >
            {relacionado ? '−' : '+'}
          </button>
        )}
      </li>
    );
  };

  const trocarFormacao = (formacao: Formacao) =>
    onChange(partida ? { ...partida.reorganizar(formacao), estilo } : { ...escalarAutomatico(elenco, formacao), estilo });

  return (
    <div className="editor-escalacao">
      <div className="editor-controles">
        <select
          className="campo"
          value={livre ? 'livre' : esc.formacao}
          onChange={(e) => e.target.value !== 'livre' && trocarFormacao(e.target.value as Formacao)}
          title="Esquemas prontos. Para montar o seu, arraste um jogador para um círculo vazio do campo."
        >
          {livre && <option value="livre">Personalizada</option>}
          {(Object.keys(FORMACOES) as Formacao[]).map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
        <div className="segmentado" role="radiogroup" aria-label="Estilo de jogo">
          {(Object.keys(ESTILOS) as Estilo[]).map((s) => (
            <button
              key={s}
              role="radio"
              aria-checked={estilo === s}
              className={estilo === s ? 'ativo' : ''}
              onClick={() => onChange({ ...esc, estilo: s })}
            >
              {ESTILOS[s].nome}
            </button>
          ))}
        </div>
        <label className="opcao-tatica" title={MARCACOES[esc.marcacao ?? 'normal'].nome}>
          Marcação
          <select
            className="campo"
            value={esc.marcacao ?? 'normal'}
            onChange={(e) => onChange({ ...esc, marcacao: e.target.value as Marcacao })}
          >
            {(Object.keys(MARCACOES) as Marcacao[]).map((m) => (
              <option key={m} value={m}>
                {MARCACOES[m].nome}
              </option>
            ))}
          </select>
        </label>
        <label className="opcao-tatica" title={FOCOS[esc.foco ?? 'equilibrado'].dica}>
          Ataque
          <select
            className="campo"
            value={esc.foco ?? 'equilibrado'}
            onChange={(e) => onChange({ ...esc, foco: e.target.value as FocoAtaque })}
          >
            {(Object.keys(FOCOS) as FocoAtaque[]).map((f) => (
              <option key={f} value={f}>
                {FOCOS[f].nome}
              </option>
            ))}
          </select>
        </label>
        {gramado && (
          <span className={`selo-gramado gramado-${gramado}`} title={GRAMADOS[gramado].dica}>
            Gramado: <strong>{GRAMADOS[gramado].nome}</strong>
          </span>
        )}
        {!partida && (
          <div className="escolha-camisa" role="radiogroup" aria-label="Camisa do jogo">
            {NOME_CAMISA.map((nome, i) => (
              <button
                key={i}
                role="radio"
                aria-checked={(esc.camisa ?? 0) === i}
                className={(esc.camisa ?? 0) === i ? 'ativo' : ''}
                title={`Jogar com a ${nome}`}
                onClick={() => onChange({ ...esc, camisa: i })}
              >
                <Camisa clube={clube} indice={i} tamanho={30} />
              </button>
            ))}
          </div>
        )}
        {partida ? (
          <span className={`contador-subs${entraram > partida.substituicoesRestantes ? ' excedeu' : ''}`}>
            Substituições: {Math.max(0, partida.substituicoesRestantes - entraram)} restantes
          </span>
        ) : (
          <button className="botao" onClick={() => trocarFormacao(esc.formacao)}>
            <Wand2 size={18} /> Melhor time
          </button>
        )}
        <span className="indicadores">
          Ataque <strong>{forca.ataque.toFixed(0)}</strong> · Defesa <strong>{forca.defesa.toFixed(0)}</strong>
        </span>
      </div>

      {(esc.marcacao ?? 'normal') !== 'normal' && (
        <p className="dica-tatica">
          {esc.marcacao === 'leve'
            ? 'Marcação leve: menos cartões e menos cansaço, mas o time desarma menos e defende um pouco pior.'
            : esc.marcacao === 'pesada'
              ? 'Marcação pesada: desarma mais e defende melhor, mas leva mais cartões e cansa mais.'
              : 'Marcação muito pesada: defesa forte, mas muitos cartões, risco de vermelho e de pênalti contra, e o time cansa bem mais.'}
          {(esc.foco ?? 'equilibrado') !== 'equilibrado' ? ` ${FOCOS[esc.foco!].dica}` : ''}
        </p>
      )}
      {(esc.marcacao ?? 'normal') === 'normal' && (esc.foco ?? 'equilibrado') !== 'equilibrado' && (
        <p className="dica-tatica">{FOCOS[esc.foco!].dica}</p>
      )}
      {!livre && vagaSelecionada !== null && POSICOES_ALTERNATIVAS[base[vagaSelecionada]!].length > 1 && (
        <div className="mover-posicao">
          <span>Mover {estado.jogadores[esc.titulares[vagaSelecionada] ?? '']?.nome ?? 'a vaga'} para:</span>
          {POSICOES_ALTERNATIVAS[base[vagaSelecionada]!].map((p) => {
            const j = estado.jogadores[esc.titulares[vagaSelecionada] ?? ''];
            return (
              <button
                key={p}
                className={`botao pequeno${posicoes[vagaSelecionada] === p ? ' primario' : ''}`}
                onClick={() => moverVaga(vagaSelecionada, p)}
                title={j ? `Rendimento: ${Math.round(rendimento(j, p))}` : NOME_POSICAO[p]}
              >
                {p}
                {j ? ` · ${Math.round(rendimento(j, p))}` : ''}
              </button>
            );
          })}
          <small>ou toque em outro jogador para trocar, ou num círculo vazio do campo para mudar de lugar</small>
        </div>
      )}
      {!partida && (
        <div className="taticas-salvas">
          <span>Táticas salvas:</span>
          {taticas.map((t) => (
            <span key={t.nome} className="tatica-salva">
              <button className="botao pequeno" onClick={() => carregarTatica(t)} title={`Usar ${t.nome} (${t.esc.formacao})`}>
                {t.nome} <small>{t.esc.formacao}</small>
              </button>
              <button className="mini-botao" title="Apagar" onClick={() => apagarTatica(t.nome)}>
                <Trash2 size={12} />
              </button>
            </span>
          ))}
          <input
            className="campo"
            placeholder="Nome (ex.: Reservas)"
            value={nomeTatica}
            maxLength={24}
            onChange={(e) => setNomeTatica(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && salvarTatica()}
          />
          <button className="botao pequeno" onClick={salvarTatica} title="Guarda escalação, banco, esquema, estilo e funções">
            <Save size={14} /> Salvar atual
          </button>
        </div>
      )}
      <div className="editor-corpo">
        <div className="campinho">
          <svg className="linhas" viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true">
            <rect x="2" y="2" width="96" height="136" />
            <line x1="2" y1="70" x2="98" y2="70" />
            <circle cx="50" cy="70" r="11" />
            <rect x="22" y="2" width="56" height="20" />
            <rect x="36" y="2" width="28" height="7" />
            <rect x="22" y="118" width="56" height="20" />
            <rect x="36" y="131" width="28" height="7" />
          </svg>
          {Object.entries(VAGAS_LIVRES)
            .filter(([id]) => id !== 'G' && !ocupadas.has(id))
            .map(([id, v]) => {
              const o: Origem = { tipo: 'livre', id };
              const visivel = (arrasto?.ativo && arrasto.origem.tipo === 'vaga') || vagaSelecionada !== null;
              return (
                <button
                  key={id}
                  data-livre={id}
                  className={`vaga-livre${visivel ? ' visivel' : ''}${marcado(o)}`}
                  style={{ left: `${v.x}%`, top: `${v.y}%` }}
                  onClick={() => clicar(o)}
                  title={`${id}: ${NOME_POSICAO[v.pos]}`}
                >
                  {id}
                </button>
              );
            })}
          {posicoes.map((pos, i) => {
            const j = estado.jogadores[esc.titulares[i] ?? ''];
            const [x, y] = coords[i]!;
            const o: Origem = { tipo: 'vaga', i };
            return (
              <button
                key={i}
                data-vaga={i}
                className={`vaga${marcado(o)}${j && (!disponivel(j) || partida?.lesionados.includes(j.id)) ? ' fora' : ''}`}
                style={{ left: `${x}%`, top: `${y}%` }}
                onPointerDown={iniciar(o)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  if (j) setMenuFuncao({ x: e.clientX, y: e.clientY, id: j.id });
                }}
                onPointerEnter={() => j && setFoco(j.id)}
                title={
                  j
                    ? `${j.nome} — ${pos} (força ${j.forca}, rendimento na posição ${Math.round(rendimento(j, pos))}, energia ${Math.round(energiaDe(j))}%)`
                    : pos
                }
              >
                <span className={`camisa-vaga ${j ? classeEncaixe(j, pos) : 'vazia'}`}>
                  <Camisa
                    clube={clube}
                    indice={esc.camisa ?? 0}
                    goleiro={pos === 'GOL'}
                    numero={j ? Math.round(rendimento(j, pos)) : '?'}
                  />
                </span>
                {j && partida?.lesionados.includes(j.id) && (
                  <span className="cruz-lesao" title="Lesionado: troque por um reserva">
                    ✚
                  </span>
                )}
                {j && partida?.marcas[j.id] && <span className="marcas-jogo">{partida.marcas[j.id]}</span>}
                {j && quemExerce(esc, estado.jogadores, 'capitao', emCampoIds)?.id === j.id && (
                  <span className="bracadeira" title="Capitão">
                    C
                  </span>
                )}
                {j && (
                  <span className="selos-funcao">
                    {FUNCOES.filter(
                      (x) => x.f !== 'capitao' && quemExerce(esc, estado.jogadores, x.f, emCampoIds)?.id === j.id,
                    ).map((x) => (
                      <span key={x.f} title={x.nome}>
                        {x.sigla}
                      </span>
                    ))}
                  </span>
                )}
                <span className="nome-vaga">{j ? apelido(j.nome) : 'vazio'}</span>
                {j && (
                  <span className="info-vaga">
                    <b>{pos}</b> F{j.forca}
                    {!partida && j.caracteristicas?.length
                      ? ` · ${j.caracteristicas.map((c) => CARACTERISTICAS[c].sigla).join(' ')}`
                      : ''}
                  </span>
                )}
                {j && <BarraEnergia valor={energiaDe(j)} />}
                {!j && <span className="pos-vaga">{pos}</span>}
              </button>
            );
          })}
        </div>

        {menuFuncao &&
          estado.jogadores[menuFuncao.id] &&
          createPortal(
            <div
              className="menu-contexto menu-funcoes"
              role="menu"
              style={{
                left: Math.min(menuFuncao.x, window.innerWidth - 250),
                top: Math.min(menuFuncao.y, window.innerHeight - 170),
              }}
              onPointerDown={(e) => e.stopPropagation()}
            >
              <div className="menu-contexto-topo">
                <strong>{estado.jogadores[menuFuncao.id]!.nome}</strong>
              </div>
              {FUNCOES.map(({ f, campo, nome }) => {
                const exerce = quemExerce(esc, estado.jogadores, f, emCampoIds)?.id === menuFuncao.id;
                const escolhido = esc[campo] === menuFuncao.id;
                return (
                  <button
                    key={f}
                    role="menuitemcheckbox"
                    aria-checked={exerce}
                    onClick={() => {
                      onChange({ ...esc, [campo]: escolhido ? undefined : menuFuncao.id });
                      setMenuFuncao(null);
                    }}
                  >
                    <span className="marca-funcao">{exerce ? '✔' : ''}</span>
                    {nome}
                    {exerce && !escolhido && <small>automático</small>}
                  </button>
                );
              })}
            </div>,
            document.body,
          )}
        <div className="reservas">
          <h3 data-zona="banco" className={`zona-lista${iguais(alvo, { tipo: 'zona', zona: 'banco' }) ? ' alvo' : ''}`}>
            {partida ? `Banco (${reservas.length})` : `Banco de reservas (${reservas.length}/${MAX_RESERVAS})`}
          </h3>
          <ul data-zona="banco" className="lista-banco">
            {reservas.map((j) => linhaReserva(j))}
            {!partida && reservas.length < MAX_RESERVAS && (
              <li className="vaga-banco">Vaga no banco: arraste ou use + na lista abaixo</li>
            )}
          </ul>
          {!partida && (
            <>
              <h3 data-zona="fora" className={`zona-lista${iguais(alvo, { tipo: 'zona', zona: 'fora' }) ? ' alvo' : ''}`}>
                Fora do jogo ({foraDoJogo.length})
              </h3>
              <ul data-zona="fora" className="lista-fora">
                {foraDoJogo.map((j) => linhaReserva(j))}
              </ul>
            </>
          )}
          <FichaRapida estado={estado} jogador={estado.jogadores[foco ?? ''] ?? null} energia={(j) => energiaDe(j)} />
        </div>
      </div>
      <p className="dica">
        {selecionado
          ? 'Agora toque na posição ou no jogador para trocar.'
          : `Arraste entre campo, banco e lista: só os ${MAX_RESERVAS} do banco podem entrar no jogo. Toque num titular para mudar a posição dele; botão direito na camisa escolhe capitão e batedores. Número = rendimento na posição (verde encaixa, amarelo improviso, vermelho fora de posição).`}
      </p>

      {fantasma && arrasto && (
        <div className="fantasma" style={{ left: arrasto.x, top: arrasto.y }}>
          <span className="pos">{fantasma.posicao}</span> {fantasma.nome} <strong>{fantasma.forca}</strong>
        </div>
      )}
    </div>
  );
}

/** Resumo do jogador sob o cursor: força, idade, características, energia e números da temporada. */
function FichaRapida({
  estado,
  jogador: j,
  energia,
}: {
  estado: EstadoJogo;
  jogador: Jogador | null;
  energia: (j: Jogador) => number;
}) {
  if (!j)
    return <div className="ficha-rapida vazia">Passe o mouse sobre um jogador para ver força, idade e características.</div>;
  const t = j.estatisticas?.temporada;
  return (
    <div className="ficha-rapida">
      <div className="fr-topo">
        <strong>{j.nome}</strong>
        <span className="fr-forca" title="Força">
          {j.forca}
        </span>
      </div>
      <div className="fr-linha">
        {NOME_POSICAO[j.posicao]} · {estado.ano - j.nascimento} anos · pé{' '}
        {j.pe === 'E' ? 'esquerdo' : j.pe === 'A' ? 'ambidestro' : 'direito'}
        {j.posicoesSecundarias.length ? ` · também ${j.posicoesSecundarias.join(', ')}` : ''}
      </div>
      <div className="fr-carac">
        {j.caracteristicas?.map((c) => (
          <span key={c} className="tag-carac">
            {CARACTERISTICAS[c].nome}
          </span>
        ))}
      </div>
      <div className="fr-linha">
        <BarraEnergia valor={energia(j)} comNumero />
        {t && (
          <span>
            {t.jogos} j · {t.gols} gols · {t.assistencias} assist.{t.jogos ? ` · nota ${(t.somaNotas / t.jogos).toFixed(1)}` : ''}
          </span>
        )}
      </div>
    </div>
  );
}

/** Nome curto para caber no campinho ("Giorgian de Arrascaeta" → "Arrascaeta"). */
function apelido(nome: string): string {
  const partes = nome.split(' ');
  if (partes.length <= 1 || nome.length <= 12) return nome;
  // Mantém partículas: "Nicolás de la Cruz" → "De la Cruz".
  let i = partes.length - 1;
  // Sobrenome curto puxa as partículas ("de la Cruz"); longo fica sozinho ("Arrascaeta").
  if (partes[i]!.length <= 5) while (i > 1 && /^(de|da|do|dos|das|del|la|van|von)$/i.test(partes[i - 1]!)) i--;
  const curto = partes.slice(i).join(' ');
  return curto.charAt(0).toUpperCase() + curto.slice(1);
}
