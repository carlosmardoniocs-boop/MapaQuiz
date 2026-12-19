import {
  estado, sessao, TILE, HITBOX_OFFSET, HITBOX_ENT_OFFSET, SPRITE_CONFIG,
  CORES, MINIONS, NPCS, SIMB
} from './estado.js';
import { larguraMapa } from './mapa.js';
import { desenharSprite, spritePersonagem, spriteSer } from './sprites.js';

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
  if (bloco === SIMB.PATRULHA) return '#ffffff';
  if (bloco === SIMB.FIXO) return '#ffffff';
  if (bloco === ' ' || bloco === '\t') return null;
  if (CORES[bloco]) return CORES[bloco];
  if (bloco === '!') return '#00d0a0';
  if (/[A-O]/.test(bloco)) return '#ff3333';
  if (/[P-Z]/.test(bloco)) return '#aa3333';
  if (/[a-o]/.test(bloco)) return '#00b400';
  if (/[p-z]/.test(bloco)) return '#d0a0ff';
  return null;
}

function corDaEntidade(ini, perto) {
  if (ini.tipo === 'npc') return perto ? '#ffcc00' : '#ff9933';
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

function desenharLetreiro(ctx, texto, px, py, ts) {
  ctx.font = 'bold 12px system-ui';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const padding = 8;
  const w = ctx.measureText(texto).width + padding * 2;
  const h = 24;
  const x = px + ts / 2 - w / 2;
  const y = py - h - 4;
  ctx.fillStyle = 'rgba(0,0,0,0.8)';
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, 6);
  else ctx.rect(x, y, w, h);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.fillText(texto, px + ts / 2, y + h / 2);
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
      ctx.fillStyle = cor;
      ctx.fillRect(col * ts - camX, lin * ts - camY, ts, ts);
    }
  }

  const playerCX = estado.personagem.x + TILE / 2;
  const playerCY = estado.personagem.y + TILE / 2;

  // Entidades (sprites ou cor)
  const insetEnt = HITBOX_ENT_OFFSET * s;
  for (const ini of estado.inimigos) {
    const iniCX = ini.x + TILE / 2;
    const iniCY = ini.y + TILE / 2;
    const perto = ini.tipo === 'npc' && Math.hypot(playerCX - iniCX, playerCY - iniCY) < TILE * 1.5;
    const px = ini.x * s - camX;
    const py = ini.y * s - camY;

    const spr = spriteSer(ini.simbolo);
    if (spr) {
      const direcao = ini.direcao || 'down';
      const frameAnim = ini.frameAnim ?? SPRITE_CONFIG.idleFrame;
      desenharSprite(ctx, spr, px, py, ts, direcao, frameAnim);
    } else {
      ctx.fillStyle = corDaEntidade(ini, perto);
      ctx.fillRect(px + insetEnt, py + insetEnt, ts - insetEnt * 2, ts - insetEnt * 2);
    }
  }

  // Personagem (sprite ou cor)
  const insetP = HITBOX_OFFSET * s;
  const ppx = estado.personagem.x * s - camX;
  const ppy = estado.personagem.y * s - camY;
  const sprP = spritePersonagem(sessao.corNome);
  if (sprP) {
    const dir = estado.personagem.direcao || 'down';
    const fr = estado.personagem.frameAnim ?? SPRITE_CONFIG.idleFrame;
    desenharSprite(ctx, sprP, ppx, ppy, ts, dir, fr);
  } else {
    ctx.fillStyle = sessao.corPersonagem || '#3366ff';
    ctx.fillRect(ppx + insetP, ppy + insetP, ts - insetP * 2, ts - insetP * 2);
  }

  if (estado.interacaoProxima && !estado.perguntaAberta && !estado.desafioAberto && !estado.pausado) {
    const ip = estado.interacaoProxima;
    let alvoX, alvoY;
    if (ip.tipo === 'npc' && ip.alvo) {
      alvoX = ip.alvo.x * s - camX;
      alvoY = ip.alvo.y * s - camY;
    } else {
      alvoX = ip.col * ts - camX;
      alvoY = ip.lin * ts - camY;
    }
    desenharLetreiro(ctx, ip.texto, alvoX, alvoY, ts);
  }

  const bk = estado.blocoKeyAtual;
  const local = estado.pontosLocais[bk] || 0;
  const metaLocal = estado.metasLocais[bk] || 0;
  const regional = estado.pontosRegionais[estado.nomeMapaArquivo] || 0;
  const metaRegional = estado.metasRegionais[estado.nomeMapaArquivo] || 0;
  const acertos = contarAcertosFixos();

  document.getElementById('hud').textContent =
    `${estado.nomeMapa} | ❤️${estado.vida}/${estado.vidaMax} | 🏆${acertos} | ⭐${estado.pontuacao.toFixed(1)} | +${local}/${metaLocal} | ÷${regional}/${metaRegional} | $${estado.pontosGlobais}/${estado.metaGlobal}`;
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