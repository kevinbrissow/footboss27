import { enviarMensagem, type Resultado } from './mercado';
import { NOME_POSICAO, publicar } from './noticias';
import type { Rng } from './rng';
import type { EstadoJogo, Jogador } from './tipos';

/**
 * Acontecimentos raros fora de campo. Alguns pedem uma decisão do técnico
 * (liberar o jogador, multar...), outros só avisam (lesão no treino, virose).
 */
export type TipoAcontecimento = 'esposa-gravida' | 'balada' | 'lesao-treino' | 'acidente' | 'virose';

/** Chance de algo acontecer com o elenco de cada técnico humano a cada data. */
export const CHANCE_EVENTO = 0.05;

const ACIDENTES = [
  'escorregou no banheiro de casa',
  'torceu o tornozelo jogando futevôlei com os amigos',
  'se machucou brincando com o filho no quintal',
  'caiu da bicicleta no fim de semana',
  'cortou o pé numa pedra na praia',
];

const doClube = (estado: EstadoJogo, clubeId: string) =>
  Object.values(estado.jogadores).filter((j) => j.clubeId === clubeId && j.lesao === 0);

/** Sorteia os acontecimentos da data (chamado depois de cada rodada). */
export function eventosAleatorios(estado: EstadoJogo, rng: Rng) {
  estado.tecnicos.forEach((t, i) => {
    if (t.demissao || !rng.chance(CHANCE_EVENTO)) return;
    const elenco = doClube(estado, t.clubeId);
    if (elenco.length < 12) return;
    const titulares = new Set(estado.escalacoes[t.clubeId]?.titulares ?? []);
    const doTime = elenco.filter((j) => titulares.has(j.id));
    const tipo = rng.pickPeso<[TipoAcontecimento, number]>(
      [
        ['esposa-gravida', 1],
        ['balada', 1],
        ['lesao-treino', 2],
        ['acidente', 1],
        ['virose', 1],
      ],
      (x) => x[1],
    )[0];
    const clube = estado.clubes[t.clubeId]!;
    const sorteado = (lista: Jogador[]) => rng.pick(lista.length ? lista : elenco);

    if (tipo === 'esposa-gravida') {
      const j = sorteado(doTime.filter((x) => estado.ano - x.nascimento >= 22));
      enviarMensagem(estado, i, {
        assunto: `${j.nome} pede liberação`,
        texto:
          `${j.nome} (${NOME_POSICAO[j.posicao]}) procurou a comissão técnica: a esposa está para dar à luz e ele quer ficar com a família, perdendo o próximo jogo.\n` +
          'Liberar deixa o elenco do seu lado (e ele volta descansado). Negar segura o titular, mas ele vai jogar com a cabeça longe e pode ficar chateado.',
        evento: {
          tipo,
          jogadorId: j.id,
          opcoes: [
            { id: 'liberar', nome: 'Liberar' },
            { id: 'negar', nome: 'Negar' },
          ],
        },
      });
    } else if (tipo === 'balada') {
      const j = sorteado(elenco.filter((x) => estado.ano - x.nascimento <= 30));
      enviarMensagem(estado, i, {
        assunto: `${j.nome} flagrado na balada`,
        texto:
          `Um torcedor filmou ${j.nome} numa festa de madrugada, dois dias antes do jogo. O vídeo ainda não chegou à imprensa.\n` +
          'Multar mostra pulso firme (a diretoria gosta). Abafar o caso protege o jogador, mas se o vídeo vazar a torcida não vai perdoar.',
        evento: {
          tipo,
          jogadorId: j.id,
          opcoes: [
            { id: 'multar', nome: 'Multar' },
            { id: 'abafar', nome: 'Abafar o caso' },
          ],
        },
      });
    } else if (tipo === 'lesao-treino' || tipo === 'acidente') {
      const j = sorteado(tipo === 'lesao-treino' ? elenco : elenco.filter((x) => x.posicao !== 'GOL'));
      const rodadas = tipo === 'lesao-treino' ? rng.int(1, 4) : rng.int(1, 3);
      j.lesao = Math.max(j.lesao, rodadas);
      const como = tipo === 'lesao-treino' ? 'sentiu uma lesão muscular no treino' : rng.pick(ACIDENTES);
      enviarMensagem(estado, i, {
        assunto: `${j.nome} se machucou`,
        texto: `${j.nome} ${como} e fica fora por ${rodadas} rodada(s), segundo o departamento médico.`,
      });
      publicar(estado, {
        tipo: 'lesao',
        clubeIds: [t.clubeId],
        titulo: `${j.nome} desfalca ${clube.feminino ? 'a' : 'o'} ${clube.nome}`,
        texto: `O ${NOME_POSICAO[j.posicao]} ${como} e deve ficar fora por ${rodadas} rodada(s).`,
      });
    } else {
      const doentes = rng.embaralhar([...elenco]).slice(0, rng.int(2, 3));
      for (const j of doentes) j.energia = Math.max(20, (j.energia ?? 100) - 35);
      enviarMensagem(estado, i, {
        assunto: 'Virose no elenco',
        texto: `Uma virose pegou ${doentes.map((j) => j.nome).join(', ')}. Eles treinaram pouco e chegam ao próximo jogo sem energia.`,
      });
    }
  });
}

const campeonatoDe = (estado: EstadoJogo, clubeId: string) => estado.campeonatos.find((c) => c.clubeIds.includes(clubeId))?.id;

/** Chance de algo acontecer com cada clube da IA a cada data. */
export const CHANCE_EVENTO_IA = 0.012;

const BRIGAS = [
  'trocaram empurrões depois de uma dividida mais forte',
  'discutiram feio no vestiário e precisaram ser separados',
  'se estranharam no rachão e o treino foi encerrado mais cedo',
];

/**
 * Os clubes da IA também vivem o dia a dia: lesões no treino, viroses, baladas
 * e brigas. Os casos graves (escândalos) e os desfalques de titulares viram notícia.
 */
export function eventosDaIA(estado: EstadoJogo, rng: Rng) {
  const humanos = new Set(estado.tecnicos.filter((t) => !t.demissao).map((t) => t.clubeId));
  for (const camp of estado.campeonatos) {
    for (const clubeId of camp.clubeIds) {
      if (humanos.has(clubeId) || !rng.chance(CHANCE_EVENTO_IA)) continue;
      const clube = estado.clubes[clubeId];
      const elenco = doClube(estado, clubeId);
      if (!clube || elenco.length < 12) continue;
      const titulares = [...elenco].sort((a, b) => b.forca - a.forca).slice(0, 14);
      const o = clube.feminino ? 'a' : 'o';
      const tipo = rng.pickPeso<[string, number]>(
        [
          ['balada', 1],
          ['briga', 0.6],
          ['lesao-treino', 2],
          ['acidente', 1],
          ['virose', 1],
        ],
        (x) => x[1],
      )[0];
      if (tipo === 'balada') {
        const jovens = elenco.filter((x) => estado.ano - x.nascimento <= 30);
        const j = rng.pick(jovens.length ? jovens : elenco);
        j.energia = Math.max(20, (j.energia ?? 100) - 10);
        if (!rng.chance(0.55)) continue; // ficou entre as paredes do clube
        clube.torcida = Math.max(0, clube.torcida - 3);
        publicar(estado, {
          tipo: 'escandalo',
          campeonatoId: camp.id,
          clubeIds: [clubeId],
          titulo: `${j.nome} é flagrado na balada antes do jogo`,
          texto: `Um vídeo de ${j.nome}, ${NOME_POSICAO[j.posicao]} d${o} ${clube.nome}, numa festa de madrugada circula nas redes. A torcida cobra punição e a diretoria promete conversar com o jogador.`,
        });
      } else if (tipo === 'briga') {
        const [a, b] = rng.embaralhar([...elenco]).slice(0, 2);
        if (!a || !b) continue;
        a.energia = Math.max(20, (a.energia ?? 100) - 15);
        b.energia = Math.max(20, (b.energia ?? 100) - 15);
        clube.torcida = Math.max(0, clube.torcida - 2);
        publicar(estado, {
          tipo: 'escandalo',
          campeonatoId: camp.id,
          clubeIds: [clubeId],
          titulo: `Clima quente n${o} ${clube.nome}: ${a.nome} e ${b.nome} brigam no treino`,
          texto: `Segundo pessoas do clube, ${a.nome} e ${b.nome} ${rng.pick(BRIGAS)}. ${clube.tecnico} minimizou o caso, mas o ambiente não é dos melhores.`,
        });
      } else if (tipo === 'lesao-treino' || tipo === 'acidente') {
        const j = rng.pick(tipo === 'lesao-treino' ? elenco : elenco.filter((x) => x.posicao !== 'GOL'));
        const rodadas = tipo === 'lesao-treino' ? rng.int(1, 4) : rng.int(1, 3);
        j.lesao = Math.max(j.lesao, rodadas);
        if (!titulares.includes(j)) continue;
        const como = tipo === 'lesao-treino' ? 'sentiu uma lesão muscular no treino' : rng.pick(ACIDENTES);
        publicar(estado, {
          tipo: 'lesao',
          campeonatoId: camp.id,
          clubeIds: [clubeId],
          titulo: `${j.nome} desfalca ${o} ${clube.nome}`,
          texto: `O ${NOME_POSICAO[j.posicao]} ${como} e deve ficar fora por ${rodadas} rodada(s).`,
        });
      } else {
        const doentes = rng.embaralhar([...elenco]).slice(0, rng.int(2, 4));
        for (const j of doentes) j.energia = Math.max(20, (j.energia ?? 100) - 35);
        publicar(estado, {
          tipo: 'bastidores',
          campeonatoId: camp.id,
          clubeIds: [clubeId],
          titulo: `Virose atinge o elenco d${o} ${clube.nome}`,
          texto: `${doentes.map((j) => j.nome).join(', ')} treinaram pouco nesta semana e são dúvidas para o próximo jogo.`,
        });
      }
    }
  }
}

/** O técnico escolhe o que fazer num acontecimento. */
export function responderEvento(anterior: EstadoJogo, mensagemId: number, opcao: string): Resultado {
  const m0 = anterior.mensagens.find((m) => m.id === mensagemId);
  if (!m0?.evento || m0.respondida) return { estado: anterior, ok: false, texto: 'Decisão indisponível.' };
  if (!m0.evento.opcoes.some((o) => o.id === opcao)) return { estado: anterior, ok: false, texto: 'Opção inválida.' };
  const t = anterior.tecnicos[m0.tecnico];
  const j0 = anterior.jogadores[m0.evento.jogadorId];
  if (!t || t.demissao || !j0 || j0.clubeId !== t.clubeId)
    return { estado: anterior, ok: false, texto: 'O jogador não está mais no seu clube.' };
  const estado = structuredClone(anterior);
  const m = estado.mensagens.find((x) => x.id === mensagemId)!;
  m.lida = true;
  m.respondida = m0.evento.opcoes.find((o) => o.id === opcao)!.nome;
  const j = estado.jogadores[j0.id]!;
  const clube = estado.clubes[t.clubeId]!;
  // Cada decisão tem um efeito previsível e, às vezes, um desdobramento sorteado.
  const sorte = ((estado.rng ^ (mensagemId * 2654435761)) >>> 0) / 2 ** 32;

  switch (`${m0.evento.tipo}:${opcao}`) {
    case 'esposa-gravida:liberar':
      j.ausencia = 1;
      j.energia = 100;
      clube.torcida = Math.min(100, clube.torcida + 1);
      return { estado, ok: true, texto: `${j.nome} foi liberado, agradeceu e perde o próximo jogo. Ele volta descansado.` };
    case 'esposa-gravida:negar':
      j.energia = Math.max(20, (j.energia ?? 100) - 30);
      if (sorte < 0.35) {
        j.aVenda = true;
        clube.torcida = Math.max(0, clube.torcida - 2);
        return {
          estado,
          ok: true,
          texto: `${j.nome} ficou muito chateado e pediu para ser negociado (ele foi para a lista de transferências). A história vazou e a torcida não gostou.`,
        };
      }
      return { estado, ok: true, texto: `${j.nome} vai jogar, mas está desconcentrado e sem energia.` };
    case 'balada:multar':
      clube.diretoria = Math.min(100, clube.diretoria + 2);
      j.energia = Math.max(20, (j.energia ?? 100) - 10);
      return { estado, ok: true, texto: `${j.nome} foi multado e pediu desculpas ao grupo. A diretoria aprovou a postura.` };
    case 'balada:abafar':
      if (sorte < 0.5) {
        clube.torcida = Math.max(0, clube.torcida - 4);
        clube.diretoria = Math.max(0, clube.diretoria - 2);
        publicar(estado, {
          tipo: 'escandalo',
          campeonatoId: campeonatoDe(estado, t.clubeId),
          clubeIds: [t.clubeId],
          titulo: `Vídeo de ${j.nome} na balada revolta a torcida`,
          texto: `As imagens de ${j.nome} numa festa antes do jogo vazaram, e a torcida ${clube.feminino ? 'da' : 'do'} ${clube.nome} cobra o técnico ${t.nome}, que sabia e não puniu.`,
        });
        return { estado, ok: true, texto: 'O vídeo vazou! A torcida e a diretoria ficaram irritadas com o caso abafado.' };
      }
      return { estado, ok: true, texto: `O caso ficou só entre vocês. ${j.nome} prometeu que não se repete.` };
  }
  return { estado, ok: false, texto: 'Opção inválida.' };
}
