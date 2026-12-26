import { sessao, OPCOES_PERSONAGEM, SPRITE_CONFIG } from './estado.js';
import { lerIndice, carregarDadosJogo } from './parser.js';
import { temSave, apagarSave, listarSaves } from './save.js';
import { spritePersonagem, bustoPersonagem } from './sprites.js';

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

function formatarTempo(ms) {
  const seg = Math.floor((ms || 0) / 1000);
  const h = Math.floor(seg / 3600);
  const m = Math.floor((seg % 3600) / 60);
  const s = seg % 60;
  if (h > 0) return `${h}h ${m}min`;
  if (m > 0) return `${m}min ${s}s`;
  return `${s}s`;
}

function formatarData(ts) {
  if (!ts) return '—';
  const d = new Date(ts);
  const dia = String(d.getDate()).padStart(2, '0');
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  const ano = d.getFullYear();
  const hora = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dia}/${mes}/${ano} ${hora}:${min}`;
}

function calcularAcertos(save) {
  let total = 0;
  for (const letra in (save.respondidasPorLetra || {})) {
    total += (save.respondidasPorLetra[letra] || []).length;
  }
  return total;
}

function calcularNota(acertos, questoes) {
  if (!questoes || questoes <= 0) return 0;
  return Math.min(10, (acertos / questoes) * 10);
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
  btnProf.innerHTML = '👨‍🏫 Professor<span class="subtitulo">Painel de resultados</span>';
  btnProf.addEventListener('click', telaProfessor);
  lista.appendChild(btnProf);
  m.appendChild(lista);
}

async function telaProfessor() {
  mostrarMenu();
  const m = menuDiv();
  const titulo = document.createElement('div');
  titulo.className = 'menu-titulo';
  titulo.textContent = 'Painel do Professor';
  m.appendChild(titulo);
  const sub = document.createElement('div');
  sub.className = 'menu-subtitulo';
  sub.textContent = 'Resultados dos alunos';
  m.appendChild(sub);
  const lista = document.createElement('div');
  lista.className = 'menu-lista professor-lista';
  m.appendChild(lista);
  const carregando = document.createElement('div');
  carregando.className = 'menu-info';
  carregando.textContent = 'Carregando…';
  lista.appendChild(carregando);
  const saves = listarSaves();
  if (saves.length === 0) {
    lista.innerHTML = '';
    const vazio = document.createElement('div');
    vazio.className = 'menu-info';
    vazio.textContent = 'Nenhum aluno jogou ainda.';
    lista.appendChild(vazio);
  } else {
    const cacheJogos = {};
    const pastasUnicas = [...new Set(saves.map(s => s.jogo))];
    for (const pasta of pastasUnicas) {
      try { cacheJogos[pasta] = await carregarDadosJogo(pasta); }
      catch { cacheJogos[pasta] = { nome: pasta, questoes: 0 }; }
    }
    lista.innerHTML = '';
    const porTurma = {};
    for (const s of saves) {
      const t = s.turma || 'Sem turma';
      if (!porTurma[t]) porTurma[t] = [];
      porTurma[t].push(s);
    }
    for (const t in porTurma) porTurma[t].sort((a, b) => (a.aluno || '').localeCompare(b.aluno || ''));
    for (const turma in porTurma) {
      const secao = document.createElement('div');
      secao.className = 'professor-turma-titulo';
      secao.textContent = `📚 ${turma}`;
      lista.appendChild(secao);
      for (const save of porTurma[turma]) {
        const dados = cacheJogos[save.jogo] || { nome: save.jogo, questoes: 0 };
        lista.appendChild(criarCardAluno(save, dados));
      }
    }
    const btnCSV = document.createElement('button');
    btnCSV.className = 'menu-botao-voltar professor-btn-csv';
    btnCSV.textContent = '📥 Exportar CSV';
    btnCSV.addEventListener('click', () => exportarCSV(saves, cacheJogos));
    m.appendChild(btnCSV);
  }
  const btnVoltar = document.createElement('button');
  btnVoltar.className = 'menu-botao-voltar';
  btnVoltar.textContent = '← Voltar';
  btnVoltar.addEventListener('click', telaInicial);
  m.appendChild(btnVoltar);
}

function criarCardAluno(save, dados) {
  const acertos = calcularAcertos(save);
  const questoes = dados.questoes || 0;
  const nota = calcularNota(acertos, questoes);
  const extras = save.pontuacao || 0;
  const tempoStr = formatarTempo(save.tempoJogadoMs);
  const dataStr = formatarData(save.ultimaAtualizacao || save.criadoEm);
  const status = save.concluido ? '✅ Concluído' : '⏳ Em andamento';
  const card = document.createElement('div');
  card.className = 'professor-card';
  card.innerHTML = `
    <div class="professor-card-header">
      <div class="professor-card-nome">${save.aluno}</div>
      <div class="professor-card-jogo">${dados.nome || save.jogo}</div>
    </div>
    <div class="professor-card-corpo">
      <div class="professor-card-nota">
        <div class="professor-nota-valor">${nota.toFixed(1)}</div>
        <div class="professor-nota-label">de 10</div>
      </div>
      <div class="professor-card-stats">
        <div>🏆 ${acertos}/${questoes}</div>
        <div>⭐ ${extras.toFixed(1)}</div>
        <div>⏱️ ${tempoStr}</div>
      </div>
    </div>
    <div class="professor-card-status">${status}</div>
    <div class="professor-card-data">Última sessão: ${dataStr}</div>
    <div class="professor-card-acoes">
      <button class="professor-btn-detalhes">Ver detalhes</button>
      <button class="professor-btn-apagar">Apagar</button>
    </div>
  `;
  card.querySelector('.professor-btn-detalhes').addEventListener('click', () => {
    mostrarDetalhesAluno(save, dados, acertos, nota, extras);
  });
  card.querySelector('.professor-btn-apagar').addEventListener('click', () => {
    if (confirm(`Apagar histórico de ${save.aluno} em "${dados.nome || save.jogo}"?`)) {
      apagarSave(save.aluno, save.jogo, save.turma);
      telaProfessor();
    }
  });
  return card;
}

function mostrarDetalhesAluno(save, dados, acertos, nota, extras) {
  const overlay = document.createElement('div');
  overlay.className = 'professor-modal';
  const card = document.createElement('div');
  card.className = 'professor-modal-card';
  const letras = 'abcdefghijklmno';
  const respondidasSet = new Set(save.respondidas || []);
  const porLetra = save.respondidasPorLetra || {};
  let gridHTML = '<div class="professor-letras-grid">';
  for (const letra of letras) {
    let classe;
    if (respondidasSet.has(letra)) classe = 'professor-letra-ok';
    else if (porLetra[letra] && porLetra[letra].length > 0) classe = 'professor-letra-parcial';
    else classe = 'professor-letra-vazia';
    gridHTML += `<div class="professor-letra ${classe}">${letra.toUpperCase()}</div>`;
  }
  gridHTML += '</div>';
  const derrotados = save.inimigosDerrotados || [];
  const minionsMortos = derrotados.filter(c => c.startsWith('minion_')).length;
  const chefesMortos = derrotados.filter(c => c.startsWith('chefe_')).length;
  const miniQtd = (save.miniquizRespondidas || []).length;
  card.innerHTML = `
    <div class="professor-modal-header">
      <div class="professor-modal-nome">${save.aluno}</div>
      <div class="professor-modal-jogo">${dados.nome || save.jogo}</div>
    </div>
    <div class="professor-modal-nota">
      <div class="professor-nota-valor">${nota.toFixed(1)}</div>
      <div class="professor-nota-label">de 10</div>
    </div>
    <div class="professor-modal-stats">
      <div>🏆 ${acertos}/${dados.questoes || 0}</div>
      <div>⭐ ${extras.toFixed(1)}</div>
      <div>⏱️ ${formatarTempo(save.tempoJogadoMs)}</div>
    </div>
    <div class="professor-modal-section">
      <div class="professor-modal-titulo">Perguntas fixas</div>
      ${gridHTML}
      <div class="professor-modal-legenda">
        <span><span class="professor-letra professor-letra-ok">A</span> acertou todas</span>
        <span><span class="professor-letra professor-letra-parcial">B</span> parcial</span>
        <span><span class="professor-letra professor-letra-vazia">C</span> não respondeu</span>
      </div>
    </div>
    <div class="professor-modal-section">
      <div class="professor-modal-titulo">Inimigos derrotados</div>
      <div>👹 Minions: ${minionsMortos}</div>
      <div>👑 Chefes: ${chefesMortos}</div>
      <div>⚡ Mini-quizzes: ${miniQtd}</div>
    </div>
    <div class="professor-modal-acoes">
      <button class="menu-botao-voltar professor-btn-fechar">Fechar</button>
    </div>
  `;
  card.querySelector('.professor-btn-fechar').addEventListener('click', () => {
    document.body.removeChild(overlay);
  });
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) document.body.removeChild(overlay);
  });
  overlay.appendChild(card);
  document.body.appendChild(overlay);
}

function exportarCSV(saves, cacheJogos) {
  const linhas = [[
    'Nome', 'Turma', 'Jogo', 'Nota', 'Acertos', 'Total de Questões',
    'Extras', 'Tempo', 'Data', 'Status'
  ]];
  for (const save of saves) {
    const dados = cacheJogos[save.jogo] || { nome: save.jogo, questoes: 0 };
    const acertos = calcularAcertos(save);
    const questoes = dados.questoes || 0;
    const nota = calcularNota(acertos, questoes);
    const tempoStr = formatarTempo(save.tempoJogadoMs);
    const dataStr = formatarData(save.ultimaAtualizacao || save.criadoEm);
    const status = save.concluido ? 'Concluído' : 'Em andamento';
    linhas.push([
      save.aluno, save.turma, dados.nome || save.jogo,
      nota.toFixed(1).replace('.', ','),
      acertos, questoes,
      (save.pontuacao || 0).toFixed(1).replace('.', ','),
      tempoStr, dataStr, status,
    ]);
  }
  const csvContent = linhas
    .map(l => l.map(c => `"${String(c).replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `resultados_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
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
  } catch { return null; }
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

// ------------------------------------------------------------
// Preview de personagem: busto + canvas animado (4 direções)
// ------------------------------------------------------------
let previewRafId = null;
let previewBustoEl = null;
let previewCanvasEl = null;

function atualizarPreviewPersonagem(opcao) {
  if (previewRafId) {
    cancelAnimationFrame(previewRafId);
    previewRafId = null;
  }

  // Busto
  if (previewBustoEl) {
    const busto = bustoPersonagem(opcao.nome);
    if (busto) {
      previewBustoEl.src = busto.src;
      previewBustoEl.style.display = 'block';
      previewBustoEl.parentElement.classList.remove('sem-busto');
    } else {
      previewBustoEl.style.display = 'none';
      previewBustoEl.parentElement.classList.add('sem-busto');
    }
  }

  // Canvas de sprites animados
  if (!previewCanvasEl) return;
  const ctx = previewCanvasEl.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const spr = spritePersonagem(opcao.nome);
  const cor = opcao.cor;
  const cellSize = 60;

  if (!spr || spr.isStatic) {
    // Fallback: quadrado colorido animado nas 4 células
    let seqIdx = 0, tempo = 0, ultimo = performance.now();
    const animar = (agora) => {
      const dt = agora - ultimo;
      ultimo = agora;
      tempo += dt;
      if (tempo >= SPRITE_CONFIG.frameMs) {
        tempo -= SPRITE_CONFIG.frameMs;
        seqIdx = (seqIdx + 1) % SPRITE_CONFIG.frameSequence.length;
      }
      ctx.clearRect(0, 0, previewCanvasEl.width, previewCanvasEl.height);
      ctx.fillStyle = cor;
      for (let i = 0; i < 4; i++) {
        const bob = (seqIdx % 2 === 0) ? 0 : 3;
        ctx.fillRect(i * cellSize + 4, 4 + bob, cellSize - 8, cellSize - 8);
      }
      previewRafId = requestAnimationFrame(animar);
    };
    previewRafId = requestAnimationFrame(animar);
    return;
  }

  // Com sprite sheet 3×4
  const frameW = spr.frameW;
  const frameH = spr.frameH;
  let seqIdx = 0, tempo = 0, ultimo = performance.now();
  const animar = (agora) => {
    const dt = agora - ultimo;
    ultimo = agora;
    tempo += dt;
    if (tempo >= SPRITE_CONFIG.frameMs) {
      tempo -= SPRITE_CONFIG.frameMs;
      seqIdx = (seqIdx + 1) % SPRITE_CONFIG.frameSequence.length;
    }
    ctx.clearRect(0, 0, previewCanvasEl.width, previewCanvasEl.height);
    const col = SPRITE_CONFIG.frameSequence[seqIdx];
    SPRITE_CONFIG.rowOrder.forEach((dir, rowIdx) => {
      const sx = col * frameW;
      const sy = rowIdx * frameH;
      ctx.drawImage(spr.img, sx, sy, frameW, frameH, rowIdx * cellSize, 0, cellSize, cellSize);
    });
    previewRafId = requestAnimationFrame(animar);
  };
  previewRafId = requestAnimationFrame(animar);
}

// ------------------------------------------------------------
// Preview de cor na grid (80×80)
// ------------------------------------------------------------
function criarPreviewCor(op, selecionada, aoSelecionar) {
  const div = document.createElement('div');
  div.className = 'menu-cor' + (selecionada ? ' selecionada' : '');
  div.style.background = op.cor;
  div.dataset.nome = op.nome;

  const spr = spritePersonagem(op.nome);
  if (spr) {
    const canvas = document.createElement('canvas');
    canvas.width = 80;
    canvas.height = 80;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.imageRendering = 'pixelated';
    canvas.style.display = 'block';
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    const col = SPRITE_CONFIG.idleFrame;
    const row = SPRITE_CONFIG.rowOrder.indexOf('down');
    const sx = col * spr.frameW;
    const sy = row * spr.frameH;
    ctx.drawImage(spr.img, sx, sy, spr.frameW, spr.frameH, 0, 0, 80, 80);

    div.innerHTML = '';
    div.style.background = 'rgba(0,0,0,0.15)';
    div.appendChild(canvas);
  }

  div.addEventListener('click', () => aoSelecionar(op));
  return div;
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
  sub.textContent = 'Escolha seu personagem';
  m.appendChild(sub);

  // ---- Seção de preview do personagem selecionado ----
  const preview = document.createElement('div');
  preview.className = 'menu-preview-personagem';

  // Busto (esquerda)
  const bustoWrap = document.createElement('div');
  bustoWrap.className = 'menu-preview-busto-wrap';
  previewBustoEl = document.createElement('img');
  previewBustoEl.className = 'menu-preview-busto';
  previewBustoEl.alt = '';
  previewBustoEl.draggable = false;
  bustoWrap.appendChild(previewBustoEl);
  preview.appendChild(bustoWrap);

  // Canvas animado (direita, centralizado)
  const spritesWrap = document.createElement('div');
  spritesWrap.className = 'menu-preview-sprites-wrap';
  previewCanvasEl = document.createElement('canvas');
  previewCanvasEl.className = 'menu-preview-sprites';
  previewCanvasEl.width = 240;
  previewCanvasEl.height = 60;
  spritesWrap.appendChild(previewCanvasEl);

  const labels = document.createElement('div');
  labels.className = 'menu-preview-labels';
  labels.innerHTML = '<span>▼</span><span>◀</span><span>▶</span><span>▲</span>';
  spritesWrap.appendChild(labels);

  preview.appendChild(spritesWrap);
  m.appendChild(preview);

  // ---- Grid 3×2 de cores ----
  const cores = document.createElement('div');
  cores.className = 'menu-cores';

  let nomeSelecionado = sessao.corNome || OPCOES_PERSONAGEM[0].nome;
  if (!OPCOES_PERSONAGEM.find(o => o.nome === nomeSelecionado)) {
    nomeSelecionado = OPCOES_PERSONAGEM[0].nome;
  }

  const atualizarSelecao = () => {
    cores.querySelectorAll('.menu-cor').forEach(el => {
      el.classList.toggle('selecionada', el.dataset.nome === nomeSelecionado);
    });
    const opSel = OPCOES_PERSONAGEM.find(o => o.nome === nomeSelecionado);
    if (opSel) atualizarPreviewPersonagem(opSel);
  };

  OPCOES_PERSONAGEM.forEach(op => {
    const div = criarPreviewCor(op, op.nome === nomeSelecionado, (opSel) => {
      nomeSelecionado = opSel.nome;
      sessao.corNome = opSel.nome;
      sessao.corPersonagem = opSel.cor;
      atualizarSelecao();
    });
    cores.appendChild(div);
  });

  m.appendChild(cores);

  // Inicializa preview com o selecionado
  const opInicial = OPCOES_PERSONAGEM.find(o => o.nome === nomeSelecionado) || OPCOES_PERSONAGEM[0];
  atualizarPreviewPersonagem(opInicial);

  // ---- Escolha do jogo ----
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
      const subTxt = temSaveExistente ? 'Continuar de onde parou' : 'Clique para jogar';
      btn.innerHTML = `🎮 ${dados.nome}<span class="subtitulo">${subTxt}</span>`;
      btn.addEventListener('click', () => {
        sessao.corNome = nomeSelecionado;
        const op = OPCOES_PERSONAGEM.find(o => o.nome === nomeSelecionado);
        sessao.corPersonagem = op ? op.cor : '#3366ff';
        // Cancela animação antes de trocar de tela
        if (previewRafId) { cancelAnimationFrame(previewRafId); previewRafId = null; }
        iniciarJogo(pasta, false);
      });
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
            sessao.corNome = nomeSelecionado;
            const op = OPCOES_PERSONAGEM.find(o => o.nome === nomeSelecionado);
            sessao.corPersonagem = op ? op.cor : '#3366ff';
            if (previewRafId) { cancelAnimationFrame(previewRafId); previewRafId = null; }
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
  btnVoltar.addEventListener('click', () => {
    if (previewRafId) { cancelAnimationFrame(previewRafId); previewRafId = null; }
    telaAlunos(sessao.turma);
  });
  m.appendChild(btnVoltar);
}

async function iniciarJogo(pasta, recomecar = false) {
  if (recomecar) apagarSave(sessao.aluno, pasta);
  sessao.jogo = pasta;
  const { iniciarJogoComSessao } = await import('./main.js');
  iniciarJogoUI();
  iniciarJogoComSessao(pasta);
}