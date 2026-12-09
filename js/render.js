// ============================================================
// render.js — desenho no canvas + HUD
// ============================================================

import { estado, sessao, TILE, CORES, MINIONS, NPCS, SIMB } from './estado.js';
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
  if (NPCS.includes(bloco) || MINIONS.includes(bloco) || bloco === '&') return '#ffffff';
  if (bloco === SIMB.PATRULHA) return '#e8f0e8';   // chão esverdeado — marcador de patrulha
  if (CORES[bloco]) return CORES[bloco];
  if (bloco === '!') return '#00d0a0';
  if (/[A-O]/.test(bloco)) return '#ff3333';
  if (/[P-Z]/.test(bloco)) return '#aa3333';
  if (/[a-o]/.test(bloco)) return '#00b400';
  if (/[p-z]/.test(bloco)) return '#d0a0ff';
  return null;
}

function corDaEntidade(ini) {
  if (ini.tipo === 'npc') {
    return ini.estado === 'olhando' ? '#ffcc00' : '#ff9933';
  }
  if (ini.tipo === 'chefe') return '#c00080';
  if (ini.simbolo === '7') return '#ff6666';
  if (ini.simbolo === '8') return '#ff4488';
  if (ini.simbolo === '9') return '#cc3366';
  if (ini.simbolo === '0') return '#990033';
  return '#ff6666';
}

function contarAcertosFixos() {
  let total = 0;
  for (const letra in estado.respondidasPorLetra) {
    total += estado.respondidasPorLetra[letra].size;
  }
  return total;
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

      // Pequeno marcador visual no ponto de patrulha
      if (bloco === SIMB.PATRULHA) {
        ctx.fillStyle = '#a0c0a0';
        ctx.beginPath();
        ctx.arc(px + ts / 2, py + ts / 2, ts * 0.15, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  for (const ini of estado.inimigos) {
    const px = ini.x * s - camX;
    const py = ini.y * s - camY;
    ctx.fillStyle = corDaEntidade(ini);
    ctx.fillRect(px + 1, py + 1, ts - 2, ts - 2);
  }

  const ppx = estado.personagem.x * s - camX;
  const ppy = estado.personagem.y * s - camY;
  ctx.fillStyle = sessao.corPersonagem || '#3366ff';
  ctx.fillRect(ppx + 1, ppy + 1, ts - 2, ts - 2);

  const local = estado.pontosLocais[estado.nomeMapaArquivo] || 0;
  const acertos = contarAcertosFixos();
  document.getElementById('hud').textContent =
    `${estado.nomeMapa} | ❤️${estado.vida}/${estado.vidaMax} | 🏆${acertos} | ⭐${estado.pontuacao.toFixed(1)} | +${local}/${estado.metaLocal} | $${estado.pontosGlobais}/${estado.metaGlobal}`;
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