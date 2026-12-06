/* Campo de treino: experiência e golpes dos animais de batalha. Treinar não custa folhas; leva tempo,
   e as vitórias na Arena adiantam o andamento. Ver testes/treino.js. */
(function (raiz) {
  'use strict';

  const node = typeof module !== 'undefined' && module.exports;
  const F = node ? require('./fazenda-regras.js') : raiz.Fazenda;
  const D = node ? require('./duelo-regras.js') : raiz.Duelo;

  const MIN = 60000;
  /* Animais que podem treinar ao mesmo tempo. */
  const VAGAS = 3;
  /* Treinos de nível: duração e experiência recebida ao final. */
  const SESSOES = {
    leve: { nome: 'Aquecimento', icone: '🏃', tempo: 15 * MIN, xp: 40 },
    forca: { nome: 'Treino de força', icone: '🏋️', tempo: 60 * MIN, xp: 120 },
    intenso: { nome: 'Treino intensivo', icone: '🥇', tempo: 240 * MIN, xp: 360 }
  };
  /* Experiência para passar do nível n ao seguinte. */
  const xpNecessario = (n) => 60 + 40 * (n - 1);

  const proprio = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const bichoDe = (estado, id) => (proprio(F.PERSONAGENS, id) && F.temBicho(estado, id) ? estado.fazenda.bichos[id] : null);
  const xpDe = (bicho) => Math.max(0, Math.floor(Number(bicho && bicho.x)) || 0);

  /* Golpes que o animal sabe: o Ataque rápido, as habilidades próprias e, em seguida, as aprendidas no treino. */
  function conhecidos(bicho, id) {
    const naturais = D.NATURAIS[id] || [], aprendidos = bicho && Array.isArray(bicho.a) ? bicho.a : [];
    return naturais.concat(D.APRENDIVEIS.filter((g) => aprendidos.includes(g) && !naturais.includes(g)));
  }

  /* Animais ocupando as vagas, na ordem em que começaram. */
  const treinando = (estado) => Object.keys(F.PERSONAGENS).filter((id) => { const b = bichoDe(estado, id); return !!(b && b.tr); })
    .sort((a, b) => estado.fazenda.bichos[a].tr.ini - estado.fazenda.bichos[b].tr.ini);

  /* Duração de um treino. tipo: "nivel" (qual é a sessão) ou "golpe" (qual é o golpe). */
  function duracao(tipo, qual) {
    if (tipo === 'nivel') return proprio(SESSOES, qual) ? SESSOES[qual].tempo : 0;
    if (tipo !== 'golpe' || !D.APRENDIVEIS.includes(qual)) return 0;
    return (D.GOLPES_ESPECIAIS[qual].aula || 0) * MIN;
  }

  /* Motivo pelo qual o treino não pode começar, ou vazio. */
  function impedimento(estado, id, tipo, qual) {
    const b = bichoDe(estado, id);
    if (!b) return 'Capture este animal para treiná-lo.';
    if (!duracao(tipo, qual)) return 'Treino indisponível.';
    if (tipo === 'golpe' && conhecidos(b, id).includes(qual)) return 'Golpe já aprendido.';
    if (tipo === 'nivel' && F.nivelDoItem(b) >= F.MAX_NIVEL) return 'Nível máximo atingido.';
    if (b.tr) return 'Este animal já está treinando.';
    return treinando(estado).length >= VAGAS ? 'As três vagas de treino estão ocupadas.' : '';
  }

  /* "ini" identifica o treino entre aparelhos; "fim" é o término previsto. */
  function treinar(estado, id, tipo, qual, agora) {
    const motivo = impedimento(estado, id, tipo, qual);
    if (motivo) return { ok: false, motivo };
    const tempo = duracao(tipo, qual);
    estado.fazenda.bichos[id].tr = { t: tipo, q: qual, ini: agora, fim: agora + tempo };
    estado.vila.mexido = agora;
    return { ok: true, tempo };
  }

  /* Interrompe o treino, sem aproveitar nada. */
  function cancelar(estado, id, agora) {
    const b = bichoDe(estado, id);
    if (!b || !b.tr) return false;
    delete b.tr;
    estado.vila.mexido = agora;
    return true;
  }

  /* Soma experiência e sobe os níveis alcançados. */
  function darXp(estado, id, xp) {
    const b = estado.fazenda.bichos[id], antes = F.nivelDoItem(b);
    let n = antes, x = xpDe(b) + xp;
    while (n < F.MAX_NIVEL && x >= xpNecessario(n)) { x -= xpNecessario(n); n++; }
    if (n !== antes) b.n = n;
    b.x = n >= F.MAX_NIVEL ? 0 : x;
    /* No nível máximo não há mais obra: o que foi pago por ela é devolvido. */
    let folhas = 0;
    if (n >= F.MAX_NIVEL && b.o) {
      folhas = F.custoDoNivel(F.PERSONAGENS[id].base, antes);
      estado.vila.folhas += folhas;
      delete b.o;
    }
    return { subiu: n - antes, nivel: n, folhas };
  }

  /* Aplica os treinos encerrados. Não marca a alteração: o resultado é o mesmo em qualquer aparelho. */
  function concluir(estado, agora) {
    return treinando(estado).filter((id) => estado.fazenda.bichos[id].tr.fim <= agora).map((id) => {
      const b = estado.fazenda.bichos[id], { t, q, ini } = b.tr;
      delete b.tr;
      /* Último treino concluído: impede que outro aparelho o aplique outra vez. */
      b.u = Math.max(Number(b.u) || 0, ini);
      if (t === 'golpe') {
        if (D.APRENDIVEIS.includes(q) && !conhecidos(b, id).includes(q)) b.a = (Array.isArray(b.a) ? b.a : []).concat(q);
        return { id, tipo: 'golpe', golpe: q };
      }
      const xp = proprio(SESSOES, q) ? SESSOES[q].xp : 0;
      return Object.assign({ id, tipo: 'nivel', xp }, darXp(estado, id, xp));
    });
  }

  /* Adianta os treinos em andamento; devolve quantos foram adiantados. */
  function acelerar(estado, ms, agora) {
    const andando = treinando(estado).map((id) => estado.fazenda.bichos[id].tr).filter((tr) => tr.fim > agora);
    andando.forEach((tr) => { tr.fim = Math.max(agora, tr.fim - ms); });
    if (andando.length) estado.vila.mexido = agora;
    return andando.length;
  }

  /* Parte já cumprida de um treino, de 0 a 1. */
  function progresso(tr, agora) {
    const total = duracao(tr.t, tr.q) || 1;
    return Math.max(0, Math.min(1, 1 - (tr.fim - agora) / total));
  }

  /* Reúne o que o mesmo animal treinou em dois aparelhos. "recente": a cópia usada por último. */
  function unir(destino, copias, recente) {
    const aprendidos = [...new Set(copias.flatMap((c) => (Array.isArray(c.a) ? c.a : [])))];
    if (aprendidos.length) destino.a = aprendidos;
    const n = F.nivelDoItem(destino);
    const x = Math.max(0, ...copias.filter((c) => F.nivelDoItem(c) === n).map(xpDe));
    if (x) destino.x = x;
    else delete destino.x;
    const u = Math.max(0, ...copias.map((c) => Number(c.u) || 0));
    if (u) destino.u = u;
    if (recente.g) destino.g = recente.g.slice();
    /* A aparência escolhida é a do aparelho usado por último. */
    if (Number.isInteger(recente.ap)) destino.ap = recente.ap;
    else delete destino.ap;
    if (recente.tr && recente.tr.ini > u) destino.tr = Object.assign({}, recente.tr);
    else delete destino.tr;
    return destino;
  }

  const Treino = { VAGAS, SESSOES, xpNecessario, xpDe, conhecidos, treinando, duracao, impedimento, treinar, cancelar, darXp, concluir, acelerar, progresso, unir };
  if (node) module.exports = Treino;
  else raiz.Treino = Treino;
})(typeof window !== 'undefined' ? window : globalThis);
