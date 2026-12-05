// ============================================================
// menu.js — telas do menu
// ============================================================

import { sessao, JOGOS_DISPONIVEIS, CORES_PERSONAGEM } from './estado.js';

const menuDiv = () => document.getElementById('menu');
const gameDiv = () => document.getElementById('game-container');

// Limpa e mostra o menu
function mostrarMenu() {
  menuDiv().style.display = 'flex';
  gameDiv().style.display = 'none';
  menuDiv().innerHTML = '';
}

// Esconde menu e mostra jogo
export function iniciarJogoUI() {
  menuDiv().style.display = 'none';
  gameDiv().style.display = 'flex';
}

// ------------------------------------------------------------
// Tela inicial
// ------------------------------------------------------------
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

// ------------------------------------------------------------
// Tela professor (por enquanto só voltar)
// ------------------------------------------------------------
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

// ------------------------------------------------------------
// Tela turmas
// ------------------------------------------------------------
async function telaTurmas() {
  mostrarMenu();
  const m = menuDiv();

  const titulo = document.createElement('div');
  titulo.className = 'menu-titulo';
  titulo.textContent = 'Escolha sua turma';
  m.appendChild(titulo);

  const lista = document.createElement('div');
  lista.className = 'menu-lista';

  const carregando = document.createElement('div');
  carregando.className = 'menu-info';
  carregando.textContent = 'Carregando turmas…';
  lista.appendChild(carregando);
  m.appendChild(lista);

  // Descobre turmas via HEAD em turmas/turmaN.txt
  const turmas = [];
  for (let i = 1; i <= 20; i++) {
    const url = `turmas/turma${i}.txt`;
    try {
      const r = await fetch(url, { method: 'HEAD' });
      if (r.ok) turmas.push({ id: `turma${i}`, url });
    } catch { /* ignora */ }
  }

  lista.innerHTML = '';

  if (turmas.length === 0) {
    const aviso = document.createElement('div');
    aviso.className = 'menu-info';
    aviso.textContent = 'Nenhuma turma encontrada. Crie arquivos em turmas/.';
    lista.appendChild(aviso);
  } else {
    for (const t of turmas) {
      const dados = await carregarTurma(t.url);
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

// ------------------------------------------------------------
// Tela alunos
// ------------------------------------------------------------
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

// ------------------------------------------------------------
// Tela personalização (cor + jogo)
// ------------------------------------------------------------
function telaPersonalizacao(aluno) {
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

  // Cores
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

  // Jogos
  const lista = document.createElement('div');
  lista.className = 'menu-lista';

  for (const jogo of JOGOS_DISPONIVEIS) {
    // Verifica se o jogo existe (tem mapa_principal.txt)
    const url = `jogos/${jogo.id}/mapas/mapa_principal.txt`;
    fetch(url, { method: 'HEAD' }).then(r => {
      if (r.ok) {
        const btn = document.createElement('button');
        btn.className = 'menu-item';
        btn.innerHTML = `🎮 ${jogo.nome}<span class="subtitulo">Clique para jogar</span>`;
        btn.addEventListener('click', () => iniciarJogo(jogo.id));
        lista.appendChild(btn);
      }
    }).catch(() => { /* jogo não existe, ignora */ });
  }

  m.appendChild(lista);

  const btnVoltar = document.createElement('button');
  btnVoltar.className = 'menu-botao-voltar';
  btnVoltar.textContent = '← Voltar';
  btnVoltar.addEventListener('click', () => telaAlunos(sessao.turma));
  m.appendChild(btnVoltar);
}

// ------------------------------------------------------------
// Iniciar jogo
// ------------------------------------------------------------
async function iniciarJogo(jogoId) {
  sessao.jogo = jogoId;
  const { iniciarJogoComSessao } = await import('./main.js');
  iniciarJogoUI();
  iniciarJogoComSessao(jogoId);
}
