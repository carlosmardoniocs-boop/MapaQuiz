// ============================================================
// parser.js — leitura de .txt
// ============================================================

import { estado, JOGO_ATUAL } from './estado.js';

import { estado, sessao } from './estado.js';

export function caminhoJogo() {
  return `jogos/${sessao.jogo || 'spaece_portugues'}`;
}

// ------------------------------------------------------------
// MAPA
// ------------------------------------------------------------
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
    if (/^#[^ ]/.test(linha)) {
      flush();
      chaveAtual = null;
      mapa.push(linha.split(''));
      continue;
    }
    const m = linha.match(/^([A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9&]+):\s*(.*)$/i);
    if (m) {
      flush();
      chaveAtual = m[1].toUpperCase();
      if (m[2].trim()) bufferMetadado.push(m[2]);
      continue;
    }
    if (linha.trim() === '') continue;
    if (chaveAtual !== null) bufferMetadado.push(linha);
  }
  flush();

  const largura = mapa.reduce((max, l) => Math.max(max, l.length), 0);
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

export function dividirBlocos(texto) {
  return texto
    .split(/^===\s*$/m)
    .map(b => b.trim())
    .filter(b => b.length > 0);
}

export async function carregarMapaArquivo(nome) {
  if (estado.cacheMapas[nome]) return estado.cacheMapas[nome];

  const url = `${caminhoJogo()}/mapas/${nome}.txt`;
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Mapa não encontrado: ${url}`);
  const texto = await r.text();

  const blocos = dividirBlocos(texto);
  if (blocos.length === 0) throw new Error(`Mapa vazio: ${url}`);

  const mapas = blocos.map(b => parseMapa(b));
  const principal = mapas[0];

  const porId = {};
  for (const m of mapas) {
    porId[m.id] = m;
    porId[m.titulo] = m;
  }

  const resultado = { principal, porId, todos: mapas };
  estado.cacheMapas[nome] = resultado;
  return resultado;
}

// ------------------------------------------------------------
// PERGUNTA / MINIQUIZ
// ------------------------------------------------------------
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

      const mMeta = linha.match(/^([A-ZÁÉÍÓÚÂÊÔÃÕÇ]+):\s*(.*)$/i);
      if (mMeta) {
        flush();
        chaveAtual = mMeta[1].toUpperCase();
        if (mMeta[2].trim()) buffer.push(mMeta[2]);
        continue;
      }

      if (linha.trim() === '') continue;
      if (chaveAtual) buffer.push(linha);
    }
    flush();

    if (!item || alternativas.length < 2) {
      console.warn('Bloco inválido (sem ITEM ou < 2 alternativas)');
      continue;
    }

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

export async function carregarPerguntasLetra(letra) {
  if (estado.cachePerguntas[letra]) return estado.cachePerguntas[letra];

  const url = `${caminhoJogo()}/perguntas/${letra}.txt`;
  try {
    const r = await fetch(url);
    if (!r.ok) {
      console.warn(`[parser] pergunta não encontrada: ${url}`);
      return null;
    }
    const texto = await r.text();
    const perguntas = parsePergunta(texto);
    estado.cachePerguntas[letra] = perguntas;
    return perguntas;
  } catch (e) {
    console.error(e);
    return null;
  }
}

// Mini-quiz: descobre automaticamente os arquivos existentes
let listaMiniQuizCache = null;
export async function descobrirMiniQuiz() {
  if (listaMiniQuizCache) return listaMiniQuizCache;

  const pastas = ['portugues', 'matematica', 'ciencias', 'historia'];
  const ids = [];

  for (const pasta of pastas) {
    for (let id = 1; id <= 5; id++) {
      const url = `${caminhoJogo()}/miniquiz/${pasta}/${id}.txt`;
      try {
        const r = await fetch(url, { method: 'HEAD' });
        if (r.ok) ids.push({ pasta, id });
      } catch { /* ignora */ }
    }
  }

  listaMiniQuizCache = ids;
  return ids;
}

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
