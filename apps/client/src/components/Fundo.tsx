import type { ReactNode } from 'react';
import estadio from '../assets/estadio.webp';
import estadioFundo from '../assets/estadio-fundo.webp';
import logo from '../assets/logo-fb.webp';

export function Fundo({ children, variante = 'estadio' }: { children: ReactNode; variante?: 'estadio' | 'fundo' }) {
  return (
    <div
      className="fundo"
      style={{
        // Degradê no topo para o logo branco não sumir sobre o céu/teto do estádio.
        backgroundImage: `linear-gradient(rgba(0, 0, 0, 0.7), rgba(0, 0, 0, 0) 35%), url(${variante === 'estadio' ? estadio : estadioFundo})`,
      }}
    >
      <img src={logo} alt="FootBoss" className="logo-topo" />
      {children}
    </div>
  );
}
