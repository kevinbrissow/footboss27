import { LIMITE_DIRETORIA, LIMITE_TORCIDA, metaDaDiretoria, type Clube, type EstadoJogo } from '@footboss/engine';

const nivel = (v: number) => (v >= 60 ? 'alta' : v >= 30 ? 'media' : 'baixa');

export function Medidor({ rotulo, valor, dica }: { rotulo: string; valor: number; dica: string }) {
  const v = Math.round(valor);
  return (
    <div className={`medidor ${nivel(v)}`} title={dica}>
      <small>{rotulo}</small>
      <strong>{v}%</strong>
      <span className="barra">
        <span style={{ width: `${v}%` }} />
      </span>
    </div>
  );
}

/** Torcida e diretoria do clube do usuário, com a meta da temporada. */
export function MedidoresConfianca({ estado, clube }: { estado: EstadoJogo; clube: Clube }) {
  const meta = metaDaDiretoria(estado, clube.id);
  return (
    <>
      <Medidor
        rotulo="Moral da diretoria"
        valor={clube.diretoria}
        dica={`Meta: ${meta?.texto ?? '—'} (${meta?.posicao}º ou melhor). Também cobra o caixa positivo. Abaixo de ${LIMITE_DIRETORIA}%, você é demitido.`}
      />
      <Medidor
        rotulo="Moral da torcida"
        valor={clube.torcida}
        dica={`Sobe com vitórias e cai com derrotas; goleadas e clássicos pesam mais. Abaixo de ${LIMITE_TORCIDA}%, com a diretoria insatisfeita, você cai.`}
      />
    </>
  );
}
