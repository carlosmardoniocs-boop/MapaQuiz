// ============================================================
// transicao.js — portais, saída !, pilha de retorno
// ============================================================

import { estado, TILE, PORTAIS_EXTERNOS, PORTAIS_INTERNOS } from './estado.js';
import { carregarMapaArquivo } from './parser.js';
import {
  aplicarMapa, escolherSpawnAdjacente, larguraMapa
} from './mapa.js';
import { desenhar } from './render.js';

// Fade + troca de mapa
export async function transicionar(fn) {
  if (estado.emTransicao) return;
  estado.emTransicao = true;

  // Trava teclas
  Object.keys(estado.teclas).forEach(k => estado.teclas[k] = false);

  const fade = document.getElementById('fade');
  fade.classList.add('ativo');
  const inicio = performance.now();

  try { await fn(); } catch (e) { console.error(e); }

  // Fade mínimo de 350ms
  const decorrido = performance.now() - inicio;
  const faltam = Math.max(0, 350 - decorrido);
  if (faltam > 0) await new Promise(r => setTimeout(r, faltam));

  await new Promise(r => setTimeout(r, 100));
  fade.classList.remove('ativo');
  estado.emTransicao = false;
  estado.cooldownPortal = performance.now() + 500;
}

// Portal externo A-O (arquivo separado)
export async function entrarPortalExterno(letra) {
  const nomeMapa = `mapa_${letra}`;
  const retorno = {
    mapa: estado.nomeMapaArquivo,   // nome do arquivo (ex: 'mapa_principal')
    x: estado.personagem.x,
    y: estado.personagem.y,
  };

  await transicionar(async () => {
    try {
      const pack = await carregarMapaArquivo(nomeMapa);
      aplicarMapa(pack.principal);
      estado.nomeMapaArquivo = nomeMapa;
      estado.nomeMapa = pack.principal.titulo;

      const spawn = escolherSpawnAdjacente(letra);
      if (spawn) {
        estado.personagem.x = spawn.col * TILE;
        estado.personagem.y = spawn.lin * TILE;
      } else {
        // fallback: primeiro chão livre
        estado.personagem.x = TILE;
        estado.personagem.y = TILE;
      }
      estado.pilhaRetorno.push(retorno);
      estado.tileAnterior = {
        lin: Math.floor(estado.personagem.y / TILE),
        col: Math.floor(estado.personagem.x / TILE),
      };
    } catch (e) {
      console.warn(`Portal ${letra}: mapa ${nomeMapa}.txt não encontrado`);
    }
  });
}

// Portal interno P-Z (bloco do mesmo arquivo)
export async function entrarPortalInterno(letra) {
  const pack = estado.cacheMapas[estado.nomeMapaArquivo];
  if (!pack) return;
  const bloco = pack.porId[letra];
  if (!bloco) {
    console.warn(`Portal interno ${letra}: bloco com ID '${letra}' não encontrado`);
    return;
  }

  const retorno = {
    mapa: estado.nomeMapaArquivo,
    x: estado.personagem.x,
    y: estado.personagem.y,
    idBloco: estado.metadados['ID'] || null,
  };

  await transicionar(async () => {
    // Salva o bloco atual no cache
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

// Sair pelo mesmo portal (volta ao ponto exato)
export async function sairPortal() {
  if (estado.pilhaRetorno.length === 0) return;
  const retorno = estado.pilhaRetorno.pop();

  await transicionar(async () => {
    const pack = await carregarMapaArquivo(retorno.mapa);
    const bloco = retorno.idBloco ? (pack.porId[retorno.idBloco] || pack.principal) : pack.principal;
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
