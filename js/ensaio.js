/* Roteiro da demonstração de um golpe: conduz uma luta de ensaio no motor do duelo, preparando o que cada
   golpe precisa para que o efeito apareça. Não desenha nada (ver js/duelo.js e testes/ensaio.js). */
(function (raiz) {
  'use strict';

  const node = typeof module !== 'undefined' && module.exports;
  const D = node ? require('./duelo-regras.js') : raiz.Duelo;
  const G = D.GOLPES_ESPECIAIS;

  /* Golpe que cada Feramon usa em seguida, para mostrar as cópias em ação. */
  const GOLPE_SEGUINTE = { galo: 'fogo', cabra: 'gelo', falcao: 'raio', touro: 'rolamento', cao: 'escavar', harpia: 'investida', boitata: 'lancachamas', onca: 'investida', jacare: 'agua', mico: 'raio', guara: 'machado', kraken: 'redemoinho', lobo: 'raio', tigre: 'disparada', chacal: 'orbes', golem: 'pedras', komodo: 'fogo', galcao: 'fogo' };
  /* Lugares de partida: o do Feramon e o do boneco. */
  const PARTIDA = { x: 250, y: 390 };
  const BONECO = { x: 690, y: 360 };
  /* Tempo parado antes do primeiro passo e depois do último. */
  const ANTES = 0.9, DEPOIS = 2.4;

  /* De onde o golpe é lançado: os de alcance curto começam perto do boneco. */
  function lugarDe(golpe) {
    const g = G[golpe];
    const alcance = g.forma === 'volta' ? g.raio : ['dreno', 'continuo'].includes(g.forma) ? g.alcance : 0;
    return alcance ? { x: BONECO.x - Math.min(BONECO.x - PARTIDA.x, alcance * 0.6), y: PARTIDA.y } : PARTIDA;
  }

  const usar = (golpe, texto) => ({ golpe, texto });
  /* O boneco ataca, para mostrar a resposta de uma defesa. */
  const ataqueDoBoneco = (golpe, texto) => ({ golpe, texto, boneco: true, apos: 0.15 });
  /* O Feramon luta livremente por alguns segundos, com os golpes comuns. */
  const lutar = (segundos, texto) => ({ lutar: segundos, texto, apos: 0.15 });

  /* Os passos da demonstração de um golpe com o Feramon "id". */
  function passos(id, golpe) {
    const g = G[golpe], primeiro = usar(golpe, g.nome + ' em ação.');
    if (g.final && golpe !== 'transformacao') return [usar('transformacao', 'O especial exige a transformação, que acontece primeiro.'), Object.assign(primeiro, { apos: 1.2 })];
    if (golpe === 'clones') {
      const seguinte = GOLPE_SEGUINTE[id];
      return [primeiro, { golpe: seguinte, apos: 1.6, texto: G[seguinte].nome + ': as cópias repetem o golpe, com parte da força.' }];
    }
    if (golpe === 'reflexo') return [primeiro, ataqueDoBoneco('fogo', 'O boneco ataca, e o golpe é devolvido a ele.')];
    if (golpe === 'couraca') return [primeiro, ataqueDoBoneco('investida', 'O boneco ataca e leva uma descarga.')];
    if (golpe === 'grito') return [primeiro, lutar(4, 'Com o grito, o Feramon corre mais e golpeia mais depressa e mais forte.')];
    if (golpe === 'manto') return [primeiro, lutar(3.6, 'Invisível, o Feramon golpeia mais depressa.')];
    return [primeiro];
  }

  /* Devolve o ensaio ao começo, sem os efeitos da volta anterior. */
  function repor(e) {
    const [f, boneco] = e.d.lutadores;
    e.d.ataques.length = 0;
    [[f, lugarDe(e.golpe)], [boneco, BONECO]].forEach(([quem, lugar]) => {
      quem.clones.forEach((c) => { c.resta = 0; });
      Object.assign(quem, lugar, {
        estado: 'livre', t: 0, vida: quem.total, feridas: [], empurrao: null, preso: '', manobra: null, arrasto: null, desvio: null, protegido: 0,
        molhado: 0, reflexo: 0, grito: 0, couraca: 0, manto: 0, porquinho: 0, lento: 0, transformado: false, usouEspecial: false
      });
    });
    /* A cura só aparece em quem perdeu vida. */
    if (G[e.golpe].cura) f.vida = Math.round(f.total * 0.45);
    Object.assign(e, { passo: 0, t: 0, lutando: 0 });
  }

  /* d: luta de ensaio, no combate livre contra o boneco. */
  function criar(d, golpe) {
    const e = { d, golpe, lista: passos(d.lutadores[0].id, golpe), passo: 0, t: 0, lutando: 0 };
    repor(e);
    return e;
  }

  /* Chamado antes de a luta avançar "dt" segundos. Devolve a nova legenda, quando ela muda. */
  function avancar(e, dt) {
    const { d, lista } = e, [f, boneco] = d.lutadores, proximo = lista[e.passo];
    if (e.lutando > 0) {
      e.lutando -= dt;
      if (e.lutando > 0) return null;
      e.t = 0;
    }
    /* Fora dos trechos de luta, o Feramon não anda nem dá golpes comuns. */
    Object.assign(f, { espera: 99, plano: { tipo: 'esperar', t: 99 } });
    const parado = f.estado === 'livre' && !d.ataques.length && (boneco.estado === 'livre' || (proximo && proximo.boneco));
    /* Uma defesa é testada enquanto ainda vale, assim que o Feramon fica livre. */
    e.t = parado ? e.t + dt : 0;
    if (!proximo) {
      if (e.t <= DEPOIS) return null;
      repor(e);
      return 'Repetindo a demonstração.';
    }
    if (e.t < (proximo.apos === undefined ? ANTES : proximo.apos)) return null;
    if (proximo.lutar) {
      Object.assign(f, { espera: 0.1, plano: { tipo: 'aproximar', t: proximo.lutar } });
      e.lutando = proximo.lutar;
    } else if (proximo.boneco) {
      if (!boneco.golpes.includes(proximo.golpe)) boneco.golpes.push(proximo.golpe);
      boneco.energia = 100;
      if (!D.especial(d, 1, proximo.golpe)) return null;
    } else if (!D.especial(d, 0, proximo.golpe)) return null;
    e.passo++;
    e.t = 0;
    return (lista.length > 1 ? e.passo + '. ' : '') + proximo.texto;
  }

  const Ensaio = { criar, avancar, passos, GOLPE_SEGUINTE };
  if (node) module.exports = Ensaio;
  else raiz.Ensaio = Ensaio;
})(typeof window !== 'undefined' ? window : globalThis);
