import { campeonatoDo, nomeDaData, totalRodadas, type EstadoJogo, type Noticia, type TipoNoticia } from '@footboss/engine';
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  Crown,
  Flame,
  HeartPulse,
  Newspaper,
  RotateCcw,
  Star,
  Target,
  TrendingUp,
  Trophy,
  UserRoundX,
  type LucideIcon,
  Swords,
  CalendarDays,
  UserRoundPlus,
  Shirt,
  Handshake,
  MessageCircleX,
  DoorOpen,
  Eye,
  Siren,
  Award,
} from 'lucide-react';
import { useState } from 'react';
import { Escudo } from '../../components/Escudo';
import { useTecnico } from '../../store/jogo';

const ICONES: Record<TipoNoticia, LucideIcon> = {
  titulo: Trophy,
  acesso: ArrowUp,
  rebaixamento: ArrowDown,
  tecnico: UserRoundX,
  contratacao: ArrowLeftRight,
  goleada: Flame,
  lesao: HeartPulse,
  lideranca: Crown,
  artilharia: Target,
  sequencia: TrendingUp,
  virada: RotateCcw,
  'hat-trick': Star,
  copa: Swords,
  temporada: CalendarDays,
  'novo-tecnico': UserRoundPlus,
  uniforme: Shirt,
  patrocinio: Handshake,
  negociacao: MessageCircleX,
  janela: DoorOpen,
  bastidores: Eye,
  escandalo: Siren,
  premio: Award,
};

const FILTROS = {
  todas: 'Todas',
  clube: 'Meu clube',
  campeonato: 'Meu campeonato',
  mercado: 'Mercado',
  bastidores: 'Bastidores',
} as const;

/** Transferências, negociações e janela. */
const MERCADO: TipoNoticia[] = ['contratacao', 'negociacao', 'janela'];
/** O que vaza fora de campo: obras, camisas, escândalos, técnicos, patrocínio. */
const BASTIDORES: TipoNoticia[] = ['bastidores', 'escandalo', 'uniforme', 'patrocinio', 'tecnico', 'novo-tecnico'];
type Filtro = keyof typeof FILTROS;

const POR_PAGINA = 25;

export function Noticias({ estado }: { estado: EstadoJogo }) {
  const meuId = useTecnico().clubeId;
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const [limite, setLimite] = useState(POR_PAGINA);
  const camp = campeonatoDo(estado, meuId);

  const passa = (f: Filtro, n: Noticia) =>
    f === 'todas' ||
    (f === 'clube' && n.clubeIds.includes(meuId)) ||
    (f === 'campeonato' && (n.campeonatoId === camp?.id || n.clubeIds.some((id) => camp?.clubeIds.includes(id)))) ||
    (f === 'mercado' && MERCADO.includes(n.tipo)) ||
    (f === 'bastidores' && BASTIDORES.includes(n.tipo));
  const visivel = (n: Noticia) => passa(filtro, n);
  const daRodada = (f: Filtro) =>
    estado.noticias.filter((n) => n.ano === estado.ano && n.rodada >= estado.rodadaAtual - 1 && passa(f, n)).length;

  const lista = estado.noticias.filter(visivel).reverse();
  const fimDaTemporada = totalRodadas(estado);

  return (
    <div className="cartao">
      <h2 className="com-icone">
        <Newspaper size={22} /> Notícias
      </h2>
      <nav className="abas pequenas">
        {(Object.keys(FILTROS) as Filtro[]).map((f) => (
          <button
            key={f}
            className={f === filtro ? 'ativa' : ''}
            onClick={() => {
              setFiltro(f);
              setLimite(POR_PAGINA);
            }}
          >
            {FILTROS[f]}
            {daRodada(f) > 0 && <small className="contador-filtro">{daRodada(f)}</small>}
          </button>
        ))}
      </nav>
      <ul className="noticias">
        {lista.slice(0, limite).map((n) => {
          const Icone = ICONES[n.tipo];
          const clube = estado.clubes[n.clubeIds[0] ?? ''];
          // Notícias publicadas depois da última rodada são do encerramento da temporada.
          const quando =
            n.rodada > fimDaTemporada
              ? `Fim de temporada ${n.ano}`
              : `${n.ano === estado.ano ? nomeDaData(estado, n.rodada) : `${n.rodada}ª data`} · ${n.ano}`;
          return (
            <li key={n.id} className={`noticia tipo-${n.tipo} ${n.clubeIds.includes(meuId) ? 'minha' : ''}`}>
              <span className="noticia-icone">
                <Icone size={18} />
              </span>
              <div className="noticia-corpo">
                <small>{quando}</small>
                <strong>{n.titulo}</strong>
                <p>{n.texto}</p>
              </div>
              {clube && <Escudo clube={clube} tamanho={36} />}
            </li>
          );
        })}
        {lista.length === 0 && (
          <li className="vazio">
            {estado.noticias.length === 0 ? 'As notícias aparecem a partir da primeira rodada.' : 'Nenhuma notícia neste filtro.'}
          </li>
        )}
      </ul>
      {lista.length > limite && (
        <button className="botao ver-mais" onClick={() => setLimite((l) => l + POR_PAGINA)}>
          Ver mais notícias
        </button>
      )}
    </div>
  );
}
