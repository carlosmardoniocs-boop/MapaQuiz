import { estado, CHANCES_INICIAIS, sessao } from './estado.js';
import {
  carregarPerguntasLetra, descobrirMiniQuiz, carregarMiniQuizArquivo, carregarDesafioArquivo
} from './parser.js';
import {
  destruirBarreiraAdjacente, removerInimigo,
  resetarInimigoOrigem, moverJogadorForaRaio
} from './mapa.js';
import { salvarSave } from './save.js';
import { bustoPersonagem, bustoSer } from './sprites.js';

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

// Gera HTML de corações com quebra automática (max 5 por linha via CSS)
function coracoesHTML(atual, max) {
  let html = '';
  for (let i = 0; i < max; i++) {
    const cheio = i < atual;
    html += `<span class="coracao ${cheio ? 'cheio' : 'vazio'}">${cheio ? '❤️' : '🤍'}</span>`;
  }
  return html;
}

function criarBustoEl(img, classe) {
  if (!img) return null;
  const el = document.createElement('img');
  el.src = img.src;
  el.className = classe;
  el.alt = '';
  el.draggable = false;
  return el;
}

// ------------------------------------------------------------
// Overlay de pergunta/desafio
// batalha: { nome, hp, hpMax, chances, chancesMax, bustoJogador, bustoInimigo }
// ------------------------------------------------------------
function montarOverlay(pergunta, ehMini, batalha) {
  return new Promise(resolve => {
    estado.perguntaAberta = true;
    const overlay = document.getElementById('quiz');
    overlay.innerHTML = '';

    const card = document.createElement('div');
    card.className = 'quiz-card' + (ehMini ? ' mini' : '');

    if (batalha) {
      const header = document.createElement('div');
      header.className = 'quiz-batalha-header';

      // Lado jogador (esquerda): busto + corações de chances
      const ladoJog = document.createElement('div');
      ladoJog.className = 'batalha-lado batalha-lado-jogador';
      const bJog = batalha.bustoJogador
        ? criarBustoEl(batalha.bustoJogador, 'quiz-batalha-busto')
        : null;
      if (bJog) ladoJog.appendChild(bJog);
      const corJog = document.createElement('div');
      corJog.className = 'batalha-coroes batalha-coroes-jogador';
      corJog.innerHTML = coracoesHTML(batalha.chances, batalha.chancesMax);
      ladoJog.appendChild(corJog);

      // Lado inimigo (direita): nome + corações de HP + busto
      const ladoIni = document.createElement('div');
      ladoIni.className = 'batalha-lado batalha-lado-inimigo';

      const infoIni = document.createElement('div');
      infoIni.className = 'batalha-info-inimigo';
      const nomeEl = document.createElement('div');
      nomeEl.className = 'batalha-nome';
      nomeEl.textContent = batalha.nome;
      infoIni.appendChild(nomeEl);

      const corIni = document.createElement('div');
      corIni.className = 'batalha-coroes batalha-coroes-inimigo';
      corIni.innerHTML = coracoesHTML(batalha.hp, batalha.hpMax);
      infoIni.appendChild(corIni);

      ladoIni.appendChild(infoIni);

      const bIni = batalha.bustoInimigo
        ? criarBustoEl(batalha.bustoInimigo, 'quiz-batalha-busto')
        : null;
      if (bIni) ladoIni.appendChild(bIni);

      header.appendChild(ladoJog);
      header.appendChild(ladoIni);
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

    const finalizar = (acertou) => {
      if (finalizado) return;
      finalizado = true;
      estado._quizState = null;
      overlay.style.display = 'none';
      estado.perguntaAberta = false;
      estado.cooldownPergunta = performance.now() + 400;
      resolve({ acertou });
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

    setTimeout(() => {
      if (!finalizado) {
        console.warn('[overlay] timeout');
        finalizar(false);
      }
    }, 300000);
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

    const bustoInim = bustoSer(inimigo.simbolo);
    const bustoJog = bustoPersonagem(sessao.corNome);

    while (hpInimigo > 0 && chances > 0) {
      const pergunta = sortearPergunta(`desafio_${id}`, perguntas);
      const { acertou } = await montarOverlay(pergunta, false, {
        nome: nomeInimigo, hp: hpInimigo, hpMax: inimigo.hpMax,
        chances, chancesMax: CHANCES_INICIAIS,
        bustoJogador: bustoJog,
        bustoInimigo: bustoInim,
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
// Fala — busto à DIREITA (corpo primeiro no DOM, busto depois)
// ------------------------------------------------------------
export function mostrarFala(texto, opcoes = {}) {
  return new Promise(resolve => {
    const linhas = texto.split('\n').map(l => l.trim()).filter(l => l.length > 0);
    if (linhas.length === 0) { resolve(); return; }

    const bustoImg = opcoes.busto || null;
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
      card.className = 'quiz-card' + (bustoImg ? ' com-busto' : '');

      // Corpo (texto) — sempre primeiro no DOM
      const corpo = document.createElement('div');
      corpo.className = 'quiz-card-corpo';

      const linha = linhas[turnoAtual];
      const m = linha.match(/^([^\-–—:]{1,40}?)\s*[-–—]\s*(.+)$/);
      let nome = null, textoLinha = linha;
      if (m) { nome = m[1].trim(); textoLinha = m[2].trim(); }

      if (nome) {
        const nomeEl = document.createElement('div');
        nomeEl.className = 'quiz-fala-nome';
        nomeEl.textContent = nome;
        corpo.appendChild(nomeEl);
      }

      const txt = document.createElement('div');
      txt.className = 'quiz-titulo';
      txt.textContent = textoLinha;
      corpo.appendChild(txt);

      const dica = document.createElement('div');
      dica.className = 'quiz-dica-avancar';
      const isUltimo = turnoAtual >= linhas.length - 1;
      dica.textContent = isUltimo
        ? 'X para fechar · toque no card também'
        : `X para continuar (${turnoAtual + 1}/${linhas.length})`;
      corpo.appendChild(dica);

      card.appendChild(corpo);

      // Busto — DEPOIS do corpo. Com flex row-reverse no CSS, fica à direita
      if (bustoImg) {
        const wrap = document.createElement('div');
        wrap.className = 'quiz-busto-wrap';
        const img = criarBustoEl(bustoImg, 'quiz-busto');
        if (img) wrap.appendChild(img);
        card.appendChild(wrap);
      }

      card.addEventListener('click', (e) => {
        if (e.target.tagName === 'IMG') return;
        avancar();
      });

      overlay.appendChild(card);
      overlay.style.display = 'flex';
    };

    estado._falaAtual = { avancar };
    renderizar();
  });
}