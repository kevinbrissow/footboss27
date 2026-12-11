import type { EstadoJogo } from './tipos';
import type { RodadaAoVivo } from './partida';

/**
 * Online: cada jogo com técnico humano tem o seu relógio, para ninguém esperar
 * quem está em outro jogo. Os jogos só da IA vão junto com o primeiro grupo.
 * Todos os navegadores dividem igual (mesma ordem), então continua determinístico.
 */
export function dividirRodada(ao: RodadaAoVivo): RodadaAoVivo[] {
  const humanos = ao.partidas.filter((p) => p.mandante.controlado || p.visitante.controlado);
  if (humanos.length <= 1) return [ao];
  const ia = ao.partidas.filter((p) => !p.mandante.controlado && !p.visitante.controlado);
  return humanos.map((p, g) => {
    const partidas = g === 0 ? [p, ...ia] : [p];
    const clubes = new Set(partidas.flatMap((x) => [x.mandante.clubeId, x.visitante.clubeId]));
    return {
      ...structuredClone(ao),
      partidas: structuredClone(partidas),
      // Sementes diferentes por grupo, mas iguais em todos os navegadores.
      rng: (ao.rng + g * 7919) >>> 0,
      paradas: ao.paradas.filter((x) => clubes.has(x.clubeId)),
    };
  });
}

/** Junta os grupos de volta numa rodada só, para gravar os resultados. */
export function juntarRodada(grupos: RodadaAoVivo[]): RodadaAoVivo {
  if (grupos.length === 1) return grupos[0]!;
  const base = grupos[0]!;
  const fim = grupos.every((g) => g.fase === 'fim');
  return {
    ...base,
    fase: fim ? 'fim' : base.fase,
    partidas: grupos.flatMap((g) => g.partidas),
    // Cada grupo traz a energia de quem entrou em campo nos seus jogos.
    energia: Object.assign(
      { ...base.energia },
      ...grupos.map((g) => {
        const ids = new Set(
          g.partidas
            .flatMap((p) => [p.mandante, p.visitante])
            .flatMap((l) => [...l.esc.titulares, ...l.escInicial.titulares, ...l.sairam, ...l.expulsos]),
        );
        return Object.fromEntries(Object.entries(g.energia).filter(([id]) => ids.has(id)));
      }),
    ),
    paradas: grupos.flatMap((g) => g.paradas),
  };
}

/** O grupo em que joga um clube (ou o primeiro, se ele não joga). */
export function grupoDoClube(grupos: RodadaAoVivo[], clubeId: string | undefined): number {
  const g = grupos.findIndex((x) => x.partidas.some((p) => p.mandante.clubeId === clubeId || p.visitante.clubeId === clubeId));
  return g < 0 ? 0 : g;
}

/** Técnicos (índices) que controlam um time num grupo de jogos. */
export function controladoresGrupo(estado: EstadoJogo, g: RodadaAoVivo): number[] {
  const clubes = new Set(
    g.partidas
      .flatMap((p) => [p.mandante, p.visitante])
      .filter((l) => l.controlado)
      .map((l) => l.clubeId),
  );
  return estado.tecnicos.map((t, i) => (!t.demissao && clubes.has(t.clubeId) ? i : -1)).filter((i) => i >= 0);
}
