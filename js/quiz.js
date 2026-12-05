export async function abrirPergunta(letra) {
  const lista = await carregarPerguntasLetra(letra);
  if (!lista || lista.length === 0) {
    console.warn(`Perguntas ${letra}.txt não encontradas`);
    return;
  }

  if (!estado.respondidasPorLetra) estado.respondidasPorLetra = {};
  if (!estado.respondidasPorLetra[letra]) estado.respondidasPorLetra[letra] = new Set();

  // Perguntas ainda não respondidas
  const naoRespondidas = lista
    .map((p, i) => ({ pergunta: p, idx: i }))
    .filter(({ idx }) => !estado.respondidasPorLetra[letra].has(idx));

  if (naoRespondidas.length === 0) {
    // Todas já respondidas: remove letra e barreira *
    estado.respondidas.add(letra);
    for (let lin = 0; lin < estado.mapa.length; lin++) {
      for (let col = 0; col < estado.mapa[lin].length; col++) {
        if (estado.mapa[lin][col] === letra) {
          estado.mapa[lin][col] = '.';
          destruirBarreiraAdjacente(lin, col);
        }
      }
    }
    return;
  }

  // Embaralha
  naoRespondidas.sort(() => Math.random() - 0.5);

  // Responde TODAS em sequência
  for (const { pergunta, idx } of naoRespondidas) {
    const { acertou } = await montarOverlay(pergunta, false);
    if (acertou) {
      estado.respondidasPorLetra[letra].add(idx);
      estado.pontuacao += 1;
    }
  }

  // Se respondeu todas, remove letra + barreira *
  if (estado.respondidasPorLetra[letra].size >= lista.length) {
    estado.respondidas.add(letra);
    for (let lin = 0; lin < estado.mapa.length; lin++) {
      for (let col = 0; col < estado.mapa[lin].length; col++) {
        if (estado.mapa[lin][col] === letra) {
          estado.mapa[lin][col] = '.';
          destruirBarreiraAdjacente(lin, col);
        }
      }
    }
  }
}
