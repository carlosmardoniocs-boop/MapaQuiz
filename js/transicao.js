// ============================================================
// transicao.js — portais
// ============================================================

import {
  estado, sessao, dadosJogo, TILE,
  PORTAIS_EXTERNOS, PORTAIS_INTERNOS
} from './estado.js';
import { carregarMapaArquivo } from './parser.js';
import {
  aplicarMapa, atualizarBarreirasGlobais
} from './mapa.js';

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
    blocoAtual: estado.blocoAtual,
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
    estado.blocoAtual = snapshot.blocoAtual;
    estado.personagem.x = snapshot.x;
    estado.personagem.y = snapshot.y;
  }

  const decorrido = performance.now() - inicio;
  const faltam = Math.max(0, 350 - decorrido);
  if (faltam > 0) await new Promise(r => setTimeout(r, faltam));
  await new Promise(r => setTimeout(r, 100));
  fade.classList.remove('ativo');
  estado.emTransicao = false;
  return sucesso;
}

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
  for (const [dl, dc] of dirs) {
    const nl = posPortal.lin + dl;
    const nc = posPortal.col + dc;
    if (nl < 0 || nl >= estado.mapa.length) continue;
    if (nc < 0 || nc >= estado.mapa[nl].length) continue;
    if (estado.mapa[nl][nc] === '.') return { lin: nl, col: nc };
  }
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
  return null;
}

export async function entrarPortalExterno(letra) {
  const nomeMapa = `mapa_${letra}`;
  const retorno = {
    mapa: estado.nomeMapaArquivo,
    x: estado.personagem.x,
    y: estado.personagem.y,
    idBloco: estado.blocoAtual?.id || null,
  };

  await transicionar(async () => {
    const pack = await carregarMapaArquivo(nomeMapa);
    aplicarMapa(pack.principal);
    estado.nomeMapaArquivo = nomeMapa;
    estado.nomeMapa = pack.principal.titulo;
    atualizarBarreirasGlobais();

    const spawn = spawnSeguro(letra);
    if (!spawn) throw new Error(`Portal ${letra}: sem chão livre`);

    estado.personagem.x = spawn.col * TILE;
    estado.personagem.y = spawn.lin * TILE;
    estado.pilhaRetorno.push(retorno);
    estado.tileAnterior = { lin: spawn.lin, col: spawn.col };
    estado.portalAtivo = acharPosicao(letra);
  });
}

export async function entrarPortalInterno(letra) {
  const pack = estado.cacheMapas[estado.nomeMapaArquivo];
  if (!pack) {
    console.warn(`[portal ${letra}] cache ausente`);
    return;
  }

  console.log(`[portal ${letra}] bloco atual ID:`, estado.blocoAtual?.id);
  console.log(`[portal ${letra}] IDs no arquivo:`, Object.keys(pack.porId));

  const bloco = pack.porId[letra];
  if (!bloco) {
    console.warn(
      `[portal ${letra}] FALHOU: nenhum bloco tem 'ID: ${letra}'. ` +
      `Adicione 'ID:' seguido de '${letra}' no bloco de DESTINO.`
    );
    return;
  }

  console.log(`[portal ${letra}] destino: "${bloco.titulo}"`);

  const retorno = {
    mapa: estado.nomeMapaArquivo,
    x: estado.personagem.x,
    y: estado.personagem.y,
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

export async function sairPortal() {
  if (estado.pilhaRetorno.length === 0) return;
  const retorno = estado.pilhaRetorno.pop();

  await transicionar(async () => {
    const pack = await carregarMapaArquivo(retorno.mapa);
    let bloco;
    if (retorno.idBloco) {
      bloco = pack.porId[retorno.idBloco] || pack.principal;
    } else {
      bloco = pack.principal;
    }
    aplicarMapa(bloco);
    estado.nomeMapaArquivo = retorno.mapa;
    estado.nomeMapa = bloco.titulo;

    let rx = retorno.x, ry = retorno.y;
    const col = Math.floor(rx / TILE);
    const lin = Math.floor(ry / TILE);
    const simb = estado.mapa[lin]?.[col];
    if (simb && (PORTAIS_EXTERNOS.includes(simb) || PORTAIS_INTERNOS.includes(simb))) {
      const dirs = [[-1,0],[1,0],[0,-1],[0,1]];
      for (const [dl, dc] of dirs) {
        const nl = lin + dl, nc = col + dc;
        if (nl < 0 || nl >= estado.mapa.length) continue;
        if (nc < 0 || nc >= estado.mapa[nl].length) continue;
        if (estado.mapa[nl][nc] === '.') {
          rx = nc * TILE; ry = nl * TILE;
          break;
        }
      }
    }
    estado.personagem.x = rx;
    estado.personagem.y = ry;
    estado.tileAnterior = { lin: Math.floor(ry / TILE), col: Math.floor(rx / TILE) };
    estado.portalAtivo = { lin, col };
  });
}

export function finalizarJogo() {
  let totalAcertos = 0;
  for (const letra in estado.respondidasPorLetra) {
    totalAcertos += estado.respondidasPorLetra[letra].size;
  }
  const questoes = dadosJogo.questoes || 0;
  const nota = questoes > 0
    ? Math.min(10, (totalAcertos / questoes) * 10)
    : 0;

  const overlay = document.getElementById('quiz');
  overlay.innerHTML = '';
  const card = document.createElement('div');
  card.className = 'quiz-card';
  card.innerHTML = `
    <div class="quiz-titulo" style="font-size:22px;">🏆 Você venceu!</div>
    <div class="quiz-texto">
      <strong>Nota: ${nota.toFixed(1)} / 10</strong><br>
      Acertos em perguntas: ${totalAcertos} de ${questoes}<br>
      <br>
      Fragmentos locais (${estado.nomeMapa}): ${estado.pontosLocais[estado.nomeMapaArquivo] || 0}/${estado.metaLocal}<br>
      Fragmentos globais: ${estado.pontosGlobais}/${estado.metaGlobal}<br>
      Pontuação total (com mini-quiz): ${estado.pontuacao.toFixed(1)}<br>
      Mini-quizzes respondidos: ${estado.miniquizRespondidos?.size ?? 0}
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