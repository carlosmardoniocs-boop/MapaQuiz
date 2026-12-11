// ============================================================
// transicao.js — portais externos (PORTAIS:) e internos (busca por letra)
// ============================================================

import {
  estado, sessao, dadosJogo, TILE,
  PORTAIS_EXTERNOS, PORTAIS_INTERNOS
} from './estado.js';
import { carregarMapaArquivo } from './parser.js';
import {
  aplicarMapa, atualizarBarreirasGlobais, encontrarArroba
} from './mapa.js';
import { salvarSave } from './save.js';

// ------------------------------------------------------------
// Transição com fade + snapshot
// ------------------------------------------------------------
export async function transicionar(fn) {
  if (estado.emTransicao) return false;
  estado.emTransicao = true;
  Object.keys(estado.teclas).forEach(k => estado.teclas[k] = false);

  const fade = document.getElementById('fade');
  fade.classList.add('ativo');
  const inicio = performance.now();

  const snapshot = {
    mapa: estado.mapa.map(l => l.slice()),
    metadados: { ...estado.metadados },
    metaLocal: estado.metaLocal,
    nomeMapaArquivo: estado.nomeMapaArquivo,
    nomeMapa: estado.nomeMapa,
    x: estado.personagem.x,
    y: estado.personagem.y,
  };

  let sucesso = false;
  try {
    await fn();
    sucesso = true;
  } catch (e) {
    console.error(e);
    estado.mapa = snapshot.mapa;
    estado.metadados = snapshot.metadados;
    estado.metaLocal = snapshot.metaLocal;
    estado.nomeMapaArquivo = snapshot.nomeMapaArquivo;
    estado.nomeMapa = snapshot.nomeMapa;
    estado.personagem.x = snapshot.x;
    estado.personagem.y = snapshot.y;
  }

  const decorrido = performance.now() - inicio;
  const faltam = Math.max(0, 350 - decorrido);
  if (faltam > 0) await new Promise(r => setTimeout(r, faltam));
  await new Promise(r => setTimeout(r, 100));
  fade.classList.remove('ativo');
  estado.emTransicao = false;

  if (sucesso) salvarSave();
  return sucesso;
}

// ------------------------------------------------------------
// Helpers
// ------------------------------------------------------------
function acharPosicao(letra) {
  for (let l = 0; l < estado.mapa.length; l++) {
    for (let c = 0; c < estado.mapa[l].length; c++) {
      if (estado.mapa[l][c] === letra) return { lin: l, col: c };
    }
  }
  return null;
}

function spawnSeguro(letra) {
  const posPortal = acharPosicao(letra);
  if (!posPortal) return null;

  const dirs = [[-1,0],[1,0],[0,-1],[0,1]];

  // Raio 1
  for (const [dl, dc] of dirs) {
    const nl = posPortal.lin + dl;
    const nc = posPortal.col + dc;
    if (nl < 0 || nl >= estado.mapa.length) continue;
    if (nc < 0 || nc >= estado.mapa[nl].length) continue;
    if (estado.mapa[nl][nc] === '.') return { lin: nl, col: nc };
  }
  // Raio 2
  for (const [dl, dc] of dirs) {
    const nl = posPortal.lin + dl * 2;
    const nc = posPortal.col + dc * 2;
    if (nl < 0 || nl >= estado.mapa.length) continue;
    if (nc < 0 || nc >= estado.mapa[nl].length) continue;
    if (estado.mapa[nl][nc] === '.') {
      const mi = posPortal.lin + dl;
      const mj = posPortal.col + dc;
      if (estado.mapa[mi]?.[mj] === '.') return { lin: nl, col: nc };
    }
  }
  // Raio 3
  for (const [dl, dc] of dirs) {
    const nl = posPortal.lin + dl * 3;
    const nc = posPortal.col + dc * 3;
    if (nl < 0 || nl >= estado.mapa.length) continue;
    if (nc < 0 || nc >= estado.mapa[nl].length) continue;
    if (estado.mapa[nl][nc] === '.') {
      const mi1 = posPortal.lin + dl;
      const mj1 = posPortal.col + dc;
      const mi2 = posPortal.lin + dl * 2;
      const mj2 = posPortal.col + dc * 2;
      if (estado.mapa[mi1]?.[mj1] === '.' && estado.mapa[mi2]?.[mj2] === '.') {
        return { lin: nl, col: nc };
      }
    }
  }
  return null;
}

function primeiroChaoLivre() {
  for (let lin = 0; lin < estado.mapa.length; lin++) {
    for (let col = 0; col < estado.mapa[lin].length; col++) {
      if (estado.mapa[lin][col] === '.') return { lin, col };
    }
  }
  return null;
}

function moverParaForaDePortal(rx, ry) {
  const col = Math.floor(rx / TILE);
  const lin = Math.floor(ry / TILE);
  const simb = estado.mapa[lin]?.[col];
  if (!simb || (!PORTAIS_EXTERNOS.includes(simb) && !PORTAIS_INTERNOS.includes(simb))) {
    return { rx, ry };
  }
  const dirs = [[-1,0],[1,0],[0,-1],[0,1]];
  for (const [dl, dc] of dirs) {
    const nl = lin + dl, nc = col + dc;
    if (nl < 0 || nl >= estado.mapa.length) continue;
    if (nc < 0 || nc >= estado.mapa[nl].length) continue;
    if (estado.mapa[nl][nc] === '.') {
      return { rx: nc * TILE, ry: nl * TILE };
    }
  }
  return { rx, ry };
}

// ------------------------------------------------------------
// PORTAL EXTERNO — PORTAIS: no mapa declara o destino
// ------------------------------------------------------------
export function destinoDoPortal(letra) {
  const portais = estado.metadados['PORTAIS'] || '';
  for (const l of portais.split('\n')) {
    const m = l.trim().match(/^([A-Z])\s*=\s*(.+)$/i);
    if (m && m[1].toUpperCase() === letra.toUpperCase()) {
      return m[2].trim();
    }
  }
  return null;
}

async function retornarViaPortal() {
  const retorno = estado.pilhaRetorno.length > 0
    ? estado.pilhaRetorno.pop()
    : { mapa: 'mapa_principal', x: null, y: null };

  await transicionar(async () => {
    const pack = await carregarMapaArquivo(retorno.mapa);

    let bloco = pack.principal;
    if (retorno.tituloBloco) {
      for (const b of pack.todos) {
        if (b.titulo === retorno.tituloBloco) { bloco = b; break; }
      }
    } else if (retorno.idBloco) {
      bloco = pack.porId[retorno.idBloco] || pack.principal;
    }

    aplicarMapa(bloco);
    estado.nomeMapaArquivo = retorno.mapa;
    estado.nomeMapa = bloco.titulo;
    atualizarBarreirasGlobais();

    let rx, ry;
    if (retorno.x !== null && retorno.y !== null) {
      ({ rx, ry } = moverParaForaDePortal(retorno.x, retorno.y));
    } else {
      const spawn = primeiroChaoLivre() || encontrarArroba() || { lin: 0, col: 0 };
      rx = spawn.col * TILE;
      ry = spawn.lin * TILE;
    }

    estado.personagem.x = rx;
    estado.personagem.y = ry;
    estado.tileAnterior = { lin: Math.floor(ry / TILE), col: Math.floor(rx / TILE) };
    estado.portalAtivo = null;
  });
}

async function entrarNoMapa(destino, letra) {
  const origem = {
    mapa: estado.nomeMapaArquivo,
    x: estado.personagem.x,
    y: estado.personagem.y,
    letra,
    tituloBloco: estado.blocoAtual?.titulo || null,
  };

  await transicionar(async () => {
    const pack = await carregarMapaArquivo(destino);
    aplicarMapa(pack.principal);
    estado.nomeMapaArquivo = destino;
    estado.nomeMapa = pack.principal.titulo;
    atualizarBarreirasGlobais();

    let spawn = spawnSeguro(letra);
    if (!spawn) spawn = primeiroChaoLivre();
    if (!spawn) throw new Error(`Portal ${letra}: mapa "${destino}" sem chão livre`);

    estado.personagem.x = spawn.col * TILE;
    estado.personagem.y = spawn.lin * TILE;
    estado.pilhaRetorno.push(origem);
    estado.tileAnterior = { lin: spawn.lin, col: spawn.col };
    estado.portalAtivo = acharPosicao(letra);
  });
}

export async function usarPortalExterno(letra) {
  const topo = estado.pilhaRetorno[estado.pilhaRetorno.length - 1];
  const declarado = destinoDoPortal(letra);

  let ehRetorno = false;

  if (declarado) {
    if (topo && topo.mapa === declarado) ehRetorno = true;
  } else {
    const destinoLegacy = `mapa_${letra}`;
    if (estado.nomeMapaArquivo === destinoLegacy && topo) ehRetorno = true;
    if (estado.nomeMapaArquivo === destinoLegacy && !topo) ehRetorno = true;
  }

  if (ehRetorno) return await retornarViaPortal();

  const destino = declarado || `mapa_${letra}`;
  return await entrarNoMapa(destino, letra);
}

// ------------------------------------------------------------
// PORTAL INTERNO — busca bloco do mesmo arquivo cujo mapa tenha a letra
// (diferente do bloco atual)
// ------------------------------------------------------------
function blocoTemLetra(bloco, letra) {
  for (const linha of bloco.linhas) {
    for (const c of linha) {
      if (c === letra) return true;
    }
  }
  return false;
}

export async function entrarPortalInterno(letra) {
  const pack = estado.cacheMapas[estado.nomeMapaArquivo];
  if (!pack) {
    console.warn(`[portal ${letra}] cache ausente`);
    return;
  }

  // 1. Busca bloco diferente do atual que tenha a letra no mapa
  let bloco = null;
  for (const b of pack.todos) {
    if (b === estado.blocoAtual) continue;
    if (blocoTemLetra(b, letra)) {
      bloco = b;
      break;
    }
  }

  // 2. Fallback: por ID
  if (!bloco) bloco = pack.porId[letra];

  if (!bloco) {
    console.warn(`[portal ${letra}] nenhum bloco com '${letra}' encontrado em ${estado.nomeMapaArquivo}`);
    return;
  }

  const retorno = {
    mapa: estado.nomeMapaArquivo,
    x: estado.personagem.x,
    y: estado.personagem.y,
    tituloBloco: estado.blocoAtual?.titulo || null,
    idBloco: estado.blocoAtual?.id || null,
  };

  await transicionar(async () => {
    aplicarMapa(bloco);
    estado.nomeMapa = bloco.titulo;
    atualizarBarreirasGlobais();

    const spawn = spawnSeguro(letra);
    if (!spawn) throw new Error(`Portal interno ${letra}: sem chão livre`);

    estado.personagem.x = spawn.col * TILE;
    estado.personagem.y = spawn.lin * TILE;
    estado.pilhaRetorno.push(retorno);
    estado.tileAnterior = { lin: spawn.lin, col: spawn.col };
    estado.portalAtivo = acharPosicao(letra);
  });
}

// Mantido para compatibilidade (não é mais chamado pelo fluxo atual)
export async function sairPortalInterno(letra) {
  if (estado.pilhaRetorno.length === 0) return;
  const retorno = estado.pilhaRetorno.pop();

  await transicionar(async () => {
    const pack = await carregarMapaArquivo(retorno.mapa);
    let bloco = pack.principal;
    if (retorno.tituloBloco) {
      for (const b of pack.todos) {
        if (b.titulo === retorno.tituloBloco) { bloco = b; break; }
      }
    }
    aplicarMapa(bloco);
    estado.nomeMapaArquivo = retorno.mapa;
    estado.nomeMapa = bloco.titulo;

    let rx = retorno.x, ry = retorno.y;
    ({ rx, ry } = moverParaForaDePortal(rx, ry));

    estado.personagem.x = rx;
    estado.personagem.y = ry;
    estado.tileAnterior = { lin: Math.floor(ry / TILE), col: Math.floor(rx / TILE) };
    estado.portalAtivo = null;
  });
}

// ------------------------------------------------------------
// Finalizar
// ------------------------------------------------------------
export function finalizarJogo() {
  estado.concluido = true;
  salvarSave();

  let totalAcertos = 0;
  for (const letra in estado.respondidasPorLetra) {
    totalAcertos += estado.respondidasPorLetra[letra].size;
  }
  const questoes = dadosJogo.questoes || 0;
  const nota = questoes > 0
    ? Math.min(10, (totalAcertos / questoes) * 10)
    : 0;

  const tempoMs = Date.now() - estado.tempoInicio;
  const segundos = Math.floor(tempoMs / 1000);
  const minutos = Math.floor(segundos / 60);
  const tempoStr = `${String(minutos).padStart(2, '0')}:${String(segundos % 60).padStart(2, '0')}`;

  const overlay = document.getElementById('quiz');
  overlay.innerHTML = '';
  const card = document.createElement('div');
  card.className = 'quiz-card';
  card.innerHTML = `
    <div class="quiz-titulo" style="font-size:22px;">🏆 Você venceu!</div>
    <div class="quiz-texto">
      <strong>Nota: ${nota.toFixed(1)} / 10</strong><br>
      Acertos em perguntas: ${totalAcertos} de ${questoes}<br>
      Tempo total: ${tempoStr}<br>
      <br>
      Fragmentos locais (${estado.nomeMapa}): ${estado.pontosLocais[estado.nomeMapaArquivo] || 0}/${estado.metaLocal}<br>
      Fragmentos globais: ${estado.pontosGlobais}/${estado.metaGlobal}<br>
      ⭐ Pontuação extra: ${estado.pontuacao.toFixed(1)}<br>
      Mini-quizzes respondidos: ${estado.miniquizRespondidas.size}
    </div>
  `;
  const btn = document.createElement('button');
  btn.className = 'quiz-btn';
  btn.textContent = 'Voltar ao menu';
  btn.style.textAlign = 'center';
  btn.addEventListener('click', () => location.reload());
  card.appendChild(btn);
  overlay.appendChild(card);
  overlay.style.display = 'flex';
}