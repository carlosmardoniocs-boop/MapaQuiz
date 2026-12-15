import { estado, sessao, TILE, HITBOX, HITBOX_OFFSET, HITBOX_ENT, HITBOX_ENT_OFFSET, CORES, MINIONS, NPCS, SIMB } from './estado.js';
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
  const tilesVisiveis = ehRetrato ? 