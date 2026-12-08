import type { Clube } from '@footboss/engine';

type ClubeSeed = Omit<Clube, 'caixa'>;

/**
 * Base editável de clubes. Reputação (1–100) define a força do elenco gerado
 * e as finanças iniciais. Ajuste à vontade, como nos arquivos de dados do
 * Brasfoot clássico.
 */
// prettier-ignore
export const SERIE_A: ClubeSeed[] = [
  { id: 'atletico-mg', nome: 'Atlético Mineiro', sigla: 'CAM', cidade: 'Belo Horizonte', estadio: 'Arena MRV', capacidade: 46000, reputacao: 82, cores: ['#000000', '#ffffff'] },
  { id: 'bahia', nome: 'Bahia', sigla: 'BAH', cidade: 'Salvador', estadio: 'Arena Fonte Nova', capacidade: 47900, reputacao: 76, cores: ['#0052a5', '#e30613'] },
  { id: 'botafogo', nome: 'Botafogo', sigla: 'BOT', cidade: 'Rio de Janeiro', estadio: 'Nilton Santos', capacidade: 44600, reputacao: 85, cores: ['#000000', '#ffffff'] },
  { id: 'ceara', nome: 'Ceará', sigla: 'CEA', cidade: 'Fortaleza', estadio: 'Castelão', capacidade: 63900, reputacao: 66, cores: ['#000000', '#ffffff'] },
  { id: 'corinthians', nome: 'Corinthians', sigla: 'COR', cidade: 'São Paulo', estadio: 'Neo Química Arena', capacidade: 49200, reputacao: 80, cores: ['#000000', '#ffffff'] },
  { id: 'cruzeiro', nome: 'Cruzeiro', sigla: 'CRU', cidade: 'Belo Horizonte', estadio: 'Mineirão', capacidade: 61900, reputacao: 81, cores: ['#003b8e', '#ffffff'] },
  { id: 'flamengo', nome: 'Flamengo', sigla: 'FLA', cidade: 'Rio de Janeiro', estadio: 'Maracanã', capacidade: 78800, reputacao: 92, cores: ['#c4161c', '#000000'] },
  { id: 'fluminense', nome: 'Fluminense', sigla: 'FLU', cidade: 'Rio de Janeiro', estadio: 'Maracanã', capacidade: 78800, reputacao: 77, cores: ['#7a0026', '#00613c'] },
  { id: 'fortaleza', nome: 'Fortaleza', sigla: 'FOR', cidade: 'Fortaleza', estadio: 'Castelão', capacidade: 63900, reputacao: 72, cores: ['#004b9b', '#e30613'] },
  { id: 'gremio', nome: 'Grêmio', sigla: 'GRE', cidade: 'Porto Alegre', estadio: 'Arena do Grêmio', capacidade: 55600, reputacao: 76, cores: ['#0d80bf', '#000000'] },
  { id: 'internacional', nome: 'Internacional', sigla: 'INT', cidade: 'Porto Alegre', estadio: 'Beira-Rio', capacidade: 50100, reputacao: 78, cores: ['#e30613', '#ffffff'] },
  { id: 'juventude', nome: 'Juventude', sigla: 'JUV', cidade: 'Caxias do Sul', estadio: 'Alfredo Jaconi', capacidade: 19900, reputacao: 60, cores: ['#009640', '#ffffff'] },
  { id: 'mirassol', nome: 'Mirassol', sigla: 'MIR', cidade: 'Mirassol', estadio: 'Maião', capacidade: 15000, reputacao: 64, cores: ['#ffd700', '#00843d'] },
  { id: 'palmeiras', nome: 'Palmeiras', sigla: 'PAL', cidade: 'São Paulo', estadio: 'Allianz Parque', capacidade: 43700, reputacao: 90, cores: ['#006437', '#ffffff'] },
  { id: 'bragantino', nome: 'Red Bull Bragantino', sigla: 'RBB', cidade: 'Bragança Paulista', estadio: 'Nabi Abi Chedid', capacidade: 17000, reputacao: 72, cores: ['#ffffff', '#e30613'] },
  { id: 'santos', nome: 'Santos', sigla: 'SAN', cidade: 'Santos', estadio: 'Vila Belmiro', capacidade: 16000, reputacao: 72, cores: ['#ffffff', '#000000'] },
  { id: 'sao-paulo', nome: 'São Paulo', sigla: 'SAO', cidade: 'São Paulo', estadio: 'Morumbis', capacidade: 66800, reputacao: 80, cores: ['#e30613', '#000000'] },
  { id: 'sport', nome: 'Sport', sigla: 'SPT', cidade: 'Recife', estadio: 'Ilha do Retiro', capacidade: 26400, reputacao: 60, cores: ['#e30613', '#000000'] },
  { id: 'vasco', nome: 'Vasco da Gama', sigla: 'VAS', cidade: 'Rio de Janeiro', estadio: 'São Januário', capacidade: 21900, reputacao: 72, cores: ['#000000', '#ffffff'] },
  { id: 'vitoria', nome: 'Vitória', sigla: 'VIT', cidade: 'Salvador', estadio: 'Barradão', capacidade: 30600, reputacao: 62, cores: ['#e30613', '#000000'] },
];

// prettier-ignore
export const SERIE_B: ClubeSeed[] = [
  { id: 'amazonas', nome: 'Amazonas', sigla: 'AMA', cidade: 'Manaus', estadio: 'Carlos Zamith', capacidade: 6000, reputacao: 40, cores: ['#ffd700', '#000000'] },
  { id: 'america-mg', nome: 'América Mineiro', sigla: 'AME', cidade: 'Belo Horizonte', estadio: 'Independência', capacidade: 23000, reputacao: 52, cores: ['#00843d', '#000000'] },
  { id: 'athletic', nome: 'Athletic', sigla: 'ATH', cidade: 'São João del-Rei', estadio: 'Joaquim Portugal', capacidade: 6000, reputacao: 36, cores: ['#000000', '#ffffff'] },
  { id: 'athletico-pr', nome: 'Athletico Paranaense', sigla: 'CAP', cidade: 'Curitiba', estadio: 'Ligga Arena', capacidade: 42300, reputacao: 62, cores: ['#e30613', '#000000'] },
  { id: 'atletico-go', nome: 'Atlético Goianiense', sigla: 'ACG', cidade: 'Goiânia', estadio: 'Antônio Accioly', capacidade: 12500, reputacao: 50, cores: ['#e30613', '#000000'] },
  { id: 'avai', nome: 'Avaí', sigla: 'AVA', cidade: 'Florianópolis', estadio: 'Ressacada', capacidade: 17800, reputacao: 46, cores: ['#0052a5', '#ffffff'] },
  { id: 'botafogo-sp', nome: 'Botafogo-SP', sigla: 'BFC', cidade: 'Ribeirão Preto', estadio: 'Santa Cruz', capacidade: 29200, reputacao: 40, cores: ['#e30613', '#000000'] },
  { id: 'chapecoense', nome: 'Chapecoense', sigla: 'CHA', cidade: 'Chapecó', estadio: 'Arena Condá', capacidade: 20000, reputacao: 48, cores: ['#00843d', '#ffffff'] },
  { id: 'coritiba', nome: 'Coritiba', sigla: 'CFC', cidade: 'Curitiba', estadio: 'Couto Pereira', capacidade: 40500, reputacao: 56, cores: ['#00613c', '#ffffff'] },
  { id: 'crb', nome: 'CRB', sigla: 'CRB', cidade: 'Maceió', estadio: 'Rei Pelé', capacidade: 17000, reputacao: 42, cores: ['#e30613', '#ffffff'] },
  { id: 'criciuma', nome: 'Criciúma', sigla: 'CRI', cidade: 'Criciúma', estadio: 'Heriberto Hülse', capacidade: 19300, reputacao: 48, cores: ['#ffd700', '#000000'] },
  { id: 'cuiaba', nome: 'Cuiabá', sigla: 'CUI', cidade: 'Cuiabá', estadio: 'Arena Pantanal', capacidade: 44000, reputacao: 52, cores: ['#00843d', '#ffd700'] },
  { id: 'ferroviaria', nome: 'Ferroviária', sigla: 'FER', cidade: 'Araraquara', estadio: 'Fonte Luminosa', capacidade: 20000, reputacao: 38, cores: ['#7a0026', '#ffffff'] },
  { id: 'goias', nome: 'Goiás', sigla: 'GOI', cidade: 'Goiânia', estadio: 'Serrinha', capacidade: 14500, reputacao: 52, cores: ['#00843d', '#ffffff'] },
  { id: 'novorizontino', nome: 'Novorizontino', sigla: 'NOV', cidade: 'Novo Horizonte', estadio: 'Jorge Ismael de Biasi', capacidade: 16000, reputacao: 46, cores: ['#ffd700', '#000000'] },
  { id: 'operario-pr', nome: 'Operário-PR', sigla: 'OPE', cidade: 'Ponta Grossa', estadio: 'Germano Krüger', capacidade: 10600, reputacao: 40, cores: ['#000000', '#ffffff'] },
  { id: 'paysandu', nome: 'Paysandu', sigla: 'PAY', cidade: 'Belém', estadio: 'Curuzu', capacidade: 16200, reputacao: 44, cores: ['#0099d8', '#ffffff'] },
  { id: 'remo', nome: 'Remo', sigla: 'REM', cidade: 'Belém', estadio: 'Baenão', capacidade: 13800, reputacao: 46, cores: ['#00205b', '#ffffff'] },
  { id: 'vila-nova', nome: 'Vila Nova', sigla: 'VIL', cidade: 'Goiânia', estadio: 'OBA', capacidade: 11800, reputacao: 44, cores: ['#e30613', '#ffffff'] },
  { id: 'volta-redonda', nome: 'Volta Redonda', sigla: 'VRE', cidade: 'Volta Redonda', estadio: 'Raulino de Oliveira', capacidade: 18200, reputacao: 36, cores: ['#ffd700', '#000000'] },
];

// prettier-ignore
export const SERIE_C: ClubeSeed[] = [
  { id: 'abc', nome: 'ABC', sigla: 'ABC', cidade: 'Natal', estadio: 'Frasqueirão', capacidade: 18000, reputacao: 34, cores: ['#000000', '#ffffff'] },
  { id: 'anapolis', nome: 'Anápolis', sigla: 'ANA', cidade: 'Anápolis', estadio: 'Jonas Duarte', capacidade: 13000, reputacao: 22, cores: ['#e30613', '#ffffff'] },
  { id: 'botafogo-pb', nome: 'Botafogo-PB', sigla: 'BPB', cidade: 'João Pessoa', estadio: 'Almeidão', capacidade: 25000, reputacao: 28, cores: ['#000000', '#ffffff'] },
  { id: 'brusque', nome: 'Brusque', sigla: 'BRU', cidade: 'Brusque', estadio: 'Augusto Bauer', capacidade: 5000, reputacao: 28, cores: ['#e30613', '#ffd700'] },
  { id: 'caxias', nome: 'Caxias', sigla: 'CAX', cidade: 'Caxias do Sul', estadio: 'Centenário', capacidade: 22000, reputacao: 28, cores: ['#7a0026', '#ffffff'] },
  { id: 'confianca', nome: 'Confiança', sigla: 'CON', cidade: 'Aracaju', estadio: 'Batistão', capacidade: 15500, reputacao: 26, cores: ['#0052a5', '#ffffff'] },
  { id: 'csa', nome: 'CSA', sigla: 'CSA', cidade: 'Maceió', estadio: 'Rei Pelé', capacidade: 17000, reputacao: 32, cores: ['#0052a5', '#ffffff'] },
  { id: 'figueirense', nome: 'Figueirense', sigla: 'FIG', cidade: 'Florianópolis', estadio: 'Orlando Scarpelli', capacidade: 19500, reputacao: 34, cores: ['#000000', '#ffffff'] },
  { id: 'floresta', nome: 'Floresta', sigla: 'FLO', cidade: 'Fortaleza', estadio: 'Presidente Vargas', capacidade: 20000, reputacao: 22, cores: ['#00843d', '#ffffff'] },
  { id: 'guarani', nome: 'Guarani', sigla: 'GUA', cidade: 'Campinas', estadio: 'Brinco de Ouro', capacidade: 29100, reputacao: 36, cores: ['#00843d', '#ffffff'] },
  { id: 'itabaiana', nome: 'Itabaiana', sigla: 'ITA', cidade: 'Itabaiana', estadio: 'Etelvino Mendonça', capacidade: 10000, reputacao: 20, cores: ['#0052a5', '#e30613'] },
  { id: 'ituano', nome: 'Ituano', sigla: 'ITU', cidade: 'Itu', estadio: 'Novelli Júnior', capacidade: 18500, reputacao: 30, cores: ['#e30613', '#000000'] },
  { id: 'londrina', nome: 'Londrina', sigla: 'LON', cidade: 'Londrina', estadio: 'Café', capacidade: 30000, reputacao: 30, cores: ['#0099d8', '#ffffff'] },
  { id: 'maringa', nome: 'Maringá', sigla: 'MAR', cidade: 'Maringá', estadio: 'Willie Davids', capacidade: 21600, reputacao: 24, cores: ['#000000', '#ffffff'] },
  { id: 'nautico', nome: 'Náutico', sigla: 'NAU', cidade: 'Recife', estadio: 'Aflitos', capacidade: 22800, reputacao: 34, cores: ['#e30613', '#ffffff'] },
  { id: 'ponte-preta', nome: 'Ponte Preta', sigla: 'PON', cidade: 'Campinas', estadio: 'Moisés Lucarelli', capacidade: 19700, reputacao: 36, cores: ['#000000', '#ffffff'] },
  { id: 'retro', nome: 'Retrô', sigla: 'RET', cidade: 'Camaragibe', estadio: 'Arena de Pernambuco', capacidade: 44300, reputacao: 22, cores: ['#0052a5', '#ffd700'] },
  { id: 'sao-bernardo', nome: 'São Bernardo', sigla: 'SBE', cidade: 'São Bernardo do Campo', estadio: '1º de Maio', capacidade: 15000, reputacao: 28, cores: ['#ffd700', '#000000'] },
  { id: 'tombense', nome: 'Tombense', sigla: 'TOM', cidade: 'Tombos', estadio: 'Antônio Guimarães', capacidade: 3000, reputacao: 24, cores: ['#e30613', '#ffffff'] },
  { id: 'ypiranga', nome: 'Ypiranga', sigla: 'YPI', cidade: 'Erechim', estadio: 'Colosso da Lagoa', capacidade: 22000, reputacao: 26, cores: ['#00843d', '#ffd700'] },
];
