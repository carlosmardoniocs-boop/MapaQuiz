// ============================================================
// render.js — desenho no canvas (mapa, personagem, HUD)
// ============================================================

import { estado, TILE, CORES } from './estado.js';
import { larguraMapa } from './mapa.js';

// Ajusta o canvas ao viewport, com escala adaptativa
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

  // Em retrato: ~9 tiles visíveis. Em paisagem: ~16.
  const ehRetrato = winH > winW;
  const tilesVisiveis = ehRetrato ? 9 : 16;
  estado.escala = Math.max(1, (winW / tilesVisiveis) / TILE);
}

// Cor de cada bloco
function corDoBloco(bloco) {
  if (CORES[bloco]) return CORES[bloco];
  if (bloco === '&') return '#c00080';                        // chefe
  if (bloco === '!') return '#00d0a0';                        // saída
  if (/[A-O]/.test(bloco)) return '#ff3333';                  // portais externos
  if (/[P-Z]/.test(bloco)) return '#aa3333';                  // portais internos
  if (/[a-o]/.test(bloco)) return '#00b400';                  // perguntas
  if (/[p-z]/.test(bloco)) return '#d0a0ff';                  // cosméticos (reservado)
  if (/[1-6]/.test(bloco)) return '#ff9933';                  // NPCs
  if (/[7-9]/.test(bloco) || bloco === '0') return '#666666'; // minions
  return null;
}

// Desenha o jogo inteiro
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

  for (let lin = linIni; lin < linFim; lin++) {
    for (let col = colIni; col < colFim; col++) {
      if (col >= estado.mapa[lin].length) continue;
      const bloco = estado.mapa[lin][col];
      const cor = corDoBloco(bloco);
      if (!cor) continue;
      const px = col * ts - camX;
      const py = lin * ts - camY;
      ctx.fillStyle = cor;
      ctx.fillRect(px, py, ts, ts);
    }
  }

  // Personagem (quadrado azul por enquanto)
  const ppx = estado.personagem.x * s - camX;
  const ppy = estado.personagem.y * s - camY;
  ctx.fillStyle = '#3366ff';
  ctx.fillRect(ppx + 2, ppy + 2, ts - 4, ts - 4);

  // HUD
  document.getElementById('hud').textContent =
    `${estado.nomeMapa} | Pontos: ${estado.pontuacao} | $: ${estado.pontosColetados}/${estado.metaP}`;
}

// Esconde o loading
export function esconderLoading() {
  const el = document.getElementById('loading');
  if (el) el.style.display = 'none';
}

// Mostra mensagem de erro no loading
export function mostrarErro(msg) {
  const el = document.getElementById('loading');
  if (el) {
    el.textContent = 'Erro: ' + msg;
    el.style.color = '#ff6666';
  }
}
