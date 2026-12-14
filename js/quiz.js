import { estado, CHANCES_INICIAIS } from './estado.js';
import {
  carregarPerguntasLetra, descobrirMiniQuiz, carregarMiniQuizArquivo, carregarDesafioArquivo
} from './parser.js';
import {
  destruirBarreiraAdjacente, removerInimigo,
  resetarInimigoOrigem, moverJogadorForaRaio
} from './mapa.js';
import { salvarSave } from './save.js';

function sortearPergunta(chave, perguntas) {
  if (!estado.perguntasUsadas[chave]) estado.perguntasUsadas[chave] = new Set();
  const usadas = estado.perguntasUsadas[chave];
  const disponiveis = [];
  for (let i = 0; i < perguntas.length; i++) {
    if (!usadas.has(i)) disponiveis.push(i);
  }
  if (disponiveis.length === 0) return perguntas[Math.floor(Math.random() * perguntas.length)];
  const idx = disponiveis[Math.floor(Math.random() * disponiveis.length)];
  usadas.add(idx);
  return perguntas[idx];
}

function coracoes(atual, max) {
  let s = '';
  for (let i = 0; i < max; i++) s += i < atual ? '❤️' : '🤍';
  return s;
}

function montarOverlay(pergunta, ehMini, batalha) {
  return new Promise(resolve => {
    estado.perguntaAberta = true;
    const overlay = document.getElementById('quiz');
    overlay.innerHTML = '';

    const card = document.createElement('div');
    card.className = 'quiz-card' + (ehMini ? ' mini' : '');

    if (batalha) {
      const header = document.createElement('div');
      header.style.cssText =
        'display:flex;justify-content:space-between;gap:8px;padding:10px 12px;' +
        'background:#fff0f0;border-radius:8px;border-left:4px solid #c00;' +
        'font-size:13px;font-weight:bold;margin-bottom:8px;flex-wrap:wrap;';
      header.innerHTML = `
        <div style="color:#c00;">👹 ${batalha.nome}: ${coracoes(batalha.hp, batalha.hpMax)}</div>
        <div style="color:#06a;">${coracoes(batalha.chances, batalha.chancesMax)}</div>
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

    let selecao = 0;
    const botoes = [];
    let finalizado = false;
    let podeInteragir = true;

    const atualizarSelecao = () => {
      botoes.forEach((b, i) => b.classList.toggle('selecionado', i === selecao));
    };

    const responder = (idx) => {
      if (!podeInteragir) return;
      podeInteragir = false;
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

      setTimeout(() => finalizar(acertou), acertou ? 1200 : 2400);
    };

    const finalizar = (acertou) => {
      if (finalizado) return;
      finalizado = true;
      estado._quizState = null;
      overlay.style.display = 'none';
      estado.perguntaAberta = false;
      estado.cooldownPergunta = performance.now() + 400;
      resolve({ acertou });
    };

    pergunta.alternativas.forEach((alt, idx) => {
      const btn = document.createElement('button');
      btn.className = 'quiz-btn';
      const letra = (pergunta.prefixos[idx] || '?').toUpperCase();
      btn.innerHTML = `<span class="quiz-letra">${letra}</span> ${alt}`;
      btn.addEventListener('click', () => responder(idx));
      lista.appendChild(btn);
      botoes.push(btn);
    });

    card.appendChild(lista);

    const dica = document.createElement('div');
    dica.className = 'quiz-dica-avancar';
    dica.textContent = 'Use o analógico (cima/baixo) para escolher · X para confirmar';
    card.appendChild(dica);

    overlay.appendChild(card);
    overlay.style.display = 'flex';

    // Estado exposto para o X / analógico externos
    estado._quizState = {
      navegar: (delta) => {
        if (!podeInteragir) return;
        selecao = (selecao + delta + botoes.length) % botoes.length;
        atualizarSelecao();
      },
      confirmar: () => {
        if (!podeInteragir) return;
        responder(selecao);
      },
    };

    atualizarSelecao();

    // Timeout de segurança
    const timeoutSeg = setTimeout(() => {
      console.warn('[overlay] timeout');
      finalizar(false);
    }, 300000);
    const _finalOriginal = finalizar;
    // garante que timeout não impeça finalizar
  });
}

export async function abrirPergunta(letra) {
  const lista = await carregarPerguntasLetra(letra);
  if (!lista || lista.length === 0) return;
  if (!estado.respondidasPorLetra) estado.respondidasPorLetra = {};
  if (!estado.respondidasPorLetra[letra]) estado.respondidasPorLetra[letra] = new Set();
  const naoRespondidas = lista.map((p, i) => ({ pergunta: p, idx: i })).filter(({ idx }) => !estado.respondidasPorLetra[letra].has(idx));
  if (naoRespondidas.length === 0) {
    estado.respondidas.add(letra);
    for (let lin = 0; lin < estado.mapa.length; lin++) {
      for (let col = 0; col < estado.mapa[lin].length; col++) {
        if (estado.mapa[lin][col] === letra) {
          estado.mapa[lin][col] = '.'; destruirBarreiraAdjacente(lin, col);
        }
      }
    }
    salvarSave(); return;
  }
  naoRespondidas.sort(() => Math.random() - 0.5);
  for (const { pergunta, idx } of naoRespondidas) {
    const { acertou } = await montarOverlay(pergunta, false);
    if (acertou) { estado.respondidasPorLetra[letra].add(idx); estado.pontuacao += 1; }
  }
  if (estado.respondidasPorLetra[letra].size >= lista.length) {
    estado.respondidas.add(letra);
    for (let lin = 0; lin < estado.mapa.length; lin++) {
      for (let col = 0; col < estado.mapa[lin].length; col++) {
        if (estado.mapa[lin][col] === letra) {
          estado.mapa[lin][col] = '.'; destruirBarreiraAdjacente(lin, col);
        }
      }
    }
  }
  salvarSave();
}

export async function dispararMiniQuiz() {
  const lista = await descobrirMiniQuiz();
  if (!lista || lista.length === 0) return;
  const naoVistos = lista.filter(it => !estado.miniquizRespondidas.has(it.id));
  const pool = naoVistos.length > 0 ? naoVistos : lista;
  const escolhido = pool[Math.floor(Math.random() * pool.length)];
  const perguntas = await carregarMiniQuizArquivo(escolhido.id);
  if (!perguntas || perguntas.length === 0) return;
  if (perguntas.fala) await mostrarFala(perguntas.fala);
  const pergunta = sortearPergunta(`miniquiz_${escolhido.id}`, perguntas);
  const { acertou } = await montarOverlay(pergunta, true);
  estado.miniquizRespondidas.add(escolhido.id);
  if (acertou) estado.pontuacao += 0.5;
  else { estado.pontuacao -= 0.5; estado.vida = Math.max(0, estado.vida - 1); }
  salvarSave();
}

export async function dispararDesafio(inimigo) {
  if (estado.desafioAberto) return;
  estado.desafioAberto = true;
  try {
    inimigo.hp = inimigo.hpMax;
    const id = inimigo.tipo === 'chefe' ? 'chefe' : inimigo.simbolo;
    const perguntas = await carregarDesafioArquivo(id);
    if (!perguntas || perguntas.length === 0) {
      console.warn(`Desafio ${id}: sem perguntas em desafios/${id}.txt`);
      return;
    }
    let hpInimigo = inimigo.hp;
    let chances = CHANCES_INICIAIS;
    estado.chancesDesafio = chances;
    const nomeInimigo = inimigo.nome || (inimigo.tipo === 'chefe' ? 'Chefe' : `Minion ${inimigo.simbolo}`);
    while (hpInimigo > 0 && chances > 0) {
      const pergunta = sortearPergunta(`desafio_${id}`, perguntas);
      const { acertou } = await montarOverlay(pergunta, false, {
        nome: nomeInimigo, hp: hpInimigo, hpMax: inimigo.hpMax, chances, chancesMax: CHANCES_INICIAIS,
      });
      if (acertou) { hpInimigo--; inimigo.hp = hpInimigo; }
      else { chances--; estado.chancesDesafio = chances; }
    }
    if (hpInimigo <= 0) { estado.pontuacao += inimigo.pontos; removerInimigo(inimigo); }
    else { estado.pontuacao -= inimigo.pontos; estado.vida = Math.max(0, estado.vida - 1); resetarInimigoOrigem(inimigo); moverJogadorForaRaio(inimigo); }
    salvarSave();
  } finally {
    estado.desafioAberto = false;
  }
}

// ------------------------------------------------------------
// Fala — avança via X/ENTER externo. Clique no card também avança.
// ------------------------------------------------------------
export function mostrarFala(texto) {
  return new Promise(resolve => {
    const linhas = texto.split('\n').map(l => l.trim()).filter(l => l.length > 0);
    if (linhas.length === 0) { resolve(); return; }

    estado.perguntaAberta = true;
    const overlay = document.getElementById('quiz');
    let turnoAtual = 0;
    let finalizado = false;

    const fechar = () => {
      if (finalizado) return;
      finalizado = true;
      estado._falaAtual = null;
      overlay.style.display = 'none';
      estado.perguntaAberta = false;
      estado.cooldownPergunta = performance.now() + 400;
      resolve();
    };

    const avancar = () => {
      if (finalizado) return;
      if (turnoAtual < linhas.length - 1) {
        turnoAtual++;
        renderizar();
      } else {
        fechar();
      }
    };

    const renderizar = () => {
      overlay.innerHTML = '';
      const card = document.createElement('div');
      card.className = 'quiz-card';
      card.style.cursor = 'pointer';

      const linha = linhas[turnoAtual];
      const m = linha.match(/^([^\-–—:]{1,40}?)\s*[-–—]\s*(.+)$/);
      let nome = null, textoLinha = linha;
      if (m) { nome = m[1].trim(); textoLinha = m[2].trim(); }

      if (nome) {
        const nomeEl = document.createElement('div');
        nomeEl.className = 'quiz-fala-nome';
        nomeEl.textContent = nome;
        card.appendChild(nomeEl);
      }

      const txt = document.createElement('div');
      txt.className = 'quiz-titulo';
      txt.textContent = textoLinha;
      card.appendChild(txt);

      const dica = document.createElement('div');
      dica.className = 'quiz-dica-avancar';
      const isUltimo = turnoAtual >= linhas.length - 1;
      dica.textContent = isUltimo
        ? 'X para fechar · toque no card também'
        : `X para continuar (${turnoAtual + 1}/${linhas.length})`;
      card.appendChild(dica);

      card.addEventListener('click', avancar);
      overlay.appendChild(card);
      overlay.style.display = 'flex';
    };

    estado._falaAtual = { avancar };
    renderizar();
  });
}