// ============================================================
// menu.js — telas do menu
// ============================================================

import { sessao, CORES_PERSONAGEM } from './estado.js';
import { lerIndice, carregarDadosJogo } from './parser.js';
import { temSave, apagarSave } from './save.js';

const menuDiv = () => document.getElementById('menu');
const gameDiv = () => document.getElementById('game-container');

function mostrarMenu() {
  menuDiv().style.display = 'flex';
  gameDiv().style.display = 'none';
  menuDiv().innerHTML = '';
}

export function iniciarJogoUI() {
  menuDiv().style.display = 'none';
  gameDiv().style.display = 'flex';
}

export function telaInicial() {
  mostrarMenu();
  const m = menuDiv();

  const titulo = document.createElement('div');
  titulo.className = 'menu-titulo';
  titulo.textContent = 'MapaQuiz';
  m.appendChild(titulo);

  const sub = document.createElement('div');
  sub.className = 'menu-subtitulo';
  sub.textContent = 'Bem-vindo!';
  m.appendChild(sub);

  const lista = document.createElement('div');
  lista.className = 'menu-lista';

  const btnAluno = document.createElement('button');
  btnAluno.className = 'menu-item';
  btnAluno.innerHTML = '👨‍🎓 Aluno<span class="subtitulo">Entrar como aluno</span>';
  btnAluno.addEventListener('click', telaTurmas);
  lista.appendChild(btnAluno);

  const btnProf = document.createElement('button');
  btnProf.className = 'menu-item';
  btnProf.innerHTML = '👨‍🏫 Professor<span class="subtitulo">Painel do professor</span>';
  btnProf.addEventListener('click', telaProfessor);
  lista.appendChild(btnProf);

  m.appendChild(lista);
}

export function telaProfessor() {
  mostrarMenu();
  const m = menuDiv();

  const titulo = document.createElement('div');
  titulo.className = 'menu-titulo';
  titulo.textContent = 'Painel do Professor';
  m.appendChild(titulo);

  const sub = document.createElement('div');
  sub.className = 'menu-subtitulo';
  sub.textContent = 'Em construção';
  m.appendChild(sub);

  const btnVoltar = document.createElement('button');
  btnVoltar.className = 'menu-botao-voltar';
  btnVoltar.textContent = '← Voltar';
  btnVoltar.addEventListener('click', telaInicial);
  m.appendChild(btnVoltar);
}

async function telaTurmas() {
  mostrarMenu();
  const m = menuDiv();

  const titulo = document.createElement('div');
  titulo.className = 'menu-titulo';
  titulo.textContent = 'Escolha sua turma';
  m.appendChild(titulo);

  const lista = document.createElement('div');
  lista.className = 'menu-lista';
  m.appendChild(lista);

  const nomesArquivos = await lerIndice('turmas/index.txt');

  if (nomesArquivos.length === 0) {
    const aviso = document.createElement('div');
    aviso.className = 'menu-info';
    aviso.textContent = 'Nenhuma turma encontrada. Crie turmas/index.txt.';
    lista.appendChild(aviso);
  } else {
    for (const nomeArq of nomesArquivos) {
      const url = `turmas/${nomeArq}`;
      const dados = await carregarTurma(url);
      if (!dados) continue;
      const btn = document.createElement('button');
      btn.className = 'menu-item';
      btn.innerHTML = `📚 ${dados.nome}<span class="subtitulo">${dados.alunos.length} aluno(s)</span>`;
      btn.addEventListener('click', () => telaAlunos(dados));
      lista.appendChild(btn);
    }
  }

  const btnVoltar = document.createElement('button');
  btnVoltar.className = 'menu-botao-voltar';
  btnVoltar.textContent = '← Voltar';
  btnVoltar.addEventListener('click', telaInicial);
  m.appendChild(btnVoltar);
}

async function carregarTurma(url) {
  try {
    const r = await fetch(url);
    if (!r.ok) return null;
    const txt = await r.text();
    const linhas = txt.split('\n').map(l => l.trimEnd());
    let nome = '';
    const alunos = [];
    let secao = null;

    for (const l of linhas) {
      if (/^NOME:/i.test(l)) { secao = 'nome'; continue; }
      if (/^ALUNOS:/i.test(l)) { secao = 'alunos'; continue; }
      if (l.trim() === '') continue;
      if (secao === 'nome') nome = l.trim();
      else if (secao === 'alunos') alunos.push(l.trim());
    }

    return { nome: nome || 'Turma', alunos };
  } catch {
    return null;
  }
}

function telaAlunos(turma) {
  mostrarMenu();
  sessao.turma = turma;
  const m = menuDiv();

  const titulo = document.createElement('div');
  titulo.className = 'menu-titulo';
  titulo.textContent = turma.nome;
  m.appendChild(titulo);

  const sub = document.createElement('div');
  sub.className = 'menu-subtitulo';
  sub.textContent = 'Escolha seu nome';
  m.appendChild(sub);

  const lista = document.createElement('div');
  lista.className = 'menu-lista';

  for (const aluno of turma.alunos) {
    const btn = document.createElement('button');
    btn.className = 'menu-item';
    btn.textContent = aluno;
    btn.addEventListener('click', () => telaPersonalizacao(aluno));
    lista.appendChild(btn);
  }

  m.appendChild(lista);

  const btnVoltar = document.createElement('button');
  btnVoltar.className = 'menu-botao-voltar';
  btnVoltar.textContent = '← Voltar';
  btnVoltar.addEventListener('click', telaTurmas);
  m.appendChild(btnVoltar);
}

async function telaPersonalizacao(aluno) {
  mostrarMenu();
  sessao.aluno = aluno;
  const m = menuDiv();

  const titulo = document.createElement('div');
  titulo.className = 'menu-titulo';
  titulo.textContent = `Olá, ${aluno}!`;
  m.appendChild(titulo);

  const sub = document.createElement('div');
  sub.className = 'menu-subtitulo';
  sub.textContent = 'Escolha a cor do seu personagem';
  m.appendChild(sub);

  const cores = document.createElement('div');
  cores.className = 'menu-cores';

  let corSelecionada = sessao.corPersonagem;
  CORES_PERSONAGEM.forEach(cor => {
    const div = document.createElement('div');
    div.className = 'menu-cor' + (cor === corSelecionada ? ' selecionada' : '');
    div.style.background = cor;
    div.addEventListener('click', () => {
      corSelecionada = cor;
      sessao.corPersonagem = cor;
      cores.querySelectorAll('.menu-cor').forEach(el => el.classList.remove('selecionada'));
      div.classList.add('selecionada');
    });
    cores.appendChild(div);
  });
  m.appendChild(cores);

  const subJogo = document.createElement('div');
  subJogo.className = 'menu-subtitulo';
  subJogo.textContent = 'Escolha o jogo';
  m.appendChild(subJogo);

  const lista = document.createElement('div');
  lista.className = 'menu-lista';
  m.appendChild(lista);

  const pastas = await lerIndice('jogos/index.txt');

  if (pastas.length === 0) {
    const aviso = document.createElement('div');
    aviso.className = 'menu-info';
    aviso.textContent = 'Nenhum jogo encontrado. Crie jogos/index.txt.';
    lista.appendChild(aviso);
  } else {
    for (const pasta of pastas) {
      const dados = await carregarDadosJogo(pasta);
      if (!dados || !dados.nome) continue;

      const temSaveExistente = temSave(aluno, pasta);

      const btn = document.createElement('button');
      btn.className = 'menu-item';
      const sub = temSaveExistente
        ? 'Continuar de onde parou'
        : 'Clique para jogar';
      btn.innerHTML = `🎮 ${dados.nome}<span class="subtitulo">${sub}</span>`;
      btn.addEventListener('click', () => iniciarJogo(pasta, false));
      lista.appendChild(btn);

      if (temSaveExistente) {
        const btnRec = document.createElement('button');
        btnRec.className = 'menu-botao-voltar';
        btnRec.textContent = '↺ Recomeçar do zero';
        btnRec.style.fontSize = '13px';
        btnRec.style.padding = '8px 16px';
        btnRec.style.marginTop = '-4px';
        btnRec.style.marginBottom = '8px';
        btnRec.addEventListener('click', () => {
          if (confirm(`Apagar o progresso de "${dados.nome}"?`)) {
            apagarSave(aluno, pasta);
            iniciarJogo(pasta, true);
          }
        });
        lista.appendChild(btnRec);
      }
    }
  }

  const btnVoltar = document.createElement('button');
  btnVoltar.className = 'menu-botao-voltar';
  btnVoltar.textContent = '← Voltar';
  btnVoltar.addEventListener('click', () => telaAlunos(sessao.turma));
  m.appendChild(btnVoltar);
}

async function iniciarJogo(pasta, recomecar = false) {
  if (recomecar) apagarSave(sessao.aluno, pasta);
  sessao.jogo = pasta;
  const { iniciarJogoComSessao } = await import('./main.js');
  iniciarJogoUI();
  iniciarJogoComSessao(pasta);
}