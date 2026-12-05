// ============================================================
// mapa.js — colisão, spawn, tileAtual, utilidades do mapa
// ============================================================

import { estado, TILE, SIMB } from './estado.js';

// Largura REAL do mapa carregado
export function larguraMapa() {
  let max = 0;
  for (const linha of estado.mapa) if (linha.length > max) max = linha.length;
  return max;
}

// Colisão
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
    if (b === '#' || b === '*' || b === '§') return true;
  }
  return false;
}

// Tile do centro do personagem
export function tileAtual() {
  return {
    col: Math.floor((estado.personagem.x + TILE / 2) / TILE),
    lin: Math.floor((estado.personagem.y + TILE / 2) / TILE),
  };
}

// Encontra o @ (spawn inicial) e o substitui por chão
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

// Spawn adjacente a um símbolo, preferindo direção com mais espaço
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
      if (bloco !== '.' && bloco !== '$') continue;
      let espaco = 0;
      for (let k = 1; k <= 4; k++) {
        const ll = p.lin + d.dl * k, cc = p.col + d.dc * k;
        if (ll < 0 || ll >= estado.mapa.length) break;
        if (cc < 0 || cc >= estado.mapa[ll].length) break;
        const b = estado.mapa[ll][cc];
        if (b !== '.' && b !== '$') break;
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

// Aplica um mapa carregado ao estado atual
export function aplicarMapa(mapaObj) {
  estado.mapa = mapaObj.linhas.map(l => l.slice());
  estado.metadados = mapaObj.metadados;
  estado.metaP = parseInt(mapaObj.metadados['META_P'] || '5', 10) || 5;
  estado.carregado = true;
}

// Remove todas as barreiras § do mapa (chamado ao atingir META_P)
export function removerBarreirasFinais() {
  for (let lin = 0; lin < estado.mapa.length; lin++) {
    for (let col = 0; col < estado.mapa[lin].length; col++) {
      if (estado.mapa[lin][col] === '§') estado.mapa[lin][col] = '.';
    }
  }
}

// Remove barreiras '*' adjacentes a uma célula (chamado ao acertar pergunta)
export function destruirBarreiraAdjacente(lin, col) {
  const dirs = [[-1,0],[1,0],[0,-1],[0,1]];
  for (const [dl, dc] of dirs) {
    const nl = lin + dl, nc = col + dc;
    if (nl < 0 || nl >= estado.mapa.length) continue;
    if (nc < 0 || nc >= estado.mapa[nl].length) continue;
    if (estado.mapa[nl][nc] === '*') estado.mapa[nl][nc] = '.';
  }
}
