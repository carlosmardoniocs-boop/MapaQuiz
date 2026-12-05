// ============================================================
// estado.js — estado global + constantes
// ============================================================

export const JOGO_ATUAL = 'spaece_portugues';

export const TILE = 40;
export const VELOCIDADE = 4;
export const PASSOS_POR_MINQUIZ = 10;
export const CHANCE_MINQUIZ = 0.005;

// Meta global padrão (pode ser sobrescrita por META_GLOBAL: em qualquer mapa)
export const META_GLOBAL_PADRAO = 10;

// Símbolos
export const SIMB = {
  PAREDE: '#',
  CHAO: '.',
  SPAWN: '@',
  SAIDA: '!',
  FRAGMENTO_LOCAL: '+',       // conta para META: do mapa
  BARREIRA_LOCAL: ':',        // some com + do mapa
  FRAGMENTO_GLOBAL: '$',      // conta para META_GLOBAL
  BARREIRA_GLOBAL: '§',       // some com $ do jogo todo
  BARREIRA_PERGUNTA: '*',     // some ao acertar pergunta adjacente
  CHEFE: '&',
};

export const PORTAIS_EXTERNOS = 'ABCDEFGHIJKLMNO';
export const PORTAIS_INTERNOS = 'PQRSTUVWXYZ';
export const PERGUNTAS = 'abcdefghijklmno';
export const RESERVADO_COSMETICOS = 'pqrstuvwxyz';
export const NPCS = '123456';
export const MINIONS = '7890';

// Cores
export const CORES = {
  '#': '#555555',
  '.': '#ffffff',
  '*': '#000000',
  ':': '#8B4513',       // barreira local (marrom)
  '§': '#7800b4',       // barreira global (roxo)
  '+': '#ffdf00',       // fragmento local (amarelo)
  '$': '#ff8c00',       // fragmento global (laranja)
  '@': '#ffffff',
  '!': '#00d0a0',
  '&': '#c00080',
};

// Estado global mutável
export const estado = {
  mapa: [],
  nomeMapa: 'mapa_principal',
  nomeMapaArquivo: 'mapa_principal',
  personagem: { x: 100, y: 100 },
  pontuacao: 0,

  // Progresso local (por mapa)
  pontosLocais: {},              // { 'mapa_principal': 2, 'mapa_A': 1 }
  metaLocal: 0,                  // meta do mapa atual (vem de META:)

  // Progresso global (jogo todo)
  pontosGlobais: 0,
  metaGlobal: META_GLOBAL_PADRAO,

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
  respondidasPorLetra: {},
  passos: 0,
  miniquizRespondidas: new Set(),
  metadados: {},
  cacheMapas: {},
  cachePerguntas: {},
};
