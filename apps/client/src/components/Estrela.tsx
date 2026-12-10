import { ehAstro, ehCraque, type Jogador } from '@footboss/engine';
import { Star } from 'lucide-react';

/** Estrela ao lado do nome: dourada para potencial de craque, roxa para astro internacional. */
export function Estrela({ jogador, tamanho = 14 }: { jogador: Jogador; tamanho?: number }) {
  if (ehAstro(jogador))
    return (
      <span className="estrela astro" title="Astro internacional">
        <Star size={tamanho} fill="currentColor" />
      </span>
    );
  if (ehCraque(jogador))
    return (
      <span className="estrela" title={`Potencial de craque (${jogador.potencial})`}>
        <Star size={tamanho} fill="currentColor" />
      </span>
    );
  return null;
}
