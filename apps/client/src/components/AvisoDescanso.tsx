import { descansoAntesDe, type EstadoJogo } from '@footboss/engine';
import { BatteryLow } from 'lucide-react';

/** Avisa quando o clube joga com poucos dias de descanso (jogo no meio da semana). */
export function AvisoDescanso({ estado, clubeId, data }: { estado: EstadoJogo; clubeId: string; data: number }) {
  const dias = descansoAntesDe(estado, clubeId, data);
  if (dias === undefined || dias > 4) return null;
  return (
    <p className="aviso-descanso">
      <BatteryLow size={18} /> Só {dias} dias desde o último jogo: o elenco ainda não recuperou toda a energia. Pense em poupar
      quem está cansado.
    </p>
  );
}
