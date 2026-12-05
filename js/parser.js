// ============================================================
// parser.js — leitura de .txt (mapas, perguntas, miniquiz)
// ============================================================

import { estado, JOGO_ATUAL, SIMB } from './estado.js';

// Caminho base do jogo atual
export function caminhoJogo() {
  return `jogos/${JOGO_ATUAL}`;
}

// ============================================================
// Parser de MAPA
// Recebe o conteúdo de um .txt e devolve:
//   { linhas, metadados, id, titulo }
// Regras:
//   - Linhas que começam com '#' SEM espaço = mapa
//   - Linhas que começam com 'PALAVRA:' = metadado (conteúdo abaixo)
//   - Linhas vazias = ignoradas
//   - '===' separa mapas (tratado fora, por dividirBlocos)
// ============================================================
export function parseMapa(texto) {
  const linhas = texto.split('\n').map(l => l.replace(/\r$/, ''));

  const mapa = [];
  const metadados = {};
  let chaveAtual = null;
  let bufferMetadado = [];

  const flush = () => {
    if (chaveAtual !== null) {
      metadados[chaveAtual] = bufferMetadado.join('\n').trim();
      bufferMetadado = [];
    }
  };

  for (const linha of linhas) {
    // Linha de mapa: começa com '#' sem espaço depois
    if (/^#[^ ]/.test(linha)) {
      flush();
      chaveAtual = null;
      mapa.push(linha.split(''));
      continue;
    }

    // Metadado: 'PALAVRA:' ou 'PALAVRA:' com possíveis espaços
    const m = linha.match(/^([A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9&\[\]]+):\s*(.*)$/i);
    if (m) {
      flush();
      chaveAtual = m[1].toUpperCase();
      if (m[2].trim()) bufferMetadado.push(m[2]);
      continue;
    }

    // Linha em branco
    if (linha.trim() === '') continue;

    // Conteúdo de metadado em andamento
    if (chaveAtual !== null) {
      bufferMetadado.push(linha);
    }
  }
  flush();

  // Largura real = maior linha
  const largura = mapa.reduce((max, l) => Math.max(max, l.length), 0);

  // ID do mapa: metadado ID:, senão o primeiro título, senão '?'
  const id = (metadados['ID'] || metadados['TÍTULO'] || '?').trim();

  return {
    linhas: mapa,
    largura,
    altura: mapa.length,
    metadados,
    id,
    titulo: metadados['TÍTULO'] || id,
  };
}

// ============================================================
// Divide o conteúdo de um .txt em blocos por '==='
// ============================================================
export function dividirBlocos(texto) {
  return texto
    .split(/^===\s*$/m)
    .map(b => b.trim())
    .filter(b => b.length > 0);
}

// ============================================================
// Carrega um mapa pelo nome (sem .txt)
// Procura em jogos/<JOGO>/mapas/<nome>.txt
// Guarda em cache.
// ============================================================
export async function carregarMapaArquivo(nome) {
  if (estado.cacheMapas[nome]) return estado.cacheMapas[nome];

  const url = `${caminhoJogo()}/mapas/${nome}.txt`;
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Mapa não encontrado: ${url}`);
  const texto = await r.text();

  const blocos = dividirBlocos(texto);
  if (blocos.length === 0) throw new Error(`Mapa vazio: ${url}`);

  // Um arquivo = um mapa. Mas se tiver '===', são vários mapas
  // no mesmo arquivo — todos ficam disponíveis com IDs únicos.
  const mapas = blocos.map(b => parseMapa(b));

  // O primeiro bloco é o mapa principal deste arquivo
  const principal = mapas[0];

  // Indexa os demais por ID
  const porId = {};
  for (const m of mapas) {
    porId[m.id] = m;
    porId[m.titulo] = m;
  }

  const resultado = { principal, porId, todos: mapas };
  estado.cacheMapas[nome] = resultado;
  return resultado;
}

// ============================================================
// Parser de PERGUNTA / MINIQUIZ
// Formato:
//   TEXTO:      (opcional, conteúdo abaixo)
//   ITEM:       (obrigatório, conteúdo abaixo)
//   a - ...     (2 a 6 alternativas)
//   b - ...
//   RESPOSTA:   (prefixo ou índice)
//   EXPLICAÇÃO: (opcional, só aparece ao errar)
//   ===         (separa blocos)
// ============================================================
export function parsePergunta(texto) {
  const blocos = dividirBlocos(texto);
  const perguntas = [];

  for (const bloco of blocos) {
    const linhas = bloco.split('\n').map(l => l.trimEnd());
    let textoBase = '';
    let item = '';
    const alternativas = [];
    let respostaRaw = '';
    let explicacao = '';

    let chaveAtual = null;
    let buffer = [];

    const flush = () => {
      if (chaveAtual === 'TEXTO') textoBase = buffer.join('\n').trim();
      else if (chaveAtual === 'ITEM') item = buffer.join('\n').trim();
      else if (chaveAtual === 'EXPLICAÇÃO' || chaveAtual === 'EXPLICACAO') {
        explicacao = buffer.join('\n').trim();
      } else if (chaveAtual === 'RESPOSTA') {
        respostaRaw = buffer.join('\n').trim();
      }
      buffer = [];
    };

    for (const linha of linhas) {
      // Alternativa: prefixo - texto (a-, A-, 1-, etc.)
      const mAlt = linha.match(/^([a-zA-Z0-9])\s*[-–—]\s*(.+)$/);
      if (mAlt && chaveAtual !== 'TEXTO') {
        flush();
        chaveAtual = null;
        alternativas.push({
          prefixo: mAlt[1].toLowerCase(),
          texto: mAlt[2].trim(),
        });
        continue;
      }

      // Metadado: PALAVRA:
      const mMeta = linha.match(/^([A-ZÁÉÍÓÚÂÊÔÃÕÇ]+):\s*(.*)$/i);
      if (mMeta) {
        flush();
        chaveAtual = mMeta[1].toUpperCase();
        if (mMeta[2].trim()) buffer.push(mMeta[2]);
        continue;
      }

      // Linha em branco
      if (linha.trim() === '') continue;

      // Conteúdo do metadado
      if (chaveAtual) buffer.push(linha);
    }
    flush();

    if (!item || alternativas.length < 2) {
      console.warn('Bloco de pergunta inválido (sem ITEM ou < 2 alternativas)');
      continue;
    }

    // Resolver RESPOSTA (prefixo ou índice)
    let indiceCorreto = -1;
    const respostaLower = respostaRaw.toLowerCase();
    for (let i = 0; i < alternativas.length; i++) {
      const a = alternativas[i];
      if (a.prefixo === respostaLower) { indiceCorreto = i; break; }
      if (String(i) === respostaLower) { indiceCorreto = i; break; }
    }
    if (indiceCorreto === -1) {
      console.warn(`RESPOSTA "${respostaRaw}" não corresponde a nenhuma alternativa`);
      continue;
    }

    perguntas.push({
      textoBase,
      item,
      alternativas: alternativas.map(a => a.texto),
      prefixos: alternativas.map(a => a.prefixo),
      correta: indiceCorreto,
      explicacao,
    });
  }

  return perguntas;
}

// ============================================================
// Carrega perguntas de uma letra (a-o)
// ============================================================
export async function carregarPerguntasLetra(letra) {
  if (estado.cachePerguntas[letra]) return estado.cachePerguntas[letra];

  const url = `${caminhoJogo()}/perguntas/${letra}.txt`;
  try {
    const r = await fetch(url);
    if (!r.ok) return null;
    const texto = await r.text();
    const perguntas = parsePergunta(texto);
    estado.cachePerguntas[letra] = perguntas;
    return perguntas;
  } catch (e) {
    console.error(e);
    return null;
  }
}

// ============================================================
// Descobre todos os arquivos de miniquiz (recursivo)
// ============================================================
let listaMiniQuizCache = null;
export async function descobrirMiniQuiz() {
  if (listaMiniQuizCache) return listaMiniQuizCache;

  // Lista manual (GitHub Pages não permite listar diretório)
  // Por enquanto: descobre por HEAD em nomes conhecidos
  const ids = [];
  const prefixos = ['portugues', 'matematica', 'ciencias', 'historia'];
  for (const p of prefixos) {
    for (let i = 1; i <= 20; i++) {
      const url = `${caminhoJogo()}/miniquiz/${p}/${i}.txt`;
      try {
        const r = await fetch(url, { method: 'HEAD' });
        if (r.ok) ids.push({ pasta: p, id: i });
      } catch { /* ignora */ }
    }
  }
  listaMiniQuizCache = ids;
  return ids;
}

// ============================================================
// Carrega miniquiz por { pasta, id }
// ============================================================
export async function carregarMiniQuizArquivo(pasta, id) {
  const chave = `${pasta}/${id}`;
  if (estado.cachePerguntas[chave]) return estado.cachePerguntas[chave];

  const url = `${caminhoJogo()}/miniquiz/${pasta}/${id}.txt`;
  try {
    const r = await fetch(url);
    if (!r.ok) return null;
    const texto = await r.text();
    const perguntas = parsePergunta(texto);
    estado.cachePerguntas[chave] = perguntas;
    return perguntas;
  } catch (e) {
    console.error(e);
    return null;
  }
}
