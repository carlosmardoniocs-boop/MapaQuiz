// ============================================================
// estado.js — estado global + constantes
// ============================================================

export const TILE = 40;
export const VELOCIDADE = 4;
export const PASSOS_POR_MINQUIZ = 10;
export const CHANCE_MINQUIZ = 0.005;

// Configuração de desafio
export const HP_INIMIGO = { '7': 3, '8': 4, '9': 5, '0': 6 };
export const RAIO_ATENCAO = { '7': 1, '8': 2, '9': 3, '0': 4 };
export const PONTOS_MINION = { '7': 1, '8': 2, '9': 3, '0': 4 };
export const HP_CHEFE_PADRAO = 10;
export const PONTOS_CHEFE_PADRAO = 10;
export const RAIO_FALA_CHEFE = 5;
export const VIDA_INICIAL = 5;
export const CHANCES_INICIAIS = 3;

export const CORES_PERSONAGEM = [
  '#3366ff', '#ff3333', '#33cc33', '#ffcc00', '#cc33ff', '#ff6600',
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

// Sessão atual
export const sessao = {
  turma: null,
  aluno: null,
  corPersonagem: '#3366ff',
  jogo: null,
};

// Dados do jogo (vem do dados.txt)
export const dadosJogo = {
  nome: '',
  questoes: 0,
  pontos: 0,
  falas: '',
};

// Estado do jogo
export const estado = {
  mapa: [],
  nomeMapa: 'mapa_principal',
  nomeMapaArquivo: 'mapa_principal',
  personagem: { x: 100, y: 100 },
  pontuacao: 0,

  // Vida do jogador (global, −1 por derrota)
  vida: VIDA_INICIAL,
  vidaMax: VIDA_INICIAL,

  // Chances no desafio atual (resetam a cada desafio)
  chancesDesafio: CHANCES_INICIAIS,
  desafioAberto: false,

  // Inimigos no mapa atual
  inimigos: [],
  perseguindo: null,        // referência ao inimigo que está perseguindo

  pontosLocais: {},
  metaLocal: 0,
  pontosGlobais: 0,
  metaGlobal: 0,

  blocoAtual: null,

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

// Reinicia vida (chamado ao iniciar um novo jogo pelo menu)
export function reiniciarVida() {
  estado.vida = VIDA_INICIAL;
  estado.vidaMax = VIDA_INICIAL;
  estado.chancesDesafio = CHANCES_INICIAIS;
  estado.desafioAberto = false;
  estado.inimigos = [];
  estado.perseguindo = null;
}