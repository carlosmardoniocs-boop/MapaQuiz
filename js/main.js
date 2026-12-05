// ============================================================
// main.js — loop principal (Onda 2)
// ============================================================

import { estado, TILE, VELOCIDADE } from './estado.js';
import { carregarMapaArquivo } from './parser.js';
import {
  aplicarMapa, encontrarArroba, larguraMapa, colideComParede, tileAtual
} from './mapa.js';
import { redimensionarCanvas, desenhar, esconderLoading, mostrarErro } from './render.js';
import { configurarInput } from './input.js';

// ---------- Atualização (movimento + colisão) ----------
function atualizar() {
  if (!estado.carregado || estado.emTransicao || estado.perguntaAberta) return;

  let dx = 0, dy = 0;
  if (estado.teclas.left)  dx -= VELOCIDADE;
  if (estado.teclas.right) dx += VELOCIDADE;
  if (estado.teclas.up)    dy -= VELOCIDADE;
  if (estado.teclas.down)  dy += VELOCIDADE;

  if (dx !== 0) {
    const nx = estado.personagem.x + dx;
    if (!colideComParede(nx, estado.personagem.y)) estado.personagem.x = nx;
  }
  if (dy !== 0) {
    const ny = estado.personagem.y + dy;
    if (!colideComParede(estado.personagem.x, ny)) estado.personagem.y = ny;
  }

  estado.tileAnterior = tileAtual();
}

// ---------- Loop ----------
let ultimoTempo = 0;
function loop(tempo) {
  if (tempo - ultimoTempo >= 16) {
    ultimoTempo = tempo;
    atualizar();
    desenhar();
  }
  requestAnimationFrame(loop);
}

// ---------- Init ----------
(async function iniciar() {
  redimensionarCanvas();
  configurarInput();

  window.addEventListener('resize', redimensionarCanvas);
  window.addEventListener('orientationchange', () => setTimeout(redimensionarCanvas, 150));

  try {
    const pack = await carregarMapaArquivo('mapa_principal');
    aplicarMapa(pack.principal);

    const spawn = encontrarArroba();
    if (spawn) {
      estado.personagem.x = spawn.col * TILE;
      estado.personagem.y = spawn.lin * TILE;
    }
    estado.nomeMapa = pack.principal.titulo;

    esconderLoading();
    requestAnimationFrame(loop);
  } catch (e) {
    console.error(e);
    mostrarErro(e.message);
  }
})();
