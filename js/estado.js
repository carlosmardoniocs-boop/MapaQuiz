export const TILE = 40;
export const VELOCIDADE = 4;
export const VELOCIDADE_INIMIGO = 2;
export const VELOCIDADE_RETORNO = 1;
export const VELOCIDADE_PATRULHA = 1;
export const PASSOS_POR_MINQUIZ = 50;
export const CHANCE_MINQUIZ = 0.001;

export const HP_INIMIGO = { '7': 3, '8': 4, '9': 5, '0': 6 };
export const RAIO_ATENCAO = { '7': 3, '8': 3, '9': 3, '0': 3 };
export const PONTOS_MINION = { '7': 1, '8': 2, '9': 3, '0': 4 };
export const HP_CHEFE_PADRAO = 10;
export const PONTOS_CHEFE_PADRAO = 10;
export const RAIO_CHEFE_PADRAO = 5;   // raio de perseguição do chefe (antes era 999)
export const RAIO_FALA_CHEFE = 5;
export const VIDA_INICIAL = 5;
export const CHANCES_INICIAIS = 3;
export const META_REGIONAL_PADRAO = 0;

export const HITBOX = 28;
export const HITBOX_OFFSET = (TILE - HITBOX) / 2;
export const HITBOX_ENT = 30;
export const HITBOX_ENT_OFFSET = (TILE - HITBOX_ENT) / 2;

export const OPCOES_PERSONAGEM = [
  { nome: 'azul',     cor: '#3366ff' },
  { nome: 'vermelho', cor: '#ff3333' },
  { nome: 'amarelo',  cor: '#ffcc00' },
  { nome: 'verde',    cor: '#33cc33' },
  { nome: 'lilas',    cor: '#cc33ff' },
  { nome: 'laranja',  cor: '#ff6600' },
];

export const CORES_PERSONAGEM = OPCOES_PERSONAGEM.map(o => o.cor);

export const SPRITE_CONFIG = {
  cols: 3,
  rows: 4,
  rowOrder: ['down', 'left', 'right', 'up'],
  frameMs: 150,
  idleFrame: 0,
  frameSequence: [0, 1, 0, 2],
  // Ordem que o ícone no menu percorre (frente → lado → costas → outro lado)
  previewOrder: ['down', 'left', 'up', 'right'],
};

export const SIMB = {
  PAREDE: '#', CHAO: '.', SPAWN: '@', SAIDA: '!',
  FRAGMENTO_LOCAL: '+', BARREIRA_LOCAL: ':',
  FRAGMENTO_REGIONAL: '÷', BARREIRA_REGIONAL: '%',
  FRAGMENTO_GLOBAL: '$', BARREIRA_GLOBAL: '§',
  BARREIRA_PERGUNTA: '*', CHEFE: '&',
  PATRULHA: ',', FIXO: "'",
};

export const PORTAIS_EXTERNOS = 'ABCDEFGHIJKLMNO';
export const PORTAIS_INTERNOS = 'PQRSTUVWXYZ';
export const PERGUNTAS = 'abcdefghijklmno';
export const RESERVADO_COSMETICOS = 'pqrstuvwxyz';
export const NPCS = '123456';
export const MINIONS = '7890';

export const CORES = {
  '#': '#555555', '.': '#ffffff', '*': '#000000',
  ':': '#8B4513', '%': '#B8860B', '§': '#7800b4',
  '+': '#ffdf00', '÷': '#FFD700', '$': '#ff8c00',
  '@': '#ffffff', '!': '#00d0a0', '&': '#c00080',
};

export const sessao = {
  turma: null, aluno: null,
  corPersonagem: '#3366ff',
  corNome: 'azul',
  jogo: null,
};

export const dadosJogo = { nome: '', questoes: 0, pontos: 0, falas: '' };

export const estado = {
  mapa: [],
  nomeMapa: 'mapa_principal',
  nomeMapaArquivo: 'mapa_principal',
  blocoKeyAtual: '?',
  personagem: { x: 100, y: 100, direcao: 'down', frameAnim: 0, tempoAnim: 0, seqIdx: 0 },
  pontuacao: 0,
  vida: VIDA_INICIAL,
  vidaMax: VIDA_INICIAL,
  chancesDesafio: CHANCES_INICIAIS,
  desafioAberto: false,

  eixo: { x: 0, y: 0 },
  pausado: false,

  interacaoProxima: null,
  _falaAtual: null,
  _quizState: null,

  sprites: { personagens: {}, seres: {} },
  bustos: { personagens: {}, seres: {} },

  inimigos: [],
  perseguindo: null,
  pontosPatrulha: [],
  inimigosDerrotados: new Set(),
  inscricoesVistas: new Set(),
  portaisFalados: new Set(),
  introsVistas: new Set(),

  pontosLocais: {},
  metasLocais: {},
  pontosRegionais: {},
  metasRegionais: {},
  pontosGlobais: 0,
  metaGlobal: 0,

  blocoAtual: null,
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
  perguntasUsadas: {},
  metadados: {},
  metadadosListas: {},
  cacheMapas: {},
  cachePerguntas: {},
  tempoInicio: Date.now(),
  criadoEm: Date.now(),
  concluido: false,
};

export function reiniciarVida() {
  estado.vida = VIDA_INICIAL;
  estado.vidaMax = VIDA_INICIAL;
  estado.chancesDesafio = CHANCES_INICIAIS;
  estado.desafioAberto = false;
  estado.inimigos = [];
  estado.perseguindo = null;
  estado.perguntasUsadas = {};
  estado.inimigosDerrotados = new Set();
  estado.inscricoesVistas = new Set();
  estado.portaisFalados = new Set();
  estado.introsVistas = new Set();
  estado.pontosLocais = {};
  estado.metasLocais = {};
  estado.pontosRegionais = {};
  estado.metasRegionais = {};
  estado.blocoKeyAtual = '?';
  estado.tempoInicio = Date.now();
  estado.criadoEm = Date.now();
  estado.concluido = false;
  estado.eixo = { x: 0, y: 0 };
  estado.pausado = false;
  estado.interacaoProxima = null;
  estado._falaAtual = null;
  estado._quizState = null;
  estado.personagem.direcao = 'down';
  estado.personagem.frameAnim = SPRITE_CONFIG.idleFrame;
  estado.personagem.tempoAnim = 0;
  estado.personagem.seqIdx = 0;
}