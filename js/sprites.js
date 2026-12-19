// ============================================================
// sprites.js — auto-detecção de sprites + cache
// ============================================================

import { estado, OPCOES_PERSONAGEM, SPRITE_CONFIG } from './estado.js';

// Tenta carregar imagem. Retorna null se não existir.
function carregarImagem(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

// Converte imagem em objeto sprite com metadados
function processarSprite(img) {
  if (!img) return null;

  // Heurística: imagem quadrada e pequena = sprite estático (1 frame)
  const ehEstatico = img.width <= 96 && Math.abs(img.width - img.height) <= 4;
  if (ehEstatico) {
    return {
      img,
      frameW: img.width,
      frameH: img.height,
      isStatic: true,
    };
  }

  // Sprite sheet: divide por SPRITE_CONFIG.cols × rows
  const frameW = Math.floor(img.width / SPRITE_CONFIG.cols);
  const frameH = Math.floor(img.height / SPRITE_CONFIG.rows);
  return {
    img,
    frameW,
    frameH,
    isStatic: false,
  };
}

async function tentarSprite(url) {
  const img = await carregarImagem(url);
  return processarSprite(img);
}

// ------------------------------------------------------------
// Carrega todos os sprites disponíveis
// (roda no bootstrap, antes do menu)
// ------------------------------------------------------------
export async function carregarSprites() {
  estado.sprites = { personagens: {}, seres: {} };
  const bust = '?v=' + Date.now();

  // Personagens (bloqueante — o menu precisa deles)
  const promisesP = OPCOES_PERSONAGEM.map(async (op) => {
    const url = `assets/sprites/personagens/${op.nome}.png${bust}`;
    const sprite = await tentarSprite(url);
    if (sprite) estado.sprites.personagens[op.nome] = sprite;
  });
  await Promise.all(promisesP);

  console.log('[sprites] personagens:', Object.keys(estado.sprites.personagens));

  // Seres (NPCs 1–6, minions 7–0, chefe &)
  const seresArquivos = {
    '1': '1.png', '2': '2.png', '3': '3.png', '4': '4.png',
    '5': '5.png', '6': '6.png',
    '7': '7.png', '8': '8.png', '9': '9.png', '0': '0.png',
    '&': 'chefe.png',
  };

  const promisesS = Object.entries(seresArquivos).map(async ([simbolo, arq]) => {
    const url = `assets/sprites/seres/${arq}${bust}`;
    const sprite = await tentarSprite(url);
    if (sprite) estado.sprites.seres[simbolo] = sprite;
  });
  await Promise.all(promisesS);

  console.log('[sprites] seres:', Object.keys(estado.sprites.seres));
}

// ------------------------------------------------------------
// Helpers de desenho
// ------------------------------------------------------------

// Desenha sprite no canvas com direção/frame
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

// Retorna o sprite de um personagem (ou null)
export function spritePersonagem(nomeCor) {
  return estado.sprites?.personagens?.[nomeCor] || null;
}

// Retorna o sprite de um ser (ou null)
export function spriteSer(simbolo) {
  return estado.sprites?.seres?.[simbolo] || null;
}