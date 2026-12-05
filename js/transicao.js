// ============================================================
// transicao.js — portais com cooldown por portal
// ============================================================

import { estado, TILE, PORTAIS_EXTERNOS, PORTAIS_INTERNOS } from './estado.js';
import { carregarMapaArquivo } from './parser.js';
import {
  aplicarMapa, escolherSpawnAdjacente, atualizarBarreirasGlobais
} from './mapa.js';

export async function transicionar(fn) {
  if (estado.emTransicao) return false;
  estado.emTransicao = true;
  Object.keys(estado.teclas).forEach(k => estado.teclas[k] = false);

  const fade = document.getElementById('fade');
  fade.classList.add('ativo');
  const inicio = performance.now();

  const snapshot = {
    mapa: estado.mapa.map(l => l.slice()),
    metadados: { ...estado.metadados },
    metaLocal: estado.metaLocal,
    nomeMapaArquivo: estado.nomeMapaArquivo,
    nomeMapa: estado.nomeMapa,
    x: estado.personagem.x,
    y: estado.personagem.y,
  };

  let sucesso = false;
  try {
    await fn();
    sucesso = true;
  } catch (e) {
    console.error(e);
    estado.mapa = snapshot.mapa;
    estado.metadados = snapshot.metadados;
    estado.metaLocal = snapshot.metaLocal;
    estado.nomeMapaArquivo = snapshot.nomeMapaArquivo;
    estado.nomeMapa = snapshot.nomeMapa;
    estado.personagem.x = snapshot.x;
    estado.personagem.y = snapshot.y;
  }

  const decorrido = performance.now() - inicio;
  const faltam = Math.max(0, 350 - decorrido);
  if (faltam > 0) await new Promise(r => setTimeout(r, faltam));
  await new Promise(r => setTimeout(r, 100));
  fade.classList.remove('ativo');
  estado.emTransicao = false;
  return sucesso;
}

export async function entrarPortalExterno(letra) {
  const nomeMapa = `mapa_${letra}`;
  const retorno = {
    mapa: estado.nomeMapaArquivo,
    x: estado.personagem.x,
    y: estado.personagem.y,
  };

  const ok = await transicionar(async () => {
    const pack = await carregarMapaArquivo(nomeMapa);
    aplicarMapa(pack.principal);
    estado.nomeMapaArquivo = nomeMapa;
    estado.nomeMapa = pack.principal.titulo;

    atualizarBarreirasGlobais();

    const spawn = escolherSpawnAdjacente(letra);
    if (spawn) {
      estado.personagem.x = spawn.col * TILE;
      estado.personagem.y = spawn.lin * TILE;
    } else {
      estado.personagem.x = TILE;
      estado.personagem.y = TILE;
    }

    estado.pilhaRetorno.push(retorno);
    estado.tileAnterior = {
      lin: Math.floor(estado.personagem.y / TILE),
      col: Math.floor(estado.personagem.x / TILE),
    };
  });

  if (ok) {
    // Cooldown do portal 'A' (o que foi pisado no mapa de origem)
    estado.cooldownPorPortal[letra] = performance.now() + 1500;
  }
}

export async function entrarPortalInterno(letra) {
  const pack = estado.cacheMapas[estado.nomeMapaArquivo];
  if (!pack) { console.warn(`Portal ${letra}: cache ausente`); return; }
  const bloco = pack.porId[letra];
  if (!bloco) { console.warn(`Portal ${letra}: bloco sem ID '${letra}'`); return; }

  const retorno = {
    mapa: estado.nomeMapaArquivo,
    x: estado.personagem.x,
    y: estado.personagem.y,
    idBloco: estado.metadados['ID'] || null,
  };

  const ok = await transicionar(async () => {
    if (retorno.idBloco) pack.porId[retorno.idBloco] = pack.principal;
    aplicarMapa(bloco);
    estado.nomeMapa = bloco.titulo;
    atualizarBarreirasGlobais();

    const spawn = escolherSpawnAdjacente(letra);
    if (spawn) {
      estado.personagem.x = spawn.col * TILE;
      estado.personagem.y = spawn.lin * TILE;
    }
    estado.pilhaRetorno.push(retorno);
    estado.tileAnterior = {
      lin: Math.floor(estado.personagem.y / TILE),
      col: Math.floor(estado.personagem.x / TILE),
    };
  });

  if (ok) estado.cooldownPorPortal[letra] = performance.now() + 1500;
}

export async function sairPortal() {
  if (estado.pilhaRetorno.length === 0) return;
  const retorno = estado.pilhaRetorno.pop();

  const ok = await transicionar(async () => {
    const pack = await carregarMapaArquivo(retorno.mapa);
    const bloco = retorno.idBloco
      ? (pack.porId[retorno.idBloco] || pack.principal)
      : pack.principal;
    aplicarMapa(bloco);
    estado.nomeMapaArquivo = retorno.mapa;
    estado.nomeMapa = bloco.titulo;

    // Se o ponto de retorno é em cima de um portal, move 1 tile para o lado
    let rx = retorno.x, ry = retorno.y;
    const col = Math.floor(rx / TILE);
    const lin = Math.floor(ry / TILE);
    const simb = estado.mapa[lin]?.[col];
    if (simb && (PORTAIS_EXTERNOS.includes(simb) || PORTAIS_INTERNOS.includes(simb))) {
      const dirs = [[-1,0],[1,0],[0,-1],[0,1]];
      for (const [dl, dc] of dirs) {
        const nl = lin + dl, nc = col + dc;
        if (nl < 0 || nl >= estado.mapa.length) continue;
        if (nc < 0 || nc >= estado.mapa[nl].length) continue;
        if (estado.mapa[nl][nc] === '.') {
          rx = nc * TILE; ry = nl * TILE;
          break;
        }
      }
    }
    estado.personagem.x = rx;
    estado.personagem.y = ry;
    estado.tileAnterior = {
      lin: Math.floor(ry / TILE),
      col: Math.floor(rx / TILE),
    };
  });

  if (ok) {
    // Cooldown do portal de retorno — impede re-disparo imediato
    for (const letra of PORTAIS_EXTERNOS) {
      estado.cooldownPorPortal[letra] = performance.now() + 1500;
    }
    for (const letra of PORTAIS_INTERNOS) {
      estado.cooldownPorPortal[letra] = performance.now() + 1500;
    }
  }
}

export function finalizarJogo() {
  const overlay = document.getElementById('quiz');
  overlay.innerHTML = '';
  const card = document.createElement('div');
  card.className = 'quiz-card';
  card.innerHTML = `
    <div class="quiz-titulo" style="font-size:22px;">🏆 Você venceu!</div>
    <div class="quiz-texto">
      Pontos: ${estado.pontuacao.toFixed(1)}<br>
      Fragmentos locais (${estado.nomeMapa}): ${estado.pontosLocais[estado.nomeMapaArquivo] || 0}/${estado.metaLocal}<br>
      Fragmentos globais: ${estado.pontosGlobais}/${estado.metaGlobal}<br>
      Perguntas respondidas: ${estado.respondidas.size}
    </div>
  `;
  const btn = document.createElement('button');
  btn.className = 'quiz-btn';
  btn.textContent = 'Jogar de novo';
  btn.style.textAlign = 'center';
  btn.addEventListener('click', () => location.reload());
  card.appendChild(btn);
  overlay.appendChild(card);
  overlay.style.display = 'flex';
}
