// ============================================================
// mapa.js — colisão, spawn, tileAtual, barreiras
// ============================================================

import { estado, TILE } from './estado.js';

export function larguraMapa() {
  let max = 0;
  for (const linha of estado.mapa) if (linha.length > max) max = linha.length;
  return max;
}

export function colideComParede(px, py) {
  const cantos = [
    [px, py], [px + TILE - 1, py],
    [px, py + TILE - 1], [px + TILE - 1, py + TILE - 1],
  ];
  for (const [cx, cy] of cantos) {
    const col = Math.floor(cx / TILE);
    const lin = Math.floor(cy / TILE);
    if (lin < 0 || lin >= estado.mapa.length) return true;
    if (col < 0 || col >= estado.mapa[lin].length) return true;
    const b = estado.mapa[lin][col];
    if (b === '#' || b === '*' || b === '§' || b === ':') return true;
  }
  return false;
}

export function tileAtual() {
  return {
    col: Math.floor((estado.personagem.x + TILE / 2) / TILE),
    lin: Math.floor((estado.personagem.y + TILE / 2) / TILE),
  };
}

export function encontrarArroba() {
  for (let lin = 0; lin < estado.mapa.length; lin++) {
    for (let col = 0; col < estado.mapa[lin].length; col++) {
      if (estado.mapa[lin][col] === '@') {
        estado.mapa[lin][col] = '.';
        return { lin, col };
      }
    }
  }
  return null;
}

export function escolherSpawnAdjacente(simbolo) {
  const posicoes = [];
  for (let lin = 0; lin < estado.mapa.length; lin++) {
    for (let col = 0; col < estado.mapa[lin].length; col++) {
      if (estado.mapa[lin][col] === simbolo) posicoes.push({ lin, col });
    }
  }
  if (posicoes.length === 0) return null;

  let melhor = null, melhorScore = -1;
  for (const p of posicoes) {
    const dirs = [
      { dl: -1, dc: 0 }, { dl: 1, dc: 0 },
      { dl: 0, dc: -1 }, { dl: 0, dc: 1 },
    ];
    const candidatos = [];
    for (const d of dirs) {
      const nl = p.lin + d.dl, nc = p.col + d.dc;
      if (nl < 0 || nl >= estado.mapa.length) continue;
      if (nc < 0 || nc >= estado.mapa[nl].length) continue;
      const bloco = estado.mapa[nl][nc];
      if (bloco !== '.' && bloco !== '+' && bloco !== '$') continue;
      let espaco = 0;
      for (let k = 1; k <= 4; k++) {
        const ll = p.lin + d.dl * k, cc = p.col + d.dc * k;
        if (ll < 0 || ll >= estado.mapa.length) break;
        if (cc < 0 || cc >= estado.mapa[ll].length) break;
        const b = estado.mapa[ll][cc];
        if (b !== '.' && b !== '+' && b !== '$') break;
        espaco++;
      }
      candidatos.push({ lin: nl, col: nc, espaco });
    }
    if (candidatos.length === 0) continue;
    candidatos.sort((a, b) => b.espaco - a.espaco);
    const top = candidatos.filter(c => c.espaco === candidatos[0].espaco);
    const escolhido = top[Math.floor(Math.random() * top.length)];
    if (escolhido.espaco > melhorScore) {
      melhorScore = escolhido.espaco;
      melhor = escolhido;
    }
  }
  return melhor;
}

// Aplica mapa ao estado atual
export function aplicarMapa(mapaObj) {
  estado.mapa = mapaObj.linhas.map(l => l.slice());
  estado.metadados = mapaObj.metadados;
  estado.metaLocal = parseInt(mapaObj.metadados['META'] || '0', 10) || 0;
  if (mapaObj.metadados['META_GLOBAL']) {
    const mg = parseInt(mapaObj.metadados['META_GLOBAL'], 10);
    if (!isNaN(mg) && mg > 0) estado.metaGlobal = mg;
  }
  estado.carregado = true;
}

// Remove ':' do mapa atual (se pontosLocais >= metaLocal)
export function atualizarBarreirasLocais() {
  const atual = estado.pontosLocais[estado.nomeMapaArquivo] || 0;
  if (estado.metaLocal <= 0) return 0;
  if (atual < estado.metaLocal) return 0;

  let removeu = 0;
  for (let lin = 0; lin < estado.mapa.length; lin++) {
    for (let col = 0; col < estado.mapa[lin].length; col++) {
      if (estado.mapa[lin][col] === ':') {
        estado.mapa[lin][col] = '.';
        removeu++;
      }
    }
  }
  return removeu;
}

// Remove '§' de TODOS os mapas carregados (se pontosGlobais >= metaGlobal)
export function atualizarBarreirasGlobais() {
  if (estado.pontosGlobais < estado.metaGlobal) return 0;

  let removeu = 0;
  for (const nomeArq in estado.cacheMapas) {
    const pack = estado.cacheMapas[nomeArq];
    for (const bloco of pack.todos) {
      for (let lin = 0; lin < bloco.linhas.length; lin++) {
        for (let col = 0; col < bloco.linhas[lin].length; col++) {
          if (bloco.linhas[lin][col] === '§') {
            bloco.linhas[lin][col] = '.';
            removeu++;
          }
        }
      }
    }
  }
  // Atualiza também o mapa atual (cópia em estado.mapa)
  for (let lin = 0; lin < estado.mapa.length; lin++) {
    for (let col = 0; col < estado.mapa[lin].length; col++) {
      if (estado.mapa[lin][col] === '§') {
        estado.mapa[lin][col] = '.';
        removeu++;
      }
    }
  }
  return removeu;
}

// Remove barreiras '*' adjacentes a uma célula (ao acertar pergunta)
export function destruirBarreiraAdjacente(lin, col) {
  const dirs = [[-1,0],[1,0],[0,-1],[0,1]];
  for (const [dl, dc] of dirs) {
    const nl = lin + dl, nc = col + dc;
    if (nl < 0 || nl >= estado.mapa.length) continue;
    if (nc < 0 || nc >= estado.mapa[nl].length) continue;
    if (estado.mapa[nl][nc] === '*') estado.mapa[nl][nc] = '.';
  }
}
