/* Testes da Arena: node testes/arena.js (com --tabela, mostra a dificuldade de cada bot). */
'use strict';
const assert = require('assert');
const D = require('../js/duelo-regras.js');
const A = require('../js/arena-regras.js');

const semente = (s) => () => {
  s = (s + 0x6D2B79F5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/* A escada: 30 adversários, cinco por divisão, com habilidades válidas e dificuldade crescente. */
assert.strictEqual(A.BOTS.length, A.DIVISOES.length * A.POR_DIVISAO);
assert.strictEqual(new Set(A.BOTS.map((b) => b.nome)).size, A.BOTS.length);
A.BOTS.forEach((b, n) => {
  assert.strictEqual(b.n, n);
  assert(D.LUTADORES[b.id] && b.golpes[0] === 'investida' && b.golpes.length >= 2 && b.golpes.length <= 3 && new Set(b.golpes).size === b.golpes.length && b.golpes.every((g) => D.APRENDIVEIS.includes(g)), b.nome);
  assert(b.nivel >= 1 && b.nivel <= 15 && (!n || b.nivel >= A.BOTS[n - 1].nivel));
});

/* O Bento, duelo de estreia, é bem mais fraco e lento; os demais seguem a curva de sempre. */
assert.deepStrictEqual(A.BOTS[0].vantagem, { vida: 0.55, golpe: 0.45, especial: 0.4 });
assert.deepStrictEqual(A.BOTS[0].ia, { esquiva: 0, confronto: 0, demora: 2.2, varia: 1.6, transforma: false });
assert.deepStrictEqual(A.BOTS[1].vantagem, { vida: 0.82, golpe: 0.67, especial: 0.62 });
assert.deepStrictEqual(A.BOTS[1].ia, { esquiva: 0.07, confronto: 0.02, demora: 1.27, varia: 1.37, transforma: false });
assert.deepStrictEqual(A.BOTS[29].vantagem, { vida: 1.58, golpe: 1.3, especial: 1.15 });

/* Cansaço do Bento: -10% de vida por derrota antes da primeira vitória, até -30%. */
const estreia = { moedas: 0, vila: { folhas: 0, mexido: 0 }, arena: { degrau: 0, vitorias: 0, amigos: { v: 0, d: 0 }, derrotasEstreia: 0 } };
assert.strictEqual(A.cansaco(estreia), 0);
assert.strictEqual(A.botPara(estreia, 0), A.BOTS[0]);
[10, 20, 30, 30, 30].forEach((esperado, i) => {
  assert.deepStrictEqual(A.concluir(estreia, 0, false, 100 + i), { venceu: false, cansaco: esperado });
  assert.strictEqual(A.cansaco(estreia), esperado);
});
assert.strictEqual(A.botPara(estreia, 0).vantagem.vida, 0.39);
assert.strictEqual(A.botPara(estreia, 1), A.BOTS[1]);
estreia.arena.degrau = 1;
assert.strictEqual(A.cansaco(estreia), 0);
assert.strictEqual(A.botPara(estreia, 0), A.BOTS[0]);
assert.deepStrictEqual(A.concluir(estreia, 0, false, 200), { venceu: false });

/* Somente o próximo e os já vencidos podem ser enfrentados; a primeira vitória vale mais. */
const e = { moedas: 0, vila: { folhas: 0, mexido: 0 }, arena: { degrau: 0, vitorias: 0, amigos: { v: 0, d: 0 } } };
assert(A.liberado(e, 0) && !A.liberado(e, 1) && !A.liberado(e, -1) && !A.liberado(e, 0.5));
assert.deepStrictEqual(A.concluir(e, 0, false, 5), { venceu: false, cansaco: 10 });
assert.deepStrictEqual(A.concluir(e, 3, true, 5), { venceu: false });
let r = A.concluir(e, 0, true, 10);
assert(r.primeira && r.folhas === 60 && r.moedas === 10 && !r.divisao && e.arena.degrau === 1 && e.vila.folhas === 60 && e.moedas === 10 && e.vila.mexido === 10);
r = A.concluir(e, 0, true, 11);
assert(!r.primeira && r.moedas === 0 && r.folhas < 60 && e.arena.degrau === 1 && e.arena.vitorias === 2);
for (let n = 1; n < 5; n++) r = A.concluir(e, n, true, 20 + n);
assert.strictEqual(r.divisao, 'Bronze');
e.arena.degrau = A.BOTS.length;
assert.strictEqual(A.vencidos(e), A.BOTS.length);
assert(A.liberado(e, A.BOTS.length - 1) && !A.liberado(e, A.BOTS.length));

/* Contra amigos, empate não conta e não há prêmio. */
const folhas = e.vila.folhas;
A.registrarAmistoso(e, 1, 30);
A.registrarAmistoso(e, 0, 31);
A.registrarAmistoso(e, -1, 32);
assert.deepStrictEqual(e.arena.amigos, { v: 1, d: 1 });
assert(e.vila.folhas === folhas && e.vila.mexido === 31);

/* Código da sala: cinco caracteres sem os que se confundem; aceita minúsculas e espaços. */
for (let s = 1; s <= 200; s++) {
  const c = A.novoCodigo(semente(s));
  assert(/^[A-HJ-NP-Z2-9]{5}$/.test(c), c);
  assert.strictEqual(A.lerCodigo(' ' + c.toLowerCase() + ' '), c);
}
['', 'ABC', 'ABCDEF', 'ABCD0', 'ABCDI', null].forEach((t) => assert.strictEqual(A.lerCodigo(t), '', String(t)));

/* Equilíbrio, com o animal do jogador no mesmo nível do bot e as habilidades próprias. */
const G = D.GOLPES_ESPECIAIS;
function lutar(luta, atento) {
  let desviarEm = null;
  while (!luta.fim) {
    luta.eventos = [];
    D.avancar(luta);
    if (!atento) continue;
    if (luta.eventos.some((ev) => ev.tipo === 'trava' && ev.de === 1)) desviarEm = luta.passos + 18;
    if (desviarEm !== null && luta.passos >= desviarEm && (D.desviar(luta, 0) || luta.passos > desviarEm + 20)) desviarEm = null;
    const [meu, rival] = luta.lutadores;
    if (rival.estado === 'carga') continue;
    if (D.especial(luta, 0, 'transformacao')) continue;
    const ultimo = D.TRANSFORMACOES[meu.id].especial;
    if (G[ultimo].forma !== 'volta' || Math.hypot(meu.x - rival.x, meu.y - rival.y) < G[ultimo].raio * 0.8) {
      if (D.especial(luta, 0, ultimo)) continue;
    }
    const combo = meu.golpes.find((g) => D.combina(luta, 0, g));
    if (combo && D.especial(luta, 0, combo)) continue;
    /* Com energia de sobra, usa primeiro as habilidades escolhidas e, na falta delas, o Ataque rápido. */
    if (meu.energia >= 90 || meu.clones.length) {
      if (!meu.golpes.filter((g) => g !== 'investida').some((g) => D.especial(luta, 0, g))) D.especial(luta, 0, 'investida');
    }
  }
  return luta.vencedor === 0;
}
const ids = Object.keys(D.LUTADORES);
function taxa(bot, atento, acima = 0) {
  let v = 0, n = 0;
  ids.forEach((id, k) => {
    for (let s = 1; s <= 12; s++, n++) v += lutar(D.criarContraBot(id, Math.min(15, bot.nivel + acima), D.NATURAIS[id], bot, semente(s * 131 + k * 17 + bot.n)), atento) ? 1 : 0;
  });
  return Math.round(100 * v / n);
}
const tabela = A.BOTS.map((b) => [b.n, b.nome, b.nivel, taxa(b, false), taxa(b, true), taxa(b, true, 2)]);
if (process.argv.includes('--tabela')) console.log('bot, nome, nível, parado %, atento %, atento 2 níveis acima %\n' + tabela.map((l) => l.join('  ')).join('\n'));
const media = (d, col) => tabela.slice(d * 5, d * 5 + 5).reduce((t, l) => t + l[col], 0) / 5;
assert(media(0, 4) >= 85, 'O Bronze deve ser muito acessível: ' + media(0, 4));
assert(media(0, 3) <= 40, 'Mesmo no Bronze é preciso comandar: ' + media(0, 3));
assert(media(5, 4) < media(0, 4), 'A Lenda é mais difícil que o Bronze');
tabela.forEach((l) => assert(l[5] >= 25, 'Bot quase impossível: ' + l[1] + ' ' + l[5] + '%'));
assert(media(5, 5) >= 40, 'A Lenda continua possível: ' + media(5, 5));

console.log('Arena: tudo certo.');
