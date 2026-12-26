// ============================================================
// sprites.js — auto-detecção de sprites + bustos
// ============================================================

import { estado, OPCOES_PERSONAGEM, SPRITE_CONFIG } from './estado.js';

function carregarImagem(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function processarSprite(img) {
  if (!img) return null;
  const ratio = img.width / img.height;
  if (Math.abs(ratio - 0.75) < 0.05 && img.width >= 24 && img.height >= 32) {
    const frameW = Math.floor(img.width / 3);
    const frameH = Math.floor(img.height / 4);
    return { img, frameW, frameH, isStatic: false };
  }
  return { img, frameW: img.width, frameH: img.height, isStatic: true };
}

async function tentarSprite(url) {
  const img = await carregarImagem(url);
  return processarSprite(img);
}

const SERES_ARQUIVOS = {
  '1': '1.png', '2': '2.png', '3': '3.png', '4': '4.png',
  '5': '5.png', '6': '6.png',
  '7': '7.png', '8': '8.png', '9': '9.png', '0': '0.png',
  '&': 'chefe.png',
};

// ------------------------------------------------------------
// Carrega sprites + bustos
// ------------------------------------------------------------
export async function carregarSprites() {
  estado.sprites = { personagens: {}, seres: {} };
  estado.bustos = { personagens: {}, seres: {} };
  const bust = '?v=' + Date.now();

  // ---- Sprites personagens ----
  const promisesP = OPCOES_PERSONAGEM.map(async (op) => {
    const url = `assets/sprites/personagens/${op.nome}.png${bust}`;
    const sprite = await tentarSprite(url);
    if (sprite) estado.sprites.personagens[op.nome] = sprite;
  });
  await Promise.all(promisesP);

  // ---- Sprites seres ----
  const promisesS = Object.entries(SERES_ARQUIVOS).map(async ([simbolo, arq]) => {
    const url = `assets/sprites/seres/${arq}${bust}`;
    const sprite = await tentarSprite(url);
    if (sprite) estado.sprites.seres[simbolo] = sprite;
  });
  await Promise.all(promisesS);

  // ---- Bustos personagens ----
  const promisesBP = OPCOES_PERSONAGEM.map(async (op) => {
    const url = `assets/bustos/personagens/${op.nome}.png${bust}`;
    const img = await carregarImagem(url);
    if (img) estado.bustos.personagens[op.nome] = img;
  });
  await Promise.all(promisesBP);

  // ---- Bustos seres ----
  const promisesBS = Object.entries(SERES_ARQUIVOS).map(async ([simbolo, arq]) => {
    const url = `assets/bustos/seres/${arq}${bust}`;
    const img = await carregarImagem(url);
    if (img) estado.bustos.seres[simbolo] = img;
  });
  await Promise.all(promisesBS);

  console.log('[sprites] personagens:', Object.keys(estado.sprites.personagens));
  console.log('[sprites] seres:', Object.keys(estado.sprites.seres));
  console.log('[bustos] personagens:', Object.keys(estado.bustos.personagens));
  console.log('[bustos] seres:', Object.keys(estado.bustos.seres));
}

// ------------------------------------------------------------
// Helpers de desenho (sprites)
// ------------------------------------------------------------
export function desenharSprite(ctx, sprite, px, py, ts, direcao, frameAnim) {
  if (!sprite) return false;

  if (sprite.isStatic) {
    ctx.drawImage(sprite.img, 0, 0, sprite.frameW, sprite.frameH, px, py, ts, ts);
    return true;
  }

  const row = SPRITE_CONFIG.rowOrder.indexOf(direcao || 'down');
  const rowFinal = row >= 0 ? row : 0;
  const col = frameAnim ?? SPRITE_CONFIG.idleFrame;

  const sx = col * sprite.frameW;
  const sy = rowFinal * sprite.frameH;
  ctx.drawImage(sprite.img, sx, sy, sprite.frameW, sprite.frameH, px, py, ts, ts);
  return true;
}

export function spritePersonagem(nomeCor) {
  return estado.sprites?.personagens?.[nomeCor] || null;
}

export function spriteSer(simbolo) {
  return estado.sprites?.seres?.[simbolo] || null;
}

// ------------------------------------------------------------
// Helpers de busto
// ------------------------------------------------------------
export function bustoPersonagem(nomeCor) {
  return estado.bustos?.personagens?.[nomeCor] || null;
}

export function bustoSer(simbolo) {
  return estado.bustos?.seres?.[simbolo] || null;
}