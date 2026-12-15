import {
  estado, TILE,
  HITBOX, HITBOX_OFFSET, HITBOX_ENT, HITBOX_ENT_OFFSET,
  SIMB, NPCS, MINIONS,
  HP_INIMIGO, RAIO_ATENCAO, PONTOS_MINION,
  HP_CHEFE_PADRAO, PONTOS_CHEFE_PADRAO, META_REGIONAL_PADRAO
} from './estado.js';

export function larguraMapa() {
  let max = 0;
  for (const linha of estado.mapa) if (linha.length > max) max = linha.length;
  return max;
}

export function temSer(lin, col) {
  if (lin < 0 || lin >= estado.mapa.length) return false;
  if (col < 0 || col >= estado.mapa[lin].length) return false;
  const b = estado.mapa[lin][col];
  return NPCS.includes(b) || MINIONS.includes(b) || b === SIMB.CHEFE;
}

// Hitbox do jogador — menor que o tile, centrada
export function colideComParede(px, py) {
  const x0 = px + HITBOX_OFFSET;
  const y0 = py + HITBOX_OFFSET;
  const cantos = [
    [x0, y0], [x0 + HITBOX - 1, y0],
    [x0, y0 + HITBOX - 1], [x0 + HITBOX - 1, y0 + HITBOX - 1],
  ];
  for (const [cx, cy] of cantos) {
    const col = Math.floor(cx / TILE);
    const lin = Math.floor(cy / TILE);
    if (lin < 0 || lin >= estado.mapa.length) return true;
    if (col < 0 || col >= estado.mapa[lin].length) return true;
    const b = estado.mapa[lin][col];
    if (b === '#' || b === '*' || b === '§' || b === ':' || b === '%') return true;
    if (b === ' ' || b === '\t') return true;
    if (NPCS.includes(b) || MINIONS.includes(b) || b === SIMB.CHEFE) return true;
  }
  return false;
}

function ehChaoEntidade(b) { return b === '.' || b === SIMB.PATRULHA; }

function colideInimigoExcluindo(ini, px, py) {
  const x0 = px + HITBOX_ENT_OFFSET;
  const y0 = py + HITBOX_ENT_OFFSET;
  const cantos = [
    [x0, y0], [x0 + HITBOX_ENT - 1, y0],
    [x0, y0 + HITBOX_ENT - 1], [x0 + HITBOX_ENT - 1, y0 + HITBOX_ENT - 1],
  ];
  for (const [cx, cy] of cantos) {
    const col = Math.floor(cx / TILE);
    const lin = Math.floor(cy / TILE);
    if (lin === ini.lin && col === ini.col) continue;
    if (lin < 0 || lin >= estado.mapa.length) return true;
    if (col < 0 || col >= estado.mapa[lin].length) return true;
    const b = estado.mapa[lin][col];
    if (!ehChaoEntidade(b)) return true;
  }
  return false;
}

function sobrepoePlayerDemais(x, y) {
  const p = estado.personagem;
  const cx = x + TILE / 2, cy = y + TILE / 2;
  const px = p.x + TILE / 2, py = p.y + TILE / 2;
  return Math.hypot(cx - px, cy - py) < TILE * 0.55;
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
      if (estado.mapa[lin][col] === '@') { estado.mapa[lin][col] = '.'; return { lin, col }; }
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
    const dirs = [{ dl: -1, dc: 0 }, { dl: 1, dc: 0 }, { dl: 0, dc: -1 }, { dl: 0, dc: 1 }];
    const candidatos = [];
    for (const d of dirs) {
      const nl = p.lin + d.dl, nc = p.col + d.dc;
      if (nl < 0 || nl >= estado.mapa.length) continue;
      if (nc < 0 || nc >= estado.mapa[nl].length) continue;
      const bloco = estado.mapa[nl][nc];
      if (bloco !== '.' && bloco !== '+' && bloco !== '$' && bloco !== '÷') continue;
      let espaco = 0;
      for (let k = 1; k <= 4; k++) {
        const ll = p.lin + d.dl * k, cc = p.col + d.dc * k;
        if (ll < 0 || ll >= estado.mapa.length) break;
        if (cc < 0 || cc >= estado.mapa[ll].length) break;
        const b = estado.mapa[ll][cc];
        if (b !== '.' && b !== '+' && b !== '$' && b !== '÷') break;
        espaco++;
      }
      candidatos.push({ lin: nl, col: nc, espaco });
    }
    if (candidatos.length === 0) continue;
    candidatos.sort((a, b) => b.espaco - a.espaco);
    const top = candidatos.filter(c => c.espaco === candidatos[0].espaco);
    const escolhido = top[Math.floor(Math.random() * top.length)];
    if (escolhido.espaco > melhorScore) { melhorScore = escolhido.espaco; melhor = escolhido; }
  }
  return melhor;
}

export function calcularCaminho(iniLin, iniCol, targetLin, targetCol, evitarJogador = true) {
  if (iniLin === targetLin && iniCol === targetCol) return [];
  const player = tileAtual();
  const visited = new Set([`${iniLin},${iniCol}`]);
  const pai = new Map();
  const queue = [{ lin: iniLin, col: iniCol }];
  const dirs = [[-1,0],[1,0],[0,-1],[0,1]];
  while (queue.length > 0) {
    const { lin, col } = queue.shift();
    for (const [dl, dc] of dirs) {
      const nl = lin + dl, nc = col + dc;
      if (nl < 0 || nl >= estado.mapa.length) continue;
      if (nc < 0 || nc >= estado.mapa[nl].length) continue;
      const key = `${nl},${nc}`;
      if (visited.has(key)) continue;
      if (nl === targetLin && nc === targetCol) {
        pai.set(key, `${lin},${col}`);
        const caminho = [{ lin: nl, col: nc }];
        let atual = `${lin},${col}`;
        while (atual !== `${iniLin},${iniCol}`) {
          const [l, c] = atual.split(',').map(Number);
          caminho.unshift({ lin: l, col: c });
          atual = pai.get(atual); if (!atual) break;
        }
        return caminho;
      }
      const cel = estado.mapa[nl][nc];
      if (!ehChaoEntidade(cel)) continue;
      if (evitarJogador && nl === player.lin && nc === player.col) continue;
      visited.add(key);
      pai.set(key, `${lin},${col}`);
      queue.push({ lin: nl, col: nc });
    }
  }
  return null;
}

export function acharPatrulhaMaisProxima(iniLin, iniCol, disponiveis) {
  const lista = disponiveis || estado.pontosPatrulha;
  if (lista.length === 0) return null;
  let melhor = null, melhorDist = Infinity;
  for (const pt of lista) {
    if (pt.taken) continue;
    const d = Math.abs(pt.lin - iniLin) + Math.abs(pt.col - iniCol);
    if (d < melhorDist) { melhorDist = d; melhor = pt; }
  }
  return melhor;
}

function derivarPontosPatrulha() {
  estado.pontosPatrulha = [];
  for (let lin = 0; lin < estado.mapa.length; lin++) {
    for (let col = 0; col < estado.mapa[lin].length; col++) {
      if (estado.mapa[lin][col] === SIMB.PATRULHA) {
        estado.pontosPatrulha.push({ lin, col, taken: false });
      }
    }
  }
}

function temApostrofoAdjacente(lin, col) {
  const dirs = [[-1,0],[1,0],[0,-1],[0,1]];
  for (const [dl, dc] of dirs) {
    const nl = lin + dl, nc = col + dc;
    if (nl < 0 || nl >= estado.mapa.length) continue;
    if (nc < 0 || nc >= estado.mapa[nl].length) continue;
    if (estado.mapa[nl][nc] === SIMB.FIXO) return true;
  }
  return false;
}

export function aplicarMapa(mapaObj) {
  if (estado.blocoAtual) estado.blocoAtual.linhas = estado.mapa.map(l => l.slice());
  estado.mapa = mapaObj.linhas.map(l => l.slice());
  estado.blocoAtual = mapaObj;
  estado.metadados = mapaObj.metadados;
  estado.metadadosListas = mapaObj.metadadosListas || {};
  estado.metaLocal = parseInt(mapaObj.metadados['META'] || '0', 10) || 0;

  // META_REGIONAL: se não declarado, usa 0 (não remove '%')
  const metaRegTxt = mapaObj.metadados['META_REGIONAL'];
  const metaReg = metaRegTxt !== undefined
    ? (parseInt(metaRegTxt, 10) || 0)
    : META_REGIONAL_PADRAO;
  estado.metasRegionais[estado.nomeMapaArquivo] = metaReg;

  if (mapaObj.metadados['META_GLOBAL']) {
    const mg = parseInt(mapaObj.metadados['META_GLOBAL'], 10);
    if (!isNaN(mg) && mg > 0) estado.metaGlobal = mg;
  }
  estado.carregado = true;

  estado.inimigos = [];
  estado.perseguindo = null;
  derivarPontosPatrulha();

  const hpChefe = parseInt(mapaObj.metadados['HP'] || String(HP_CHEFE_PADRAO), 10) || HP_CHEFE_PADRAO;
  const ptsChefe = parseInt(mapaObj.metadados['PONTOS'] || String(PONTOS_CHEFE_PADRAO), 10) || PONTOS_CHEFE_PADRAO;

  const contadoresSer = {};

  for (let lin = 0; lin < estado.mapa.length; lin++) {
    for (let col = 0; col < estado.mapa[lin].length; col++) {
      const s = estado.mapa[lin][col];
      let tipo = null, hpMax = 0, raio = 0, pontos = 0;
      if (MINIONS.includes(s)) { tipo = 'minion'; hpMax = HP_INIMIGO[s] || 3; raio = RAIO_ATENCAO[s] || 3; pontos = PONTOS_MINION[s] || 1; }
      else if (s === SIMB.CHEFE) { tipo = 'chefe'; hpMax = hpChefe; raio = 999; pontos = ptsChefe; }
      else if (NPCS.includes(s)) { tipo = 'npc'; }
      else continue;

      const chave = `${tipo}_${lin}_${col}`;
      if (estado.inimigosDerrotados.has(chave)) { estado.mapa[lin][col] = '.'; continue; }

      const lista = estado.metadadosListas[s] || [];
      const idx = contadoresSer[s] || 0;
      const falaPropria = lista[idx] || '';
      contadoresSer[s] = idx + 1;

      let nome = null;
      if (falaPropria) {
        const mNome = falaPropria.split('\n')[0].match(/^([^\-–—:]{1,40}?)\s*[-–—]\s*(.+)$/);
        if (mNome) nome = mNome[1].trim();
      }
      if (!nome) {
        if (tipo === 'chefe') nome = 'Chefe';
        else if (tipo === 'minion') nome = `Minion ${s}`;
        else nome = `NPC ${s}`;
      }

      const fixo = tipo !== 'chefe' && temApostrofoAdjacente(lin, col);

      estado.inimigos.push({
        tipo, simbolo: s, nome,
        x: col * TILE, y: lin * TILE, lin, col,
        origemLin: lin, origemCol: col, origemX: col * TILE, origemY: lin * TILE,
        hp: hpMax, hpMax, raio, pontos,
        estado: 'parado',
        fixo,
        falaPropria,
        falaDisparada: false,
        cooldownDesafio: 0, stuckFrames: 0,
        patrulhaDestino: null, caminho: null, waypointIdx: 0, fasePatrulha: 'ida',
        missao: null, chaoOriginal: '.',
      });
    }
  }

  const ordenados = [
    ...estado.inimigos.filter(i => i.tipo === 'npc' && !i.fixo),
    ...estado.inimigos.filter(i => i.tipo === 'minion' && !i.fixo),
  ];
  for (const ini of ordenados) {
    const destino = acharPatrulhaMaisProxima(ini.origemLin, ini.origemCol, estado.pontosPatrulha);
    if (!destino) continue;
    destino.taken = true;
    ini.patrulhaDestino = { lin: destino.lin, col: destino.col };
    const caminho = calcularCaminho(ini.origemLin, ini.origemCol, destino.lin, destino.col);
    if (caminho && caminho.length > 0) {
      ini.caminho = caminho; ini.waypointIdx = 0; ini.fasePatrulha = 'ida'; ini.estado = 'patrulhando_ida';
    }
  }
}

export function aplicarMapaRetomada(mapaObj) {
  estado.mapa = mapaObj.linhas.map(l => l.slice());
  estado.blocoAtual = mapaObj;
  estado.metadados = mapaObj.metadados;
  estado.metadadosListas = mapaObj.metadadosListas || {};
  estado.metaLocal = parseInt(mapaObj.metadados['META'] || '0', 10) || 0;
  const metaRegTxt = mapaObj.metadados['META_REGIONAL'];
  const metaReg = metaRegTxt !== undefined
    ? (parseInt(metaRegTxt, 10) || 0)
    : META_REGIONAL_PADRAO;
  estado.metasRegionais[estado.nomeMapaArquivo] = metaReg;
  estado.carregado = true;
  estado.inimigos = [];
  estado.perseguindo = null;
  derivarPontosPatrulha();
}

export function moverInimigoPixel(ini, dx, dy) {
  if (dx !== 0) {
    const nx = ini.x + dx;
    if (!colideInimigoExcluindo(ini, nx, ini.y) && !sobrepoePlayerDemais(nx, ini.y)) ini.x = nx;
  }
  if (dy !== 0) {
    const ny = ini.y + dy;
    if (!colideInimigoExcluindo(ini, ini.x, ny) && !sobrepoePlayerDemais(ini.x, ny)) ini.y = ny;
  }
  sincronizarGrid(ini);
}

function sincronizarGrid(ini) {
  const novaLin = Math.floor((ini.y + TILE / 2) / TILE);
  const novaCol = Math.floor((ini.x + TILE / 2) / TILE);
  if (novaLin === ini.lin && novaCol === ini.col) return;
  if (estado.mapa[ini.lin]?.[ini.col] === ini.simbolo) estado.mapa[ini.lin][ini.col] = ini.chaoOriginal || '.';
  const alvo = estado.mapa[novaLin]?.[novaCol];
  if (alvo !== undefined) {
    ini.chaoOriginal = alvo;
    if (ehChaoEntidade(alvo)) estado.mapa[novaLin][novaCol] = ini.simbolo;
  }
  ini.lin = novaLin; ini.col = novaCol;
}

export function resetarInimigoOrigem(inimigo) {
  inimigo.estado = 'retornando';
  inimigo.stuckFrames = 0;
  inimigo.caminho = null;
  inimigo.waypointIdx = 0;
  if (estado.perseguindo === inimigo) estado.perseguindo = null;
}

export function chegouNaOrigem(inimigo) {
  if (estado.mapa[inimigo.lin]?.[inimigo.col] === inimigo.simbolo) estado.mapa[inimigo.lin][inimigo.col] = inimigo.chaoOriginal || '.';
  inimigo.x = inimigo.origemX; inimigo.y = inimigo.origemY;
  inimigo.lin = inimigo.origemLin; inimigo.col = inimigo.origemCol;
  if (ehChaoEntidade(estado.mapa[inimigo.origemLin][inimigo.origemCol])) {
    inimigo.chaoOriginal = estado.mapa[inimigo.origemLin][inimigo.origemCol];
    estado.mapa[inimigo.origemLin][inimigo.origemCol] = inimigo.simbolo;
  }
  inimigo.falaDisparada = false; inimigo.stuckFrames = 0;
  inimigo.caminho = null; inimigo.waypointIdx = 0;
  if (inimigo.patrulhaDestino && inimigo.tipo !== 'chefe' && !inimigo.fixo) {
    const caminho = calcularCaminho(inimigo.origemLin, inimigo.origemCol, inimigo.patrulhaDestino.lin, inimigo.patrulhaDestino.col);
    if (caminho && caminho.length > 0) {
      inimigo.caminho = caminho; inimigo.waypointIdx = 0; inimigo.fasePatrulha = 'ida'; inimigo.estado = 'patrulhando_ida';
      return;
    }
  }
  inimigo.estado = 'parado';
}

export function removerInimigo(inimigo) {
  if (estado.mapa[inimigo.lin]?.[inimigo.col] === inimigo.simbolo) estado.mapa[inimigo.lin][inimigo.col] = inimigo.chaoOriginal || '.';
  const chave = `${inimigo.tipo}_${inimigo.origemLin}_${inimigo.origemCol}`;
  estado.inimigosDerrotados.add(chave);
  const idx = estado.inimigos.indexOf(inimigo);
  if (idx >= 0) estado.inimigos.splice(idx, 1);
  if (estado.perseguindo === inimigo) estado.perseguindo = null;
}

export function moverJogadorForaRaio(inimigo) {
  const player = tileAtual();
  const dist = Math.abs(player.lin - inimigo.origemLin) + Math.abs(player.col - inimigo.origemCol);
  if (dist > inimigo.raio) return;
  const dl = player.lin - inimigo.origemLin;
  const dc = player.col - inimigo.origemCol;
  const sinal = dl !== 0 ? Math.sign(dl) : 1;
  const sinalC = dc !== 0 ? Math.sign(dc) : 1;
  for (let passo = 1; passo <= inimigo.raio + 2; passo++) {
    const tentativas = [
      { nl: player.lin + sinal * passo, nc: player.col },
      { nl: player.lin, nc: player.col + sinalC * passo },
      { nl: player.lin + sinal * passo, nc: player.col + sinalC * passo },
    ];
    for (const t of tentativas) {
      if (t.nl < 0 || t.nl >= estado.mapa.length) continue;
      if (t.nc < 0 || t.nc >= estado.mapa[t.nl].length) continue;
      const cel = estado.mapa[t.nl][t.nc];
      if (cel !== '.' && cel !== '+' && cel !== '$' && cel !== '÷' && cel !== SIMB.PATRULHA) continue;
      if (Math.abs(t.nl - inimigo.origemLin) + Math.abs(t.nc - inimigo.origemCol) > inimigo.raio) {
        estado.personagem.x = t.nc * TILE; estado.personagem.y = t.nl * TILE;
        estado.tileAnterior = { lin: t.nl, col: t.nc };
        return;
      }
    }
  }
}

export function atualizarBarreirasLocais() {
  const atual = estado.pontosLocais[estado.nomeMapaArquivo] || 0;
  if (estado.metaLocal <= 0) return 0;
  if (atual < estado.metaLocal) return 0;
  let removeu = 0;
  for (let lin = 0; lin < estado.mapa.length; lin++) {
    for (let col = 0; col < estado.mapa[lin].length; col++) {
      if (estado.mapa[lin][col] === ':') { estado.mapa[lin][col] = '.'; removeu++; }
    }
  }
  return removeu;
}

// ---------------------------------------------
// % só é removido se META_REGIONAL > 0 e pontos >= meta
// ---------------------------------------------
export function atualizarBarreirasRegionais() {
  const meta = estado.metasRegionais[estado.nomeMapaArquivo];
  if (!meta || meta <= 0) return 0;
  const atual = estado.pontosRegionais[estado.nomeMapaArquivo] || 0;
  if (atual < meta) return 0;

  let removeu = 0;
  for (let lin = 0; lin < estado.mapa.length; lin++) {
    for (let col = 0; col < estado.mapa[lin].length; col++) {
      if (estado.mapa[lin][col] === '%') { estado.mapa[lin][col] = '.'; removeu++; }
    }
  }
  const pack = estado.cacheMapas[estado.nomeMapaArquivo];
  if (pack) {
    for (const bloco of pack.todos) {
      if (bloco === estado.blocoAtual) continue;
      for (let lin = 0; lin < bloco.linhas.length; lin++) {
        for (let col = 0; col < bloco.linhas[lin].length; col++) {
          if (bloco.linhas[lin][col] === '%') { bloco.linhas[lin][col] = '.'; removeu++; }
        }
      }
    }
  }
  return removeu;
}

export function atualizarBarreirasGlobais() {
  if (estado.pontosGlobais < estado.metaGlobal) return 0;
  let removeu = 0;
  for (const nomeArq in estado.cacheMapas) {
    const pack = estado.cacheMapas[nomeArq];
    for (const bloco of pack.todos) {
      for (let lin = 0; lin < bloco.linhas.length; lin++) {
        for (let col = 0; col < bloco.linhas[lin].length; col++) {
          if (bloco.linhas[lin][col] === '§') { bloco.linhas[lin][col] = '.'; removeu++; }
        }
      }
    }
  }
  for (let lin = 0; lin < estado.mapa.length; lin++) {
    for (let col = 0; col < estado.mapa[lin].length; col++) {
      if (estado.mapa[lin][col] === '§') { estado.mapa[lin][col] = '.'; removeu++; }
    }
  }
  return removeu;
}

export function destruirBarreiraAdjacente(lin, col) {
  const dirs = [[-1,0],[1,0],[0,-1],[0,1]];
  for (const [dl, dc] of dirs) {
    const nl = lin + dl, nc = col + dc;
    if (nl < 0 || nl >= estado.mapa.length) continue;
    if (nc < 0 || nc >= estado.mapa[nl].length) continue;
    if (estado.mapa[nl][nc] === '*') estado.mapa[nl][nc] = '.';
  }
}