// ============================================================
// main.js — Onda 1: apenas testa o parsing no console
// Onda 2 substitui por render + input + loop
// ============================================================

import { estado } from './estado.js';
import { carregarMapaArquivo, carregarPerguntasLetra } from './parser.js';
import { aplicarMapa, encontrarArroba, larguraMapa } from './mapa.js';

(async function iniciar() {
  try {
    // 1) Carrega mapa_principal
    const pack = await carregarMapaArquivo('mapa_principal');
    console.log('✅ Mapa principal carregado:', pack.principal);
    console.log('📐 Largura real:', pack.principal.largura, '| Altura:', pack.principal.altura);
    console.log('🏷️ Metadados:', pack.principal.metadados);

    aplicarMapa(pack.principal);

    const spawn = encontrarArroba();
    console.log('🎯 Spawn encontrado:', spawn);
    console.log('📏 larguraMapa() =', larguraMapa());

    // 2) Carrega uma pergunta de teste
    const perguntas = await carregarPerguntasLetra('a');
    console.log('📝 Perguntas de a.txt:', perguntas);

    // 3) Mostra no HUD que o parsing terminou
    document.getElementById('hud').textContent =
      `Parsing OK — mapa: ${pack.principal.titulo} (${larguraMapa()}x${estado.mapa.length})`;
    document.getElementById('loading').style.display = 'none';

    // Mostra o mapa como texto no canvas (para você ver que o grid veio certo)
    const c = document.getElementById('canvas');
    const ctx = c.getContext('2d');
    c.width = window.innerWidth;
    c.height = window.innerHeight;
    ctx.fillStyle = '#2d5a2d';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.font = '14px monospace';
    ctx.fillStyle = '#fff';
    estado.mapa.forEach((linha, i) => {
      ctx.fillText(linha.join(''), 20, 30 + i * 18);
    });
  } catch (e) {
    console.error(e);
    document.getElementById('loading').textContent = 'Erro: ' + e.message;
  }
})();
