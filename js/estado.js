// ============================================================
// estado.js — estado global + constantes
// ============================================================

export const JOGO_ATUAL = 'spaece_portugues';  // pasta dentro de jogos/

export const TILE = 40;
export const VELOCIDADE = 4;
export const PASSOS_POR_MINQUIZ = 10;
export const CHANCE_MINQUIZ = 0.005;

// Símbolos reservados
export const SIMB = {
  PAREDE: '#',
  CHAO: '.',
  SPAWN: '@',
  SAIDA: '!',
  PONTO: '$',
  BARREIRA_PERGUNTA: '*',
  BARREIRA_FINAL: '§',
  CHEFE: '&',
};

export const PORTAIS_EXTERNOS = 'ABCDEFGHIJKLMNO';   // A-O
export const PORTAIS_INTERNOS = 'PQRSTUVWXYZ';       // P-Z
export const PERGUNTAS = 'abcdefghijklmno';           // a-o
export const RESERVADO_COSMETICOS = 'pqrstuvwxyz';    // p-z
export const NPCS = '123456';                         // 1-6
export const MINIONS = '7890';                        // 7-9 e 0

// Cores
export const CORES = {
  '#': '#555555',
  '.': '#ffffff',
  '*': '#000000',
  '§': '#7800b4',
  '$': '#ffdf00',
  '@': '#ffffff',
  '!': '#00d0a0',
  '&': '#c00080',
};

// Estado global mutável
export const estado = {
  mapa: [],
  nomeMapa: 'mapa_principal',
  personagem: { x: 100, y: 100 },
  pontuacao: 0,
  pontosColetados: 0,
  metaP: 5,
  teclas: { up: false, down: false, left: false, right: false },
  carregado: false,
  larguraView: 640,
  alturaView: 360,
  escala: 1,
  emTransicao: false,
  cooldownPortal: 0,
  cooldownPergunta: 0,
  tileAnterior: null,
  pilhaRetorno: [],
  perguntaAberta: false,
  respondidas: new Set(),
  passos: 0,
  miniquizRespondidas: new Set(),
  metadados: {},              // metadados do mapa atual
  cacheMapas: {},             // cache de mapas carregados
  cachePerguntas: {},         // cache de perguntas
  mapasDisponiveis: new Set(),// nomes de mapas descobertos
  nomeMapaArquivo: 'mapa_principal',
  respondidasPorLetra: {},
};
