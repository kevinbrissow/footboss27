/**
 * Tocador de músicas do próprio usuário: ele escolhe arquivos de áudio do
 * computador/celular. Os arquivos ficam só no navegador (IndexedDB), nunca são
 * enviados para lugar nenhum. Se o IndexedDB não existir (ex.: sandbox), a
 * lista vale só até fechar a página.
 */

export interface Faixa {
  id: string;
  nome: string;
  arquivo: Blob;
}

interface EstadoTocador {
  faixas: Faixa[];
  atual: number;
  tocando: boolean;
  persistente: boolean;
}

const BANCO = 'footboss-musicas';
const LOJA = 'faixas';
let estado: EstadoTocador = { faixas: [], atual: 0, tocando: false, persistente: false };
const ouvintes = new Set<() => void>();
const el = typeof Audio !== 'undefined' ? new Audio() : null;
let urlAtual: string | null = null;

if (el) {
  el.volume = 0.45;
  el.addEventListener('ended', () => proxima());
}

function mudar(parcial: Partial<EstadoTocador>) {
  estado = { ...estado, ...parcial };
  ouvintes.forEach((f) => f());
}

export const tocador = {
  get: () => estado,
  ouvir(f: () => void) {
    ouvintes.add(f);
    return () => void ouvintes.delete(f);
  },
};

function abrir(): Promise<IDBDatabase> {
  return new Promise((ok, erro) => {
    const req = indexedDB.open(BANCO, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(LOJA, { keyPath: 'id' });
    req.onsuccess = () => ok(req.result);
    req.onerror = () => erro(req.error);
  });
}

async function comLoja<T>(modo: IDBTransactionMode, f: (l: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await abrir();
  return new Promise((ok, erro) => {
    const req = f(db.transaction(LOJA, modo).objectStore(LOJA));
    req.onsuccess = () => ok(req.result);
    req.onerror = () => erro(req.error);
  });
}

/** Carrega as faixas salvas (chamar uma vez ao abrir o jogo). */
export async function carregarMusicas() {
  try {
    const faixas = await comLoja<Faixa[]>('readonly', (l) => l.getAll() as IDBRequest<Faixa[]>);
    mudar({ faixas: faixas.sort((a, b) => a.id.localeCompare(b.id)), persistente: true });
  } catch {
    mudar({ persistente: false });
  }
}

export async function adicionarMusicas(arquivos: FileList | File[]) {
  const novas: Faixa[] = [...arquivos]
    .filter((f) => f.type.startsWith('audio/') || /\.(mp3|ogg|m4a|wav|aac|flac|opus)$/i.test(f.name))
    .map((f, i) => ({ id: `${Date.now()}-${String(i).padStart(3, '0')}`, nome: f.name.replace(/\.[^.]+$/, ''), arquivo: f }));
  if (!novas.length) return;
  if (estado.persistente) {
    for (const f of novas) await comLoja('readwrite', (l) => l.put(f)).catch(() => {});
  }
  const vazia = estado.faixas.length === 0;
  mudar({ faixas: [...estado.faixas, ...novas] });
  if (vazia) tocar(0);
}

export async function removerAtual() {
  const f = estado.faixas[estado.atual];
  if (!f) return;
  if (estado.persistente) await comLoja('readwrite', (l) => l.delete(f.id)).catch(() => {});
  const faixas = estado.faixas.filter((x) => x.id !== f.id);
  el?.pause();
  mudar({ faixas, atual: Math.min(estado.atual, Math.max(0, faixas.length - 1)), tocando: false });
}

export function tocar(indice = estado.atual) {
  const f = estado.faixas[indice];
  if (!el || !f) return;
  if (indice !== estado.atual || !el.src) {
    if (urlAtual) URL.revokeObjectURL(urlAtual);
    urlAtual = URL.createObjectURL(f.arquivo);
    el.src = urlAtual;
  }
  mudar({ atual: indice, tocando: true });
  void el.play().catch(() => mudar({ tocando: false }));
}

export function pausar() {
  el?.pause();
  mudar({ tocando: false });
}

export function proxima() {
  if (estado.faixas.length) tocar((estado.atual + 1) % estado.faixas.length);
}

export function anterior() {
  if (estado.faixas.length) tocar((estado.atual - 1 + estado.faixas.length) % estado.faixas.length);
}
