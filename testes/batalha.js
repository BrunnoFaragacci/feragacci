/* Verifica as regras das batalhas: node testes/batalha.js */
'use strict';
const path = require('path');
const assert = require('assert');
const F = require(path.join(__dirname, '..', 'js', 'fazenda-regras.js'));
const B = require(path.join(__dirname, '..', 'js', 'batalha-regras.js'));

const HORA = 3600000;
const agora = 1000000000000;
const novoEstado = (folhas = 5000) => ({
  moedas: 0, vila: { folhas, mexido: 0 },
  fazenda: {
    criada: false, area: 0, xp: 0, adubo: 3, lotes: {}, celeiro: {},
    guerra: { folego: 3, desde: 0, ultimo: 0, vitorias: 0, rivais: {} }
  }
});

/* Defesas: limite por nível, venda e situação */
const e = novoEstado();
F.criar(e, agora);
assert(!F.construir(e, '1,0', 'defesa', 'chacal', agora).ok, 'O cão de guarda precisa ser capturado');
e.fazenda.bichos.chacal = { n: 1 };
assert(F.construir(e, '1,0', 'defesa', 'chacal', agora).ok);
assert.strictEqual(e.vila.folhas, 5000, 'Colocar o cão capturado não custa folhas');
assert(!F.construir(e, '2,0', 'defesa', 'chacal', agora).ok, 'Limite de cães no nível 1');
assert(!F.construir(e, '2,0', 'defesa', 'torre', agora).ok, 'Torre exige nível 3');
assert.strictEqual(F.situacao(e.fazenda.lotes['1,0'], agora).tipo, 'defesa');
assert.strictEqual(F.acaoDe(e.fazenda.lotes['1,0'], agora), '');
assert.strictEqual(F.remover(e, '1,0', agora).folhas, 0, 'O cão volta para a coleção');
F.construir(e, '1,0', 'defesa', 'chacal', agora);

/* Fôlego */
const g = e.fazenda.guerra;
assert(B.gastarFolego(e, agora) && B.gastarFolego(e, agora) && B.gastarFolego(e, agora));
assert(!B.gastarFolego(e, agora));
assert.strictEqual(B.folego(g, agora + 2 * HORA), 1);
assert.strictEqual(B.darFolego(e, agora + 3 * HORA), 1);
assert.strictEqual(B.folego(g, agora + 3 * HORA), 2);
assert.strictEqual(B.folego(g, agora + 4 * HORA), 3, 'A recarga em andamento é preservada');
assert.strictEqual(B.folego(g, agora + 100 * HORA), B.MAX_FOLEGO);

/* Mapa: ida, volta e dados adulterados */
const mapa = B.mapaDe(e);
assert.deepStrictEqual(B.validarMapa(mapa, 1), mapa);
const ruim = B.validarMapa({ c: 99, l: -1, itens: [[0, 0, 'defesa', 'chacal'], [1, 0, 'defesa', 'chacal'], [0, 0, 'solo', ''], [2, 0, 'animal', '__proto__'], [3, 0, 'x', 'y'], [9, 9, 'solo', ''], null] }, 1);
assert.deepStrictEqual(ruim, { c: 6, l: 4, itens: [[0, 0, 'defesa', 'chacal']] });
assert.deepStrictEqual(B.validarMapa(null, 1), { c: 4, l: 4, itens: [] });

/* Lançamentos */
const b = B.criar(mapa, 1, B.exercitoDe(e));
assert(!B.lancar(b, 'onca', 1, 1), 'Não se lança dentro da fazenda');
assert(!B.lancar(b, 'golem', -1, 0), 'Só se lança o que foi capturado');
for (let i = 0; i < 10; i++) assert(B.lancar(b, 'onca', -1, i % 4));
assert(!B.lancar(b, 'onca', -1, 0), 'Capacidade esgotada');

/* A simulação termina e o replay repete o resultado */
while (!b.fim) B.avancar(b);
assert(b.passos <= B.DURACAO / B.PASSO);
const r = B.simular(mapa, 1, b.eventos, B.exercitoDe(e));
assert.strictEqual(r.destruicao, b.destruicao);
assert.strictEqual(r.passos, b.passos);

/* Dificuldade: as defesas fazem diferença e todos os rivais podem ser vencidos */
const quadro = [];
/* Exército de referência: no nível 1 somente o onca; a cada nível da fazenda, mais um animal capturado. */
const referencia = (nivel) => Object.fromEntries(['onca', 'jacare', 'harpia', 'golem'].slice(0, nivel).map((id) => [id, 1]));
B.RIVAIS.forEach((rv) => {
  assert.deepStrictEqual(B.validarMapa(rv.mapa, rv.nivel), rv.mapa, 'Rival dentro das regras: ' + rv.id);
  for (let nivel = 1; nivel <= 8; nivel++) {
    const ex = referencia(nivel);
    const fim = B.simular(rv.mapa, nivel, B.ataqueDeTreino(rv.mapa, nivel, ex), ex);
    quadro.push([rv.id, nivel, fim.destruicao]);
  }
});
if (process.argv.includes('--quadro')) console.log(B.RIVAIS.map((rv) => rv.id.padEnd(8) + quadro.filter((q) => q[0] === rv.id).map((q) => String(q[2]).padStart(4)).join('')).join('\n'));
const em = (id, nivel) => quadro.find((q) => q[0] === id && q[1] === nivel)[2];
assert(em('raposa', 1) >= 40, 'O primeiro rival é acessível');
assert(em('dragao', 1) < 40, 'O último rival não cai no nível 1');
B.RIVAIS.forEach((rv) => assert(em(rv.id, 8) >= 70, 'Rival ao alcance no nível 8: ' + rv.id));

/* Ataques recebidos: descontados uma única vez e nunca abaixo de zero */
const d = novoEstado(100);
let ap = B.aplicarAtaques(d, [{ id: 2, saque: 80 }, { id: 1, saque: 30 }], agora);
assert.strictEqual(ap.perdidas, 100);
assert.strictEqual(d.vila.folhas, 0);
d.vila.folhas = 50;
ap = B.aplicarAtaques(d, [{ id: 2, saque: 80 }], agora);
assert.strictEqual(ap.novos.length, 0);
assert.strictEqual(d.vila.folhas, 50);

assert.strictEqual(B.pote(10000, 1), 200);
assert.strictEqual(B.pote(100, 8), 20);
assert.deepStrictEqual([0, 39, 40, 70, 99, 100].map(B.estrelasDe), [0, 0, 1, 2, 2, 3]);

/* Níveis: o animal e a defesa evoluídos são mais fortes, e o nível viaja no mapa */
const forte = B.criar(mapa, 1, { onca: 15 });
B.lancar(forte, 'onca', -1, 0);
assert.strictEqual(forte.tropas[0].vida, Math.round(70 * 2.4));
e.fazenda.bichos.chacal.n = 7;
e.fazenda.lotes['0,0'] = { t: 'enfeite', e: 'arvore', n: 4 };
const comNiveis = B.mapaDe(e);
assert.deepStrictEqual(comNiveis.itens.find((i) => i[3] === 'chacal'), [1, 0, 'defesa', 'chacal', 7]);
assert.deepStrictEqual(B.validarMapa(comNiveis, 1), comNiveis);
assert.strictEqual(B.criar(comNiveis, 1).alvos.find((a) => a.id === 'chacal').arma.dano, 20 * F.fator(7));
assert.strictEqual(F.DEFESAS.chacal.dano, 20, 'A tabela não é alterada pela batalha');
assert.deepStrictEqual(B.validarMapa({ c: 4, l: 4, itens: [[0, 0, 'defesa', 'chacal', 999]] }, 1).itens[0], [0, 0, 'defesa', 'chacal', 15]);
assert.deepStrictEqual(B.validarExercito({ onca: 99, dragao: 3 }), { onca: 15 });
assert.deepStrictEqual(Object.keys(B.validarExercito(undefined)), Object.keys(B.TROPAS), 'Repetições antigas');

/* Posição do sorteio que escolhe o animal pedido entre os que ainda podem ser capturados. */
const alvo = (estado, id) => {
  const ids = Object.keys(F.PERSONAGENS).filter((i) => !((estado.fazenda.bichos || {})[i] && estado.fazenda.bichos[i].n >= F.MAX_NIVEL));
  return (ids.indexOf(id) + 0.5) / ids.length;
};

/* A Harpia é capturada como os demais e passa a atacar fazendas. */
const comHarpia = novoEstado(0);
F.criar(comHarpia, agora);
assert.strictEqual(B.procurar(comHarpia, agora, () => alvo(comHarpia, 'harpia')).selvagem, 'harpia');
assert.strictEqual(B.custoDaCaptura(comHarpia, 'harpia'), 280);
assert.strictEqual(B.concluirCaptura(comHarpia, 'harpia', true, agora).nivel, 1);
assert.deepStrictEqual(Object.keys(B.exercitoDe(comHarpia)), ['onca', 'harpia']);

const comBoitata = novoEstado(0);
F.criar(comBoitata, agora);
assert.strictEqual(B.procurar(comBoitata, agora, () => alvo(comBoitata, 'boitata')).selvagem, 'boitata');
assert.strictEqual(B.concluirCaptura(comBoitata, 'boitata', true, agora).nivel, 1);
assert.deepStrictEqual(Object.keys(B.exercitoDe(comBoitata)), ['onca']);

/* Captura: sem limite diário, paga em folhas; o animal sorteado é mantido até o confronto */
const c = novoEstado(0);
F.criar(c, agora);
assert.deepStrictEqual(c.fazenda.bichos, { onca: { n: 1 } });
assert.strictEqual(B.selvagemDe(c), '', 'Não há animal antes da procura');
assert(!B.pagarCaptura(c, agora).ok, 'Nada a pagar sem animal à vista');
assert.strictEqual(B.procurar(c, agora, () => alvo(c, 'chacal')).selvagem, 'chacal');
assert.strictEqual(B.procurar(c, agora, () => 0).selvagem, 'chacal', 'Não se troca o animal sorteado');
const preco = B.custoDaCaptura(c, 'chacal');
assert.strictEqual(preco, F.PERSONAGENS.chacal.base);
c.vila.folhas = preco - 1;
assert(!B.pagarCaptura(c, agora).ok && c.vila.folhas === preco - 1, 'Sem folhas, nada é cobrado');
c.vila.folhas = preco + 5;
assert.deepStrictEqual(B.pagarCaptura(c, agora), { ok: true, id: 'chacal', custo: preco });
assert.strictEqual(c.vila.folhas, 5);
assert.deepStrictEqual(B.concluirCaptura(c, 'chacal', false, agora, preco), { id: 'chacal', capturado: false });
assert(!c.fazenda.bichos.chacal && B.selvagemDe(c) === '' && c.vila.folhas === 5, 'A derrota não devolve as folhas');
for (let i = 0; i < 6; i++) {
  assert.strictEqual(B.procurar(c, agora, () => alvo(c, 'onca')).selvagem, 'onca');
  B.concluirCaptura(c, 'onca', true, agora);
}
assert.strictEqual(c.fazenda.bichos.onca.n, 7, 'Cada repetido sobe um nível, sem limite no dia');
assert(B.custoDaCaptura(c, 'onca') > F.PERSONAGENS.onca.base, 'O repetido custa mais conforme o nível');
assert(B.concluirCaptura(c, 'golem', true, agora).novo);
c.fazenda.bichos.onca = { n: 14, o: agora + HORA };
const noMaximo = B.concluirCaptura(c, 'onca', true, agora);
assert(noMaximo.nivel === 15 && noMaximo.folhas > 0 && !c.fazenda.bichos.onca.o, 'A obra no último nível é devolvida');
/* No nível máximo, o que foi pago pela tentativa volta; o animal não é mais sorteado */
c.vila.folhas = 0;
assert.strictEqual(B.concluirCaptura(c, 'onca', true, agora, 250).folhas, 250);
assert.strictEqual(c.vila.folhas, 250);
assert.notStrictEqual(B.procurar(c, agora, () => 0).selvagem, 'onca');
Object.keys(F.PERSONAGENS).forEach((id) => { c.fazenda.bichos[id] = { n: F.MAX_NIVEL }; });
c.fazenda.captura = { selvagem: '' };
assert(!B.procurar(c, agora).ok, 'Todos no nível máximo');

/* Dados gravados antes da reforma dos animais continuam válidos: os nomes antigos viram os novos papéis. */
assert.deepStrictEqual(B.validarExercito({ galo: 4, cabra: 2, falcao: 3, touro: 5 }), { onca: 4, jacare: 2, harpia: 3, golem: 5 });
assert.deepStrictEqual(B.validarExercito({ galo: 4, onca: 7 }), { onca: 7 });
assert.deepStrictEqual(B.validarMapa({ c: 4, l: 4, itens: [[0, 0, 'defesa', 'cao', 3]] }, 1).itens, [[0, 0, 'defesa', 'chacal', 3]]);
const antigaLuta = B.criar(B.validarMapa({ c: 4, l: 4, itens: [[1, 1, 'solo', '']] }, 1), 1, B.validarExercito({ galo: 1 }));
assert(B.lancar(antigaLuta, 'galo', -1, 0) && antigaLuta.tropas[0].tipo === 'onca', 'Um lançamento gravado com o nome antigo vale para o novo animal');

console.log('Batalha: tudo certo.');
