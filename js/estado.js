// ============================================================
// estado.js — estado global + constantes
// ============================================================

export const JOGO_ATUAL = 'spaece_portugues';
export const TILE = 40;
export const VELOCIDADE = 4;
export const PASSOS_POR_MINQUIZ = 10;
export const CHANCE_MINQUIZ = 0.005;
export const META_GLOBAL_PADRAO = 10;

// Jogos disponíveis (pastas em jogos/). Adicione aqui quando criar novos.
export const JOGOS_DISPONIVEIS = [
  { id: 'spaece_portugues', nome: 'SPAECE Português' },
  // { id: 'spaece_matematica', nome: 'SPAECE Matemática' },
];

// Cores do quadrado (personagem)
export const CORES_PERSONAGEM = [
  '#3366ff',  // azul
  '#ff3333',  // vermelho
  '#33cc33',  // verde
  '#ffcc00',  // amarelo
  '#cc33ff',  // roxo
  '#ff6600',  // laranja
];

export const SIMB = {
  PAREDE: '#', CHAO: '.', SPAWN: '@', SAIDA: '!',
  FRAGMENTO_LOCAL: '+', BARREIRA_LOCAL: ':',
  FRAGMENTO_GLOBAL: '$', BARREIRA_GLOBAL: '§',
  BARREIRA_PERGUNTA: '*', CHEFE: '&',
};

export const PORTAIS_EXTERNOS = 'ABCDEFGHIJKLMNO';
export const PORTAIS_INTERNOS = 'PQRSTUVWXYZ';
export const PERGUNTAS = 'abcdefghijklmno';
export const RESERVADO_COSMETICOS = 'pqrstuvwxyz';
export const NPCS = '123456';
export const MINIONS = '7890';

export const CORES = {
  '#': '#555555', '.': '#ffffff', '*': '#000000',
  ':': '#8B4513', '§': '#7800b4', '+': '#ffdf00',
  '$': '#ff8c00', '@': '#ffffff', '!': '#00d0a0', '&': '#c00080',
};

// Sessão atual (turma, aluno, cor, jogo escolhido)
export const sessao = {
  turma: null,
  aluno: null,
  corPersonagem: '#3366ff',
  jogo: null,
};

// Estado do jogo
export const estado = {
  mapa: [],
  nomeMapa: 'mapa_principal',
  nomeMapaArquivo: 'mapa_principal',
  personagem: { x: 100, y: 100 },
  pontuacao: 0,

  pontosLocais: {},
  metaLocal: 0,
  pontosGlobais: 0,
  metaGlobal: META_GLOBAL_PADRAO,

  teclas: { up: false, down: false, left: false, right: false },
  carregado: false,
  larguraView: 640,
  alturaView: 360,
  escala: 1,
  emTransicao: false,
  cooldownPergunta: 0,
  tileAnterior: null,
  portalAtivo: null,
  pilhaRetorno: [],
  perguntaAberta: false,
  respondidas: new Set(),
  respondidasPorLetra: {},
  passos: 0,
  miniquizRespondidas: new Set(),
  metadados: {},
  cacheMapas: {},
  cachePerguntas: {},
};
