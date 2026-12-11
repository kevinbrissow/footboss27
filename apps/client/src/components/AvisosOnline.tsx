import { Timer, UsersRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useOnline } from '../online/rede';
import { useJogo } from '../store/jogo';

/** Contagem regressiva do prazo para confirmar a escalação (online). */
export function PrazoEscalacao() {
  const ate = useJogo((s) => (s.aoVivo ? null : (s.sala?.prazoAte ?? null)));
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    if (!ate) return;
    const id = window.setInterval(() => setAgora(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [ate]);
  if (!ate) return null;
  const resta = Math.max(0, Math.ceil((ate - agora) / 1000));
  return (
    <span className={`prazo-escalacao${resta <= 15 ? ' urgente' : ''}`} title="Quem não confirmar joga com a escalação salva">
      <Timer size={16} /> {Math.floor(resta / 60)}:{String(resta % 60).padStart(2, '0')} para confirmar
    </span>
  );
}

/** Aviso de troca de anfitrião (alguém saiu e outro assumiu a sala). */
export function AvisoMigracao() {
  const migrando = useOnline((s) => s.migrando);
  if (!migrando) return null;
  return (
    <div className="aviso-online">
      <UsersRound size={18} /> {migrando}
      <button className="botao pequeno" onClick={() => useOnline.setState({ migrando: null })}>
        OK
      </button>
    </div>
  );
}
