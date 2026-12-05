// ============================================================
// quiz.js — overlay de pergunta e mini-quiz
// ============================================================

import { estado, VELOCIDADE } from './estado.js';
import {
  carregarPerguntasLetra, descobrirMiniQuiz, carregarMiniQuizArquivo
} from './parser.js';
import { destruirBarreiraAdjacente } from './mapa.js';

// Mostra o card de pergunta. Resolve com { acertou }.
function montarOverlay(pergunta, ehMini) {
  return new Promise(resolve => {
    estado.perguntaAberta = true;
    const overlay = document.getElementById('quiz');
    overlay.innerHTML = '';

    const card = document.createElement('div');
    card.className = 'quiz-card' + (ehMini ? ' mini' : '');

    // Texto-base (se houver)
    if (pergunta.textoBase) {
      const texto = document.createElement('div');
      texto.className = 'quiz-texto';
      texto.textContent = pergunta.textoBase;
      card.appendChild(texto);
    }

    // Enunciado
    const titulo = document.createElement('div');
    titulo.className = 'quiz-titulo';
    titulo.textContent = pergunta.item;
    card.appendChild(titulo);

    // Alternativas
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

        // Explicação aparece só se errar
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
          estado.cooldownPergunta = performance.now() + 600;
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

// Escolhe uma pergunta aleatória ainda não usada (ou qualquer uma se esgotou)
function escolherPergunta(lista, respondidas) {
  const disponiveis = lista.filter((_, i) => !respondidas.has(i));
  const pool = disponiveis.length > 0 ? disponiveis : lista;
  const escolhida = pool[Math.floor(Math.random() * pool.length)];
  const idx = lista.indexOf(escolhida);
  return { pergunta: escolhida, idx };
}

// Pergunta fixa (letra a-o)
export async function abrirPergunta(letra) {
  const lista = await carregarPerguntasLetra(letra);
  if (!lista || lista.length === 0) {
    console.warn(`Perguntas ${letra}.txt não encontradas`);
    return;
  }

  // Guarda índices respondidos por letra
  if (!estado.respondidasPorLetra) estado.respondidasPorLetra = {};
  if (!estado.respondidasPorLetra[letra]) estado.respondidasPorLetra[letra] = new Set();

  const { pergunta, idx } = escolherPergunta(lista, estado.respondidasPorLetra[letra]);
  const { acertou } = await montarOverlay(pergunta, false);

  if (!acertou) return;

  // Marca essa pergunta específica como respondida
  estado.respondidasPorLetra[letra].add(idx);
  estado.pontuacao += 1;

  // Só remove o ícone 'a' do mapa quando TODAS as perguntas daquele arquivo foram respondidas
  if (estado.respondidasPorLetra[letra].size >= lista.length) {
    estado.respondidas.add(letra);
    // Remove a letra do mapa + barreira * adjacente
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

// Mini-quiz aleatório
export async function dispararMiniQuiz() {
  const lista = await descobrirMiniQuiz();
  if (!lista || lista.length === 0) return;

  const naoVistos = lista.filter(it => !estado.miniquizRespondidas.has(`${it.pasta}/${it.id}`));
  const pool = naoVistos.length > 0 ? naoVistos : lista;
  const escolhido = pool[Math.floor(Math.random() * pool.length)];

  const perguntas = await carregarMiniQuizArquivo(escolhido.pasta, escolhido.id);
  if (!perguntas || perguntas.length === 0) return;

  const pergunta = perguntas[Math.floor(Math.random() * perguntas.length)];
  const { acertou } = await montarOverlay(pergunta, true);

  estado.miniquizRespondidas.add(`${escolhido.pasta}/${escolhido.id}`);
  if (acertou) estado.pontuacao += 0.5;
  else          estado.pontuacao -= 0.5;
}

// Overlay simples de fala (NPC, minion, chefe)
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
