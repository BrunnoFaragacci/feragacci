/* Testes do modo game master: node testes/mestre.js */
'use strict';
const assert = require('assert');
const M = require('../js/mestre-regras.js');
const F = require('../js/fazenda-regras.js');
const I = require('../js/itens-regras.js');
const D = require('../js/duelo-regras.js');
const T = require('../js/treino-regras.js');
const A = require('../js/arena-regras.js');

const novo = () => ({
  moedas: 5, itens: {}, arena: { degrau: 0, vitorias: 0, amigos: { v: 0, d: 0 } }, mochila: { essencia: 0, itens: {}, presente: false },
  vila: { folhas: 40, mexido: 7, obras: {} },
  fazenda: { criada: false, area: 0, xp: 0, adubo: 3, lotes: {}, celeiro: {}, bichos: {}, culturas: {}, captura: { selvagem: '' },
    guerra: { folego: 0, desde: 1, ultimo: 0, vitorias: 0, rivais: {} } }
});
const AGORA = 1e12;

/* Tudo liberado: saldos, níveis, animais, golpes, itens, loja, terreno e Arena. */
const e = M.liberar(novo(), AGORA, ['chapeu-x', 'roupa-y']);
assert(e.moedas === M.MOEDAS && e.vila.folhas === M.FOLHAS && I.mochila(e).essencia === M.ESSENCIA);
assert(e.itens['chapeu-x'] && e.itens['roupa-y']);
assert(F.nivel(e) >= M.NIVEL_DA_FAZENDA && e.fazenda.area === F.AREAS.length - 1 && e.fazenda.guerra.folego === 5);
Object.keys(F.CULTURAS).forEach((id) => assert.strictEqual(F.nivelDaCultura(e, id), F.MAX_NIVEL));
Object.keys(F.PERSONAGENS).forEach((id) => {
  const b = e.fazenda.bichos[id], sabe = T.conhecidos(b, id);
  assert(F.temBicho(e, id) && b.n === F.MAX_NIVEL, id);
  D.APRENDIVEIS.forEach((g) => assert(sabe.includes(g), id + ' sem ' + g));
});
Object.keys(I.ITENS).forEach((id) => assert(I.nivelDe(e, id) === I.MAX_NIVEL && I.tierDe(e, id) === I.MAX_TIER, id));
assert(A.BOTS.every((_, n) => A.liberado(e, n)));

/* Todas as defesas, animais e plantações podem ser colocados. */
assert(F.construir(e, '0,1', 'animal', 'abelha', AGORA).ok && F.construir(e, '0,2', 'defesa', 'chacal', AGORA).ok &&
  F.construir(e, '0,3', 'defesa', 'canhao', AGORA).ok && F.plantar(e, '3,3', 'abobora', AGORA).ok);

/* Sem esperas: plantio, produção, obra, treino e vila ficam prontos na hora. */
assert(F.alimentar(e, '1,1', AGORA).ok === false);
e.fazenda.celeiro.girassol = 1;
assert(F.alimentar(e, '0,1', AGORA).ok);
e.fazenda.lotes['0,0'].n = 1;
assert(F.evoluir(e, 'item', '0,0', AGORA).ok);
e.vila.obras.horta = { ate: AGORA + 5000, para: 2 };
M.manter(e, AGORA);
assert.strictEqual(F.situacao(e.fazenda.lotes['3,3'], AGORA).tipo, 'maduro');
assert.strictEqual(F.situacao(e.fazenda.lotes['0,1'], AGORA).tipo, 'pronto');
assert(F.concluirObras(e, AGORA).length === 1 && e.vila.obras.horta.ate === AGORA);
assert(e.vila.folhas === M.FOLHAS, 'Saldo reposto');
const mexido = e.vila.mexido;
M.manter(e, AGORA + 1000);
assert.strictEqual(e.vila.mexido, mexido, 'A manutenção não conta como uso');

/* Quem usa cada item é preservado, e liberar de novo não muda o resultado. */
assert(I.equipar(e, 'espada', 'onca', AGORA));
const antes = JSON.stringify(M.liberar(e, AGORA + 2000));
assert.strictEqual(JSON.stringify(M.liberar(e, AGORA + 2000)), antes);
assert.strictEqual(I.donoDe(e, 'espada'), 'onca');

console.log('Game master: tudo certo.');
