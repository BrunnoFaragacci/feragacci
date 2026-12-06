/* Testes dos itens: node testes/itens.js */
'use strict';
const assert = require('assert');
const I = require('../js/itens-regras.js');
const D = require('../js/duelo-regras.js');

const semente = (s) => () => {
  s = (s + 0x6D2B79F5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const novo = () => ({
  moedas: 1000, vila: { folhas: 100000, mexido: 0 }, fazenda: { bichos: { onca: { n: 1 }, jacare: { n: 1 } } },
  mochila: { essencia: 0, itens: {}, presente: false }
});

/* Há itens de todos os tipos em todas as raridades, com efeitos conhecidos. */
Object.values(I.ITENS).forEach((it) => assert(I.TIPOS[it.tipo] && I.RARIDADES[it.r] && Object.keys(it.efeitos).every((e) => I.EFEITOS[e]), it.nome));
I.RARIDADES.forEach((r, n) => Object.keys(I.TIPOS).forEach((t) => assert(Object.values(I.ITENS).some((i) => i.r === n && i.tipo === t), r.nome + ' sem ' + t)));
Object.values(I.BAUS).concat(I.CHANCES_ARENA.map((chances) => ({ chances })), I.REPETIDA, I.CAPTURA)
  .forEach((b) => assert.strictEqual(b.chances.reduce((t, v) => t + v, 0), 100));

/* Sorteio: respeita as chances; o campeão entrega uma raridade acima, sem passar de lendário. */
for (let s = 1; s <= 300; s++) {
  assert.notStrictEqual(I.ITENS[I.sortear(I.BAUS.ouro.chances, semente(s))].r, 0);
  assert(I.ITENS[I.sortear([0, 0, 0, 100], semente(s), 1)].r === 3);
  assert(I.ITENS[I.sortear([100, 0, 0, 0], semente(s), 1)].r === 1);
}

/* Baús: o primeiro de madeira é grátis; um item repetido vira essência. */
let e = novo();
assert.strictEqual(I.precoDoBau(e, 'madeira'), 0);
let r = I.abrirBau(e, 'madeira', 5, () => 0);
assert(r.novo && e.vila.folhas === 100000 && e.vila.mexido === 5 && I.precoDoBau(e, 'madeira') === 200);
r = I.abrirBau(e, 'madeira', 6, () => 0);
assert(!r.novo && r.essencia === 5 && e.mochila.essencia === 5 && e.vila.folhas === 99800);
e.moedas = 59;
assert.strictEqual(I.abrirBau(e, 'prata', 7), null);
assert.strictEqual(I.abrirBau(e, 'outro', 7), null);
assert.strictEqual(e.moedas, 59);

/* Equipar: um item por tipo em cada animal, e cada item em um só animal. */
e = novo();
['garra', 'lamina', 'colete'].forEach((id) => I.receber(e, id));
assert(I.equipar(e, 'garra', 'onca', 1) && I.equipar(e, 'colete', 'onca', 1));
assert(!I.equipar(e, 'garra', 'onca', 1) && !I.equipar(e, 'garra', 'golem', 1) && !I.equipar(e, 'sino', 'onca', 1));
assert(I.equipar(e, 'lamina', 'onca', 2) && I.donoDe(e, 'garra') === '' && I.equipados(e, 'onca').length === 2);
assert(I.equipar(e, 'lamina', 'jacare', 3) && I.donoDe(e, 'lamina') === 'jacare' && I.equipados(e, 'onca').length === 1);
assert(I.retirar(e, 'lamina', 4) && !I.retirar(e, 'lamina', 4) && I.equipados(e, 'jacare').length === 0);

/* Evoluir custa essência e folhas, aumenta o efeito e para no nível máximo. */
assert.strictEqual(I.custoDaEvolucao(e, 'sino'), null);
assert(!I.evoluir(e, 'colete', 5));
e.mochila.essencia = 100000;
const antes = I.bonusDe(e, 'onca').vida, c = I.custoDaEvolucao(e, 'colete'), folhas = e.vila.folhas;
assert(I.evoluir(e, 'colete', 5) && e.vila.folhas === folhas - c.folhas && e.mochila.essencia === 100000 - c.essencia);
assert(I.bonusDe(e, 'onca').vida > antes && I.custoDaEvolucao(e, 'colete').essencia > c.essencia);
while (I.evoluir(e, 'colete', 6));
assert(I.nivelDe(e, 'colete') === I.MAX_NIVEL && I.efeitosDe('colete', I.MAX_NIVEL).vida === 9.5);

/* Listas de outro aparelho: o desconhecido é ignorado, o nível é limitado e vale um item por tipo. */
const b = I.bonus([{ id: 'espada', n: 99, t: -3 }, { id: 'garra', n: 10 }, { id: 'nada' }, null, { id: '__proto__' }]);
assert(Math.abs(b.golpe - 0.266) < 1e-9 && b.vida === 0);
assert.strictEqual(I.bonus('x').golpe, 0);

assert(Math.abs(I.bonus([{ id: 'espada', n: 10, t: 99 }]).golpe - I.efeitosDe('espada', 10, 5).golpe / 100) < 1e-9, 'Tier limitado');

/* Forja: cada repetido vale uma cópia; forjar gasta cópias e essência, soma 15% por tier e para no V. */
e = novo();
I.receber(e, 'colete');
assert(I.tierDe(e, 'colete') === 1 && I.copiasDe(e, 'colete') === 0 && !I.forjar(e, 'colete', 1) && I.custoDaForja(e, 'sino') === null);
I.receber(e, 'colete');
assert(I.copiasDe(e, 'colete') === 1 && e.mochila.essencia === 5);
assert(!I.forjar(e, 'colete', 1), 'Falta essência');
e.mochila.essencia = 100000;
assert(I.forjar(e, 'colete', 7) && I.tierDe(e, 'colete') === 2 && I.copiasDe(e, 'colete') === 0 && e.mochila.essencia === 100000 - 15 && e.vila.mexido === 7);
assert.strictEqual(I.custoDaForja(e, 'colete').copias, 2);
assert(!I.forjar(e, 'colete', 8));
for (let i = 0; i < 9; i++) I.receber(e, 'colete');
while (I.forjar(e, 'colete', 9));
assert(I.tierDe(e, 'colete') === I.MAX_TIER && I.copiasDe(e, 'colete') === 0 && I.custoDaForja(e, 'colete') === null);
assert.strictEqual(I.efeitosDe('colete', 1, 5).vida, 8);
assert(I.equipar(e, 'colete', 'onca', 10) && I.equipados(e, 'onca')[0].t === 5 && Math.abs(I.bonusDe(e, 'onca').vida - 0.08) < 1e-9);
/* Itens guardados antes da forja começam no tier I. */
e = novo();
e.mochila.itens.garra = { n: 3, em: '' };
assert(I.tierDe(e, 'garra') === 1 && I.copiasDe(e, 'garra') === 0);

/* Nas lutas, os itens aumentam os atributos do dono, inclusive contra um amigo. */
const sem = D.criarContraBot('onca', 5, D.NATURAIS.onca, { id: 'golem', nivel: 5, golpes: D.NATURAIS.golem, vantagem: null, ia: null }, semente(1));
const itens = [{ id: 'espada', n: 10 }, { id: 'dragao', n: 10 }, { id: 'coroa', n: 10 }];
const com = D.criarContraBot('onca', 5, D.NATURAIS.onca, { id: 'golem', nivel: 5, golpes: D.NATURAIS.golem, vantagem: null, ia: null }, semente(1), I.bonus(itens));
['total', 'golpe', 'forca', 'furiaK', 'energiaK'].forEach((k) => assert(com.lutadores[0][k] > sem.lutadores[0][k], k));
assert.strictEqual(com.lutadores[1].total, sem.lutadores[1].total);
const lado = (x) => ({ id: 'onca', nivel: 5, golpes: D.NATURAIS.onca, itens: x });
const amigos = D.criarAmistoso(lado([]), lado(itens), semente(2));
assert(amigos.lutadores[1].total === com.lutadores[0].total && amigos.lutadores[0].total === sem.lutadores[0].total && D.conferir(amigos));

/* Prêmios: a primeira vitória sempre dá um item; repetidas e capturas, só às vezes. */
e = novo();
r = I.premiarBot(e, 4, 0, true, true, semente(3));
assert(r.essencia === 14 && r.item && I.ITENS[r.item.id].r >= 1);
assert.strictEqual(I.premiarBot(e, 4, 0, true, false, () => 0.99).item, null);
assert(I.premiarBot(e, 4, 0, true, false, () => 0).item);
assert.strictEqual(I.premiarCaptura(e, () => 0.99).item, null);
assert(I.premiarCaptura(e, () => 0).item);

/* Dois aparelhos: soma os itens e mantém o maior nível. */
const a = novo(), z = novo();
I.receber(a, 'garra');
I.receber(z, 'garra');
I.receber(z, 'sino');
z.mochila.itens.garra.n = 4;
z.mochila.itens.garra.t = 3;
z.mochila.itens.garra.c = 1;
a.mochila.itens.garra.c = 5;
I.unir(a, z);
assert(I.nivelDe(a, 'garra') === 4 && I.possui(a, 'sino'));
assert(I.tierDe(a, 'garra') === 3 && I.copiasDe(a, 'garra') === 1, 'Vale o maior tier, com as cópias dele');
z.mochila.itens.garra.t = 1;
z.mochila.itens.garra.c = 9;
I.unir(a, z);
assert(I.tierDe(a, 'garra') === 3 && I.copiasDe(a, 'garra') === 1);

console.log('Itens: tudo certo.');
