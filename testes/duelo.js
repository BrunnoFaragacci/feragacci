/* Testes do duelo de captura: node testes/duelo.js (com --tabela, mostra o equilíbrio). */
'use strict';
const assert = require('assert');
const D = require('../js/duelo-regras.js');

/* Sorteio com semente, para que os resultados se repitam. */
const semente = (s) => () => {
  s = (s + 0x6D2B79F5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
/* Os testes de cada mecânica correm sem os elementos, que voltam antes das provas de equilíbrio. */
const DOS_FERAMONS = Object.assign({}, D.ELEMENTO_DE);
const semElementos = () => Object.keys(D.ELEMENTO_DE).forEach((id) => delete D.ELEMENTO_DE[id]);
const comElementos = () => Object.assign(D.ELEMENTO_DE, DOS_FERAMONS);
semElementos();
/* Do mesmo modo, as passivas só entram nas provas próprias e no equilíbrio. */
const PASSIVAS_DOS_FERAMONS = Object.assign({}, D.PASSIVA_DE);
const semPassivas = () => Object.keys(D.PASSIVA_DE).forEach((id) => delete D.PASSIVA_DE[id]);
const comPassivas = () => Object.assign(D.PASSIVA_DE, PASSIVAS_DOS_FERAMONS);
semPassivas();
const G = D.GOLPES_ESPECIAIS;
const TODOS = D.APRENDIVEIS;
const donoDe = (final) => Object.keys(D.TRANSFORMACOES).find((id) => D.TRANSFORMACOES[id].especial === final);

function dentroDoCampo(d) {
  d.lutadores.forEach((f) => [f, ...f.clones].forEach((p) =>
    assert(p.x >= D.LIMITES.x0 - 1 && p.x <= D.LIMITES.x1 + 1 && p.y >= D.LIMITES.y0 - 1 && p.y <= D.LIMITES.y1 + 1, 'Fora do campo')));
}
/* Avança o tempo e devolve os acontecimentos do período. */
function passar(d, segundos, aCadaPasso) {
  const eventos = [];
  for (let i = 0; i < Math.round(segundos * 60); i++) {
    d.eventos = [];
    D.avancar(d);
    eventos.push(...d.eventos);
    if (aCadaPasso) aCadaPasso(d.eventos);
  }
  return eventos;
}
const danoEm = (eventos, i) => eventos.filter((e) => e.tipo === 'dano' && e.em === i && e.especial).reduce((t, e) => t + e.valor, 0);
/* Duelo parado: o selvagem não comanda nada e ninguém dá golpes comuns. */
function bancada(meu = 'galo', s = 5) {
  const d = D.criar(meu, 1, 'cabra', 1, semente(s));
  const [eu, ele] = d.lutadores;
  ele.ia = null;
  ele.golpes = TODOS;
  eu.golpes = TODOS;
  const preparar = () => {
    Object.assign(eu, { x: 280, y: 360, energia: 100, espera: 99, estado: 'livre', t: 0, recarga: 0 });
    Object.assign(ele, { x: 640, y: 360, espera: 99, plano: { tipo: 'esperar', t: 99 } });
    eu.plano = { tipo: 'esperar', t: 99 };
  };
  preparar();
  return { d, eu, ele, preparar };
}

/* Escolha das habilidades: o Ataque rápido e mais uma (duas no nível máximo), conhecidas e sem repetição. */
assert.deepStrictEqual(D.validarGolpes(undefined, D.NATURAIS.galo), D.NATURAIS.galo);
assert.deepStrictEqual(D.validarGolpes(['fogo', 'pedras', 'agua']), ['investida', 'fogo', 'pedras']);
assert.strictEqual(D.ATAQUE_RAPIDO, 'investida');
assert.deepStrictEqual(D.validarGolpes(['fogo', 'pedras', 'agua'], undefined, 1), ['investida', 'fogo']);
assert.deepStrictEqual(D.validarGolpes(['investida', 'fogo', 'pedras'], undefined, 14), ['investida', 'fogo']);
assert.deepStrictEqual(D.validarGolpes(['fogo', 'pedras', 'agua'], undefined, 15), ['investida', 'fogo', 'pedras']);
assert.deepStrictEqual(D.validarGolpes(undefined, undefined, 1), ['investida', D.APRENDIVEIS.find((g) => g !== 'investida')]);
assert.strictEqual(D.vagas(1), 2);
assert.strictEqual(D.vagas(14), 2);
assert.strictEqual(D.vagas(15), 3);
Object.keys(D.LUTADORES).forEach((id) => assert.strictEqual(D.NATURAIS[id][0], 'investida', id));
assert.deepStrictEqual(D.criar('galo', 1, 'cao', 1, semente(2), ['fogo', 'gelo', 'pedras']).lutadores[0].golpes, ['investida', 'fogo']);
assert.deepStrictEqual(D.criar('galo', 15, 'cao', 15, semente(2), ['fogo', 'gelo', 'pedras']).lutadores[0].golpes, ['investida', 'fogo', 'gelo']);
assert.strictEqual(new Set(D.validarGolpes(['fogo', 'fogo', 'raio'])).size, 3);
assert(!D.validarGolpes(['sopro', 'transformacao']).includes('sopro'), 'Os especiais não são escolhidos');
assert.deepStrictEqual(D.criar('galo', 1, 'cao', 1, semente(2), ['fogo', 'gelo', 'pedras']).lutadores[1].golpes, D.NATURAIS.cao.slice(0, 2));

/* Cada golpe exige o seu custo em energia. */
let { d, eu, ele } = bancada();
eu.energia = D.GOLPES_ESPECIAIS.agua.custo - 1;
assert.strictEqual(D.impedimento(d, 0, 'agua'), 'energia');
assert(!D.especial(d, 0, 'agua'));
eu.energia = 100;
assert(D.especial(d, 0, 'agua') && eu.energia === 100 - D.GOLPES_ESPECIAIS.agua.custo);
assert(!D.especial(d, 0, 'gelo') && !D.desviar(d, 0), 'Quem carrega não repete nem desvia');

/* Todos os ataques atingem um alvo parado e erram quem desvia depois da mira. */
const ATAQUES = TODOS.filter((g) => G[g].forma !== 'apoio');
const FINAIS = Object.keys(D.TRANSFORMACOES).map((id) => D.TRANSFORMACOES[id].especial);
assert.strictEqual(TODOS.length, 36);
assert.strictEqual(new Set(FINAIS).size, 17);
FINAIS.forEach((g) => assert(G[g].final && !TODOS.includes(g), g));
/* Os golpes em volta exigem o rival por perto. */
const aproximar = (b, g) => { if (G[g].forma === 'volta') b.ele.x = b.eu.x + 150; };
/* Prepara a bancada para o golpe: os especiais exigem o animal certo, transformado. */
function para(g) {
  const b = bancada(G[g].final ? donoDe(g) : 'galo');
  if (G[g].final) b.eu.transformado = true;
  aproximar(b, g);
  return b;
}
ATAQUES.concat(FINAIS).forEach((g) => {
  [false, true].forEach((desvia) => {
    const b = para(g);
    assert(D.especial(b.d, 0, g), g);
    const eventos = passar(b.d, 4.5, (agora) => { if (desvia && agora.some((e) => e.tipo === 'trava')) D.desviar(b.d, 1); });
    const dano = danoEm(eventos, 1);
    if (desvia) assert.strictEqual(dano, 0, 'Desviar escapa de ' + g);
    else assert(dano >= b.eu.forca * G[g].forca * (G[g].final ? D.TRANSFORMADO : 1) - 4, g + ' causou ' + dano);
  });
});

/* Clones: surgem dois, repetem o golpe seguinte e aumentam o dano. */
function comClones(golpe) {
  const b = bancada();
  D.especial(b.d, 0, 'clones');
  passar(b.d, 0.8);
  assert.strictEqual(b.eu.clones.length, 2);
  assert.strictEqual(D.impedimento(b.d, 0, 'clones'), 'ativo');
  b.preparar();
  aproximar(b, golpe);
  D.especial(b.d, 0, golpe);
  const eventos = passar(b.d, 5);
  const lancado = eventos.find((e) => e.tipo === 'lancar' && e.golpe === golpe);
  assert.strictEqual(lancado.copias, 2);
  return danoEm(eventos, 1);
}
/* Presos ou erguidos, o rival já sofre o golpe inteiro; os demais ganham força com as cópias. */
ATAQUES.filter((g) => !['esfera', 'turbilhao', 'telecinese', 'tornado'].includes(g)).forEach((g) => {
  const base = bancada();
  aproximar(base, g);
  D.especial(base.d, 0, g);
  const sozinho = danoEm(passar(base.d, 5), 1), junto = comClones(g);
  assert(junto > sozinho * 1.25, 'Clones com ' + g + ': ' + sozinho + ' → ' + junto);
});
/* O golpe comum do adversário pode acertar uma cópia, que então some. */
let b = bancada();
D.especial(b.d, 0, 'clones');
passar(b.d, 0.8);
const copia = b.eu.clones[0];
Object.assign(b.ele, { x: copia.x + 90, y: copia.y, espera: 0, foco: copia, plano: { tipo: 'aproximar', t: 2 } });
assert(passar(b.d, 0.6).some((e) => e.tipo === 'sumiu'));
assert.strictEqual(b.eu.clones.length, 1);
passar(b.d, D.CLONES.vida + 1);
assert.strictEqual(b.eu.clones.length, 0, 'As cópias duram pouco');

/* Combinações elementais. */
function combinar(primeiro, segundo) {
  const c = bancada(G[segundo].final ? donoDe(segundo) : 'galo');
  D.especial(c.d, 0, primeiro);
  /* Espera o primeiro golpe acertar e libera o atacante para o segundo. */
  let n = 0;
  while (n++ < 300 && !passar(c.d, 1 / 60).some((e) => e.tipo === 'contato')) { /* avança */ }
  while (n++ < 400 && c.eu.estado !== 'livre') passar(c.d, 1 / 60);
  if (G[segundo].final) c.eu.transformado = true;
  const alvo = { x: c.ele.x, y: c.ele.y };
  c.preparar();
  Object.assign(c.ele, alvo);
  if (D.GOLPES_ESPECIAIS[segundo].forma === 'volta') c.eu.x = alvo.x > 400 ? alvo.x - 150 : alvo.x + 150;
  assert(D.especial(c.d, 0, segundo), segundo);
  const eventos = passar(c.d, 3.5);
  return { combo: eventos.some((e) => e.tipo === 'combo'), eventos, c };
}
/* Cada combinação é possível depois do golpe que a prepara. */
const PREPARA = { molhado: 'agua', congelado: 'gelo', preso: 'turbilhao' };
Object.entries(D.COMBOS).forEach(([g, c]) => assert(combinar(PREPARA[c.quando], g).combo, PREPARA[c.quando] + ' e depois ' + g));
b = bancada();
D.especial(b.d, 0, 'gelo');
passar(b.d, 1.2);
assert.strictEqual(b.ele.estado, 'congelado');
assert(!D.desviar(b.d, 1) && !D.especial(b.d, 1, 'gelo'), 'Congelado não age');

/* Jatos opostos se chocam, e somente o mais fraco sofre o dano. */
b = bancada();
b.ele.energia = 100;
assert(D.especial(b.d, 0, 'raio') && D.especial(b.d, 1, 'psiquico'));
let eventos = passar(b.d, 3);
assert(eventos.some((e) => e.tipo === 'choque'), 'Choque de jatos');
assert.strictEqual(eventos.find((e) => e.tipo === 'rompeu').de, 1);
assert(danoEm(eventos, 0) > 0 && danoEm(eventos, 1) === 0);
assert(danoEm(eventos, 0) < b.ele.forca * D.GOLPES_ESPECIAIS.psiquico.forca);

/* O laço devolve vida a quem o lançou e tira energia do rival. */
b = bancada();
b.eu.vida = 100;
b.ele.energia = 100;
D.especial(b.d, 0, 'drenar');
eventos = passar(b.d, 3);
assert(b.eu.vida > 100 + danoEm(eventos, 1) * 0.7 && b.ele.energia < 100);

/* Apoios: curar, enfurecer, refletir, proteger e sumir. */
b = bancada();
assert.strictEqual(D.impedimento(b.d, 0, 'espirito'), 'cheia');
b.eu.vida = 100;
D.especial(b.d, 0, 'espirito');
passar(b.d, 1);
assert(Math.abs(b.eu.vida - 100 - b.eu.total * G.espirito.cura) < 1, 'Cura');
['grito', 'reflexo', 'couraca', 'manto'].forEach((g) => {
  const c = bancada();
  D.especial(c.d, 0, g);
  passar(c.d, 0.7);
  assert(c.eu[g] > 0 && D.impedimento(c.d, 0, g) === 'ativo', g);
  passar(c.d, G[g].dura);
  assert.strictEqual(c.eu[g], 0, 'O efeito de ' + g + ' acaba');
});
/* O grito aumenta o dano dos especiais. */
b = bancada();
D.especial(b.d, 0, 'grito');
passar(b.d, 0.7);
b.preparar();
D.especial(b.d, 0, 'raio');
assert(Math.abs(danoEm(passar(b.d, 1.5), 1) - b.eu.forca * G.raio.forca * D.GRITO.dano) < 3);
/* O Reflexo devolve jatos e projéteis; os demais golpes passam. */
['raio', 'fogo', 'orbes', 'anzol', 'machado', 'canhao'].forEach((g) => {
  const c = bancada();
  c.ele.energia = 100;
  c.ele.reflexo = 9;
  D.especial(c.d, 0, g);
  const ev = passar(c.d, 5);
  assert(ev.some((e) => e.tipo === 'refletiu'), 'Refletir ' + g);
  assert.strictEqual(danoEm(ev, 1), 0, g + ' não atinge quem reflete');
  assert(danoEm(ev, 0) > 0, g + ' volta a quem lançou');
});
b = bancada();
b.ele.reflexo = 9;
D.especial(b.d, 0, 'pedras');
assert(danoEm(passar(b.d, 3), 1) > 0, 'Pedras não são refletidas');
/* A couraça fere quem ataca. */
b = bancada();
b.ele.couraca = 9;
D.especial(b.d, 0, 'raio');
assert(danoEm(passar(b.d, 1.5), 0) > 0, 'Couraça contra especial');
b = bancada();
b.ele.couraca = 9;
Object.assign(b.eu, { x: b.ele.x - 100, espera: 0, plano: { tipo: 'aproximar', t: 2 } });
assert(passar(b.d, 0.6).some((e) => e.tipo === 'revide'), 'Couraça contra golpe comum');
/* Invisível, o rival não é atingido por golpes comuns nem seguido pela mira. */
b = bancada();
Object.assign(b.eu, { x: b.ele.x - 100, espera: 0, plano: { tipo: 'aproximar', t: 2 } });
b.ele.manto = 3;
b.ele.visto = { x: b.ele.x, y: b.ele.y };
assert.strictEqual(passar(b.d, 0.6).filter((e) => e.tipo === 'dano').length, 0);
b = bancada();
b.ele.energia = 100;
assert(D.especial(b.d, 1, 'manto'));
passar(b.d, 0.3);
b.preparar();
D.especial(b.d, 0, 'raio');
b.ele.y = 480;
assert.strictEqual(danoEm(passar(b.d, 1.5), 1), 0, 'A mira não acompanha o invisível');
/* A maldição tira as habilidades por instantes. */
b = bancada();
b.ele.energia = 100;
D.especial(b.d, 0, 'porquinho');
passar(b.d, 2.2);
assert(b.ele.porquinho > 0 && D.impedimento(b.d, 1, 'raio') === 'porquinho' && D.impedimento(b.d, 1, 'transformacao') === 'porquinho');
passar(b.d, G.porquinho.maldicao);
assert.notStrictEqual(D.impedimento(b.d, 1, 'raio'), 'porquinho');
/* O anzol traz o rival para perto; o tornado o leva rumo ao centro. */
b = bancada();
D.especial(b.d, 0, 'anzol');
passar(b.d, 1.4);
assert(Math.abs(b.ele.x - b.eu.x) < 140, 'Anzol: ' + b.ele.x);
b = bancada();
b.ele.x = 800;
D.especial(b.d, 0, 'tornado');
passar(b.d, 2);
assert(b.ele.x < 720, 'Tornado: ' + b.ele.x);
/* O feixe fere cada vez mais; a nuvem deixa lento. */
b = bancada();
D.especial(b.d, 0, 'feixe');
const pulsos = passar(b.d, 4).filter((e) => e.tipo === 'dano' && e.em === 1).map((e) => e.valor);
assert(pulsos.length === G.feixe.partes && pulsos.every((v, i) => !i || v >= pulsos[i - 1]) && pulsos[G.feixe.partes - 1] > pulsos[0] * 5, pulsos.join());
b = bancada();
D.especial(b.d, 0, 'veneno');
passar(b.d, 2);
assert(b.ele.lento > 0);
/* A carga imparável ganha força com a distância. */
const corrida = (x) => { const c = bancada(); c.ele.x = x; D.especial(c.d, 0, 'disparada'); return danoEm(passar(c.d, 2.5), 1); };
assert(corrida(760) > corrida(430) * 1.2);
/* O machado acerta duas vezes. */
b = bancada();
D.especial(b.d, 0, 'machado');
assert.strictEqual(passar(b.d, 3).filter((e) => e.tipo === 'contato').length, 2);
/* Bots com os golpes novos lutam sem travar e usam os apoios. */
const NOVOS = TODOS.slice(TODOS.indexOf('tronco'));
assert.strictEqual(NOVOS.length, 16);
const usados = new Set();
for (let s = 1; s <= 160; s++) {
  const tres = [NOVOS[s % 16], NOVOS[(s * 5 + 3) % 16], 'fogo'];
  const l = D.criarContraBot('galo', 15, D.validarGolpes(tres), { id: 'touro', nivel: 5, golpes: D.validarGolpes([NOVOS[(s * 3) % 16], NOVOS[(s * 7 + 1) % 16], 'pedras']), vantagem: { vida: 1, golpe: 1, especial: 1 }, ia: D.IA_SELVAGEM }, semente(s));
  const sorte = semente(s + 5);
  while (!l.fim) {
    l.eventos = [];
    if (sorte() < 0.05) D.especial(l, 0, l.lutadores[0].golpes[Math.floor(sorte() * 3)]);
    if (sorte() < 0.008) D.desviar(l, 0);
    D.avancar(l);
    l.eventos.forEach((e) => { if (e.golpe && e.de === 1) usados.add(e.golpe); });
    dentroDoCampo(l);
    assert(l.ataques.length < 60);
    if (l.passos % 120 === 0) assert(D.conferir(D.desempacotar(JSON.parse(JSON.stringify(D.empacotar(l))))), 'Rede no passo ' + l.passos);
  }
  assert(l.lutadores.every((f) => [f.x, f.y, f.vida, f.energia, f.furia].every(Number.isFinite)));
}
NOVOS.forEach((g) => assert(usados.has(g), 'O bot nunca usou ' + g));

/* Transformação: exige a fúria cheia, vale até o fim e libera um especial, uma única vez. */
b = bancada();
b.eu.furia = 40;
assert.strictEqual(D.impedimento(b.d, 0, 'transformacao'), 'furia');
assert.strictEqual(D.impedimento(b.d, 0, 'sopro'), 'indisponivel');
b.eu.furia = 100;
assert(D.especial(b.d, 0, 'transformacao'));
assert(passar(b.d, 1.5).some((e) => e.tipo === 'transformou'));
assert(b.eu.transformado && b.eu.furia === 0);
assert.strictEqual(D.impedimento(b.d, 0, 'transformacao'), 'ativo');
assert.strictEqual(D.impedimento(b.d, 0, 'nevasca'), 'indisponivel', 'Especial de outro animal');
b.preparar();
D.especial(b.d, 0, 'raio');
assert(Math.abs(danoEm(passar(b.d, 1.5), 1) - b.eu.forca * G.raio.forca * D.TRANSFORMADO) < 3);
b.preparar();
assert(D.especial(b.d, 0, 'sopro'));
passar(b.d, 3);
b.preparar();
assert.strictEqual(D.impedimento(b.d, 0, 'sopro'), 'usado');
passar(b.d, 20);
assert(b.eu.transformado);
/* A fúria enche com o tempo e mais ainda com o dano recebido. */
b = bancada();
passar(b.d, 2);
const sozinha = b.ele.furia;
assert(sozinha > 0);
D.especial(b.d, 0, 'raio');
passar(b.d, 1.5);
assert(b.ele.furia > sozinha + D.FURIA.porSegundo * 1.5 + 5);

/* O selvagem traz o Ataque rápido e uma só habilidade própria. */
Object.keys(D.LUTADORES).forEach((id) => {
  const golpes = D.criar('galo', 1, id, 1, semente(3)).lutadores[1].golpes;
  assert.strictEqual(golpes.length, 2);
  assert.strictEqual(golpes[0], D.ATAQUE_RAPIDO);
  assert(D.NATURAIS[id].includes(golpes[1]), id);
  assert(golpes.filter((g) => ATAQUES.includes(g)).length >= 1, id);
});

/* Combate livre: todos os golpes, energia sempre cheia, sem derrota nem limite de tempo. */
const livre = D.criar('galo', 1, 'cabra', 1, semente(4), [], 'boneco');
assert.strictEqual(livre.lutadores[0].golpes.length, TODOS.length);
/* No combate livre, o especial pode ser repetido. */
const solto = D.criar('galo', 1, 'cabra', 1, semente(4), [], 'boneco');
assert(D.especial(solto, 0, 'transformacao'));
passar(solto, 1.5);
for (let i = 0; i < 2; i++) { assert(D.especial(solto, 0, 'sopro'), 'Especial livre'); passar(solto, 4); }
let reposto = false;
for (let volta = 0; volta < 12; volta++) {
  assert(D.especial(livre, 0, ATAQUES[volta % ATAQUES.length]) || livre.lutadores[0].estado !== 'livre');
  reposto = passar(livre, 8).some((e) => e.tipo === 'reposto') || reposto;
  assert.strictEqual(livre.lutadores[0].vida, livre.lutadores[0].total, 'O boneco não ataca');
}
assert(reposto && !livre.fim && livre.passos * D.PASSO > D.DURACAO);
dentroDoCampo(livre);
/* Contra um animal que reage, ninguém é derrotado. */
const contra = D.criar('galo', 1, 'touro', 1, semente(8), [], 'animal');
passar(contra, 120, () => dentroDoCampo(contra));
assert(!contra.fim && contra.lutadores.every((x) => x.vida > 0));

const COM_ESPECIAIS = TODOS.concat('transformacao', 'trovoada', 'vendaval', 'mardechamas', 'bote', 'trombadagua', 'pancada', 'laminagiratoria', 'mare', 'uivo', 'cortes', 'julgamento', 'cristais', 'erupcao');
/* Cada golpe resiste a ser usado em sequência, em qualquer posição e com cópias. */
for (let s = 1; s <= 60; s++) {
  const caos = D.criar('falcao', 3, 'touro', 3, semente(s), [], 'animal');
  const sorte = semente(s + 999);
  passar(caos, 40, () => {
    if (sorte() < 0.06) D.especial(caos, 0, COM_ESPECIAIS[Math.floor(sorte() * COM_ESPECIAIS.length)]);
    if (sorte() < 0.01) D.desviar(caos, 0);
    dentroDoCampo(caos);
  });
  assert(caos.ataques.length < 80, 'Golpes acumulados');
  caos.lutadores.forEach((x) => assert([x.x, x.y, x.vida, x.energia].every(Number.isFinite)));
}

/* Níveis: o animal evoluído é mais forte. */
assert.strictEqual(D.criar('galo', 15, 'galo').lutadores[0].total, Math.round(380 * 2.4));
assert(D.atributos('touro', 5).golpe > D.atributos('touro', 4).golpe);

/* Estilos de jogo: parado (não comanda) ou atento (usa os golpes, combina, transforma-se e desvia). */
function lutar(luta, atento) {
  let desviarEm = null;
  while (!luta.fim) {
    luta.eventos = [];
    D.avancar(luta);
    dentroDoCampo(luta);
    if (!atento) continue;
    if (luta.eventos.some((e) => e.tipo === 'trava' && e.de === 1)) desviarEm = luta.passos + 18;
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
/* Elementos: cada Feramon tem o seu, e cada elemento vence exatamente um e perde para um. */
comElementos();
Object.keys(D.LUTADORES).forEach((id) => assert(D.elementosDe(id).length >= 1, id));
const CICLO = Object.keys(D.ELEMENTOS).filter((el) => el !== 'neutro');
assert.strictEqual(new Set(CICLO.map((el) => D.ELEMENTOS[el].vence)).size, CICLO.length);
CICLO.forEach((el) => assert(CICLO.includes(D.ELEMENTOS[el].vence) && D.ELEMENTOS[el].vence !== el, el));
assert.strictEqual(D.ELEMENTOS.agua.vence, 'fogo');
Object.keys(G).forEach((g) => assert(D.ELEMENTOS[G[g].el], 'Golpe sem elemento: ' + g));
assert.strictEqual(D.vantagem('agua', 'galo'), D.AFINIDADE.forte);
assert.strictEqual(D.vantagem('fogo', 'cabra'), D.AFINIDADE.fraco);
assert.strictEqual(D.vantagem('neutro', 'cabra'), 1);
assert.strictEqual(D.vantagem('agua', 'boneco'), 1);
/* O elemento do golpe aumenta ou reduz o dano, e o acerto é anunciado. */
[['raio', 'cabra', 1], ['fogo', 'cabra', -1], ['raio', 'galo', 0]].forEach(([g, alvo, sentido]) => {
  const c = D.criar('galo', 1, alvo, 1, semente(5));
  const [meu, rival] = c.lutadores;
  Object.assign(meu, { golpes: [g], energia: 100, espera: 99, x: 280, y: 360, plano: { tipo: 'esperar', t: 99 } });
  Object.assign(rival, { ia: null, espera: 99, x: 640, y: 360, plano: { tipo: 'esperar', t: 99 } });
  assert(D.especial(c, 0, g));
  const ev = passar(c, 1.6);
  const total = danoEm(ev, 1), chamas = g === 'fogo' ? meu.forca * 3 : 1;
  const esperado = meu.forca * G[g].forca * D.vantagem(G[g].el, alvo);
  assert(total >= esperado - 3 && total <= esperado + chamas + 3, g + ' contra ' + alvo + ': ' + total);
  assert.strictEqual((ev.find((e) => e.tipo === 'elemento') || { af: 0 }).af, sentido);
  assert(ev.filter((e) => e.tipo === 'dano' && e.em === 1).every((e) => e.af === sentido));
});

/* Fusão: exige os dois no nível máximo, soma os elementos, herda os golpes e não se transforma. */
const dupla = (a, b) => ({ fazenda: { bichos: { galo: { n: a }, falcao: { n: b } } } });
assert(D.podeFundir(dupla(15, 15), 'galcao'));
assert(!D.podeFundir(dupla(15, 14), 'galcao') && !D.podeFundir({ fazenda: { bichos: { galo: { n: 15 } } } }, 'galcao') && !D.podeFundir(dupla(15, 15), 'outro'));
assert.deepStrictEqual(D.elementosDe('galcao'), ['fogo', 'raio']);
assert.strictEqual(D.vantagem('agua', 'galcao'), D.AFINIDADE.forte * D.AFINIDADE.fraco);
assert.strictEqual(D.vantagem('terra', 'galcao'), D.AFINIDADE.forte);
const fusao = D.criar('galcao', 15, 'touro', 15, semente(6), [], 'animal');
const novoLutador = fusao.lutadores[0];
assert(novoLutador.voa && novoLutador.total > D.criar('galo', 15, 'touro').lutadores[0].total && novoLutador.total <= 435 * 2.4);
assert.deepStrictEqual(novoLutador.golpes, D.FUSOES.galcao.golpes);
novoLutador.furia = 100;
assert.strictEqual(D.impedimento(fusao, 0, 'transformacao'), 'indisponivel');
for (let volta = 0; volta < 9; volta++) { D.especial(fusao, 0, novoLutador.golpes[volta % 3]); passar(fusao, 4, () => dentroDoCampo(fusao)); }
assert(!fusao.fim && [novoLutador.x, novoLutador.vida, novoLutador.energia].every(Number.isFinite));

comPassivas();
/* Os cinco animais antigos saem do jogo na etapa seguinte; o equilíbrio é medido entre os que ficam. */
const ANTIGOS = ['galo', 'cabra', 'falcao', 'touro', 'cao'];
const ids = Object.keys(D.LUTADORES).filter((id) => !ANTIGOS.includes(id));
/* Vazio: as habilidades próprias de cada animal. */
const conjuntos = [null, ['agua', 'gelo', 'pedras'], ['clones', 'fogo', 'pedras'], ['fogo', 'gelo', 'agua']];
function vitorias(meu, nivel, outro, media, golpes, atento, vezes) {
  let v = 0;
  for (let s = 1; s <= vezes; s++) v += lutar(D.criar(meu, nivel, outro, media, semente(s * 97 + ids.indexOf(meu) * 7 + ids.indexOf(outro)), golpes || D.NATURAIS[meu]), atento) ? 1 : 0;
  return v / vezes;
}

/* Equilíbrio no começo: quem não comanda quase sempre perde; quem comanda bem costuma vencer. */
const resumo = [];
conjuntos.forEach((golpes) => {
  let parado = 0, atento = 0, n = 0, pior = 1, onde = '';
  ids.forEach((meu) => ids.forEach((outro) => {
    parado += vitorias(meu, 1, outro, 1, golpes, false, 8);
    const a = vitorias(meu, 1, outro, 1, golpes, true, 12);
    atento += a;
    if (a < pior) { pior = a; onde = meu + ' x ' + outro; }
    n++;
  }));
  resumo.push([golpes ? golpes.join('+') : 'próprias', Math.round(100 * parado / n), Math.round(100 * atento / n), Math.round(100 * pior), onde]);
});
if (process.argv.includes('--tabela')) console.log('golpes, parado %, atento %, pior confronto %\n' + resumo.map((l) => l.join('  ')).join('\n'));
resumo.forEach(([golpes, parado, atento, pior, onde]) => {
  assert(parado <= 15, 'Vence sem comandar: ' + golpes + ' ' + parado + '%');
  assert(atento >= 70, 'Difícil demais: ' + golpes + ' ' + atento + '%');
  assert(pior >= 40, 'Confronto quase impossível: ' + golpes + ' ' + onde + ' ' + pior + '%');
});
assert(vitorias('galo', 15, 'touro', 15, null, true, 40) >= 0.8, 'Evoluir ajuda');

/* Passivas: cada Feramon tem uma, e cada tipo faz o que promete. */
Object.keys(D.LUTADORES).forEach((id) => assert(D.PASSIVA_DE[id] && D.PASSIVAS[D.PASSIVA_DE[id].tipo] && D.PASSIVA_DE[id].nome, 'Sem passiva: ' + id));
const comPassiva = (tipo, lado, depois) => {
  const c = bancada('mico', 7);
  c.eu.passiva = c.ele.passiva = null;
  c[lado].passiva = tipo;
  return depois(c);
};
const danoNoRival = (c) => { D.especial(c.d, 0, 'raio'); return danoEm(passar(c.d, 1.5), 1); };
const base = comPassiva(null, 'ele', danoNoRival);
assert(Math.abs(comPassiva('couraca', 'ele', danoNoRival) / base - D.PASSIVAS.couraca.vezes) < 0.02, 'Couraça');
assert(Math.abs(comPassiva('resistente', 'ele', danoNoRival) / base - D.PASSIVAS.resistente.vezes) < 0.02, 'Resistente');
assert(Math.abs(comPassiva('forca', 'eu', danoNoRival) / base - D.PASSIVAS.forca.vezes) < 0.02, 'Força');
assert(Math.abs(comPassiva('furia', 'eu', (c) => { c.eu.vida = c.eu.total * 0.3; return danoNoRival(c); }) / base - D.PASSIVAS.furia.vezes) < 0.02, 'Fúria com pouca vida');
assert(Math.abs(comPassiva('furia', 'eu', danoNoRival) / base - 1) < 0.02, 'Fúria sem pouca vida não age');
comPassiva('regenera', 'eu', (c) => { c.eu.vida = c.eu.total / 2; const antes = c.eu.vida; passar(c.d, 5); assert(Math.abs(c.eu.vida - antes - c.eu.total * D.PASSIVAS.regenera.porSegundo * 5) < 0.5, 'Regeneração'); });
/* Golpes comuns: esquiva, vampirismo e espinhos. */
const golpeComum = (c) => {
  Object.assign(c.eu, { x: 500, y: 360, espera: 0, plano: { tipo: 'aproximar', t: 99 } });
  Object.assign(c.ele, { x: 560, y: 360, espera: 99, plano: { tipo: 'esperar', t: 99 } });
  c.eu.foco = c.ele;
  return passar(c.d, 1.2);
};
const chance = D.PASSIVAS.esquiva.chance;
D.PASSIVAS.esquiva.chance = 1;
assert(comPassiva('esquiva', 'ele', (c) => { const ev = golpeComum(c); return ev.some((e) => e.tipo === 'esquivou' && e.em === 1) && !ev.some((e) => e.tipo === 'dano' && e.em === 1); }), 'Esquiva');
D.PASSIVAS.esquiva.chance = chance;
assert(comPassiva('vampirismo', 'eu', (c) => { c.eu.vida = c.eu.total / 2; golpeComum(c); return c.eu.vida > c.eu.total / 2; }), 'Vampirismo');
assert(comPassiva('espinhos', 'ele', (c) => { c.eu.vida = c.eu.total / 2; const ev = golpeComum(c); return c.eu.vida < c.eu.total / 2 && ev.some((e) => e.tipo === 'dano' && e.em === 0); }), 'Espinhos');
/* Atributos: robusto, veloz, energia e vigor. */
const passivaTemp = (id, tipo, ler) => { const antes = D.PASSIVA_DE[id]; D.PASSIVA_DE[id] = { tipo, nome: 'Teste' }; try { return ler(D.criar(id, 1, 'cabra', 1, semente(3)).lutadores[0]); } finally { D.PASSIVA_DE[id] = antes; } };
const semPassiva = D.criar('guara', 1, 'cabra', 1, semente(3)).lutadores[0];
D.PASSIVA_DE.guara.tipo = 'esquiva';
assert(passivaTemp('guara', 'robusto', (f) => f.total === Math.round(semPassiva.total * D.PASSIVAS.robusto.vezes)), 'Robusto');
assert(passivaTemp('guara', 'veloz', (f) => Math.abs(f.vel - semPassiva.vel * D.PASSIVAS.veloz.vezes) < 0.01), 'Veloz');
assert(passivaTemp('guara', 'energia', (f) => f.energiaK === D.PASSIVAS.energia.vezes), 'Energia');
assert(passivaTemp('guara', 'vigor', (f) => f.energia === semPassiva.energia + D.PASSIVAS.vigor.energia), 'Vigor');

/* Batalha automática: o jogo comanda o animal do jogador e a luta termina sem travar. */
[1, 2, 3, 4].forEach((s) => {
  const auto = D.criar('galo', 5, 'cabra', 5, semente(s), ['fogo', 'gelo', 'pedras']);
  auto.lutadores[0].ia = D.IA_AUTOMATICA;
  let usou = 0, passou = 0;
  while (!auto.fim && passou++ < 20000) { auto.eventos = []; D.avancar(auto); usou += auto.eventos.filter((e) => e.tipo === 'carga' && e.de === 0).length; dentroDoCampo(auto); }
  assert(auto.fim && usou >= 3, 'Automático ' + s + ': ' + usou);
});

/* Duelo entre duas pessoas: a luta atravessa a rede e continua do outro lado. */
const um = { id: 'galo', nivel: 3, golpes: D.NATURAIS.galo }, dois = { id: 'cao', nivel: 99, golpes: ['inventado'] };
const amistoso = D.criarAmistoso(um, dois, semente(11));
assert(amistoso.amistoso && amistoso.lutadores.every((f) => !f.ia && f.golpes.length === (f.nivel === 15 ? 3 : 2)) && amistoso.lutadores[1].nivel === 15);
for (let s = 0; s < 900 && !amistoso.fim; s++) {
  amistoso.eventos = [];
  amistoso.lutadores.forEach((f, i) => { f.energia = 100; if (s % 45 === i * 20) D.especial(amistoso, i, f.golpes[(s / 45 | 0) % f.golpes.length]); });
  D.avancar(amistoso);
  if (s % 5) continue;
  const copia = D.desempacotar(JSON.parse(JSON.stringify(D.empacotar(amistoso))));
  assert(D.conferir(copia), 'Luta recebida no passo ' + s);
  copia.ataques.forEach((a) => {
    const dono = copia.lutadores[a.de];
    assert(a.quem === dono || dono.clones.includes(a.quem) || a.quem.n !== undefined, 'As referências são mantidas');
  });
  assert.strictEqual(copia.lutadores.length, 2);
  copia.sorteio = semente(s);
  passar(copia, 0.2);
}
/* A aparência escolhida acompanha a luta; valores fora das quatro são ignorados. */
const vestido = D.criarAmistoso(Object.assign({ ap: 1 }, um), Object.assign({ ap: '<img>' }, dois));
assert.strictEqual(D.desempacotar(JSON.parse(JSON.stringify(D.empacotar(vestido)))).lutadores[0].ap, 1);
assert(vestido.lutadores[1].ap === undefined && D.conferir(vestido));
const adulterada = () => D.desempacotar(JSON.parse(JSON.stringify(D.empacotar(D.criarAmistoso(um, dois)))));
let falsa = adulterada();
falsa.lutadores[0].id = 'dragao';
assert(!D.conferir(falsa));
falsa = adulterada();
falsa.lutadores[1].golpes = ['<img>', 'fogo', 'gelo'];
assert(!D.conferir(falsa));
falsa = adulterada();
falsa.eventos = [{ tipo: 'dano', em: 7 }];
assert(!D.conferir(falsa));
assert(!D.conferir({}) && !D.conferir(D.desempacotar([{ __proto__: null }])));
/* Esgotado o tempo, vence quem tiver a maior parte da vida; iguais, há empate. */
[[1, 1, -1], [1, 0.5, 0], [0.4, 0.9, 1]].forEach(([a, b2, vencedor]) => {
  const fim = D.criarAmistoso(um, um, semente(1));
  fim.passos = Math.ceil(D.DURACAO / D.PASSO);
  fim.lutadores.forEach((f, i) => { f.vida = f.total * (i ? b2 : a); });
  D.avancar(fim);
  assert(fim.fim && fim.porTempo && fim.vencedor === vencedor, 'Tempo esgotado: ' + vencedor);
});

console.log('Duelo: tudo certo.');
