// ============================================================
// main.js — entrada + loop + perseguição suave + desafios
// ============================================================

import {
  estado, sessao, dadosJogo, TILE, VELOCIDADE, VELOCIDADE_INIMIGO, VELOCIDADE_RETORNO,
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
  moverInimigoPixel, resetarInimigoOrigem, moverJogadorForaRaio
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
// BFS: distância em tiles respeitando paredes/barreiras
// ------------------------------------------------------------
function bfsDistancia(iniLin, iniCol, targetLin, targetCol, maxDist) {
  if (iniLin === targetLin && iniCol === targetCol) return 0;
  const visited = new Set([`${iniLin},${iniCol}`]);
  const queue = [{ lin: iniLin, col: iniCol, dist: 0 }];
  const dirs = [[-1,0],[1,0],[0,-1],[0,1]];

  while (queue.length > 0) {
    const { lin, col, dist } = queue.shift();
    if (dist >= maxDist) continue;

    for (const [dl, dc] of dirs) {
      const nl = lin + dl;
      const nc = col + dc;
      if (nl < 0 || nl >= estado.mapa.length) continue;
      if (nc < 0 || nc >= estado.mapa[nl].length) continue;
      const key = `${nl},${nc}`;
      if (visited.has(key)) continue;
      if (nl === targetLin && nc === targetCol) return dist + 1;
      const cel = estado.mapa[nl][nc];
      if (cel === '#' || cel === '*' || cel === '§' || cel === ':') continue;
      if (NPCS.includes(cel)) continue;
      visited.add(key);
      queue.push({ lin: nl, col: nc, dist: dist + 1 });
    }
  }
  return Infinity;
}

// ------------------------------------------------------------
// Movimento dos inimigos (perseguição + retorno)
// ------------------------------------------------------------
function moverInimigos() {
  const playerCX = estado.personagem.x + TILE / 2;
  const playerCY = estado.personagem.y + TILE / 2;

  for (const ini of estado.inimigos) {
    if (ini.estado === 'perseguindo') {
      const iniCX = ini.x + TILE / 2;
      const iniCY = ini.y + TILE / 2;
      const diffX = playerCX - iniCX;
      const diffY = playerCY - iniCY;

      let dx = 0, dy = 0;
      if (Math.abs(diffX) > Math.abs(diffY)) {
        dx = Math.sign(diffX) * Math.min(VELOCIDADE_INIMIGO, Math.abs(diffX));
      } else {
        dy = Math.sign(diffY) * Math.min(VELOCIDADE_INIMIGO, Math.abs(diffY));
      }
      moverInimigoPixel(ini, dx, dy);

    } else if (ini.estado === 'retornando') {
      const originCX = ini.origemX + TILE / 2;
      const originCY = ini.origemY + TILE / 2;
      const iniCX = ini.x + TILE / 2;
      const iniCY = ini.y + TILE / 2;
      const diffX = originCX - iniCX;
      const diffY = originCY - iniCY;
      const distTotal = Math.hypot(diffX, diffY);

      if (distTotal < VELOCIDADE_RETORNO * 2) {
        // Chegou na origem
        if (estado.mapa[ini.lin]?.[ini.col] === ini.simbolo) {
          estado.mapa[ini.lin][ini.col] = '.';
        }
        ini.x = ini.origemX;
        ini.y = ini.origemY;
        ini.lin = ini.origemLin;
        ini.col = ini.origemCol;
        estado.mapa[ini.lin][ini.col] = ini.simbolo;
        ini.estado = 'parado';
        ini.falaDisparada = false;
        ini.stuckFrames = 0;
        continue;
      }

      const oldX = ini.x, oldY = ini.y;

      // Move no eixo dominante; se bloqueado, tenta o outro
      if (Math.abs(diffX) > Math.abs(diffY)) {
        const dx = Math.sign(diffX) * Math.min(VELOCIDADE_RETORNO, Math.abs(diffX));
        moverInimigoPixel(ini, dx, 0);
        if (Math.abs(ini.x - oldX) < 0.1 && Math.abs(diffY) > 0.5) {
          const dy = Math.sign(diffY) * Math.min(VELOCIDADE_RETORNO, Math.abs(diffY));
          moverInimigoPixel(ini, 0, dy);
        }
      } else {
        const dy = Math.sign(diffY) * Math.min(VELOCIDADE_RETORNO, Math.abs(diffY));
        moverInimigoPixel(ini, 0, dy);
        if (Math.abs(ini.y - oldY) < 0.1 && Math.abs(diffX) > 0.5) {
          const dx = Math.sign(diffX) * Math.min(VELOCIDADE_RETORNO, Math.abs(diffX));
          moverInimigoPixel(ini, dx, 0);
        }
      }

      // Trava de segurança: se ficou parado por muito tempo, teleporta
      if (Math.abs(ini.x - oldX) < 0.5 && Math.abs(ini.y - oldY) < 0.5) {
        ini.stuckFrames = (ini.stuckFrames || 0) + 1;
        if (ini.stuckFrames > 300) {
          if (estado.mapa[ini.lin]?.[ini.col] === ini.simbolo) {
            estado.mapa[ini.lin][ini.col] = '.';
          }
          ini.x = ini.origemX;
          ini.y = ini.origemY;
          ini.lin = ini.origemLin;
          ini.col = ini.origemCol;
          estado.mapa[ini.lin][ini.col] = ini.simbolo;
          ini.estado = 'parado';
          ini.falaDisparada = false;
          ini.stuckFrames = 0;
        }
      } else {
        ini.stuckFrames = 0;
      }
    }
  }
}

// ------------------------------------------------------------
// Verificar inimigos (fala, perseguição, desafio, fuga)
// ------------------------------------------------------------
async function verificarInimigos() {
  if (estado.perguntaAberta || estado.desafioAberto) return;

  const player = tileAtual();
  const playerCX = estado.personagem.x + TILE / 2;
  const playerCY = estado.personagem.y + TILE / 2;

  // 1. Fala do chefe (dist ≤ RAIO_FALA_CHEFE em tiles via BFS)
  for (const ini of estado.inimigos) {
    if (ini.tipo !== 'chefe' || ini.falaDisparada) continue;
    const bfs = bfsDistancia(ini.lin, ini.col, player.lin, player.col, RAIO_FALA_CHEFE);
    if (bfs <= RAIO_FALA_CHEFE && estado.metadados['&']) {
      ini.falaDisparada = true;
      await mostrarFala(estado.metadados['&']);
      return;
    }
  }

  // 2. Iniciar perseguição (BFS ≤ raio) + fala quando pixel-adjacente
  for (const ini of estado.inimigos) {
    if (ini.tipo === 'chefe') continue;
    if (ini.estado === 'retornando') continue;

    const bfs = bfsDistancia(ini.lin, ini.col, player.lin, player.col, ini.raio + 1);

    if (ini.estado === 'parado' && bfs <= ini.raio) {
      ini.estado = 'perseguindo';
      estado.perseguindo = ini;
    }

    // Fala quando pixel-adjacente
    if (ini.estado === 'perseguindo' && !ini.falaDisparada) {
      const iniCX = ini.x + TILE / 2;
      const iniCY = ini.y + TILE / 2;
      const pixelDist = Math.hypot(playerCX - iniCX, playerCY - iniCY);
      if (pixelDist < TILE * 1.5) {
        ini.falaDisparada = true;
        if (estado.metadados[ini.simbolo]) {
          await mostrarFala(estado.metadados[ini.simbolo]);
          return;
        }
      }
    }
  }

  // 3. Desafio quando pixel-adjacente (e sem fala pendente)
  for (const ini of estado.inimigos) {
    if (ini.estado !== 'perseguindo') continue;
    if (performance.now() < (ini.cooldownDesafio || 0)) continue;
    const iniCX = ini.x + TILE / 2;
    const iniCY = ini.y + TILE / 2;
    const pixelDist = Math.hypot(playerCX - iniCX, playerCY - iniCY);
    if (pixelDist < TILE * 1.5) {
      await dispararDesafio(ini);
      ini.cooldownDesafio = performance.now() + 1500;
      return;
    }
  }

  // 4. Fuga: se perseguindo e BFS > raio, retorna à origem
  for (const ini of estado.inimigos) {
    if (ini.estado !== 'perseguindo') continue;
    const bfs = bfsDistancia(ini.lin, ini.col, player.lin, player.col, ini.raio + 3);
    if (bfs > ini.raio + 1) {
      resetarInimigoOrigem(ini);

      const distOrigem = Math.abs(ini.origemLin - player.lin) + Math.abs(ini.origemCol - player.col);
      if (distOrigem <= ini.raio) {
        moverJogadorForaRaio(ini);
      }
    }
  }
}

// ------------------------------------------------------------
// Coleta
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
// Atualização principal
// ------------------------------------------------------------
function atualizar() {
  if (!estado.carregado || estado.emTransicao || estado.perguntaAberta || estado.desafioAberto) return;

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

  moverInimigos();

  const tile = tileAtual();
  const mudouTile = !estado.tileAnterior
    || estado.tileAnterior.lin !== tile.lin
    || estado.tileAnterior.col !== tile.col;

  if (mudouTile) {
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
    } else if (!estado.portalAtivo && PORTAIS_EXTERNOS.includes(letra)) {
      if (estado.nomeMapaArquivo === `mapa_${letra}`) sairPortal();
      else entrarPortalExterno(letra);
      estado.tileAnterior = { lin: tile.lin, col: tile.col };
      return;
    } else if (!estado.portalAtivo && PORTAIS_INTERNOS.includes(letra)) {
      const idBlocoAtual = estado.blocoAtual?.id || '';
      if (idBlocoAtual === letra) sairPortal();
      else entrarPortalInterno(letra);
      estado.tileAnterior = { lin: tile.lin, col: tile.col };
      return;
    } else if (/[a-o]/.test(letra)
        && !estado.respondidas.has(letra)
        && agora >= estado.cooldownPergunta) {
      abrirPergunta(letra);
      estado.tileAnterior = { lin: tile.lin, col: tile.col };
      return;
    }
  }

  verificarInimigos().catch(console.error);

  estado.tileAnterior = { lin: tile.lin, col: tile.col };
}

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

let ultimoTempo = 0;
function loop(tempo) {
  if (tempo - ultimoTempo >= 16) {
    ultimoTempo = tempo;
    atualizar();
    desenhar();
  }
  requestAnimationFrame(loop);
}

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