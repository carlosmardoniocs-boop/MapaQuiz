// ============================================================
// quiz.js — overlay de pergunta, mini-quiz, desafio e falas
// ============================================================

import { estado, CHANCES_INICIAIS } from './estado.js';
import {
  carregarPerguntasLetra, descobrirMiniQuiz, carregarMiniQuizArquivo
} from './parser.js';
import {
  destruirBarreiraAdjacente, removerInimigo,
  resetarInimigoOrigem, moverJogadorForaRaio
} from './mapa.js';

// ------------------------------------------------------------
// Overlay genérico (pergunta / mini-quiz / desafio)
// batalha (opcional): { nome, hp, hpMax, chances, chancesMax }
// ------------------------------------------------------------
function montarOverlay(pergunta, ehMini, batalha) {
  return new Promise(resolve => {
    estado.perguntaAberta = true;
    const overlay = document.getElementById('quiz');
    overlay.innerHTML = '';

    const card = document.createElement('div');
    card.className = 'quiz-card' + (ehMini ? ' mini' : '');

    // Header de batalha (só em desafio)
    if (batalha) {
      const header = document.createElement('div');
      header.style.cssText =
        'display:flex;justify-content:space-between;gap:10px;padding:10px 12px;' +
        'background:#fff0f0;border-radius:8px;border-left:4px solid #c00;' +
        'font-size:14px;font-weight:bold;margin-bottom:8px;';
      header.innerHTML = `
        <div style="color:#c00;">👹 ${batalha.nome}: ${batalha.hp}/${batalha.hpMax} HP</div>
        <div style="color:#06a;">❤️ ${batalha.chances}/${batalha.chancesMax}</div>
      `;
      card.appendChild(header);
    }

    if (pergunta.textoBase) {
      const texto = document.createElement('div');
      texto.className = 'quiz-texto';
      texto.textContent = pergunta.textoBase;
      card.appendChild(texto);
    }

    const titulo = document.createElement('div');
    titulo.className = 'quiz-titulo';
    titulo.textContent = pergunta.item;
    card.appendChild(titulo);

    const lista = document.createElement('div');
    lista.className = 'quiz-alternativas';

    pergunta.alternativas.forEach((alt, idx) => {
      const btn = document.createElement('button');
      btn.className = 'quiz-btn';
      const letra = (pergunta.prefixos[idx] || '?').toUpperCase();
      btn.innerHTML = `<span class="quiz-letra">${letra}</span> ${alt}`;
      btn.addEventListener('click', () => {
        const botoes = card.querySelectorAll('.quiz-btn');
        botoes.forEach((b, i) => {
          b.disabled = true;
          if (i === pergunta.correta) b.classList.add('correta');
          if (i === idx && idx !== pergunta.correta) b.classList.add('errada');
        });

        const acertou = idx === pergunta.correta;

        if (!acertou && pergunta.explicacao) {
          const exp = document.createElement('div');
          exp.className = 'quiz-explicacao';
          exp.textContent = '💡 ' + pergunta.explicacao;
          card.appendChild(exp);
        }

        const fb = document.createElement('div');
        fb.className = 'quiz-feedback';
        fb.style.color = acertou ? '#1a7a1a' : '#a02020';
        fb.textContent = acertou ? '✓ Correto!' : '✗ Incorreto';
        card.appendChild(fb);

        setTimeout(() => {
          overlay.style.display = 'none';
          estado.perguntaAberta = false;
          estado.cooldownPergunta = performance.now() + 400;
          resolve({ acertou });
        }, acertou ? 1200 : 2400);
      });
      lista.appendChild(btn);
    });
    card.appendChild(lista);
    overlay.appendChild(card);
    overlay.style.display = 'flex';
  });
}

// ------------------------------------------------------------
// Pergunta fixa (letra a-o) — mostra todas as perguntas do arquivo
// ------------------------------------------------------------
export async function abrirPergunta(letra) {
  const lista = await carregarPerguntasLetra(letra);
  if (!lista || lista.length === 0) return;

  if (!estado.respondidasPorLetra) estado.respondidasPorLetra = {};
  if (!estado.respondidasPorLetra[letra]) estado.respondidasPorLetra[letra] = new Set();

  const naoRespondidas = lista
    .map((p, i) => ({ pergunta: p, idx: i }))
    .filter(({ idx }) => !estado.respondidasPorLetra[letra].has(idx));

  if (naoRespondidas.length === 0) {
    estado.respondidas.add(letra);
    for (let lin = 0; lin < estado.mapa.length; lin++) {
      for (let col = 0; col < estado.mapa[lin].length; col++) {
        if (estado.mapa[lin][col] === letra) {
          estado.mapa[lin][col] = '.';
          destruirBarreiraAdjacente(lin, col);
        }
      }
    }
    return;
  }

  naoRespondidas.sort(() => Math.random() - 0.5);

  for (const { pergunta, idx } of naoRespondidas) {
    const { acertou } = await montarOverlay(pergunta, false);
    if (acertou) {
      estado.respondidasPorLetra[letra].add(idx);
      estado.pontuacao += 1;
    }
  }

  if (estado.respondidasPorLetra[letra].size >= lista.length) {
    estado.respondidas.add(letra);
    for (let lin = 0; lin < estado.mapa.length; lin++) {
      for (let col = 0; col < estado.mapa[lin].length; col++) {
        if (estado.mapa[lin][col] === letra) {
          estado.mapa[lin][col] = '.';
          destruirBarreiraAdjacente(lin, col);
        }
      }
    }
  }
}

// ------------------------------------------------------------
// Mini-quiz (fora de combate) — afeta Vida ao errar
// ------------------------------------------------------------
export async function dispararMiniQuiz() {
  const lista = await descobrirMiniQuiz();
  if (!lista || lista.length === 0) return;

  const naoVistos = lista.filter(it => !estado.miniquizRespondidas.has(it.id));
  const pool = naoVistos.length > 0 ? naoVistos : lista;
  const escolhido = pool[Math.floor(Math.random() * pool.length)];

  const perguntas = await carregarMiniQuizArquivo(escolhido.id);
  if (!perguntas || perguntas.length === 0) return;

  const pergunta = perguntas[Math.floor(Math.random() * perguntas.length)];
  const { acertou } = await montarOverlay(pergunta, true);

  estado.miniquizRespondidas.add(escolhido.id);
  if (acertou) {
    estado.pontuacao += 0.5;
  } else {
    estado.pontuacao -= 0.5;
    estado.vida = Math.max(0, estado.vida - 1);
  }
}

// ------------------------------------------------------------
// DESAFIO (batalha contra minion/chefe)
// ------------------------------------------------------------
export async function dispararDesafio(inimigo) {
  if (estado.desafioAberto) return;
  estado.desafioAberto = true;

  const id = inimigo.tipo === 'chefe' ? 'chefe' : inimigo.simbolo;
  const perguntas = await carregarMiniQuizArquivo(id);

  if (!perguntas || perguntas.length === 0) {
    console.warn(`Desafio ${id}: sem perguntas em miniquiz/${id}.txt`);
    estado.desafioAberto = false;
    return;
  }

  let hpInimigo = inimigo.hp;
  let chances = CHANCES_INICIAIS;
  estado.chancesDesafio = chances;

  const nomeInimigo = inimigo.tipo === 'chefe' ? 'CHEFE' : `MINION ${inimigo.simbolo}`;

  while (hpInimigo > 0 && chances > 0) {
    const pergunta = perguntas[Math.floor(Math.random() * perguntas.length)];
    const { acertou } = await montarOverlay(pergunta, false, {
      nome: nomeInimigo,
      hp: hpInimigo,
      hpMax: inimigo.hpMax,
      chances: chances,
      chancesMax: CHANCES_INICIAIS,
    });

    if (acertou) {
      hpInimigo--;
      inimigo.hp = hpInimigo;
    } else {
      chances--;
      estado.chancesDesafio = chances;
    }
  }

  estado.desafioAberto = false;

  if (hpInimigo <= 0) {
    // Vitória
    estado.pontuacao += inimigo.pontos;
    removerInimigo(inimigo);
  } else {
    // Derrota
    estado.pontuacao -= inimigo.pontos;
    estado.vida = Math.max(0, estado.vida - 1);
    resetarInimigoOrigem(inimigo);
    moverJogadorForaRaio(inimigo);
  }
}

// ------------------------------------------------------------
// Overlay simples de fala
// ------------------------------------------------------------
export function mostrarFala(texto) {
  return new Promise(resolve => {
    estado.perguntaAberta = true;
    const overlay = document.getElementById('quiz');
    overlay.innerHTML = '';

    const card = document.createElement('div');
    card.className = 'quiz-card';

    const txt = document.createElement('div');
    txt.className = 'quiz-titulo';
    txt.textContent = texto;
    card.appendChild(txt);

    const btn = document.createElement('button');
    btn.className = 'quiz-btn';
    btn.textContent = 'Continuar';
    btn.style.textAlign = 'center';
    btn.addEventListener('click', () => {
      overlay.style.display = 'none';
      estado.perguntaAberta = false;
      estado.cooldownPergunta = performance.now() + 400;
      resolve();
    });
    card.appendChild(btn);
    overlay.appendChild(card);
    overlay.style.display = 'flex';
  });
}