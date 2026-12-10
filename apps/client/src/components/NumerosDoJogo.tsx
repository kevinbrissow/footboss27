import { possePercentual, type EstatisticasJogo } from '@footboss/engine';

/** Números do jogo lado a lado (mandante à esquerda), com barras proporcionais. */
export function NumerosDoJogo({
  mandante,
  visitante,
  cartoes,
}: {
  mandante?: EstatisticasJogo;
  visitante?: EstatisticasJogo;
  cartoes?: [number, number];
}) {
  if (!mandante || !visitante) return null;
  const [pm, pv] = possePercentual(mandante, visitante);
  const linhas: [string, number, number, string?][] = [
    ['Posse de bola', pm, pv, '%'],
    ['Finalizações', mandante.finalizacoes, visitante.finalizacoes],
    ['No gol', mandante.noGol, visitante.noGol],
    ['Desarmes', mandante.desarmes, visitante.desarmes],
    ['Faltas', mandante.faltas, visitante.faltas],
    ...(cartoes ? [['Cartões', cartoes[0], cartoes[1]] as [string, number, number]] : []),
  ];
  return (
    <table className="numeros-jogo">
      <tbody>
        {linhas.map(([rotulo, a, b, sufixo = '']) => {
          const t = a + b || 1;
          return (
            <tr key={rotulo}>
              <td className="valor">
                {a}
                {sufixo}
              </td>
              <td className="barra esq">
                <i style={{ width: `${(a / t) * 100}%` }} className={a >= b ? 'mais' : ''} />
              </td>
              <td className="rotulo">{rotulo}</td>
              <td className="barra">
                <i style={{ width: `${(b / t) * 100}%` }} className={b >= a ? 'mais' : ''} />
              </td>
              <td className="valor">
                {b}
                {sufixo}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
