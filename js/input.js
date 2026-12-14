import { estado } from './estado.js';

export function configurarInput(onAction, onPause) {
  const teclas = { up: false, down: false, left: false, right: false };
  const mapaTeclas = {
    'w': 'up', 'ArrowUp': 'up',
    's': 'down', 'ArrowDown': 'down',
    'a': 'left', 'ArrowLeft': 'left',
    'd': 'right', 'ArrowRight': 'right',
  };

  let joystickAtivo = false;
  let joyId = null;
  let centroJoy = { x: 0, y: 0 };

  const joystick = document.getElementById('joystick');
  const knob = document.getElementById('joystick-knob');

  function teclasAtivas() {
    return teclas.up || teclas.down || teclas.left || teclas.right;
  }

  function atualizarEixoTeclado() {
    if (joystickAtivo) return;
    let x = 0, y = 0;
    if (teclas.left) x -= 1;
    if (teclas.right) x += 1;
    if (teclas.up) y -= 1;
    if (teclas.down) y += 1;
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    estado.eixo.x = x;
    estado.eixo.y = y;
  }

  function iniciarJoystick(clientX, clientY, id) {
    const rect = joystick.getBoundingClientRect();
    centroJoy = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    joystickAtivo = true;
    joyId = id;
    atualizarJoystick(clientX, clientY);
  }

  function atualizarJoystick(clientX, clientY) {
    if (!joystickAtivo) return;
    const dx = clientX - centroJoy.x;
    const dy = clientY - centroJoy.y;
    const max = 55;
    const dist = Math.min(Math.hypot(dx, dy), max);
    const angle = Math.atan2(dy, dx);

    const kx = Math.cos(angle) * dist;
    const ky = Math.sin(angle) * dist;
    knob.style.transform = `translate(${kx}px, ${ky}px)`;

    if (dist < 10) { estado.eixo.x = 0; estado.eixo.y = 0; return; }
    estado.eixo.x = Math.cos(angle) * (dist / max);
    estado.eixo.y = Math.sin(angle) * (dist / max);
  }

  function pararJoystick() {
    joystickAtivo = false;
    joyId = null;
    knob.style.transform = 'translate(0, 0)';
    if (!teclasAtivas()) { estado.eixo.x = 0; estado.eixo.y = 0; }
    else atualizarEixoTeclado();
  }

  // --- Teclado ---
  window.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      onAction();
      return;
    }
    if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
      e.preventDefault();
      onPause();
      return;
    }
    const dir = mapaTeclas[e.key];
    if (dir) {
      teclas[dir] = true;
      atualizarEixoTeclado();
      e.preventDefault();
    }
  });

  window.addEventListener('keyup', e => {
    const dir = mapaTeclas[e.key];
    if (dir) {
      teclas[dir] = false;
      atualizarEixoTeclado();
      e.preventDefault();
    }
  });

  // --- Joystick (touch) ---
  joystick.addEventListener('touchstart', e => {
    e.preventDefault();
    const t = e.changedTouches[0];
    iniciarJoystick(t.clientX, t.clientY, t.identifier);
  }, { passive: false });

  joystick.addEventListener('touchmove', e => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.identifier === joyId) atualizarJoystick(t.clientX, t.clientY);
    }
  }, { passive: false });

  joystick.addEventListener('touchend', e => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.identifier === joyId) pararJoystick();
    }
  }, { passive: false });

  joystick.addEventListener('touchcancel', e => {
    e.preventDefault();
    pararJoystick();
  }, { passive: false });

  // --- Joystick (mouse) ---
  let mouseAtivo = false;
  joystick.addEventListener('mousedown', e => {
    e.preventDefault();
    iniciarJoystick(e.clientX, e.clientY, 'mouse');
    mouseAtivo = true;
  });
  window.addEventListener('mousemove', e => {
    if (mouseAtivo) atualizarJoystick(e.clientX, e.clientY);
  });
  window.addEventListener('mouseup', () => {
    if (mouseAtivo) { pararJoystick(); mouseAtivo = false; }
  });

  // --- Botões X e Y ---
  const btnX = document.getElementById('btn-x');
  const btnY = document.getElementById('btn-y');
  btnX.addEventListener('click', e => { e.preventDefault(); onAction(); });
  btnX.addEventListener('touchstart', e => { e.preventDefault(); onAction(); }, { passive: false });
  btnY.addEventListener('click', e => { e.preventDefault(); onPause(); });
  btnY.addEventListener('touchstart', e => { e.preventDefault(); onPause(); }, { passive: false });
}