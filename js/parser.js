// ============================================================
// parser.js — leitura de .txt
// ============================================================

import { estado, sessao, dadosJogo } from './estado.js';

export function caminhoJogo() {
  return `jogos/${sessao.jogo || ''}`;
}

// ------------------------------------------------------------
// Lê um arquivo de índice (lista, um por linha)
// ------------------------------------------------------------
export async function lerIndice(url) {
  try {
    const r = await fetch(url);
    if (!r.ok) return [];
    const txt = await r.text();
    return txt.split('\n')
      .map(l => l.trim())
      .filter(l => l.length > 0 && !l.startsWith('#'));
  } catch {
    return [];
  }
}

// ------------------------------------------------------------
// Parser genérico de metadados
// ------------------------------------------------------------
export function parseMetadados(texto) {
  const linhas = texto.split('\n').map(l => l.trimEnd());
  const dados = {};
  let chaveAtual = null;
  let buffer = [];

  const flush = () => {
    if (chaveAtual !== null) {
      dados[chaveAtual] = buffer.join('\n').trim();
      buffer = [];
    }
  };

  for (const linha of linhas) {
    const m = linha.match(/^([A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9&]+):\s*(.*)$/i);
    if (m) {
      flush();
      chaveAtual = m[1].toUpperCase();
      if (m[2].trim()) buffer.push(m[2]);
      continue;
    }
    if (linha.trim() === '') continue;
    if (chaveAtual) buffer.push(linha);
  }
  flush();
  return dados;
}

// ------------------------------------------------------------
// Carrega o dados.txt de um jogo
// ------------------------------------------------------------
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
// Conta fragmentos $ em todos os mapas listados no index
// ------------------------------------------------------------
export async function contarFragmentosGlobais() {
  const nomesMapas = await lerIndice(`${caminhoJogo()}/mapas/index.txt`);
  let total = 0;

  for (const nomeArq of nomesMapas) {
    try {
      const nome = nomeArq.replace(/\.txt$/i, '');
      const pack = await carregarMapaArquivo(nome);
      for (const bloco of pack.todos) {
        for (const linha of bloco.linhas) {
          for (const cel of linha) {
            if (cel === '$') total++;
          }
        }
      }
    } catch (e) {
      console.warn(`Não foi possível contar $ em ${nomeArq}:`, e.message);
    }
  }
  return total;
}

// ------------------------------------------------------------
// PERGUNTA — com herança de TEXTO: e ITEM:
// ------------------------------------------------------------
export function parsePergunta(texto) {
  const blocos = dividirBlocos(texto);
  const perguntas = [];

  // Herança entre blocos
  let textoBaseAnterior = '';
  let itemAnterior = '';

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
        alternativas.push({ prefixo: mAlt[1].toLowerCase(), texto: mAlt[2].trim() });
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

      if (linha.trim() === '') continue;
      if (chaveAtual) buffer.push(linha);
    }
    flush();

    // Herança: se bloco não tem ITEM:, usa do anterior
    const itemFinal = item || itemAnterior;
    // Herança: se bloco não tem TEXTO:, usa do anterior
    const textoFinal = textoBase || textoBaseAnterior;

    if (!itemFinal || alternativas.length < 2) continue;

    // Atualiza "anterior" para o próximo bloco
    if (item) itemAnterior = item;
    if (textoBase) textoBaseAnterior = textoBase;

    // Resolver RESPOSTA (prefixo ou índice)
    let indiceCorreto = -1;
    const respostaLower = respostaRaw.toLowerCase();
    for (let i = 0; i < alternativas.length; i++) {
      const a = alternativas[i];
      if (a.prefixo === respostaLower) { indiceCorreto = i; break; }
      if (String(i) === respostaLower) { indiceCorreto = i; break; }
    }
    if (indiceCorreto === -1) continue;

    perguntas.push({
      textoBase: textoFinal,
      item: itemFinal,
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

// ------------------------------------------------------------
// MINI-QUIZ e DESAFIOS (mesmo parser)
// ------------------------------------------------------------
let listaMiniQuizCache = null;

export async function descobrirMiniQuiz() {
  if (listaMiniQuizCache) return listaMiniQuizCache;

  const nomesArquivos = await lerIndice(`${caminhoJogo()}/miniquiz/index.txt`);
  const ids = nomesArquivos.map(nomeArq => ({
    id: nomeArq.replace(/\.txt$/i, ''),
  }));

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
  } catch (e) {
    console.error(e);
    return null;
  }
}