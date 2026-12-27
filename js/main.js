import {
  estado, sessao, dadosJogo, TILE, VELOCIDADE, VELOCIDADE_INIMIGO,
  VELOCIDADE_RETORNO, VELOCIDADE_PATRULHA, PASSOS_POR_MINQUIZ, CHANCE_MINQUIZ,
  PORTAIS_EXTERNOS, PORTAIS_INTERNOS, SIMB, NPCS, MINIONS,
  RAIO_FALA_CHEFE, SPRITE_CONFIG, OPCOES_PERSONAGEM, reiniciarVida
} from './estado.js';
import { carregarMapaArquivo, carregarDadosJogo, contarFragmentosGlobais } from './parser.js';
import {
  aplicarMapa, aplicarMapaRetomada, encontrarArroba, colideComParede, tileAtual,
  moverInimigoPixel, resetarInimigoOrigem, moverJogadorForaRaio, chegouNaOrigem,
  calcularCaminho
} from './mapa.js';
import { redimensionarCanvas, desenhar, esconderLoading, mostrarErro } from './render.js';
import { configurarInput } from './input.js';
import { usarPortalExterno, entrarPortalInterno, finalizarJogo, mostrarToast } from './transicao.js';
import { abrirPergunta, dispararMiniQuiz, mostrarFala, dispararDesafio } from './quiz.js';
import { salvarSave, carregarSave } from './save.js';
import { telaInicial } from './menu.js';
import { carregarSprites, bustoSer } from './sprites.js';

let loopIniciado = false;
let navLock = false;
let erroLoopLogged = false;

function ehChaoEntidade(b) { return b === '.' || b === SIMB.PATRULHA; }

function obterInscricao() {
  const m = estado.metadados;
  return m['INSCRICAO'] || m['INSCRIÇÃO'] || null;
}

async function falarComSer(texto, simbolo) {
  await mostrarFala(texto, { busto: bustoSer(simbolo) });
}

function bfsDistancia(iniLin, iniCol, targetLin, targetCol, maxDist) {
  if (iniLin === targetLin && iniCol === targetCol) return 0;
  const visited = new Set([`${iniLin},${iniCol}`]);
  const queue = [{ lin: iniLin, col: iniCol, dist: 0 }];
  const dirs = [[-1,0],[1,0],[0,-1],[0,1]];
  while (queue.length > 0) {
    const { lin, col, dist } = queue.shift();
    if (dist >= maxDist) continue;
    for (const [dl, dc] of dirs) {
      const nl = lin + dl, nc = col + dc;
      if (nl < 0 || nl >= estado.mapa.length) continue;
      if (nc < 0 || nc >= estado.mapa[nl].length) continue;
      const key = `${nl},${nc}`;
      if (visited.has(key)) continue;
      if (nl === targetLin && nc === targetCol) return dist + 1;
      const cel = estado.mapa[nl][nc];
      if (!ehChaoEntidade(cel)) continue;
      visited.add(key);
      queue.push({ lin: nl, col: nc, dist: dist + 1 });
    }
  }
  return Infinity;
}

function proximoPassoBloqueadoPorJogador(ini, dx, dy) {
  const nx = ini.x + dx;
  const ny = ini.y + dy;
  const p = estado.personagem;
  return Math.hypot((nx + TILE/2) - (p.x + TILE/2), (ny + TILE/2) - (p.y + TILE/2)) < TILE * 0.9;
}

function moverPatrulha(ini) {
  if (!ini.patrulhaDestino || ini.fixo) { ini.estado = 'parado'; return; }
  const vaiParaPatrulha = ini.fasePatrulha === 'ida';
  const alvoX = vaiParaPatrulha ? ini.patrulhaDestino.col * TILE : ini.origemX;
  const alvoY = vaiParaPatrulha ? ini.patrulhaDestino.lin * TILE : ini.origemY;
  const diffX = alvoX - ini.x, diffY = alvoY - ini.y;
  const dist = Math.hypot(diffX, diffY);
  if (dist < VELOCIDADE_PATRULHA * 2.5) {
    ini.fasePatrulha = vaiParaPatrulha ? 'volta' : 'ida';
    ini.estado = vaiParaPatrulha ? 'patrulhando_volta' : 'patrulhando_ida';
    ini.stuckFrames = 0;
    return;
  }
  const oldX = ini.x, oldY = ini.y;
  let dx = 0, dy = 0;
  if (Math.abs(diffX) > Math.abs(diffY)) dx = Math.sign(diffX) * Math.min(VELOCIDADE_PATRULHA, Math.abs(diffX));
  else dy = Math.sign(diffY) * Math.min(VELOCIDADE_PATRULHA, Math.abs(diffY));

  if (proximoPassoBloqueadoPorJogador(ini, dx, dy)) {
    ini.stuckFrames = (ini.stuckFrames || 0) + 1;
    return;
  }

  moverInimigoPixel(ini, dx, dy);
  if (Math.abs(ini.x - oldX) < 0.1 && Math.abs(ini.y - oldY) < 0.1) {
    if (dx !== 0 && Math.abs(diffY) > 0.5) {
      const dyAlt = Math.sign(diffY) * Math.min(VELOCIDADE_PATRULHA, Math.abs(diffY));
      if (!proximoPassoBloqueadoPorJogador(ini, 0, dyAlt)) moverInimigoPixel(ini, 0, dyAlt);
    } else if (dy !== 0 && Math.abs(diffX) > 0.5) {
      const dxAlt = Math.sign(diffX) * Math.min(VELOCIDADE_PATRULHA, Math.abs(diffX));
      if (!proximoPassoBloqueadoPorJogador(ini, dxAlt, 0)) moverInimigoPixel(ini, dxAlt, 0);
    }
    if (Math.abs(ini.x - oldX) < 0.1 && Math.abs(ini.y - oldY) < 0.1) {
      ini.stuckFrames = (ini.stuckFrames || 0) + 1;
      if (ini.stuckFrames > 90) {
        ini.fasePatrulha = vaiParaPatrulha ? 'volta' : 'ida';
        ini.estado = vaiParaPatrulha ? 'patrulhando_volta' : 'patrulhando_ida';
        ini.stuckFrames = 0;
      }
    } else ini.stuckFrames = 0;
  } else ini.stuckFrames = 0;
}

// ------------------------------------------------------------
// Perseguição com desvio de barreira via BFS
// ------------------------------------------------------------
function moverPerseguicao(ini, playerCX, playerCY) {
  const oldX = ini.x, oldY = ini.y;
  const iniCX = ini.x + TILE / 2, iniCY = ini.y + TILE / 2;
  const diffX = playerCX - iniCX, diffY = playerCY - iniCY;

  let dx = 0, dy = 0;
  if (Math.abs(diffX) > Math.abs(diffY)) {
    dx = Math.sign(diffX) * Math.min(VELOCIDADE_INIMIGO, Math.abs(diffX));
  } else {
    dy = Math.sign(diffY) * Math.min(VELOCIDADE_INIMIGO, Math.abs(diffY));
  }
  moverInimigoPixel(ini, dx, dy);

  if (ini.x !== oldX || ini.y !== oldY) {
    ini.stuckFrames = 0;
    return;
  }

  // Bloqueado no eixo principal — tenta perpendicular
  if (dx !== 0 && Math.abs(diffY) > 0.5) {
    const dyAlt = Math.sign(diffY) * Math.min(VELOCIDADE_INIMIGO, Math.abs(diffY));
    moverInimigoPixel(ini, 0, dyAlt);
  } else if (dy !== 0 && Math.abs(diffX) > 0.5) {
    const dxAlt = Math.sign(diffX) * Math.min(VELOCIDADE_INIMIGO, Math.abs(diffX));
    moverInimigoPixel(ini, dxAlt, 0);
  }

  if (ini.x !== oldX || ini.y !== oldY) {
    ini.stuckFrames = 0;
    return;
  }

  // Ainda bloqueado → BFS para contornar
  ini.stuckFrames = (ini.stuckFrames || 0) + 1;
  if (ini.stuckFrames < 3) return;

  const playerTile = tileAtual();
  const iniLin = Math.floor((ini.y + TILE / 2) / TILE);
  const iniCol = Math.floor((ini.x + TILE / 2) / TILE);
  const caminho = calcularCaminho(iniLin, iniCol, playerTile.lin, playerTile.col);

  if (caminho && caminho.length > 0) {
    // Se o primeiro passo é um tile adjacente, move em direção a ele
    const prox = caminho[0];
    const alvoX = prox.col * TILE;
    const alvoY = prox.lin * TILE;
    const ddx = alvoX - ini.x, ddy = alvoY - ini.y;
    let dxB = 0, dyB = 0;
    if (Math.abs(ddx) > Math.abs(ddy)) dxB = Math.sign(ddx) * Math.min(VELOCIDADE_INIMIGO, Math.abs(ddx));
    else dyB = Math.sign(ddy) * Math.min(VELOCIDADE_INIMIGO, Math.abs(ddy));
    moverInimigoPixel(ini, dxB, dyB);
  }
  ini.stuckFrames = 0;
}

function moverInimigos() {
  const playerCX = estado.personagem.x + TILE / 2;
  const playerCY = estado.personagem.y + TILE / 2;
  for (const ini of estado.inimigos) {
    if (ini.fixo) continue;
    if (ini.estado === 'patrulhando_ida' || ini.estado === 'patrulhando_volta') { moverPatrulha(ini); continue; }
    if (ini.estado === 'perseguindo') { moverPerseguicao(ini, playerCX, playerCY); continue; }
    if (ini.estado === 'retornando') {
      const originCX = ini.origemX + TILE / 2, originCY = ini.origemY + TILE / 2;
      const iniCX = ini.x + TILE / 2, iniCY = ini.y + TILE / 2;
      const diffX = originCX - iniCX, diffY = originCY - iniCY;
      const distTotal = Math.hypot(diffX, diffY);
      if (distTotal < VELOCIDADE_RETORNO * 2) { chegouNaOrigem(ini); continue; }
      const oldX = ini.x, oldY = ini.y;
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
      if (Math.abs(ini.x - oldX) < 0.5 && Math.abs(ini.y - oldY) < 0.5) {
        ini.stuckFrames = (ini.stuckFrames || 0) + 1;
        if (ini.stuckFrames > 300) chegouNaOrigem(ini);
      } else ini.stuckFrames = 0;
      continue;
    }
  }
}

function atualizarAnimacoes() {
  for (const ini of estado.inimigos) {
    if (ini.movendoEsteFrame) {
      ini.tempoAnim = (ini.tempoAnim || 0) + 16;
      if (ini.tempoAnim >= SPRITE_CONFIG.frameMs) {
        ini.tempoAnim -= SPRITE_CONFIG.frameMs;
        ini.seqIdx = ((ini.seqIdx || 0) + 1) % SPRITE_CONFIG.frameSequence.length;
        ini.frameAnim = SPRITE_CONFIG.frameSequence[ini.seqIdx];
      }
    } else {
      ini.seqIdx = 0;
      ini.frameAnim = SPRITE_CONFIG.idleFrame;
      ini.tempoAnim = 0;
    }
    ini.movendoEsteFrame = false;
  }
}

function atualizarInteracaoProxima() {
  estado.interacaoProxima = null;
  if (!estado.carregado || estado.emTransicao || estado.perguntaAberta || estado.desafioAberto || estado.pausado) return;
  if (!estado.mapa || estado.mapa.length === 0) return;

  const player = tileAtual();
  if (!Number.isFinite(player.lin) || !Number.isFinite(player.col)) return;

  const dirs = [[-1,0],[1,0],[0,-1],[0,1]];
  for (const [dl, dc] of dirs) {
    const nl = player.lin + dl, nc = player.col + dc;
    if (nl < 0 || nl >= estado.mapa.length) continue;
    if (nc < 0 || nc >= estado.mapa[nl].length) continue;

    const npc = estado.inimigos.find(i => i.tipo === 'npc' && i.lin === nl && i.col === nc && i.falaPropria);
    if (npc) {
      estado.interacaoProxima = { tipo: 'npc', alvo: npc, lin: nl, col: nc, texto: '💬 Conversar' };
      return;
    }

    const simb = estado.mapa[nl][nc];
    if ((simb === '§' || simb === '*' || simb === ':' || simb === '%') && obterInscricao()) {
      const chave = `${estado.nomeMapaArquivo}_${nl}_${nc}`;
      if (!estado.inscricoesVistas.has(chave)) {
        estado.interacaoProxima = { tipo: 'barreira', lin: nl, col: nc, texto: '📜 Ler' };
        return;
      }
    }
  }
}

async function verificarBarreirasAproximaveis() {
  if (estado.perguntaAberta || estado.desafioAberto || estado.emTransicao) return;
  const player = tileAtual();
  if (!Number.isFinite(player.lin) || !Number.isFinite(player.col)) return;
  const dirs = [[-1,0],[1,0],[0,-1],[0,1]];
  let removeuAlgo = false;

  for (const [dl, dc] of dirs) {
    const nl = player.lin + dl, nc = player.col + dc;
    if (nl < 0 || nl >= estado.mapa.length) continue;
    if (nc < 0 || nc >= estado.mapa[nl].length) continue;
    const simb = estado.mapa[nl][nc];
    const ehBarreira = (simb === ':' || simb === '%' || simb === '§');
    if (!ehBarreira) continue;

    let quotaMet = false;
    if (simb === ':') {
      const meta = estado.metasLocais[estado.blocoKeyAtual] || 0;
      const pts = estado.pontosLocais[estado.blocoKeyAtual] || 0;
      quotaMet = meta > 0 && pts >= meta;
    } else if (simb === '%') {
      const meta = estado.metasRegionais[estado.nomeMapaArquivo] || 0;
      const pts = estado.pontosRegionais[estado.nomeMapaArquivo] || 0;
      quotaMet = meta > 0 && pts >= meta;
    } else if (simb === '§') {
      quotaMet = estado.metaGlobal > 0 && estado.pontosGlobais >= estado.metaGlobal;
    }
    if (!quotaMet) continue;

    const inscricao = obterInscricao();
    if (inscricao) {
      const chave = `${estado.nomeMapaArquivo}_${nl}_${nc}`;
      if (!estado.inscricoesVistas.has(chave)) {
        estado.inscricoesVistas.add(chave);
        await mostrarFala(inscricao);
        return;
      }
    }

    if (simb === ':') {
      for (let lin = 0; lin < estado.mapa.length; lin++) {
        for (let col = 0; col < estado.mapa[lin].length; col++) {
          if (estado.mapa[lin][col] === ':') { estado.mapa[lin][col] = '.'; removeuAlgo = true; }
        }
      }
    } else if (simb === '%') {
      for (let lin = 0; lin < estado.mapa.length; lin++) {
        for (let col = 0; col < estado.mapa[lin].length; col++) {
          if (estado.mapa[lin][col] === '%') { estado.mapa[lin][col] = '.'; removeuAlgo = true; }
        }
      }
      const pack = estado.cacheMapas[estado.nomeMapaArquivo];
      if (pack) {
        for (const bloco of pack.todos) {
          if (bloco === estado.blocoAtual) continue;
          for (let lin = 0; lin < bloco.linhas.length; lin++) {
            for (let col = 0; col < bloco.linhas[lin].length; col++) {
              if (bloco.linhas[lin][col] === '%') bloco.linhas[lin][col] = '.';
            }
          }
        }
      }
    } else if (simb === '§') {
      for (let lin = 0; lin < estado.mapa.length; lin++) {
        for (let col = 0; col < estado.mapa[lin].length; col++) {
          if (estado.mapa[lin][col] === '§') { estado.mapa[lin][col] = '.'; removeuAlgo = true; }
        }
      }
      for (const nomeArq in estado.cacheMapas) {
        const pack = estado.cacheMapas[nomeArq];
        for (const bloco of pack.todos) {
          if (bloco === estado.blocoAtual && nomeArq === estado.nomeMapaArquivo) continue;
          for (let lin = 0; lin < bloco.linhas.length; lin++) {
            for (let col = 0; col < bloco.linhas[lin].length; col++) {
              if (bloco.linhas[lin][col] === '§') bloco.linhas[lin][col] = '.';
            }
          }
        }
      }
    }

    if (removeuAlgo) {
      mostrarToast('✨ Barreira aberta!', 'ok', 1800);
      salvarSave();
      return;
    }
  }
}

// ------------------------------------------------------------
// Direção do jogador para o alvo
// ------------------------------------------------------------
function direcaoParaAlvo(deX, deY, alvoX, alvoY) {
  const dx = alvoX - deX;
  const dy = alvoY - deY;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'down' : 'up';
}

function direcaoOposta(d) {
  return d === 'right' ? 'left' : d === 'left' ? 'right' : d === 'down' ? 'up' : 'down';
}

async function verificarInimigos() {
  if (estado.perguntaAberta || estado.desafioAberto) return;
  const player = tileAtual();
  const playerCX = estado.personagem.x + TILE / 2;
  const playerCY = estado.personagem.y + TILE / 2;

  // Fala do chefe
  for (const ini of estado.inimigos) {
    if (ini.tipo !== 'chefe' || ini.falaDisparada) continue;
    const bfs = bfsDistancia(ini.lin, ini.col, player.lin, player.col, RAIO_FALA_CHEFE);
    if (bfs <= RAIO_FALA_CHEFE) {
      ini.falaDisparada = true;
      if (ini.falaPropria) { await falarComSer(ini.falaPropria, ini.simbolo); return; }
    }
  }

  // NPC: para e vira pro jogador SE jogador estiver adjacente E olhando pro NPC
  for (const ini of estado.inimigos) {
    if (ini.tipo !== 'npc') continue;
    if (ini.fixo) continue;

    const iniCX = ini.x + TILE / 2, iniCY = ini.y + TILE / 2;
    const pixelDist = Math.hypot(playerCX - iniCX, playerCY - iniCY);
    const perto = pixelDist < TILE * 1.5;

    if (perto) {
      const dirJogParaNPC = direcaoParaAlvo(playerCX, playerCY, iniCX, iniCY);
      if (estado.personagem.direcao === dirJogParaNPC) {
        // Jogador olhando pro NPC. NPC para e vira pro jogador.
        if (ini.estado !== 'olhando') {
          ini.estadoAnterior = ini.estado;
          ini.estado = 'olhando';
        }
        ini.direcao = direcaoOposta(dirJogParaNPC);
      } else {
        // Jogador não está olhando pro NPC. Retoma patrulha se estava olhando.
        if (ini.estado === 'olhando') {
          if (ini.estadoAnterior) {
            ini.estado = ini.estadoAnterior;
            ini.estadoAnterior = null;
          } else {
            ini.estado = ini.fasePatrulha === 'ida' ? 'patrulhando_ida' : 'patrulhando_volta';
          }
        }
      }
    } else if (ini.estado === 'olhando') {
      if (ini.estadoAnterior) {
        ini.estado = ini.estadoAnterior;
        ini.estadoAnterior = null;
      } else {
        ini.estado = ini.fasePatrulha === 'ida' ? 'patrulhando_ida' : 'patrulhando_volta';
      }
    }
  }

  // Minions e chefe: perseguição (inclui retomada após retorno)
  for (const ini of estado.inimigos) {
    if (ini.tipo !== 'minion' && ini.tipo !== 'chefe') continue;
    if (ini.fixo) continue;

    const bfs = bfsDistancia(ini.lin, ini.col, player.lin, player.col, ini.raio + 1);

    if ((ini.estado === 'parado' ||
         ini.estado === 'patrulhando_ida' ||
         ini.estado === 'patrulhando_volta' ||
         ini.estado === 'retornando') && bfs <= ini.raio) {
      ini.estado = 'perseguindo';
      ini.caminho = null;
      ini.waypointIdx = 0;
      estado.perseguindo = ini;
    }

    if (ini.estado === 'perseguindo' && !ini.falaDisparada) {
      const iniCX = ini.x + TILE / 2, iniCY = ini.y + TILE / 2;
      const pixelDist = Math.hypot(playerCX - iniCX, playerCY - iniCY);
      if (pixelDist < TILE * 1.15) {
        ini.falaDisparada = true;
        if (ini.falaPropria) {
          await falarComSer(ini.falaPropria, ini.simbolo);
          return;
        }
      }
    }
  }

  // Desafio quando pixel-adjacente
  for (const ini of estado.inimigos) {
    if (ini.tipo === 'npc') continue;
    if (ini.estado === 'retornando') continue;
    if (ini.cooldownDesafio && performance.now() < ini.cooldownDesafio) continue;
    const iniCX = ini.x + TILE / 2, iniCY = ini.y + TILE / 2;
    const pixelDist = Math.hypot(playerCX - iniCX, playerCY - iniCY);
    if (pixelDist < TILE * 1.05) {
      ini.cooldownDesafio = performance.now() + 1500;
      await dispararDesafio(ini);
      return;
    }
  }

  // Fuga
  for (const ini of estado.inimigos) {
    if (ini.estado !== 'perseguindo') continue;
    const bfs = bfsDistancia(ini.lin, ini.col, player.lin, player.col, ini.raio + 3);
    if (bfs > ini.raio + 1) {
      resetarInimigoOrigem(ini);
      const distOrigem = Math.abs(ini.origemLin - player.lin) + Math.abs(ini.origemCol - player.col);
      if (distOrigem <= ini.raio) moverJogadorForaRaio(ini);
    }
  }
}

function coletarLocal(lin, col) {
  estado.mapa[lin][col] = '.';
  const bk = estado.blocoKeyAtual;
  estado.pontosLocais[bk] = (estado.pontosLocais[bk] || 0) + 1;
  estado.pontuacao += 0.2;
  salvarSave();
}

function coletarRegional(lin, col) {
  estado.mapa[lin][col] = '.';
  const arq = estado.nomeMapaArquivo;
  estado.pontosRegionais[arq] = (estado.pontosRegionais[arq] || 0) + 1;
  estado.pontuacao += 0.3;
  salvarSave();
}

function coletarGlobal(lin, col) {
  estado.mapa[lin][col] = '.';
  estado.pontosGlobais += 1;
  estado.pontuacao += 0.5;
  salvarSave();
}

async function tentarPortalExterno(letra) {
  const chaveFala = `${estado.nomeMapaArquivo}_${letra}`;
  const falaPortal = estado.metadados[letra];
  if (falaPortal && !estado.portaisFalados.has(chaveFala)) {
    estado.portaisFalados.add(chaveFala);
    await mostrarFala(falaPortal);
  }
  await usarPortalExterno(letra);
}

async function mostrarIntroSeNecessario() {
  const intro = estado.metadados['INTRO'];
  if (!intro) return;
  const chave = `${estado.nomeMapaArquivo}_${estado.blocoAtual?.titulo || ''}`;
  if (estado.introsVistas.has(chave)) return;
  estado.introsVistas.add(chave);
  await mostrarFala(intro);
}

function atualizar() {
  if (!estado.carregado || estado.emTransicao || estado.perguntaAberta || estado.desafioAberto || estado.pausado) return;

  if (!Number.isFinite(estado.personagem.x) || !Number.isFinite(estado.personagem.y)) {
    const spawn = encontrarArroba() || { lin: 1, col: 1 };
    estado.personagem.x = spawn.col * TILE;
    estado.personagem.y = spawn.lin * TILE;
  }
  if (!Number.isFinite(estado.eixo.x)) estado.eixo.x = 0;
  if (!Number.isFinite(estado.eixo.y)) estado.eixo.y = 0;

  const vx = estado.eixo.x * VELOCIDADE;
  const vy = estado.eixo.y * VELOCIDADE;

  let moveu = false;
  if (vx !== 0) {
    const nx = estado.personagem.x + vx;
    if (!colideComParede(nx, estado.personagem.y)) { estado.personagem.x = nx; moveu = true; }
  }
  if (vy !== 0) {
    const ny = estado.personagem.y + vy;
    if (!colideComParede(estado.personagem.x, ny)) { estado.personagem.y = ny; moveu = true; }
  }

  if (moveu) {
    if (Math.abs(vx) > Math.abs(vy)) {
      estado.personagem.direcao = vx > 0 ? 'right' : 'left';
    } else if (vy !== 0) {
      estado.personagem.direcao = vy > 0 ? 'down' : 'up';
    }
    estado.personagem.tempoAnim = (estado.personagem.tempoAnim || 0) + 16;
    if (estado.personagem.tempoAnim >= SPRITE_CONFIG.frameMs) {
      estado.personagem.tempoAnim -= SPRITE_CONFIG.frameMs;
      estado.personagem.seqIdx = ((estado.personagem.seqIdx || 0) + 1) % SPRITE_CONFIG.frameSequence.length;
      estado.personagem.frameAnim = SPRITE_CONFIG.frameSequence[estado.personagem.seqIdx];
    }
    estado.passos++;
    if (estado.passos >= PASSOS_POR_MINQUIZ) {
      estado.passos = 0;
      if (Math.random() < CHANCE_MINQUIZ * PASSOS_POR_MINQUIZ) { dispararMiniQuiz(); return; }
    }
  } else {
    estado.personagem.seqIdx = 0;
    estado.personagem.frameAnim = SPRITE_CONFIG.idleFrame;
    estado.personagem.tempoAnim = 0;
  }

  moverInimigos();
  atualizarAnimacoes();

  const tile = tileAtual();
  if (!Number.isFinite(tile.lin) || !Number.isFinite(tile.col)) return;
  if (tile.lin < 0 || tile.lin >= estado.mapa.length) return;
  if (tile.col < 0 || tile.col >= estado.mapa[tile.lin].length) return;

  const mudouTile = !estado.tileAnterior || estado.tileAnterior.lin !== tile.lin || estado.tileAnterior.col !== tile.col;

  if (mudouTile) {
    if (estado.portalAtivo && (estado.portalAtivo.lin !== tile.lin || estado.portalAtivo.col !== tile.col)) {
      estado.portalAtivo = null;
    }
    const letra = estado.mapa[tile.lin][tile.col];
    const agora = performance.now();

    if (letra === SIMB.FRAGMENTO_LOCAL) coletarLocal(tile.lin, tile.col);
    else if (letra === SIMB.FRAGMENTO_REGIONAL) coletarRegional(tile.lin, tile.col);
    else if (letra === SIMB.FRAGMENTO_GLOBAL) coletarGlobal(tile.lin, tile.col);
    else if (letra === SIMB.SAIDA) { finalizarJogo(); estado.tileAnterior = { lin: tile.lin, col: tile.col }; return; }
    else if (!estado.portalAtivo && PORTAIS_EXTERNOS.includes(letra)) {
      tentarPortalExterno(letra);
      estado.tileAnterior = { lin: tile.lin, col: tile.col };
      return;
    } else if (!estado.portalAtivo && PORTAIS_INTERNOS.includes(letra)) {
      entrarPortalInterno(letra);
      estado.tileAnterior = { lin: tile.lin, col: tile.col };
      return;
    } else if (/[a-o]/.test(letra) && !estado.respondidas.has(letra) && agora >= estado.cooldownPergunta) {
      abrirPergunta(letra);
      estado.tileAnterior = { lin: tile.lin, col: tile.col };
      return;
    }
  }

  verificarBarreirasAproximaveis().catch(console.error);
  verificarInimigos().catch(console.error);
  estado.tileAnterior = { lin: tile.lin, col: tile.col };
}

function processarNavegacaoQuiz() {
  if (!estado._quizState) { navLock = false; return; }
  const y = estado.eixo.y;
  if (Math.abs(y) > 0.55) {
    if (!navLock) {
      estado._quizState.navegar(y < 0 ? -1 : 1);
      navLock = true;
    }
  } else if (Math.abs(y) < 0.3) {
    navLock = false;
  }
}

async function interagirComEnter() {
  if (estado._falaAtual) { estado._falaAtual.avancar(); return; }
  if (estado._quizState) { estado._quizState.confirmar(); return; }
  if (estado.pausado) return;
  if (!estado.carregado || estado.emTransicao || estado.perguntaAberta || estado.desafioAberto) return;

  const inter = estado.interacaoProxima;
  if (!inter) return;

  if (inter.tipo === 'npc') {
    if (inter.alvo.falaPropria) await falarComSer(inter.alvo.falaPropria, inter.alvo.simbolo);
  } else if (inter.tipo === 'barreira') {
    const chave = `${estado.nomeMapaArquivo}_${inter.lin}_${inter.col}`;
    estado.inscricoesVistas.add(chave);
    await mostrarFala(obterInscricao());
  }
}

let pausaEl = null;
function togglePause() {
  if (estado._falaAtual || estado._quizState) return;
  estado.pausado = !estado.pausado;
  if (!pausaEl) pausaEl = document.getElementById('pause');

  if (estado.pausado) {
    const bk = estado.blocoKeyAtual;
    const local = estado.pontosLocais[bk] || 0;
    const metaLocal = estado.metasLocais[bk] || 0;
    const regional = estado.pontosRegionais[estado.nomeMapaArquivo] || 0;
    const metaRegional = estado.metasRegionais[estado.nomeMapaArquivo] || 0;
    let acertos = 0;
    for (const l in estado.respondidasPorLetra) acertos += estado.respondidasPorLetra[l].size;

    pausaEl.innerHTML = `
      <div class="pause-card">
        <div class="pause-titulo">⏸ Pausa</div>
        <div class="pause-info">
          <div><strong>Mapa:</strong> ${estado.nomeMapa}</div>
          <div><strong>Vida:</strong> ❤️ ${estado.vida}/${estado.vidaMax}</div>
          <div><strong>Perguntas:</strong> 🏆 ${acertos}</div>
          <div><strong>Pontuação extra:</strong> ⭐ ${estado.pontuacao.toFixed(1)}</div>
          <div><strong>Locais:</strong> + ${local}/${metaLocal}</div>
          <div><strong>Regionais:</strong> ÷ ${regional}/${metaRegional}</div>
          <div><strong>Globais:</strong> $ ${estado.pontosGlobais}/${estado.metaGlobal}</div>
        </div>
        <button class="pause-btn" id="pause-continuar">Continuar</button>
      </div>
    `;
    pausaEl.style.display = 'flex';
    pausaEl.querySelector('#pause-continuar').addEventListener('click', togglePause);
  } else {
    pausaEl.style.display = 'none';
    pausaEl.innerHTML = '';
  }
}

let ultimoTempo = 0;
function loop(tempo) {
  try {
    if (tempo - ultimoTempo >= 16) {
      ultimoTempo = tempo;
      processarNavegacaoQuiz();
      atualizarInteracaoProxima();
      atualizar();
      desenhar();
    }
    erroLoopLogged = false;
  } catch (e) {
    if (!erroLoopLogged) {
      console.error('[loop] erro:', e);
      erroLoopLogged = true;
    }
  }
  requestAnimationFrame(loop);
}

export async function iniciarJogoComSessao(pasta) {
  sessao.jogo = pasta;
  setInterval(salvarSave, 10000);
  window.addEventListener('beforeunload', salvarSave);

  const save = carregarSave(sessao.aluno, pasta);
  const retomando = !!save;

  const dados = await carregarDadosJogo(pasta);
  dadosJogo.nome = dados.nome;
  dadosJogo.questoes = dados.questoes;
  dadosJogo.pontos = dados.pontos;
  dadosJogo.falas = dados.falas;

  if (retomando) {
    if (save.corNome) {
      sessao.corNome = save.corNome;
      const op = OPCOES_PERSONAGEM.find(o => o.nome === save.corNome);
      sessao.corPersonagem = op ? op.cor : '#3366ff';
    } else {
      sessao.corPersonagem = save.corPersonagem || '#3366ff';
      const op = OPCOES_PERSONAGEM.find(o => o.cor === save.corPersonagem);
      sessao.corNome = op ? op.nome : OPCOES_PERSONAGEM[0].nome;
    }

    estado.vida = save.vida; estado.vidaMax = save.vidaMax;
    estado.pontuacao = save.pontuacao;
    estado.pontosLocais = save.pontosLocais || {};
    estado.metasLocais = {};
    estado.pontosRegionais = save.pontosRegionais || {};
    estado.metasRegionais = {};
    estado.pontosGlobais = save.pontosGlobais;
    estado.metaGlobal = save.metaGlobal;
    estado.respondidas = new Set(save.respondidas || []);
    estado.miniquizRespondidas = new Set(save.miniquizRespondidas || []);
    estado.inimigosDerrotados = new Set(save.inimigosDerrotados || []);
    estado.inscricoesVistas = new Set(save.inscricoesVistas || []);
    estado.portaisFalados = new Set(save.portaisFalados || []);
    estado.introsVistas = new Set(save.introsVistas || []);
    estado.tempoInicio = Date.now() - (save.tempoJogadoMs || 0);
    estado.respondidasPorLetra = {};
    for (const [letra, arr] of Object.entries(save.respondidasPorLetra || {})) {
      estado.respondidasPorLetra[letra] = new Set(arr);
    }
    estado.perguntasUsadas = {};
    for (const [chave, arr] of Object.entries(save.perguntasUsadas || {})) {
      estado.perguntasUsadas[chave] = new Set(arr);
    }
    redimensionarCanvas();
    configurarInput(interagirComEnter, togglePause);
    window.addEventListener('resize', redimensionarCanvas);
    window.addEventListener('orientationchange', () => setTimeout(redimensionarCanvas, 150));
    try {
      const pack = await carregarMapaArquivo(save.mapaAtual);
      let bloco = pack.principal;
      if (save.mapaAtualTitulo && save.mapaAtualTitulo !== pack.principal.titulo) {
        for (const b of pack.todos) { if (b.titulo === save.mapaAtualTitulo) { bloco = b; break; } }
      }
      estado.personagem.x = save.personagem.x;
      estado.personagem.y = save.personagem.y;
      estado.personagem.direcao = 'down';
      estado.personagem.frameAnim = 0;
      estado.personagem.tempoAnim = 0;
      estado.personagem.seqIdx = 0;
      bloco.linhas = save.mapaModificado.map(l => l.slice());
      aplicarMapaRetomada(bloco, save.mapaAtual);
      estado.nomeMapaArquivo = save.mapaAtual;
      estado.nomeMapa = bloco.titulo;
      estado.tileAnterior = { lin: Math.floor(estado.personagem.y / TILE), col: Math.floor(estado.personagem.x / TILE) };
      estado.portalAtivo = null;
      estado.inimigos = (save.inimigos || []).map(ini => ({
        ...ini, cooldownDesafio: 0, stuckFrames: 0, missao: null,
        chaoOriginal: ini.chaoOriginal || '.',
        fixo: ini.fixo || false, nome: ini.nome || (ini.simbolo || '?'),
        falaPropria: ini.falaPropria || '',
        direcao: 'down', frameAnim: 0, tempoAnim: 0, seqIdx: 0, movendoEsteFrame: false,
      }));
      for (const ini of estado.inimigos) {
        if (ehChaoEntidade(estado.mapa[ini.lin]?.[ini.col])) {
          ini.chaoOriginal = estado.mapa[ini.lin][ini.col];
          estado.mapa[ini.lin][ini.col] = ini.simbolo;
        }
      }
      esconderLoading();
      if (!loopIniciado) { loopIniciado = true; requestAnimationFrame(loop); }
      mostrarIntroSeNecessario().catch(console.error);
    } catch (e) {
      console.error('Erro ao retomar save:', e);
      mostrarErro('Erro ao retomar: ' + e.message);
    }
    return;
  }

  reiniciarVida();
  estado.respondidas = new Set();
  estado.respondidasPorLetra = {};
  estado.miniquizRespondidas = new Set();
  estado.perguntasUsadas = {};
  estado.pontosLocais = {}; estado.metasLocais = {};
  estado.pontosRegionais = {}; estado.metasRegionais = {};
  estado.pontosGlobais = 0; estado.pontuacao = 0;
  estado.inimigosDerrotados = new Set();
  estado.inscricoesVistas = new Set();
  estado.portaisFalados = new Set();
  estado.introsVistas = new Set();

  const totalReal = await contarFragmentosGlobais();
  if (dadosJogo.pontos > 0 && totalReal !== dadosJogo.pontos) {
    console.warn(`[aviso] dados.txt declara PONTOS: ${dadosJogo.pontos}, mas os mapas têm ${totalReal} $. Usando ${totalReal}.`);
  }
  estado.metaGlobal = totalReal > 0 ? totalReal : dadosJogo.pontos;

  if (dadosJogo.falas) await mostrarFala(dadosJogo.falas);

  redimensionarCanvas();
  configurarInput(interagirComEnter, togglePause);
  window.addEventListener('resize', redimensionarCanvas);
  window.addEventListener('orientationchange', () => setTimeout(redimensionarCanvas, 150));

  try {
    const pack = await carregarMapaArquivo('mapa_principal');
    aplicarMapa(pack.principal, 'mapa_principal');
    estado.nomeMapaArquivo = 'mapa_principal';
    estado.nomeMapa = pack.principal.titulo;
    const spawn = encontrarArroba();
    if (spawn) { estado.personagem.x = spawn.col * TILE; estado.personagem.y = spawn.lin * TILE; }
    estado.tileAnterior = { lin: spawn?.lin ?? 0, col: spawn?.col ?? 0 };
    esconderLoading();
    if (!loopIniciado) { loopIniciado = true; requestAnimationFrame(loop); }
    salvarSave();
    mostrarIntroSeNecessario().catch(console.error);
  } catch (e) {
    console.error(e);
    mostrarErro(e.message);
  }
}

(async function bootstrap() {
  try {
    await carregarSprites();
  } catch (e) {
    console.warn('[sprites] erro no bootstrap:', e);
  }
  telaInicial();
})();