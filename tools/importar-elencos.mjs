#!/usr/bin/env node
/**
 * Importa elencos reais a partir de planilhas CSV e atualiza
 * packages/data/src/elencos-reais.ts.
 *
 * Uso:   node tools/importar-elencos.mjs <arquivo.csv> [<outro.csv> ...] [--simular]
 *        --simular  mostra o resultado sem gravar nada.
 *
 * Cada clube presente no CSV tem o elenco SUBSTITUÍDO pelo da planilha;
 * clubes que não aparecem ficam como estão. Formato das colunas em
 * tools/ELENCOS.md (separador ; ou , — aceita a planilha salva pelo Excel).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ARQ_ELENCOS = path.join(RAIZ, 'packages/data/src/elencos-reais.ts');
const ARQ_DIVISOES = path.join(RAIZ, 'packages/data/src/divisoes.ts');
const ARQ_CLUBES = path.join(RAIZ, 'packages/data/src/clubes.ts');
const ARQ_ASTROS = path.join(RAIZ, 'packages/data/src/astros.ts');
const ANO_BASE = 2025; // idades da base são "idade em 2025"
const ANO_DADOS = Number(process.env.ANO_DADOS ?? 2026); // ano em que a planilha foi feita
const EURO = Number(process.env.EURO ?? 6.2); // cotação para valor_eur

const POSICOES = ['GOL', 'LD', 'ZAG', 'LE', 'VOL', 'MC', 'MEI', 'PE', 'PD', 'ATA'];
const SINONIMOS_POS = {
  G: 'GOL', GK: 'GOL', GOLEIRO: 'GOL', LAT: 'LD', 'LATERAL-DIREITO': 'LD', LATERALDIREITO: 'LD', RB: 'LD',
  'LATERAL-ESQUERDO': 'LE', LATERALESQUERDO: 'LE', LB: 'LE', Z: 'ZAG', CB: 'ZAG', ZAGUEIRO: 'ZAG', D: 'ZAG',
  V: 'VOL', DM: 'VOL', CDM: 'VOL', VOLANTE: 'VOL', M: 'MC', CM: 'MC', MEIA: 'MEI', AM: 'MEI', CAM: 'MEI',
  LW: 'PE', PONTAESQUERDA: 'PE', 'PONTA-ESQUERDA': 'PE', RW: 'PD', PONTADIREITA: 'PD', 'PONTA-DIREITA': 'PD',
  F: 'ATA', ST: 'ATA', CF: 'ATA', A: 'ATA', ATACANTE: 'ATA', CENTROAVANTE: 'ATA',
};
const CARACTERISTICAS = ['reflexo', 'colocacao', 'penalti', 'saida', 'desarme', 'marcacao', 'cabeceio', 'velocidade',
  'cruzamento', 'passe', 'armacao', 'resistencia', 'drible', 'finalizacao'];

// ---------- utilidades ----------
const normalizar = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const num = (s) => {
  if (s === undefined || s === null) return NaN;
  let t = String(s).trim().replace(/[R$€\s]/g, '');
  if (!t) return NaN;
  const mult = /mi$/i.test(t) || /m$/i.test(t) ? 1e6 : /mil$/i.test(t) || /k$/i.test(t) ? 1e3 : 1;
  t = t.replace(/(mi|mil|m|k)$/i, '');
  if (/,\d{1,2}$/.test(t) || (t.includes(',') && !t.includes('.'))) t = t.replace(/\./g, '').replace(',', '.');
  else t = t.replace(/,/g, '');
  return Number(t) * mult;
};
const limitar = (v, a, b) => Math.max(a, Math.min(b, Math.round(v)));
function arredondar(v) {
  const ordem = Math.pow(10, Math.max(3, Math.floor(Math.log10(Math.max(v, 1))) - 1));
  return Math.round(v / ordem) * ordem;
}
/** Mesma fórmula do motor (valorDeMercado em gerador.ts). */
function valorDeMercado(forca, idade) {
  let v = 20_000 * Math.pow(1.16, forca - 40);
  if (idade <= 21) v *= 1.6;
  else if (idade <= 24) v *= 1.3;
  else if (idade >= 34) v *= 0.3;
  else if (idade >= 31) v *= 0.6;
  return arredondar(Math.max(v, 10_000));
}

/** Lê CSV com aspas, separador ; ou , detectado pelo cabeçalho. */
function lerCsv(texto) {
  texto = texto.replace(/^\uFEFF/, '');
  const primeira = texto.split(/\r?\n/, 1)[0];
  const sep = (primeira.match(/;/g) ?? []).length >= (primeira.match(/,/g) ?? []).length ? ';' : primeira.includes('\t') ? '\t' : ',';
  const linhas = [];
  let campo = '', linha = [], aspas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (aspas) {
      if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') aspas = false;
      else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === sep) { linha.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && texto[i + 1] === '\n') i++;
      linha.push(campo); campo = '';
      if (linha.some((x) => x.trim())) linhas.push(linha);
      linha = [];
    } else campo += c;
  }
  linha.push(campo);
  if (linha.some((x) => x.trim())) linhas.push(linha);
  const cab = linhas.shift().map((h) => normalizar(h).replace(/ /g, '_'));
  return linhas.map((l, i) => ({ _linha: i + 2, ...Object.fromEntries(cab.map((h, k) => [h, (l[k] ?? '').trim()])) }));
}
const col = (r, ...nomes) => { for (const n of nomes) if (r[n] !== undefined && r[n] !== '') return r[n]; return ''; };

// ---------- base atual ----------
const fonteElencos = fs.readFileSync(ARQ_ELENCOS, 'utf8');
const atuais = fonteElencos.split('\n').filter((l) => l.trim().startsWith('["')).map((l) => JSON.parse(l.trim().replace(/,$/, '')));
const nivelDoClube = new Map();
for (const [, bloco, nivel] of fs.readFileSync(ARQ_DIVISOES, 'utf8').matchAll(/nivel: (\d)[\s\S]*?clubeIds: \[([\s\S]*?)\]/g).map((m) => [m[0], m[2], Number(m[1])]))
  for (const id of bloco.match(/'([^']+)'/g) ?? []) nivelDoClube.set(id.slice(1, -1), nivel);
const clubePorNome = new Map();
for (const m of fs.readFileSync(ARQ_CLUBES, 'utf8').matchAll(/\{ id: '([^']+)', nome: '([^']+)', sigla: '([^']+)'/g)) {
  clubePorNome.set(normalizar(m[1]), m[1]);
  clubePorNome.set(normalizar(m[2]), m[1]);
  clubePorNome.set(normalizar(m[3]), m[1]);
}
const astrosBase = new Set([...fs.readFileSync(ARQ_ASTROS, 'utf8').matchAll(/'([^']+)'/g)].map((m) => m[1]));

// ---------- fórmula de força ----------
/** Nota média (escala SofaScore 6–8) → força na escala do jogo, como se fosse Série A. */
const PONTOS_NOTA = [[5.8, 50], [6.3, 60], [6.6, 67], [6.8, 72], [7.0, 76], [7.2, 80], [7.4, 84], [7.6, 88], [8.0, 92], [8.5, 95]];
function forcaDaNota(nota) {
  if (nota <= PONTOS_NOTA[0][0]) return PONTOS_NOTA[0][1] - (PONTOS_NOTA[0][0] - nota) * 20;
  for (let i = 1; i < PONTOS_NOTA.length; i++) {
    const [n1, f1] = PONTOS_NOTA[i - 1], [n2, f2] = PONTOS_NOTA[i];
    if (nota <= n2) return f1 + ((nota - n1) / (n2 - n1)) * (f2 - f1);
  }
  return 95;
}
/** Notas em divisões mais fracas valem menos (o adversário é mais fraco). */
const DESCONTO_DIVISAO = { 1: 0, 2: 6, 3: 11 };
/** Força "esperada" de um jogador desconhecido em cada divisão. */
const MEDIA_DIVISAO = { 1: 72, 2: 64, 3: 58 };
/** Bônus de potencial pela idade. */
const potencialPelaIdade = (idade) => (idade <= 18 ? 12 : idade <= 20 ? 10 : idade <= 21 ? 8 : idade <= 22 ? 6 : idade <= 23 ? 5 : idade <= 24 ? 3 : idade <= 25 ? 2 : idade <= 26 ? 1 : 0);

/** Características pelas estatísticas por jogo (quando a planilha tiver). */
function caracteristicasDasEstatisticas(pos, r, jogos) {
  if (!(jogos > 0)) return [];
  const pj = (k) => num(col(r, k)) / jogos;
  const candidatos = [];
  const add = (c, v) => Number.isFinite(v) && v > 0 && candidatos.push([c, v]);
  if (pos === 'GOL') {
    add('reflexo', pj('defesas') / 3);
    add('penalti', num(col(r, 'penaltis_defendidos')) / 1.5);
    add('saida', pj('saidas') / 1.2);
  } else {
    add('finalizacao', pj('gols') / (pos === 'ATA' ? 0.45 : 0.25));
    add('passe', pj('assistencias') / 0.25);
    add('armacao', pj('passes_decisivos') / 1.6);
    add('drible', pj('dribles') / 1.5);
    add('desarme', pj('desarmes') / (pos === 'ZAG' || pos === 'VOL' ? 2.2 : 1.8));
    add('cabeceio', pj('duelos_aereos') / 2.5);
    add('marcacao', pj('interceptacoes') / 1.4);
    add('cruzamento', pj('cruzamentos') / 1.2);
  }
  return candidatos.filter(([, v]) => v >= 1).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([c]) => c);
}

// ---------- importação ----------
const args = process.argv.slice(2);
const simular = args.includes('--simular');
const arquivos = args.filter((a) => !a.startsWith('--'));
if (!arquivos.length) {
  console.error('Uso: node tools/importar-elencos.mjs <arquivo.csv> [...] [--simular]   (formato em tools/ELENCOS.md)');
  process.exit(1);
}

const erros = [];
const avisos = [];
const novos = new Map(); // clubeId -> linhas
const relatorio = [];
for (const arq of arquivos) {
  for (const r of lerCsv(fs.readFileSync(arq, 'utf8'))) {
    const onde = `${path.basename(arq)}:${r._linha}`;
    const clubeTxt = col(r, 'clube', 'time', 'equipe');
    const clubeId = clubePorNome.get(normalizar(clubeTxt));
    if (!clubeId) { erros.push(`${onde}: clube "${clubeTxt}" não encontrado (use o id, o nome ou a sigla de clubes.ts)`); continue; }
    const nome = col(r, 'nome', 'jogador');
    if (!nome) { erros.push(`${onde}: sem nome`); continue; }
    const posTxt = col(r, 'posicao', 'pos').toUpperCase().replace(/\s/g, '');
    const pos = POSICOES.includes(posTxt) ? posTxt : SINONIMOS_POS[posTxt];
    if (!pos) { erros.push(`${onde}: posição "${posTxt}" inválida (use ${POSICOES.join(', ')})`); continue; }
    const idade = num(col(r, 'idade'));
    if (!(idade >= 14 && idade <= 45)) { erros.push(`${onde}: idade inválida`); continue; }
    const nivel = nivelDoClube.get(clubeId) ?? 3;
    const antigo = atuais.find((a) => a[0] === clubeId && normalizar(a[1]) === normalizar(nome));

    // Força: valor manual > nota média (com divisão e minutos) > base atual > média da divisão.
    let forca = num(col(r, 'forca'));
    let origem = 'manual';
    const nota = num(col(r, 'nota', 'nota_media', 'rating'));
    const minutos = num(col(r, 'minutos', 'min'));
    const jogos = num(col(r, 'jogos', 'partidas'));
    if (!Number.isFinite(forca)) {
      const anterior = antigo ? antigo[5] : MEDIA_DIVISAO[nivel] - 3;
      if (Number.isFinite(nota)) {
        const pelaNota = forcaDaNota(nota) - DESCONTO_DIVISAO[nivel] + (pos === 'GOL' ? -1 : 0);
        // Poucos minutos = nota pouco confiável: puxa para a referência anterior.
        const peso = Number.isFinite(minutos) ? Math.min(1, minutos / 1200) : Number.isFinite(jogos) ? Math.min(1, jogos / 15) : 0.6;
        forca = peso * pelaNota + (1 - peso) * anterior;
        origem = `nota ${nota.toFixed(2)}${peso < 1 ? ` (peso ${Math.round(peso * 100)}%)` : ''}`;
      } else {
        forca = anterior;
        origem = antigo ? 'base atual' : 'média da divisão';
        if (!antigo) avisos.push(`${onde}: ${nome} sem nota nem força: usei a média da divisão`);
      }
    }
    forca = limitar(forca, 35, 95);
    const idade25 = Math.round(idade - (ANO_DADOS - ANO_BASE));
    let potencial = num(col(r, 'potencial'));
    if (!Number.isFinite(potencial)) potencial = forca + potencialPelaIdade(idade);
    potencial = limitar(Math.max(forca, potencial), forca, 97);
    const eur = num(col(r, 'valor_eur', 'valor_euro'));
    const brl = num(col(r, 'valor', 'valor_rs'));
    const valor = Number.isFinite(brl) ? arredondar(brl) : Number.isFinite(eur) ? arredondar(eur * EURO) : valorDeMercado(forca, idade);
    const contrato = num(col(r, 'contrato', 'contrato_ate')) || (antigo ? antigo[8] : ANO_DADOS + 1 + (idade < 30 ? 1 : 0));
    const nacionalidade = col(r, 'nacionalidade', 'pais') || (antigo ? antigo[4] : 'Brasil');
    let carac = col(r, 'caracteristicas')
      .split(/[|/+]/).map((c) => normalizar(c).replace(/ /g, '')).filter(Boolean)
      .map((c) => CARACTERISTICAS.find((k) => k === c || normalizar(k).startsWith(c.slice(0, 4))));
    if (carac.some((c) => !c)) avisos.push(`${onde}: característica desconhecida ignorada (válidas: ${CARACTERISTICAS.join(', ')})`);
    carac = carac.filter(Boolean);
    if (!carac.length) carac = caracteristicasDasEstatisticas(pos, r, jogos);
    const astro = /^(s|sim|x|1|true|yes)$/i.test(col(r, 'astro'));
    if (astro) astrosBase.add(nome);

    const linha = [clubeId, nome, pos, idade25, nacionalidade, forca, potencial, valor, contrato];
    if (carac.length) linha.push([...new Set(carac)].slice(0, 2));
    if (!novos.has(clubeId)) novos.set(clubeId, []);
    novos.get(clubeId).push(linha);
    relatorio.push(`${clubeId.padEnd(16)} ${nome.padEnd(26)} ${pos.padEnd(3)} ${String(idade).padStart(2)}a  força ${String(forca).padStart(2)}${antigo ? ` (era ${antigo[5]})` : ' (novo)'}  pot ${potencial}  ← ${origem}`);
  }
}

console.log(relatorio.join('\n'));
for (const [id, l] of novos) if (l.length < 16) avisos.push(`${id}: só ${l.length} jogadores — o jogo completa com jovens da base`);
if (avisos.length) console.log('\nAvisos:\n  ' + avisos.join('\n  '));
if (erros.length) {
  console.error('\nErros (nada foi gravado):\n  ' + erros.join('\n  '));
  process.exit(1);
}

// Grava: mantém a ordem dos clubes atuais; clubes novos vão para o fim.
const ordem = [...new Set([...atuais.map((a) => a[0]), ...novos.keys()])];
const final = ordem.flatMap((id) => novos.get(id) ?? atuais.filter((a) => a[0] === id));
const cabecalho = fonteElencos.slice(0, fonteElencos.indexOf('export const ELENCOS_REAIS'));
const tipo = 'export const ELENCOS_REAIS: [string, string, string, number, string, number, number, number, number, string[]?][] = [';
const saida = `${cabecalho}${tipo}\n${final.map((l) => '  ' + JSON.stringify(l) + ',').join('\n')}\n];\n`;
console.log(`\n${novos.size} clube(s) atualizado(s), ${[...novos.values()].reduce((s, l) => s + l.length, 0)} jogadores. Base total: ${final.length}.`);
if (simular) {
  console.log('(--simular: nada foi gravado)');
} else {
  fs.writeFileSync(ARQ_ELENCOS, saida);
  const astrosTxt = fs.readFileSync(ARQ_ASTROS, 'utf8');
  const lista = [...astrosBase].sort((a, b) => a.localeCompare(b, 'pt-BR')).map((n) => `  '${n.replace(/'/g, "\\'")}',`).join('\n');
  fs.writeFileSync(ARQ_ASTROS, astrosTxt.replace(/new Set\(\[[\s\S]*?\]\)/, `new Set([\n${lista}\n])`));
  console.log('Gravado em packages/data/src/elencos-reais.ts (e astros.ts).');
}
