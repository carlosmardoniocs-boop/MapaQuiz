// ============================================================
// render.js — desenho no canvas
// ============================================================

import { estado, sessao, TILE, CORES, MINIONS } from './estado.js';
import { larguraMapa } from './mapa.js';

export function redimensionarCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const winW = window.innerWidth;
  const winH = window.innerHeight;

  const canvas = document.getElementById('canvas');
  canvas.style.width  = winW + 'px';
  canvas.style.height = winH + 'px';
  canvas.width  = Math.floor(winW * dpr);
  canvas.height = Math.floor(winH * dpr);

  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = false;

  estado.larguraView = winW;
  estado.alturaView  = winH;

  const ehRetrato = winH > winW;
  const tilesVisiveis = ehRetrato ? 9 : 16;
  estado.escala = Math.max(1, (winW / tilesVisiveis) / TILE);
}

function corDoBloco(bloco) {
  if (CORES[bloco]) return CORES[bloco];
  if (bloco === '!') return '#00d0a0';
  if (bloco === '&') return '#c00080';
  if (/[A-O]/.test(bloco)) return '#ff3333';
  if (/[P-Z]/.test(bloco)) return '#aa3333';
  if (/[a-o]/.test(bloco)) return '#00b400';
  if (/[p-z]/.test(bloco)) return '#d0a0ff';
  if (/[1-6]/.test(bloco)) return '#ff9933';
  if (/[7-9]/.test(bloco) || bloco === '0') return '#ff6666';  // minions e chefe especiais
  return null;
}

function corDoInimigo(tipo, simbolo) {
  if (tipo === 'chefe') return '#c00080';
  if (simbolo === '7') return '#ff6666';
  if (simbolo === '8') return '#ff4488';
  if (simbolo === '9') return '#cc3366';
  if (simbolo === '0') return '#990033';
  return '#ff6666';
}

export function desenhar() {
  const canvas = document.getElementById('canvas');
  const ctx = canvas.getContext('2d');
  const W = estado.larguraView;
  const H = estado.alturaView;
  const s = estado.escala;

  ctx.fillStyle = '#2d5a2d';
  ctx.fillRect(0, 0, W, H);

  if (!estado.carregado || estado.emTransicao) return;

  const mapaW = larguraMapa() * TILE * s;
  const mapaH = estado.mapa.length * TILE * s;

  let camX = estado.personagem.x * s + (TILE * s) / 2 - W / 2;
  let camY = estado.personagem.y * s + (TILE * s) / 2 - H / 2;

  if (mapaW <= W) camX = (mapaW - W) / 2;
  else camX = Math.max(0, Math.min(camX, mapaW - W));

  if (mapaH <= H) camY = (mapaH - H) / 2;
  else camY = Math.max(0, Math.min(camY, mapaH - H));

  const ts = TILE * s;
  const colIni = Math.max(0, Math.floor(camX / ts) - 1);
  const colFim = Math.min(larguraMapa(), Math.ceil((camX + W) / ts) + 1);
  const linIni = Math.max(0, Math.floor(camY / ts) - 1);
  const linFim = Math.min(estado.mapa.length, Math.ceil((camY + H) / ts) + 1);

  // Desenha tiles (pulando os que contêm símbolo de minion/chefe — eles serão desenhados como entidades)
  for (let lin = linIni; lin < linFim; lin++) {
    for (let col = colIni; col < colFim; col++) {
      if (col >= estado.mapa[lin].length) continue;
      const bloco = estado.mapa[lin][col];
      // Pula minions e chefe (são desenhados separadamente)
      if (MINIONS.includes(bloco) || bloco === '&') continue;
      const cor = corDoBloco(bloco);
      if (!cor) continue;
      const px = col * ts - camX;
      const py = lin * ts - camY;
      ctx.fillStyle = cor;
      ctx.fillRect(px, py, ts, ts);
    }
  }

  // Desenha inimigos em movimento suave
  for (const ini of estado.inimigos) {
    const px = ini.x * s - camX;
    const py = ini.y * s - camY;
    ctx.fillStyle = corDoInimigo(ini.tipo, ini.simbolo);
    ctx.fillRect(px + 2, py + 2, ts - 4, ts - 4);
  }

  // Personagem
  const ppx = estado.personagem.x * s - camX;
  const ppy = estado.personagem.y * s - camY;
  ctx.fillStyle = sessao.corPersonagem || '#3366ff';
  ctx.fillRect(ppx + 2, ppy + 2, ts - 4, ts - 4);

  const local = estado.pontosLocais[estado.nomeMapaArquivo] || 0;
  document.getElementById('hud').textContent =
    `${estado.nomeMapa} | ❤️ ${estado.vida}/${estado.vidaMax} | Pts: ${estado.pontuacao.toFixed(1)} | + ${local}/${estado.metaLocal} | $ ${estado.pontosGlobais}/${estado.metaGlobal}`;
}

export function esconderLoading() {
  const el = document.getElementById('loading');
  if (el) el.style.display = 'none';
}

export function mostrarErro(msg) {
  const el = document.getElementById('loading');
  if (el) {
    el.textContent = 'Erro: ' + msg;
    el.style.color = '#ff6666';
  }
}