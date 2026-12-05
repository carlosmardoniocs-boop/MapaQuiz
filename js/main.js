// ============================================================
// main.js — loop principal + gatilhos (Onda 3 corrigida)
// ============================================================

import {
  estado, TILE, VELOCIDADE, PASSOS_POR_MINQUIZ, CHANCE_MINQUIZ,
  PORTAIS_EXTERNOS, PORTAIS_INTERNOS, SIMB, NPCS, MINIONS
} from './estado.js';
import { carregarMapaArquivo } from './parser.js';
import {
  aplicarMapa, encontrarArroba, colideComParede, tileAtual,
  atualizarBarreirasLocais, atualizarBarreirasGlobais
} from './mapa.js';
import { redimensionarCanvas, desenhar, esconderLoading, mostrarErro } from './render.js';
import { configurarInput } from './input.js';
import {
  entrarPortalExterno, entrarPortalInterno, sairPortal, finalizarJogo
} from './transicao.js';
import { abrirPergunta, dispararMiniQuiz, mostrarFala } from './quiz.js';

// ---------- Coleta de fragmentos ----------
function coletarLocal(lin, col) {
  estado.mapa[lin][col] = '.';
  const atual = estado.pontosLocais[estado.nomeMapaArquivo] || 0;
  estado.pontosLocais[estado.nomeMapaArquivo] = atual + 1;
  estado.pontuacao += 0.2;

  // Verifica barreira local ':' do mapa atual
  const removidas = atualizarBarreirasLocais();
  if (removidas > 0) {
    console.log(`: removidas no mapa ${estado.nomeMapaArquivo}: ${removidas}`);
  }
}

function coletarGlobal(lin, col) {
  estado.mapa[lin][col] = '.';
  estado.pontosGlobais += 1;
  estado.pontuacao += 0.5;

  // Verifica barreira global '§' em todos os mapas
  const removidas = atualizarBarreirasGlobais();
  if (removidas > 0) {
    console.log(`§ removidas globalmente: ${removidas}`);
  }
}

// ---------- Atualização ----------
function atualizar() {
  if (!estado.carregado || estado.emTransicao || estado.perguntaAberta) return;

  let dx = 0, dy = 0;
  if (estado.teclas.left)  dx -= VELOCIDADE;
  if (estado.teclas.right) dx += VELOCIDADE;
  if (estado.teclas.up)    dy -= VELOCIDADE;
  if (estado.teclas.down)  dy += VELOCIDADE;

  let moveu = false;
  if (dx !== 0) {
    const nx = estado.personagem.x + dx;
    if (!colideComParede(nx, estado.personagem.y)) {
      estado.personagem.x = nx; moveu = true;
    }
  }
  if (dy !== 0) {
    const ny = estado.personagem.y + dy;
    if (!colideComParede(estado.personagem.x, ny)) {
      estado.personagem.y = ny; moveu = true;
    }
  }

  if (moveu) {
    estado.passos++;
    if (estado.passos >= PASSOS_POR_MINQUIZ) {
      estado.passos = 0;
      if (Math.random() < CHANCE_MINQUIZ * PASSOS_POR_MINQUIZ) {
        dispararMiniQuiz();
        return;
      }
    }
  }

  const { lin, col } = tileAtual();
  if (lin < 0 || lin >= estado.mapa.length) return;
  if (col < 0 || col >= estado.mapa[lin].length) return;

  const letra = estado.mapa[lin][col];
  const mudouTile = !estado.tileAnterior
    || estado.tileAnterior.lin !== lin
    || estado.tileAnterior.col !== col;

  const agora = performance.now();

  if (!mudouTile) {
    estado.tileAnterior = { lin, col };
    return;
  }

  if (letra === SIMB.FRAGMENTO_LOCAL) {
    coletarLocal(lin, col);
  } else if (letra === SIMB.FRAGMENTO_GLOBAL) {
    coletarGlobal(lin, col);
  } else if (letra === SIMB.SAIDA) {
    finalizarJogo();
  } else if (PORTAIS_EXTERNOS.includes(letra) && agora >= (estado.cooldownPorPortal[letra] || 0)) {
    if (estado.nomeMapaArquivo === `mapa_${letra}`) sairPortal();
    else entrarPortalExterno(letra);
  } else if (PORTAIS_INTERNOS.includes(letra) && agora >= (estado.cooldownPorPortal[letra] || 0)) {
    // Portal interno: só dispara se não estamos já num mapa cujo ID seja igual
    if (estado.metadados['ID'] === letra) {
      // Já estamos neste bloco — não faz nada
    } else {
      entrarPortalInterno(letra);
    }
  } else if (/[a-o]/.test(letra)
      && !estado.respondidas.has(letra)
      && agora >= estado.cooldownPergunta) {
    abrirPergunta(letra);
  }

  estado.tileAnterior = { lin, col };
}

// ---------- ENTER (interagir com ser) ----------
async function interagirComEnter() {
  if (!estado.carregado || estado.emTransicao || estado.perguntaAberta) return;

  const { lin, col } = tileAtual();
  const dirs = [[-1,0],[1,0],[0,-1],[0,1]];
  for (const [dl, dc] of dirs) {
    const nl = lin + dl, nc = col + dc;
    if (nl < 0 || nl >= estado.mapa.length) continue;
    if (nc < 0 || nc >= estado.mapa[nl].length) continue;
    const s = estado.mapa[nl][nc];

    if (NPCS.includes(s) || MINIONS.includes(s) || s === SIMB.CHEFE) {
      const fala = estado.metadados[s];
      if (fala) await mostrarFala(fala);
      return;
    }
  }
}

// ---------- Loop ----------
let ultimoTempo = 0;
function loop(tempo) {
  if (tempo - ultimoTempo >= 16) {
    ultimoTempo = tempo;
    atualizar();
    desenhar();
  }
  requestAnimationFrame(loop);
}

// ---------- Init ----------
(async function iniciar() {
  redimensionarCanvas();
  configurarInput();

  const btnAcao = document.getElementById('btn-acao');
  btnAcao.addEventListener('click', e => { e.preventDefault(); interagirComEnter(); });
  btnAcao.addEventListener('touchstart', e => { e.preventDefault(); interagirComEnter(); }, { passive: false });
  window.addEventListener('keydown', e => {
    if (e.key === 'Enter') interagirComEnter();
  });

  window.addEventListener('resize', redimensionarCanvas);
  window.addEventListener('orientationchange', () => setTimeout(redimensionarCanvas, 150));

  try {
    const pack = await carregarMapaArquivo('mapa_principal');
    aplicarMapa(pack.principal);
    estado.nomeMapaArquivo = 'mapa_principal';
    estado.nomeMapa = pack.principal.titulo;

    const spawn = encontrarArroba();
    if (spawn) {
      estado.personagem.x = spawn.col * TILE;
      estado.personagem.y = spawn.lin * TILE;
    }
    estado.tileAnterior = { lin: spawn?.lin ?? 0, col: spawn?.col ?? 0 };

    // Verifica barreiras globais já na entrada (caso o jogador recarregue)
    atualizarBarreirasGlobais();

    esconderLoading();
    requestAnimationFrame(loop);
  } catch (e) {
    console.error(e);
    mostrarErro(e.message);
  }
})();
