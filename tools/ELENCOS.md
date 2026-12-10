# Elencos reais: como montar a planilha

Uma linha por jogador. Salve como **CSV** (no Excel: *Salvar como → CSV (separado por ponto e vírgula)*).
Pode ser um arquivo por clube ou tudo num arquivo só. Cada clube que aparece na planilha tem o
elenco inteiro **substituído**; os outros clubes ficam como estão.

```bash
node tools/importar-elencos.mjs planilhas/*.csv --simular   # confere sem gravar
node tools/importar-elencos.mjs planilhas/*.csv             # grava
```

## Colunas

| coluna | obrigatória | exemplo | observação |
|---|---|---|---|
| `clube` | sim | `Grêmio` | nome, id (`gremio`) ou sigla (`GRE`) de `packages/data/src/clubes.ts` |
| `nome` | sim | `Arthur` | nome como aparece na TV |
| `posicao` | sim | `MC` | GOL, LD, ZAG, LE, VOL, MC, MEI, PE, PD, ATA (aceita também GK, CB, ST…) |
| `idade` | sim | `30` | idade hoje |
| `nacionalidade` | não | `Uruguai` | padrão: Brasil |
| `nota` | recomendada | `7,05` | **nota média do SofaScore** na temporada |
| `jogos` | recomendada | `25` | jogos na temporada |
| `minutos` | recomendada | `1900` | minutos jogados (dá o peso da nota) |
| `valor_eur` | não | `4,5 mi` | valor do Transfermarkt em euros (convertido a R$ 6,20) |
| `valor` | não | `28000000` | ou o valor direto em reais |
| `contrato` | não | `2028` | ano do fim do contrato |
| `astro` | não | `sim` | estrela **roxa**: astro internacional |
| `forca` | não | `84` | força manual: ignora a nota |
| `potencial` | não | `90` | potencial manual |
| `caracteristicas` | não | `passe\|armacao` | até 2: reflexo, colocacao, penalti, saida, desarme, marcacao, cabeceio, velocidade, cruzamento, passe, armacao, resistencia, drible, finalizacao |
| `gols`, `assistencias`, `dribles`, `desarmes`, `duelos_aereos`, `interceptacoes`, `cruzamentos`, `passes_decisivos`, `defesas`, `penaltis_defendidos` | não | `12` | totais na temporada; sem a coluna `caracteristicas`, viram características (ex.: muitos gols por jogo → Finalização) |

Números aceitam vírgula (`7,05`), ponto e sufixos (`4,5 mi`, `800 mil`).

## Como a força é calculada

1. **Nota média → força** (escala da Série A):
   6,3 → 60 · 6,6 → 67 · 6,8 → 72 · 7,0 → 76 · 7,2 → 80 · 7,4 → 84 · 7,6 → 88 · 8,0 → 92.
2. **Divisão**: a mesma nota vale menos em divisão mais fraca: Série B −6, Série C −11.
3. **Minutos**: com menos de 1200 minutos a nota é pouco confiável e é misturada com a força
   anterior do jogador (ou com a média da divisão, se ele é novo). Ex.: 210 minutos → 18% nota, 82% referência.
4. **Goleiro**: −1 (o SofaScore costuma dar nota um pouco mais alta para goleiros).
5. **Potencial** = força + bônus pela idade: 18 anos +12, 20 +10, 21 +8, 22 +6, 23 +5, 24 +3, 25 +2, 26 +1.
   Potencial **80 ou mais** ganha a estrela **dourada**.

A coluna `forca` sempre vence a fórmula: use-a para corrigir quem ficou fora da realidade.
O importador mostra, para cada jogador, a força nova e a antiga, para você conferir.
