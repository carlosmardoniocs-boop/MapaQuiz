// ============================================================
// main.js — entrada + loop + perseguição + desafios
// ============================================================

import {
  estado, sessao, dadosJogo, TILE, VELOCIDADE,
  PASSOS_POR_MINQUIZ, CHANCE_MINQUIZ,
  PORTAIS_EXTERNOS, PORTAIS_INTERNOS, SIMB, NPCS, MINIONS,
  RAIO_FALA_CHEFE, reiniciarVida
} from './estado.js';
import {
  carregarMapaArquivo, carregarDadosJogo, contarFragmentosGlobais
} from './parser.js';
import {
  aplicarMapa, encontrarArroba, colideComParede, tileAtual,
  atualizarBarreirasLocais, atualizarBarreirasGlobais,
  moverInimigoNoMapa, resetarInimigoOrigem
} from './mapa.js';
import { redimensionarCanvas, desenhar, esconderLoading, mostrarErro } from './render.js';
import { configurarInput } from './input.js';
import {
  entrarPortalExterno, entrarPortalInterno, sairPortal, finalizarJogo
} from './transicao.js';
import { abrirPergunta, dispararMiniQuiz, mostrarFala, dispararDesafio } from './quiz.js';
import { telaInicial } from './menu.js';

let loopIniciado = false;

// ------------------------------------------------------------
// Coleta de fragmentos
// ------------------------------------------------------------
function coletarLocal(lin, col) {
  estado.mapa[lin][col] = '.';
  const atual = estado.pontosLocais[estado.nomeMapaArquivo] || 0;
  estado.pontosLocais[estado.nomeMapaArquivo] = atual + 1;
  estado.pontuacao += 0.2;
  atualizarBarreirasLocais();
}

function coletarGlobal(lin, col) {
  estado.mapa[lin][col] = '.';
  estado.pontosGlobais += 1;
  estado.pontuacao += 0.5;
  atualizarBarreirasGlobais();
}

// ------------------------------------------------------------
// Movimento dos inimigos perseguindo
// ------------------------------------------------------------
function moverInimigosPerseguindo() {
  const player = tileAtual();

  for (const ini of estado.inimigos) {
    if (ini.estado !== 'perseguindo') continue;

    const dl = player.lin - ini.lin;
    const dc = player.col - ini.col;

    const tentativas = [];
    if (Math.abs(dl) > Math.abs(dc)) {
      if (dl !== 0) tentativas.push({ dl: Math.sign(dl), dc: 0 });
      if (dc !== 0) tentativas.push({ dl: 0, dc: Math.sign(dc) });
    } else {
      if (dc !== 0) tentativas.push({ dl: 0, dc: Math.sign(dc) });
      if (dl !== 0) tentativas.push({ dl: Math.sign(dl), dc: 0 });
    }

    for (const t of tentativas) {
      const nl = ini.lin + t.dl;
      const nc = ini.col + t.dc;

      if (nl < 0 || nl >= estado.mapa.length) continue;
      if (nc < 0 || nc >= estado.mapa[nl].length) continue;
      if (nl === player.lin && nc === player.col) continue;

      const cel = estado.mapa[nl][nc];
      if (cel !== '.' && cel !== '+' && cel !== '$') continue;

      moverInimigoNoMapa(ini, nl, nc);
      break;
    }
  }
}

// ------------------------------------------------------------
// Verifica falas e desafios dos inimigos
// ------------------------------------------------------------
async function verificarInimigos() {
  if (estado.perguntaAberta || estado.desafioAberto) return;

  const player = tileAtual();

  // 1. Fala do chefe (dist ≤ 5)
  for (const ini of estado.inimigos) {
    if (ini.tipo !== 'chefe' || ini.falaDisparada) continue;
    const dist = Math.abs(ini.lin - player.lin) + Math.abs(ini.col - player.col);
    if (dist <= RAIO_FALA_CHEFE && estado.metadados['&']) {
      ini.falaDisparada = true;
      await mostrarFala(estado.metadados['&']);
      return;
    }
  }

  // 2. Fala do minion (entrada no raio) + início de perseguição
  for (const ini of estado.inimigos) {
    if (ini.tipo === 'chefe' || ini.falaDisparada) continue;
    const dist = Math.abs(ini.lin - player.lin) + Math.abs(ini.col - player.col);
    if (dist <= ini.raio) {
      ini.falaDisparada = true;
      ini.estado = 'perseguindo';
      estado.perseguindo = ini;
      if (estado.metadados[ini.simbolo]) {
        await mostrarFala(estado.metadados[ini.simbolo]);
        return;
      }
    }
  }

  // 3. Desafio (adjacente)
  for (const ini of estado.inimigos) {
    const dist = Math.abs(ini.lin - player.lin) + Math.abs(ini.col - player.col);
    if (dist === 1) {
      await dispararDesafio(ini);
      return;
    }
  }

  // 4. Fuga: se perseguindo e dist > raio, volta à origem
  for (const ini of estado.inimigos) {
    if (ini.estado !== 'perseguindo') continue;
    const dist = Math.abs(ini.lin - player.lin) + Math.abs(ini.col - player.col);
    if (dist > ini.raio) {
      ini.estado = 'parado';
      if (estado.perseguindo === ini) estado.perseguindo = null;
      resetarInimigoOrigem(ini);

      const distOrigem = Math.abs(ini.origemLin - player.lin) + Math.abs(ini.origemCol - player.col);
      if (distOrigem <= ini.raio) {
        const { moverJogadorForaRaio } = await import('./mapa.js');
        moverJogadorForaRaio(ini);
      }
    }
  }
}

// ------------------------------------------------------------
// Atualização principal
// ------------------------------------------------------------
function atualizar() {
  if (!estado.carregado || estado.emTransicao || estado.perguntaAberta || estado.desafioAberto) return;

  // Movimento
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

  // Mini-quiz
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

  const tile = tileAtual();
  const mudouTile = !estado.tileAnterior
    || estado.tileAnterior.lin !== tile.lin
    || estado.tileAnterior.col !== tile.col;

  if (mudouTile) {
    estado.tileMoves = (estado.tileMoves || 0) + 1;

    if (estado.portalAtivo
        && (estado.portalAtivo.lin !== tile.lin || estado.portalAtivo.col !== tile.col)) {
      estado.portalAtivo = null;
    }

    const letra = estado.mapa[tile.lin][tile.col];
    const agora = performance.now();

    if (letra === SIMB.FRAGMENTO_LOCAL) {
      coletarLocal(tile.lin, tile.col);
    } else if (letra === SIMB.FRAGMENTO_GLOBAL) {
      coletarGlobal(tile.lin, tile.col);
    } else if (letra === SIMB.SAIDA) {
      finalizarJogo();
      estado.tileAnterior = { lin: tile.lin, col: tile.col };
      return;
    } else if (!estado.portalAtivo) {
      if (PORTAIS_EXTERNOS.includes(letra)) {
        if (estado.nomeMapaArquivo === `mapa_${letra}`) sairPortal();
        else entrarPortalExterno(letra);
        estado.tileAnterior = { lin: tile.lin, col: tile.col };
        return;
      }
      if (PORTAIS_INTERNOS.includes(letra)) {
        const idBlocoAtual = estado.blocoAtual?.id || '';
        if (idBlocoAtual === letra) sairPortal();
        else entrarPortalInterno(letra);
        estado.tileAnterior = { lin: tile.lin, col: tile.col };
        return;
      }
    } else if (/[a-o]/.test(letra)
        && !estado.respondidas.has(letra)
        && agora >= estado.cooldownPergunta) {
      abrirPergunta(letra);
      estado.tileAnterior = { lin: tile.lin, col: tile.col };
      return;
    }
  }

  // Move inimigos (a cada 2 tiles do jogador)
  if (estado.tileMoves >= 2) {
    estado.tileMoves = 0;
    moverInimigosPerseguindo();
  }

  // Verifica inimigos
  verificarInimigos().catch(console.error);

  estado.tileAnterior = { lin: tile.lin, col: tile.col };
}

// ------------------------------------------------------------
// ENTER (interagir com NPC)
// ------------------------------------------------------------
async function interagirComEnter() {
  if (!estado.carregado || estado.emTransicao || estado.perguntaAberta || estado.desafioAberto) return;
  const { lin, col } = tileAtual();
  const dirs = [[-1,0],[1,0],[0,-1],[0,1]];
  for (const [dl, dc] of dirs) {
    const nl = lin + dl, nc = col + dc;
    if (nl < 0 || nl >= estado.mapa.length) continue;
    if (nc < 0 || nc >= estado.mapa[nl].length) continue;
    const s = estado.mapa[nl][nc];
    if (NPCS.includes(s)) {
      const fala = estado.metadados[s];
      if (fala) { await mostrarFala(fala); return; }
    }
  }
}

// ------------------------------------------------------------
// Loop
// ------------------------------------------------------------
let ultimoTempo = 0;
function loop(tempo) {
  if (tempo - ultimoTempo >= 16) {
    ultimoTempo = tempo;
    atualizar();
    desenhar();
  }
  requestAnimationFrame(loop);
}

// ------------------------------------------------------------
// Iniciar jogo
// ------------------------------------------------------------
export async function iniciarJogoComSessao(pasta) {
  sessao.jogo = pasta;
  reiniciarVida();

  const dados = await carregarDadosJogo(pasta);
  dadosJogo.nome = dados.nome;
  dadosJogo.questoes = dados.questoes;
  dadosJogo.pontos = dados.pontos;
  dadosJogo.falas = dados.falas;

  const totalReal = await contarFragmentosGlobais();
  if (dadosJogo.pontos > 0 && totalReal !== dadosJogo.pontos) {
    console.warn(
      `[aviso] dados.txt declara PONTOS: ${dadosJogo.pontos}, ` +
      `mas os mapas têm ${totalReal} $ no total. Usando ${totalReal}.`
    );
  }
  estado.metaGlobal = totalReal > 0 ? totalReal : dadosJogo.pontos;

  if (dadosJogo.falas) {
    await mostrarFala(dadosJogo.falas);
  }

  redimensionarCanvas();
  configurarInput(interagirComEnter);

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
    estado.tileMoves = 0;

    atualizarBarreirasGlobais();
    esconderLoading();

    if (!loopIniciado) {
      loopIniciado = true;
      requestAnimationFrame(loop);
    }
  } catch (e) {
    console.error(e);
    mostrarErro(e.message);
  }
}

telaInicial();