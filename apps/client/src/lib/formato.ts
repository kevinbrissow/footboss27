const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const compacto = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 });

export const dinheiro = (v: number) =>
  Math.abs(v) >= 1e6 ? `${v < 0 ? '-' : ''}R$ ${compacto.format(Math.abs(v))}` : moeda.format(v).replace(/^-\s*R\$\s*/, '-R$ ');
export const numero = (v: number) => v.toLocaleString('pt-BR');
