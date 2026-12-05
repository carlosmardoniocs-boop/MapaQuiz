// ============================================================
// transicao.js — portais, saída !, pilha de retorno (corrigido)
// ============================================================

import { estado, TILE, PORTAIS_EXTERNOS, PORTAIS_INTERNOS } from './estado.js';
import { carregarMapaArquivo } from './parser.js';
import { aplicarMapa, escolherSpawnAdjacente } from './mapa.js';

// Fade + troca de mapa. Se fn() lançar erro, restaura o estado anterior.
export async function transicionar(fn) {
  if (estado.emTransicao) return;
  estado.emTransicao = true;

  Object.keys(estado.teclas).forEach(k => estado.teclas[k] = false);

  const fade = document.getElementById('fade');
  fade.classList.add('ativo');
  const inicio = performance.now();

  // Snapshot do estado antes de tentar
  const snapshot = {
    mapa: estado.mapa.map(l => l.slice()),
    metadados: { ...estado.metadados },
    metaP: estado.metaP,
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
    // Restaura estado anterior
    estado.mapa = snapshot.mapa;
    estado.metadados = snapshot.metadados;
    estado.metaP = snapshot.metaP;
    estado.nomeMapaArquivo = snapshot.nomeMapaArquivo;
    estado.nomeMapa = snapshot.nomeMapa;
    estado.personagem.x = snapshot.x;
    estado.personagem.y = snapshot.y;
  }

  // Fade mínimo de 350ms
  const decorrido = performance.now() - inicio;
  const faltam = Math.max(0, 350 - decorrido);
  if (faltam > 0) await new Promise(r => setTimeout(r, faltam));

  await new Promise(r => setTimeout(r, 100));
  fade.classList.remove('ativo');
  estado.emTransicao = false;
  estado.cooldownPortal = performance.now() + 500;

  return sucesso;
}

// Portal externo A-O (arquivo separado)
export async function entrarPortalExterno(letra) {
  const nomeMapa = `mapa_${letra}`;
  const retorno = {
    mapa: estado.nomeMapaArquivo,
    x: estado.personagem.x,
    y: estado.personagem.y,
  };

  await transicionar(async () => {
    // Tenta carregar. Se não existir, lança erro → transicionar restaura.
    const pack = await carregarMapaArquivo(nomeMapa);

    aplicarMapa(pack.principal);
    estado.nomeMapaArquivo = nomeMapa;
    estado.nomeMapa = pack.principal.titulo;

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
}

// Portal interno P-Z (bloco do mesmo arquivo)
export async function entrarPortalInterno(letra) {
  const pack = estado.cacheMapas[estado.nomeMapaArquivo];
  if (!pack) {
    console.warn(`Portal interno ${letra}: cache do arquivo '${estado.nomeMapaArquivo}' não encontrado`);
    return;
  }
  const bloco = pack.porId[letra];
  if (!bloco) {
    console.warn(`Portal interno ${letra}: bloco com ID '${letra}' não encontrado em ${estado.nomeMapaArquivo}`);
    return;
  }

  const retorno = {
    mapa: estado.nomeMapaArquivo,
    x: estado.personagem.x,
    y: estado.personagem.y,
    idBloco: estado.metadados['ID'] || null,
  };

  await transicionar(async () => {
    // Guarda o bloco atual no cache por ID (se tiver)
    if (retorno.idBloco) {
      pack.porId[retorno.idBloco] = pack.principal;
    }
    aplicarMapa(bloco);
    estado.nomeMapa = bloco.titulo;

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
}

// Sair pelo mesmo portal
export async function sairPortal() {
  if (estado.pilhaRetorno.length === 0) {
    console.warn('sairPortal: pilha vazia — nada a fazer');
    return;
  }
  const retorno = estado.pilhaRetorno.pop();

  await transicionar(async () => {
    const pack = await carregarMapaArquivo(retorno.mapa);
    const bloco = retorno.idBloco
      ? (pack.porId[retorno.idBloco] || pack.principal)
      : pack.principal;
    aplicarMapa(bloco);
    estado.nomeMapaArquivo = retorno.mapa;
    estado.nomeMapa = bloco.titulo;
    estado.personagem.x = retorno.x;
    estado.personagem.y = retorno.y;
    estado.tileAnterior = {
      lin: Math.floor(estado.personagem.y / TILE),
      col: Math.floor(estado.personagem.x / TILE),
    };
  });
}

// Tela de finalização
export function finalizarJogo() {
  const overlay = document.getElementById('quiz');
  overlay.innerHTML = '';
  const card = document.createElement('div');
  card.className = 'quiz-card';
  card.innerHTML = `
    <div class="quiz-titulo" style="font-size:22px;">🏆 Você venceu!</div>
    <div class="quiz-texto">
      Pontos: ${estado.pontuacao.toFixed(1)}<br>
      Fragmentos coletados: ${estado.pontosColetados}/${estado.metaP}<br>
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
