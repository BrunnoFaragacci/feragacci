/* Testes da demonstração dos golpes: node testes/ensaio.js. Cada golpe precisa produzir o seu efeito. */
'use strict';
const assert = require('assert');
const D = require('../js/duelo-regras.js');
const E = require('../js/ensaio.js');
const G = D.GOLPES_ESPECIAIS;

/* Sorteio com semente, para que os resultados se repitam. */
const semente = (s) => () => {
  s = (s + 0x6D2B79F5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/* Executa o ensaio por duas voltas completas e devolve os acontecimentos de cada uma. */
function demonstrar(id, golpe, s = 3) {
  const d = D.criar(id, 1, id, 1, semente(s), [], 'boneco'), e = E.criar(d, golpe);
  const voltas = [[]];
  for (let n = 0; n < 60 * 60 && voltas.length < 3; n++) {
    const texto = E.avancar(e, D.PASSO);
    if (texto === 'Repetindo a demonstração.') voltas.push([]);
    d.eventos = [];
    D.avancar(d);
    voltas[voltas.length - 1].push(...d.eventos);
    assert(!d.fim, golpe + ': o ensaio não termina');
  }
  assert.strictEqual(voltas.length, 3, golpe + ' (' + id + '): a demonstração não se repetiu');
  return voltas.slice(0, 2);
}

const donoDe = (golpe) => Object.keys(D.TRANSFORMACOES).find((id) => D.TRANSFORMACOES[id].especial === golpe);
const casos = D.APRENDIVEIS.map((g) => ['onca', g]).concat(Object.keys(D.TRANSFORMACOES).map((id) => [id, D.TRANSFORMACOES[id].especial]),
  Object.keys(D.TRANSFORMACOES).map((id) => [id, 'transformacao']), Object.keys(D.TRANSFORMACOES).map((id) => [id, 'clones']));

const falhas = [];
casos.forEach(([id, golpe]) => {
  const g = G[golpe];
  assert(!g.final || golpe === 'transformacao' || donoDe(golpe) === id);
  demonstrar(id, golpe).forEach((eventos, volta) => {
    const tem = (tipo, teste = () => true) => eventos.some((e) => e.tipo === tipo && teste(e));
    const feriuOBoneco = tem('dano', (e) => e.em === 1);
    let certo;
    if (golpe === 'clones') certo = tem('clones') && tem('lancar', (e) => e.copias > 0) && feriuOBoneco;
    else if (golpe === 'transformacao') certo = tem('transformou');
    else if (golpe === 'reflexo') certo = tem('refletiu') && feriuOBoneco;
    else if (golpe === 'couraca') certo = tem('revide');
    else if (golpe === 'grito' || golpe === 'manto') certo = tem('apoio') && tem('golpe', (e) => e.de === 0) && feriuOBoneco;
    else if (g.cura) certo = tem('apoio', (e) => e.valor > 0);
    else certo = tem('lancar', (e) => e.golpe === golpe) && feriuOBoneco;
    if (!certo) falhas.push(golpe + ' (' + id + '), volta ' + (volta + 1) + ': ' + [...new Set(eventos.map((e) => e.tipo))].join(' '));
  });
});
assert.deepStrictEqual(falhas, []);
console.log('demonstração: ok (' + casos.length + ' casos)');
