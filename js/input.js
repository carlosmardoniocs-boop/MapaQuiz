// ============================================================
// input.js — teclado + D-pad + botão de ação
// ============================================================

import { estado } from './estado.js';

export function configurarInput(onEnter) {
  const mapaTeclas = {
    ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
    w: 'up', s: 'down', a: 'left', d: 'right',
    W: 'up', S: 'down', A: 'left', D: 'right',
  };

  window.addEventListener('keydown', e => {
    // ENTER sempre dispara (para fechar overlays ou interagir)
    if (e.key === 'Enter') {
      e.preventDefault();
      onEnter();
      return;
    }

    // Setas/WASD só se o jogo não estiver bloqueado
    if (estado.perguntaAberta || estado.emTransicao) return;
    const dir = mapaTeclas[e.key];
    if (dir) { estado.teclas[dir] = true; e.preventDefault(); }
  });

  window.addEventListener('keyup', e => {
    const dir = mapaTeclas[e.key];
    if (dir) { estado.teclas[dir] = false; e.preventDefault(); }
  });

  document.querySelectorAll('#dpad button').forEach(btn => {
    const dir = btn.dataset.dir;
    const ativar    = e => {
      e.preventDefault();
      if (!estado.perguntaAberta && !estado.emTransicao) estado.teclas[dir] = true;
    };
    const desativar = e => { e.preventDefault(); estado.teclas[dir] = false; };
    btn.addEventListener('touchstart',  ativar,     { passive: false });
    btn.addEventListener('touchend',    desativar,  { passive: false });
    btn.addEventListener('touchcancel', desativar,  { passive: false });
    btn.addEventListener('mousedown',   ativar);
    btn.addEventListener('mouseup',     desativar);
    btn.addEventListener('mouseleave',  desativar);
  });

  const btnAcao = document.getElementById('btn-acao');
  btnAcao.addEventListener('touchstart', e => { e.preventDefault(); onEnter(); }, { passive: false });
  btnAcao.addEventListener('click',      e => { e.preventDefault(); onEnter(); });
}