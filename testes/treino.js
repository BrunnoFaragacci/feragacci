/* Verifica as regras do campo de treino: node testes/treino.js */
'use strict';
const assert = require('assert');
const F = require('../js/fazenda-regras.js');
const D = require('../js/duelo-regras.js');
const T = require('../js/treino-regras.js');

const MIN = 60000;
let agora = 1000000000000;
const novoEstado = (bichos) => ({ vila: { folhas: 0, mexido: 0 }, fazenda: { bichos } });

/* Cada animal conhece o Ataque rápido e duas ou três habilidades próprias; as demais exigem treino. */
Object.keys(D.NATURAIS).forEach((id) => assert(D.NATURAIS[id][0] === D.ATAQUE_RAPIDO && new Set(D.NATURAIS[id]).size === D.NATURAIS[id].length && D.NATURAIS[id].length >= 3 && D.NATURAIS[id].length <= 4 && D.NATURAIS[id].every((g) => D.APRENDIVEIS.includes(g)), id));
assert.deepStrictEqual(T.conhecidos({ n: 1 }, 'onca'), D.NATURAIS.onca);
assert.deepStrictEqual(T.conhecidos({ n: 1, a: ['raio', 'inventado', 'fogo', 'sopro'] }, 'onca'), D.NATURAIS.onca.concat('fogo', 'raio'));
Object.keys(D.GOLPES_ESPECIAIS).forEach((g) => assert.strictEqual(T.duracao('golpe', g) > 0, D.APRENDIVEIS.includes(g), g));
assert.deepStrictEqual(D.validarGolpes(['drenar', 'fogo'], D.NATURAIS.onca), ['investida', 'drenar', 'manto']);

/* Começo e impedimentos. */
const e = novoEstado({ onca: { n: 1 }, jacare: { n: 1 }, golem: { n: 1 }, chacal: { n: F.MAX_NIVEL } });
assert(!T.treinar(e, 'harpia', 'nivel', 'leve', agora).ok, 'Animal não capturado');
assert(!T.treinar(e, 'onca', 'golpe', 'drenar', agora).ok, 'A habilidade própria já é conhecida');
assert(!T.treinar(e, 'onca', 'golpe', D.TRANSFORMACOES.onca.especial, agora).ok, 'O especial da transformação não é treinado');
assert(!T.treinar(e, 'onca', 'nivel', 'inventado', agora).ok);
assert(!T.treinar(e, 'chacal', 'nivel', 'leve', agora).ok, 'Nível máximo');
assert.strictEqual(e.vila.mexido, 0);
assert(T.treinar(e, 'onca', 'nivel', 'leve', agora).ok);
assert.strictEqual(e.vila.mexido, agora);
assert(!T.treinar(e, 'onca', 'golpe', 'raio', agora).ok, 'Um treino por animal');
assert(T.treinar(e, 'jacare', 'golpe', 'raio', agora + 1).ok);
assert(T.treinar(e, 'golem', 'golpe', 'psiquico', agora + 2).ok);
assert.strictEqual(T.treinar(e, 'chacal', 'golpe', 'salto', agora).motivo, 'As três vagas de treino estão ocupadas.');
assert.deepStrictEqual(T.treinando(e), ['onca', 'jacare', 'golem']);

/* Andamento, vitórias e cancelamento. */
assert.strictEqual(T.progresso(e.fazenda.bichos.golem.tr, agora + 2), 0);
assert.strictEqual(T.concluir(e, agora + 10 * MIN).length, 0);
assert.strictEqual(T.acelerar(e, 30 * MIN, agora + 10 * MIN), 3);
assert.strictEqual(e.fazenda.bichos.golem.tr.fim, agora + 2 + 30 * MIN);
assert(T.cancelar(e, 'golem', agora + 11 * MIN));
assert(!e.fazenda.bichos.golem.tr && !e.fazenda.bichos.golem.a);

/* Conclusão: golpe aprendido e experiência. */
let feitos = T.concluir(e, agora + 20 * MIN);
assert.deepStrictEqual(feitos.map((r) => r.id), ['onca', 'jacare']);
assert.deepStrictEqual(e.fazenda.bichos.jacare.a, ['raio']);
assert.strictEqual(e.fazenda.bichos.onca.x, 40);
assert.strictEqual(F.nivelDoItem(e.fazenda.bichos.onca), 1);
assert.strictEqual(T.concluir(e, agora + 20 * MIN).length, 0, 'Cada treino vale uma vez');
agora += 60 * MIN;
assert(T.treinar(e, 'onca', 'nivel', 'intenso', agora).ok);
feitos = T.concluir(e, agora + 240 * MIN);
/* 400 de experiência: 60 para o nível 2, 100 para o 3, 140 para o 4 e 100 de sobra. */
assert.strictEqual(feitos[0].subiu, 3);
assert.strictEqual(e.fazenda.bichos.onca.n, 4);
assert.strictEqual(e.fazenda.bichos.onca.x, 100);

/* No nível máximo, a experiência para e a obra paga é devolvida. */
e.fazenda.bichos.golem = { n: F.MAX_NIVEL - 1, x: T.xpNecessario(F.MAX_NIVEL - 1) - 10, o: agora + 999 * MIN };
const resultado = T.darXp(e, 'golem', 500);
assert.strictEqual(resultado.subiu, 1);
assert.strictEqual(e.fazenda.bichos.golem.x, 0);
assert(!e.fazenda.bichos.golem.o);
assert.strictEqual(e.vila.folhas, F.custoDoNivel(F.PERSONAGENS.golem.base, F.MAX_NIVEL - 1));

/* Entre aparelhos: golpes somados, maior experiência no mesmo nível e treino do aparelho recente. */
const juntar = (recente, antiga) => {
  const destino = Object.assign({}, F.nivelDoItem(antiga) > F.nivelDoItem(recente) ? antiga : recente);
  return T.unir(destino, [recente, antiga], recente);
};
const novo = { t: 'golpe', q: 'salto', ini: 500, fim: 900 };
let u = juntar({ n: 2, x: 10, a: ['raio'], g: ['raio', 'agua', 'gelo'], tr: novo }, { n: 2, x: 30, a: ['orbes'] });
assert.deepStrictEqual(u.a, ['raio', 'orbes']);
assert.strictEqual(u.x, 30);
assert.deepStrictEqual(u.tr, novo);
assert.deepStrictEqual(u.g, ['raio', 'agua', 'gelo']);
/* Treino já concluído no outro aparelho não volta. */
u = juntar({ n: 1, x: 50, tr: { t: 'nivel', q: 'leve', ini: 100, fim: 200 } }, { n: 2, x: 5, u: 100 });
assert(!u.tr && u.n === 2 && u.x === 5 && u.u === 100);
/* Cancelado no aparelho recente, não volta. */
u = juntar({ n: 1 }, { n: 1, tr: novo });
assert(!u.tr);
/* A aparência escolhida é a do aparelho recente, inclusive a volta à mais nova. */
assert.strictEqual(juntar({ n: 15, ap: 1 }, { n: 15, ap: 2 }).ap, 1);
assert.strictEqual(juntar({ n: 15 }, { n: 15, ap: 2 }).ap, undefined);

console.log('Campo de treino: tudo certo.');
