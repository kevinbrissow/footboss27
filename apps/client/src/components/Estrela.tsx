import { ehAstro, ehCraque, type Jogador } from '@footboss/engine';
import { Star } from 'lucide-react';

/** Estrela ao lado do nome: dourada para força 80+ (estrela), roxa para astro internacional (superestrela). */
export function Estrela({ jogador, tamanho = 14 }: { jogador: Jogador; tamanho?: number }) {
  if (ehAstro(jogador))
    return (
      <span className="estrela astro" title="Superestrela: astro internacional (+3,5 de rendimento, decide mais jogos)">
        <Star size={tamanho} fill="currentColor" />
      </span>
    );
  if (ehCraque(jogador))
    return (
      <span className="estrela" title="Estrela: força 80+ (+2 de rendimento, decide mais jogos)">
        <Star size={tamanho} fill="currentColor" />
      </span>
    );
  return null;
}
