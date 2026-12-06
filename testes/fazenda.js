/* Verifica as regras da fazenda: node testes/fazenda.js */
'use strict';
const path = require('path');
const assert = require('assert');
const F = require(path.join(__dirname, '..', 'js', 'fazenda-regras.js'));

const MIN = 60000;
let agora = 1000000000000;
const novoEstado = (folhas = 40) => ({
  moedas: 0, vila: { folhas, mexido: 0 },
  fazenda: { criada: false, area: 0, xp: 0, adubo: 3, lotes: {}, celeiro: {} }
});

/* Fazenda inicial */
const e = novoEstado();
F.criar(e, agora);
assert.strictEqual(F.prontos(e, agora), 2);
assert.strictEqual(e.vila.mexido, 0, 'A criação não conta como alteração');
const lotes = JSON.stringify(e.fazenda.lotes);
F.criar(e, agora + MIN);
assert.strictEqual(JSON.stringify(e.fazenda.lotes), lotes, 'A criação ocorre uma só vez');

/* Colheita, plantio, rega e adubo */
assert(F.cuidar(e, '1,1', 'cenoura', agora).ok);
assert.strictEqual(e.fazenda.celeiro.cenoura, 1);
assert.strictEqual(e.fazenda.xp, 2);
assert(F.cuidar(e, '1,1', 'cenoura', agora).ok);
assert.strictEqual(e.vila.folhas, 35);
assert.strictEqual(F.cuidar(e, '1,1', 'cenoura', agora).acao, 'regar');
assert.strictEqual(e.fazenda.lotes['1,1'].d, Math.round(MIN * 0.7));
assert(!F.cuidar(e, '1,1', 'cenoura', agora).ok, 'Rega vale uma vez');
assert(F.adubar(e, '1,1', agora + 1000).ok);
assert.strictEqual(e.fazenda.adubo, 2);
assert.strictEqual(F.situacao(e.fazenda.lotes['1,1'], agora + 1000).tipo, 'maduro');
assert(!F.adubar(e, '1,1', agora + 1000).ok);

/* Limites */
assert(!F.plantar(e, '2,2', 'milho', agora).ok, 'Milho exige nível 2');
assert(!F.plantar(e, '4,0', 'cenoura', agora).ok, 'Fora do terreno');
assert(!F.plantar(e, '0,0', 'cenoura', agora).ok, 'Lote ocupado');
const pobre = novoEstado(4);
F.criar(pobre, agora);
assert(!F.plantar(pobre, '2,2', 'cenoura', agora).ok);
assert.strictEqual(pobre.vila.folhas, 4);
assert(F.plantar(e, '3,3', 'cenoura', agora).ok, 'Plantar na grama abre um lote');
assert.strictEqual(e.vila.folhas, 20);

/* Níveis */
assert.strictEqual(F.nivelDe(0), 1);
assert.strictEqual(F.nivelDe(19), 1);
assert.strictEqual(F.nivelDe(20), 2);
assert.strictEqual(F.nivelDe(1300), 8);
assert.strictEqual(F.nivelDe(1900), 9);
e.fazenda.xp = 18;
const subida = F.colher(e, '1,1', agora + MIN);
assert.strictEqual(subida.subiu.nivel, 2);
assert.strictEqual(e.moedas, 25);

/* Animais */
e.vila.folhas = 1000;
assert(F.construir(e, '0,1', 'animal', 'galinha', agora).ok);
e.fazenda.celeiro.trigo = 0;
assert(!F.alimentar(e, '0,1', agora).ok);
e.fazenda.celeiro.trigo = 1;
assert(F.cuidar(e, '0,1', 'cenoura', agora).ok);
assert.strictEqual(e.fazenda.celeiro.trigo, 0);
assert(!F.colher(e, '0,1', agora + MIN).ok);
assert.strictEqual(F.colher(e, '0,1', agora + 5 * MIN).produto, 'ovo');
assert.strictEqual(F.situacao(e.fazenda.lotes['0,1'], agora).tipo, 'faminto');

/* Mover, remover, vender e ampliar */
assert(F.mover(e, '0,1', '0,2', agora).ok);
assert(!F.mover(e, '0,2', '1,1', agora).ok);
let antes = e.vila.folhas;
assert.strictEqual(F.remover(e, '0,2', agora).folhas, 75);
assert.strictEqual(e.vila.folhas, antes + 75);
antes = e.vila.folhas;
assert(F.vender(e, 'ovo', 99, agora).ok);
assert.strictEqual(e.vila.folhas, antes + 45);
assert(!F.vender(e, 'ovo', 1, agora).ok);
assert(F.expandir(e, agora).ok);
assert(F.dentro(e, '4,3'));

/* Toda cultura e todo animal têm produto correspondente e lucro positivo */
Object.entries(F.CULTURAS).forEach(([id, c]) => assert(F.PRODUTOS[id].venda > c.custo + 0, id));
Object.values(F.ANIMAIS).forEach((a) => assert(F.PRODUTOS[a.produto].venda > F.PRODUTOS[a.come].venda * a.quantidade, a.nome));

/* Evoluções: custo, espera, conclusão e efeitos */
const n = novoEstado(100000);
F.criar(n, agora);
assert.deepStrictEqual(n.fazenda.bichos, { onca: { n: 1 } });
assert.strictEqual(F.TEMPOS.length, F.MAX_NIVEL - 1);
assert.strictEqual(F.TEMPOS[0], MIN);
assert.strictEqual(F.TEMPOS[13], 8 * 60 * MIN);
assert.deepStrictEqual([1, 4, 5, 9, 10, 14, 15].map(F.aparencia), [0, 0, 1, 1, 2, 2, 3]);
assert(!F.evoluir(n, 'bicho', 'golem', agora).ok, 'Não capturado');
assert(!F.evoluir(n, 'cultura', 'abobora', agora).ok, 'Plantação ainda não liberada');
assert(!F.evoluir(n, 'item', '1,1', agora).ok, 'Lotes não evoluem; a plantação, sim');
assert(F.evoluir(n, 'bicho', 'onca', agora).ok);
assert(!F.evoluir(n, 'bicho', 'onca', agora).ok, 'Uma obra por vez');
assert.strictEqual(n.vila.folhas, 100000 - F.custoDoNivel(F.PERSONAGENS.onca.base, 1));
assert.strictEqual(F.concluirObras(n, agora + MIN - 1).length, 0);
assert.deepStrictEqual(F.concluirObras(n, agora + MIN), [{ tipo: 'bicho', id: 'onca', nivel: 2, nome: 'Onça Noturna' }]);
let t = agora;
for (let i = 2; i < F.MAX_NIVEL; i++) {
  assert(F.evoluir(n, 'item', '0,0', t).ok === true || i > 2);
  assert(F.evoluir(n, 'bicho', 'onca', t).ok, 'Nível ' + i);
  t += 24 * 60 * MIN;
  F.concluirObras(n, t);
}
assert.strictEqual(n.fazenda.bichos.onca.n, 15);
assert(!F.evoluir(n, 'bicho', 'onca', t).ok, 'Nível máximo');
assert.strictEqual(F.fator(15), 2.4000000000000004);
/* Vitória na Arena: a obra adianta 30 minutos */
n.fazenda.lotes['0,0'].n = 9;
delete n.fazenda.lotes['0,0'].o;
assert(F.evoluir(n, 'item', '0,0', t).ok);
const termino = n.fazenda.lotes['0,0'].o;
assert.strictEqual(F.acelerar(n, F.ACELERA_POR_VITORIA, t), 1);
assert.strictEqual(n.fazenda.lotes['0,0'].o, termino - 30 * MIN);
F.acelerar(n, 1000 * MIN, t);
assert.strictEqual(F.concluirObras(n, t)[0].nivel, 10);
assert(F.valorDeVenda(n.fazenda.lotes['0,0']) > 50, 'A venda devolve parte das evoluções');
/* Plantação evoluída cresce mais depressa e vale mais */
assert(F.evoluir(n, 'cultura', 'cenoura', t).ok);
F.concluirObras(n, t + MIN);
assert.strictEqual(F.tempoDaCultura(n, 'cenoura'), Math.round(MIN * 0.97));
assert.strictEqual(F.vendaDe(n, 'cenoura'), 11);
assert(F.plantar(n, '2,2', 'cenoura', t).ok);
assert.strictEqual(n.fazenda.lotes['2,2'].d, Math.round(MIN * 0.97));
/* Animal evoluído produz mais depressa */
assert.strictEqual(F.tempoDoAnimal({ t: 'animal', a: 'galinha', n: 11 }), 3 * MIN);
/* Fazendas anteriores à captura conservam os animais que já usavam */
const antiga = novoEstado();
Object.assign(antiga.fazenda, { criada: true, xp: 70, lotes: { '0,0': { t: 'defesa', e: 'chacal' } } });
F.criar(antiga, agora);
assert.deepStrictEqual(Object.keys(antiga.fazenda.bichos), ['onca', 'jacare', 'harpia', 'chacal']);

/* Reforma dos animais: galo, cabra, falcão, touro e cão de guarda viram folhas, uma só vez. */
const velho = novoEstado(1000);
velho.mochila = { itens: { garra: { em: 'galo' }, colete: { em: 'harpia' } } };
Object.assign(velho.fazenda, {
  criada: true, lotes: { '0,0': { t: 'defesa', e: 'cao' }, '1,0': { t: 'defesa', e: 'torre' } },
  bichos: { galo: { n: 3 }, cabra: { n: 1 }, touro: { n: 2, o: agora + 1 }, onca: { n: 4 }, cao: { n: 1 } }, captura: { selvagem: 'falcao' }
});
const feito = F.reformular(velho);
const esperado = 5 * 280 + [['galo', 3, false], ['cabra', 1, false], ['touro', 2, true], ['cao', 1, false]]
  .reduce((s, [id, nivel, obra]) => s + (obra ? F.custoDoNivel(F.ANTIGOS[id], nivel) : 0) + Array.from({ length: nivel - 1 }, (_, k) => F.custoDoNivel(F.ANTIGOS[id], k + 1)).reduce((a, b) => a + b, 0), 0) - 280;
assert.strictEqual(feito.folhas, esperado);
assert.strictEqual(velho.vila.folhas, 1000 + esperado);
assert.deepStrictEqual(Object.keys(velho.fazenda.bichos), ['onca'], 'Somente os animais novos permanecem');
assert.strictEqual(velho.mochila.itens.garra.em, '', 'O item equipado volta à mochila');
assert.strictEqual(velho.mochila.itens.colete.em, 'harpia');
assert.deepStrictEqual(Object.keys(velho.fazenda.lotes), ['1,0'], 'O cão de guarda sai da fazenda');
assert.strictEqual(velho.fazenda.captura.selvagem, '');
assert.deepStrictEqual(JSON.parse(velho.fazenda.avisoReforma).removidos, ['galo', 'cabra', 'touro', 'cao']);
assert.strictEqual(JSON.parse(velho.fazenda.avisoReforma).onca, false);
assert.strictEqual(F.reformular(velho), null, 'A reforma ocorre uma só vez');
assert.strictEqual(velho.vila.folhas, 1000 + esperado);
/* Quem só tinha animais antigos recebe a onça; quem tinha o cão e o chacal fica com o chacal na defesa. */
const so = novoEstado(0);
Object.assign(so.fazenda, { criada: true, lotes: { '0,0': { t: 'defesa', e: 'cao' } }, bichos: { galo: { n: 1 }, chacal: { n: 2 } } });
F.reformular(so);
assert.deepStrictEqual(so.fazenda.lotes['0,0'], { t: 'defesa', e: 'chacal' });
const vazio = novoEstado(0);
Object.assign(vazio.fazenda, { criada: true, bichos: { galo: { n: 1 } } });
F.reformular(vazio);
assert.deepStrictEqual(vazio.fazenda.bichos, { onca: { n: 1 } });
assert.strictEqual(JSON.parse(vazio.fazenda.avisoReforma).onca, true);
const limpo = novoEstado(50);
Object.assign(limpo.fazenda, { criada: true, bichos: { onca: { n: 2 } } });
assert.strictEqual(F.reformular(limpo), null);
assert.strictEqual(limpo.vila.folhas, 50);
assert(limpo.fazenda.reformulada && !limpo.fazenda.avisoReforma);

console.log('Fazenda: tudo certo.');
