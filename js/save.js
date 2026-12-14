// ============================================================
// save.js — persistência local (localStorage)
// ============================================================

import { estado, sessao } from './estado.js';

const PREFIXO = 'mapaquiz_save_';

function chaveSave(aluno, jogo, turma) {
  const t = turma || sessao.turma?.nome || 'sem_turma';
  return `${PREFIXO}${t}__${aluno}__${jogo}`;
}

export function temSave(aluno, jogo) {
  try {
    return localStorage.getItem(chaveSave(aluno, jogo)) !== null;
  } catch {
    return false;
  }
}

export function carregarSave(aluno, jogo) {
  try {
    const raw = localStorage.getItem(chaveSave(aluno, jogo));
    if (!raw) return null;
    const save = JSON.parse(raw);
    if (save.versao !== 2) return null;

    estado.concluido = save.concluido || false;
    estado.criadoEm = save.criadoEm || save.ultimaAtualizacao || Date.now();

    return save;
  } catch {
    return null;
  }
}

export function apagarSave(aluno, jogo, turmaExplicita) {
  try {
    localStorage.removeItem(chaveSave(aluno, jogo, turmaExplicita));
  } catch { /* ignora */ }
}

export function listarSaves() {
  const out = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k.startsWith(PREFIXO)) {
        try {
          const s = JSON.parse(localStorage.getItem(k));
          if (s.versao === 2) out.push(s);
        } catch { /* ignora */ }
      }
    }
  } catch { /* ignora */ }
  return out;
}

export function salvarSave() {
  if (!sessao.aluno || !sessao.jogo) return;
  if (estado.inimigos === undefined) return;

  // Preserva criadoEm do save anterior
  let criadoEmAnterior = null;
  try {
    const raw = localStorage.getItem(chaveSave(sessao.aluno, sessao.jogo));
    if (raw) {
      const ant = JSON.parse(raw);
      if (ant.versao === 2 && ant.criadoEm) criadoEmAnterior = ant.criadoEm;
    }
  } catch { /* ignora */ }

  const save = {
    versao: 2,
    aluno: sessao.aluno,
    turma: sessao.turma?.nome || '',
    jogo: sessao.jogo,
    corPersonagem: sessao.corPersonagem,

    // Metadados de sessão
    criadoEm: criadoEmAnterior || estado.criadoEm || Date.now(),
    ultimaAtualizacao: Date.now(),
    tempoJogadoMs: Date.now() - estado.tempoInicio,
    concluido: estado.concluido || false,

    // Progresso
    mapaAtual: estado.nomeMapaArquivo,
    mapaAtualTitulo: estado.nomeMapa,
    personagem: { x: estado.personagem.x, y: estado.personagem.y },
    vida: estado.vida,
    vidaMax: estado.vidaMax,
    pontuacao: estado.pontuacao,

    pontosLocais: { ...estado.pontosLocais },
    pontosRegionais: { ...estado.pontosRegionais },
    metasRegionais: { ...estado.metasRegionais },
    pontosGlobais: estado.pontosGlobais,
    metaLocal: estado.metaLocal,
    metaGlobal: estado.metaGlobal,

    respondidas: Array.from(estado.respondidas),
    respondidasPorLetra: Object.fromEntries(
      Object.entries(estado.respondidasPorLetra || {})
        .map(([k, v]) => [k, Array.from(v)])
    ),
    miniquizRespondidas: Array.from(estado.miniquizRespondidas),
    perguntasUsadas: Object.fromEntries(
      Object.entries(estado.perguntasUsadas || {})
        .map(([k, v]) => [k, Array.from(v)])
    ),
    mapaModificado: estado.mapa,
    metadadosMapa: estado.metadados,
    inimigosDerrotados: Array.from(estado.inimigosDerrotados || []),
    inscricoesVistas: Array.from(estado.inscricoesVistas || []),
    portaisFalados: Array.from(estado.portaisFalados || []),
    tileAnterior: estado.tileAnterior,

    inimigos: estado.inimigos.map(ini => ({
      tipo: ini.tipo,
      simbolo: ini.simbolo,
      nome: ini.nome,
      fixo: ini.fixo,
      falaPropria: ini.falaPropria,
      x: ini.x, y: ini.y,
      lin: ini.lin, col: ini.col,
      origemLin: ini.origemLin, origemCol: ini.origemCol,
      origemX: ini.origemX, origemY: ini.origemY,
      hp: ini.hp, hpMax: ini.hpMax,
      raio: ini.raio, pontos: ini.pontos,
      estado: ini.estado,
      falaDisparada: ini.falaDisparada,
      patrulhaDestino: ini.patrulhaDestino,
      caminho: ini.caminho,
      waypointIdx: ini.waypointIdx,
      fasePatrulha: ini.fasePatrulha,
      chaoOriginal: ini.chaoOriginal || '.',
    })),
  };

  try {
    localStorage.setItem(chaveSave(sessao.aluno, sessao.jogo), JSON.stringify(save));
  } catch (e) {
    console.error('Erro ao salvar progresso:', e);
  }
}