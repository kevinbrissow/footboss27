import type { Clube } from '@footboss/engine';
import { escudoDe } from '../lib/escudos';

/** Escudo do clube; sem imagem, desenha um distintivo com as cores e a sigla. */
export function Escudo({ clube, tamanho = 32 }: { clube: Pick<Clube, 'id' | 'nome' | 'sigla' | 'cores'>; tamanho?: number }) {
  const src = escudoDe(clube.id);
  if (src) return <img src={src} alt={clube.nome} width={tamanho} height={tamanho} className="escudo" />;
  const [c1, c2] = clube.cores;
  return (
    <span
      className="escudo escudo-generico"
      title={clube.nome}
      style={{
        width: tamanho,
        height: tamanho,
        fontSize: tamanho * 0.32,
        background: `linear-gradient(135deg, ${c1} 50%, ${c2} 50%)`,
      }}
    >
      <span>{clube.sigla}</span>
    </span>
  );
}
