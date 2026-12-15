// ============================================================
// parser.js — leitura de .txt
// ============================================================

import { estado, sessao, dadosJogo } from './estado.js';

const CHAVES_SER = ['1','2','3','4','5','6','7','8','9','0','&'];

export function caminhoJogo() {
  return `jogos/${sessao.jogo || ''}`;
}

export async function lerIndice(url) {
  try {
    const r = await fetch(url);
    if (!r.ok) return [];
    const txt = await r.text();
    return txt.split('\n').map(l => l.trim()).filter(l => l.length > 0 && !l.startsWith('#'));
  } catch { return []; }
}

export function parseMetadados(texto) {
  const linhas = texto.split('\n').map(l => l.trimEnd());
  const dados = {};
  let chaveAtual = null;
  let buffer = [];
  const flush = () => {
    if (chaveAtual !== null) { dados[chaveAtual] = buffer.join('\n').trim(); buffer = []; }
  };
  for (const linha of linhas) {
    // 👇 _ adicionado para aceitar META_LOCAL, META_REGIONAL, META_GLOBAL
    const m = linha.match(/^([A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9&_]+):\s*(.*)$/);
    if (m) { flush(); chaveAtual = m[1].toUpperCase(); if (m[2].trim()) buffer.push(m[2]); continue; }
    if (linha.trim() === '') continue;
    if (chaveAtual) buffer.push(linha);
  }
  flush();
  return dados;
}

export async function carregarDadosJogo(pasta) {
  const url = `jogos/${pasta}/dados.txt`;
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`dados.txt não encontrado: ${url}`);
    const txt = await r.text();
    const dados = parseMetadados(txt);
    return {
      nome: dados['NOME'] || pasta,
      questoes: parseInt(dados['QUESTÕES'] || '0', 10) || 0,
      pontos: parseInt(dados['PONTOS'] || '0', 10) || 0,
      falas: dados['FALAS'] || '',
    };
  } catch (e) {
    console.error(e);
    return { nome: pasta, questoes: 0, pontos: 0, falas: '' };
  }
}

export function parseMapa(texto) {
  const linhas = texto.split('\n').map(l => l.replace(/\r$/, ''));
  const mapa = [];
  const metadados = {};
  const metadadosListas = {};
  let chaveAtual = null;
  let bufferMetadado = [];
  let emMetadados = false;

  const flush = () => {
    if (chaveAtual !== null) {
      const valor = bufferMetadado.join('\n').trim();
      if (CHAVES_SER.includes(chaveAtual)) {
        if (!metadadosListas[chaveAtual]) metadadosListas[chaveAtual] = [];
        metadadosListas[chaveAtual].push(valor);
        metadados[chaveAtual] = metadadosListas[chaveAtual][0];
      } else {
        if (metadados[chaveAtual]) {
          metadados[chaveAtual] += '\n' + valor;
        } else {
          metadados[chaveAtual] = valor;
        }
      }
      bufferMetadado = [];
    }
  };

  for (const linha of linhas) {
    // 👇 _ adicionado — essencial para META_LOCAL / META_REGIONAL / META_GLOBAL
    const m = linha.match(/^([A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9&_]+):\s*(.*)$/);
    if (m) {
      emMetadados = true;
      flush();
      chaveAtual = m[1].toUpperCase();
      if (m[2].trim()) bufferMetadado.push(m[2]);
      continue;
    }
    if (linha.trim() === '') continue;
    if (emMetadados) {
      if (chaveAtual !== null) bufferMetadado.push(linha);
      continue;
    }
    mapa.push(linha.split(''));
  }
  flush();

  const larguraMax = mapa.reduce((max, l) => Math.max(max, l.length), 0);
  for (const linha of mapa) {
    while (linha.length < larguraMax) linha.push(' ');
  }

  const id = (metadados['ID'] || metadados['TÍTULO'] || '?').trim();

  return {
    linhas: mapa,
    largura: larguraMax,
    altura: mapa.length,
    metadados,
    metadadosListas,
    id,
    titulo: metadados['TÍTULO'] || id,
  };
}

export function dividirBlocos(texto) {
  return texto
    .split(/^===\s*$/m)
    .map(b => b.replace(/^[\r\n]+|[\r\n]+$/g, ''))
    .filter(b => b.length > 0);
}

export async function carregarMapaArquivo(nome, opcoes = {}) {
  if (estado.cacheMapas[nome]) return estado.cacheMapas[nome];

  const url = `${caminhoJogo()}/mapas/${nome}.txt`;
  const timeoutMs = opcoes.timeoutMs || 8000;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const r = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);
    if (!r.ok) throw new Error(`Mapa não encontrado: ${url} (HTTP ${r.status})`);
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
  } catch (e) {
    clearTimeout(timeoutId);
    if (e.name === 'AbortError') {
      throw new Error(`Tempo esgotado (${timeoutMs}ms) ao carregar ${nome}.txt`);
    }
    throw e;
  }
}

export async function contarFragmentosGlobais() {
  const nomesMapas = await lerIndice(`${caminhoJogo()}/mapas/index.txt`);
  let total = 0;
  for (const nomeArq of nomesMapas) {
    try {
      const nome = nomeArq.replace(/\.txt$/i, '');
      const pack = await carregarMapaArquivo(nome, { timeoutMs: 3000 });
      for (const bloco of pack.todos) {
        for (const linha of bloco.linhas) {
          for (const cel of linha) { if (cel === '$') total++; }
        }
      }
    } catch (e) { /* ignora */ }
  }
  return total;
}

function extrairFalaTopo(texto) {
  const linhas = texto.split('\n');
  let emFala = false;
  let falaLinhas = [];
  const corpo = [];
  for (const linha of linhas) {
    if (/^FALA:\s*$/i.test(linha.trim())) { emFala = true; continue; }
    if (emFala) {
      if (/^[A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9_&]+\s*:/.test(linha.trim())) { emFala = false; corpo.push(linha); continue; }
      falaLinhas.push(linha);
      continue;
    }
    corpo.push(linha);
  }
  return { fala: falaLinhas.join('\n').trim(), corpo: corpo.join('\n') };
}

export function parsePergunta(texto) {
  const { fala, corpo } = extrairFalaTopo(texto);
  const blocos = dividirBlocos(corpo);
  const perguntas = [];
  let textoBaseAnterior = '';
  let itemAnterior = '';

  for (const bloco of blocos) {
    const linhas = bloco.split('\n').map(l => l.trimEnd());
    let textoBase = ''; let item = '';
    const alternativas = []; let respostaRaw = ''; let explicacao = '';
    let chaveAtual = null; let buffer = [];
    const flush = () => {
      if (chaveAtual === 'TEXTO') textoBase = buffer.join('\n').trim();
      else if (chaveAtual === 'ITEM') item = buffer.join('\n').trim();
      else if (chaveAtual === 'EXPLICAÇÃO' || chaveAtual === 'EXPLICACAO') explicacao = buffer.join('\n').trim();
      else if (chaveAtual === 'RESPOSTA') respostaRaw = buffer.join('\n').trim();
      buffer = [];
    };
    for (const linha of linhas) {
      const mAlt = linha.match(/^([a-zA-Z0-9])\s*[-–—]\s*(.+)$/);
      if (mAlt && chaveAtual !== 'TEXTO') {
        flush(); chaveAtual = null;
        alternativas.push({ prefixo: mAlt[1].toLowerCase(), texto: mAlt[2].trim() });
        continue;
      }
      const mMeta = linha.match(/^([A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9_]+):\s*(.*)$/);
      if (mMeta) {
        flush(); chaveAtual = mMeta[1].toUpperCase();
        if (mMeta[2].trim()) buffer.push(mMeta[2]);
        continue;
      }
      if (linha.trim() === '') continue;
      if (chaveAtual) buffer.push(linha);
    }
    flush();
    const itemFinal = item || itemAnterior;
    const textoFinal = textoBase || textoBaseAnterior;
    if (!itemFinal || alternativas.length < 2) continue;
    if (item) itemAnterior = item;
    if (textoBase) textoBaseAnterior = textoBase;
    let indiceCorreto = -1;
    const respostaLower = respostaRaw.toLowerCase();
    for (let i = 0; i < alternativas.length; i++) {
      const a = alternativas[i];
      if (a.prefixo === respostaLower) { indiceCorreto = i; break; }
      if (String(i) === respostaLower) { indiceCorreto = i; break; }
    }
    if (indiceCorreto === -1) continue;
    perguntas.push({
      textoBase: textoFinal, item: itemFinal,
      alternativas: alternativas.map(a => a.texto),
      prefixos: alternativas.map(a => a.prefixo),
      correta: indiceCorreto, explicacao,
    });
  }
  perguntas.fala = fala;
  return perguntas;
}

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
  } catch (e) { console.error(e); return null; }
}

let listaMiniQuizCache = null;
export async function descobrirMiniQuiz() {
  if (listaMiniQuizCache) return listaMiniQuizCache;
  const nomesArquivos = await lerIndice(`${caminhoJogo()}/miniquiz/index.txt`);
  const DESAFIOS_IDS = ['7', '8', '9', '0', 'chefe'];
  const ids = nomesArquivos
    .map(nomeArq => ({ id: nomeArq.replace(/\.txt$/i, '') }))
    .filter(it => !DESAFIOS_IDS.includes(it.id));
  listaMiniQuizCache = ids;
  return ids;
}

export async function carregarMiniQuizArquivo(id) {
  const chave = `miniquiz_${id}`;
  if (estado.cachePerguntas[chave]) return estado.cachePerguntas[chave];
  const url = `${caminhoJogo()}/miniquiz/${id}.txt`;
  try {
    const r = await fetch(url);
    if (!r.ok) return null;
    const texto = await r.text();
    const perguntas = parsePergunta(texto);
    estado.cachePerguntas[chave] = perguntas;
    return perguntas;
  } catch (e) { console.error(e); return null; }
}

export async function carregarDesafioArquivo(id) {
  const chave = `desafio_${id}`;
  if (estado.cachePerguntas[chave]) return estado.cachePerguntas[chave];
  const url = `${caminhoJogo()}/desafios/${id}.txt`;
  try {
    const r = await fetch(url);
    if (!r.ok) return null;
    const texto = await r.text();
    const perguntas = parsePergunta(texto);
    estado.cachePerguntas[chave] = perguntas;
    return perguntas;
  } catch (e) { console.error(e); return null; }
}