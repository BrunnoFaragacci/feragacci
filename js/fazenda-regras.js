/* Regras da fazenda: tabelas e operações sobre o estado salvo. Não depende da tela (ver testes/fazenda.js). */
(function (raiz) {
  'use strict';

  const MIN = 60000, HORA = 60 * MIN;
  const CUSTO_LOTE = 10;
  const MAX_ADUBO = 30;
  const ADUBO_POR_VITORIA = 3;

  /* "pt": singular e plural usados nos avisos. */
  const PRODUTOS = {
    cenoura: { icone: '🥕', nome: 'Cenoura', pt: ['cenoura', 'cenouras'], venda: 10, xp: 2 },
    trigo: { icone: '🌾', nome: 'Trigo', pt: ['feixe de trigo', 'feixes de trigo'], venda: 18, xp: 3 },
    milho: { icone: '🌽', nome: 'Milho', pt: ['espiga de milho', 'espigas de milho'], venda: 50, xp: 6 },
    batata: { icone: '🥔', nome: 'Batata', pt: ['batata', 'batatas'], venda: 100, xp: 10 },
    tomate: { icone: '🍅', nome: 'Tomate', pt: ['tomate', 'tomates'], venda: 180, xp: 15 },
    morango: { icone: '🍓', nome: 'Morango', pt: ['morango', 'morangos'], venda: 380, xp: 22 },
    girassol: { icone: '🌻', nome: 'Girassol', pt: ['girassol', 'girassóis'], venda: 700, xp: 35 },
    abobora: { icone: '🎃', nome: 'Abóbora', pt: ['abóbora', 'abóboras'], venda: 1500, xp: 55 },
    ovo: { icone: '🥚', nome: 'Ovo', pt: ['ovo', 'ovos'], venda: 45, xp: 5 },
    leite: { icone: '🥛', nome: 'Leite', pt: ['garrafa de leite', 'garrafas de leite'], venda: 140, xp: 10 },
    la: { icone: '🧶', nome: 'Lã', pt: ['novelo de lã', 'novelos de lã'], venda: 350, xp: 20 },
    mel: { icone: '🍯', nome: 'Mel', pt: ['pote de mel', 'potes de mel'], venda: 1600, xp: 40 }
  };

  const CULTURAS = {
    cenoura: { nivel: 1, custo: 5, tempo: MIN },
    trigo: { nivel: 1, custo: 8, tempo: 3 * MIN },
    milho: { nivel: 2, custo: 20, tempo: 10 * MIN },
    batata: { nivel: 3, custo: 35, tempo: 30 * MIN },
    tomate: { nivel: 4, custo: 60, tempo: HORA },
    morango: { nivel: 5, custo: 120, tempo: 2 * HORA },
    girassol: { nivel: 6, custo: 200, tempo: 4 * HORA },
    abobora: { nivel: 7, custo: 400, tempo: 8 * HORA }
  };

  const ANIMAIS = {
    galinha: { icone: '🐔', nome: 'Galinha', nivel: 2, custo: 150, come: 'trigo', quantidade: 1, produto: 'ovo', tempo: 5 * MIN },
    vaca: { icone: '🐄', nome: 'Vaca', nivel: 3, custo: 600, come: 'milho', quantidade: 1, produto: 'leite', tempo: 20 * MIN },
    ovelha: { icone: '🐑', nome: 'Ovelha', nivel: 5, custo: 1500, come: 'cenoura', quantidade: 3, produto: 'la', tempo: HORA },
    abelha: { icone: '🐝', nome: 'Colmeia', nivel: 7, custo: 3000, come: 'girassol', quantidade: 1, produto: 'mel', tempo: 2 * HORA }
  };

  const ENFEITES = {
    flor: { icone: '🌷', nome: 'Tulipa', custo: 40 },
    arvore: { icone: '🌳', nome: 'Árvore', custo: 100 },
    pinheiro: { icone: '🌲', nome: 'Pinheiro', custo: 120 },
    lanterna: { icone: '🏮', nome: 'Lanterna', custo: 200 },
    barraca: { icone: '⛺', nome: 'Barraca', custo: 300 },
    fonte: { icone: '⛲', nome: 'Fonte', custo: 800 },
    estatua: { icone: '🗿', nome: 'Estátua', custo: 1000 },
    casa: { icone: '🏡', nome: 'Casa de campo', custo: 2000 }
  };

  /* ---------- Níveis: tudo o que há na fazenda evolui até o 15 ---------- */
  const MAX_NIVEL = 15;
  /* Duração da obra que leva do nível n ao seguinte (posição n − 1). */
  const TEMPOS = [1, 2, 5, 10, 20, 30, 45, 60, 90, 120, 180, 240, 360, 480].map((m) => m * MIN);
  const ACELERA_POR_VITORIA = 30 * MIN;
  /* Animais de batalha: conseguidos somente por captura (ver js/batalha-regras.js). "base": custo da primeira evolução. */
  const PERSONAGENS = {
    harpia: { nome: 'Harpia', fem: true, base: 280 },
    boitata: { nome: 'Boitatá', base: 280 },
    onca: { nome: 'Onça Noturna', fem: true, base: 280 },
    jacare: { nome: 'Jacaré-açu', base: 280 },
    mico: { nome: 'Mico-leão', base: 280 },
    guara: { nome: 'Lobo-guará', base: 280 },
    kraken: { nome: 'Kraken', base: 280 },
    lobo: { nome: 'Lobo do Trovão', base: 280 },
    tigre: { nome: 'Tigre Samurai', base: 280 },
    chacal: { nome: 'Chacal', base: 280 },
    golem: { nome: 'Golem de Cristal', base: 280 },
    komodo: { nome: 'Dragão-de-komodo', base: 280 }
  };
  const nivelDoItem = (x) => Math.max(1, Math.min(MAX_NIVEL, Math.floor(Number(x && x.n)) || 1));
  /* Cada nível acrescenta 10% de resistência e de força. */
  const fator = (n) => 1 + 0.1 * (n - 1);
  /* Aparência 0 até o nível 4; muda nos níveis 5, 10 e 15. */
  const aparencia = (n) => Math.floor(n / 5);
  const custoDoNivel = (base, n) => Math.round(base * Math.pow(1.35, n - 1) / 10) * 10;
  const temBicho = (estado, id) => !!(estado.fazenda.bichos && Object.prototype.hasOwnProperty.call(estado.fazenda.bichos, id));

  /* Protegem a fazenda nas batalhas. "limite": quantidade permitida em cada nível. */
  const DEFESAS = {
    cerca: { icone: '🚧', nome: 'Cerca', nivel: 1, custo: 30, vida: 420, muro: true, limite: (n) => 4 + 2 * n, dica: 'barra os animais' },
    chacal: { icone: '🐺', nome: 'Chacal guardião', nivel: 1, custo: 0, bicho: true, vida: 380, dano: 20, ritmo: 0.8, alcance: 1.8, limite: (n) => 1 + Math.floor(n / 3), dica: 'fere quem se aproxima' },
    torre: { icone: '🗼', nome: 'Torre de vigia', nivel: 3, custo: 700, vida: 500, dano: 26, ritmo: 0.9, alcance: 2.8, antiaerea: true, limite: (n) => Math.floor((n - 1) / 2), dica: 'alcança a harpia' },
    canhao: { icone: '💣', nome: 'Canhão de abóboras', nivel: 5, custo: 2200, vida: 600, dano: 50, ritmo: 1.8, alcance: 3.2, area: 0.9, limite: (n) => Math.floor((n - 3) / 2), dica: 'atinge vários de uma vez' }
  };
  const limiteDeDefesa = (id, nivel) => (DEFESAS[id] && nivel >= DEFESAS[id].nivel ? Math.max(0, DEFESAS[id].limite(nivel)) : 0);
  const quantasDefesas = (estado, id) => Object.values(estado.fazenda.lotes || {}).filter((i) => i.t === 'defesa' && i.e === id).length;

  const AREAS = [
    { colunas: 4, linhas: 4, custo: 0, nivel: 1 },
    { colunas: 5, linhas: 4, custo: 300, nivel: 2 },
    { colunas: 5, linhas: 5, custo: 1000, nivel: 3 },
    { colunas: 6, linhas: 5, custo: 3000, nivel: 5 },
    { colunas: 6, linhas: 6, custo: 8000, nivel: 6 }
  ];

  const XP_NIVEIS = [0, 20, 60, 140, 280, 500, 850, 1300];
  const xpDoNivel = (n) => (n <= XP_NIVEIS.length ? XP_NIVEIS[n - 1] : XP_NIVEIS[XP_NIVEIS.length - 1] + 600 * (n - XP_NIVEIS.length));
  const nivelDe = (xp) => { let n = 1; while (xp >= xpDoNivel(n + 1)) n++; return n; };

  /* O que passa a estar disponível em um nível. */
  function novidades(nivel) {
    const lista = [];
    Object.entries(CULTURAS).forEach(([id, c]) => { if (c.nivel === nivel) lista.push(PRODUTOS[id].icone + ' ' + PRODUTOS[id].nome); });
    Object.values(ANIMAIS).forEach((a) => { if (a.nivel === nivel) lista.push(a.icone + ' ' + a.nome); });
    Object.values(DEFESAS).forEach((d) => { if (d.nivel === nivel && nivel > 1) lista.push(d.icone + ' ' + d.nome); });
    if (AREAS.some((a) => a.nivel === nivel && a.custo)) lista.push('🗺️ Ampliação do terreno');
    return lista;
  }

  /* ---------- Criação ---------- */
  /* Todos começam com a onça. Fazendas anteriores à captura mantêm os animais que já podiam usar. */
  function iniciais(f) {
    const bichos = { onca: { n: 1 } };
    if (!f.criada) return bichos;
    const n = nivelDe(f.xp);
    [['jacare', 2], ['harpia', 3], ['golem', 4]].forEach(([id, minimo]) => { if (n >= minimo) bichos[id] = { n: 1 }; });
    if (Object.values(f.lotes || {}).some((i) => i.t === 'defesa' && i.e === 'chacal')) bichos.chacal = { n: 1 };
    return bichos;
  }

  function criar(estado, agora) {
    const f = estado.fazenda;
    if (!f.bichos || !Object.keys(f.bichos).length) f.bichos = iniciais(f);
    if (f.criada) return f;
    f.criada = true;
    const solo = (c, idade) => ({ t: 'solo', c: c || '', p: c ? agora - idade : 0, d: c ? CULTURAS[c].tempo : 0, a: false });
    f.lotes = {
      '1,1': solo('cenoura', CULTURAS.cenoura.tempo), '2,1': solo('cenoura', CULTURAS.cenoura.tempo),
      '1,2': solo('trigo', MIN), '2,2': solo(),
      '0,0': { t: 'enfeite', e: 'arvore' }, '3,0': { t: 'enfeite', e: 'flor' }
    };
    return f;
  }

  /* ---------- Consultas ---------- */
  const area = (estado) => AREAS[Math.max(0, Math.min(AREAS.length - 1, estado.fazenda.area))];
  const nivel = (estado) => nivelDe(estado.fazenda.xp);
  function dentro(estado, chave) {
    const [x, y] = String(chave).split(',').map(Number), a = area(estado);
    return Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < a.colunas && y < a.linhas;
  }
  /* Situação de um lote: grama, vazio, crescendo, maduro, faminto, produzindo, pronto, enfeite ou defesa. */
  function situacao(item, agora) {
    if (!item) return { tipo: 'grama' };
    if (item.t === 'enfeite' || item.t === 'defesa') return { tipo: item.t };
    if (item.t === 'solo') {
      if (!item.c || !CULTURAS[item.c]) return { tipo: 'vazio' };
      const resta = item.p + item.d - agora;
      return resta <= 0 ? { tipo: 'maduro', resta: 0, parte: 1 } : { tipo: 'crescendo', resta, parte: Math.max(0, 1 - resta / item.d) };
    }
    if (!item.f) return { tipo: 'faminto' };
    const total = tempoDoAnimal(item), resta = item.f + total - agora;
    return resta <= 0 ? { tipo: 'pronto', resta: 0, parte: 1 } : { tipo: 'produzindo', resta, parte: Math.max(0, 1 - resta / total) };
  }
  /* O nível reduz o tempo de produção dos animais e o de crescimento das plantações, que também passam a valer mais. */
  const tempoDoAnimal = (item, n = nivelDoItem(item)) => Math.round(ANIMAIS[item.a].tempo * (1 - 0.04 * (n - 1)));
  const nivelDaCultura = (estado, id) => nivelDoItem((estado.fazenda.culturas || {})[id]);
  const tempoDaCultura = (estado, id, n = nivelDaCultura(estado, id)) => Math.round(CULTURAS[id].tempo * (1 - 0.03 * (n - 1)));
  const vendaDe = (estado, id, n) => (CULTURAS[id] ? Math.round(PRODUTOS[id].venda * (1 + 0.08 * ((n || nivelDaCultura(estado, id)) - 1))) : PRODUTOS[id].venda);
  const prontos = (estado, agora) => Object.entries(estado.fazenda.lotes || {})
    .filter(([k, item]) => dentro(estado, k) && ['maduro', 'pronto'].includes(situacao(item, agora).tipo)).length;

  /* Ação principal de um lote conforme a situação; no campo, o toque colhe na hora o que está pronto. */
  function acaoDe(item, agora) {
    const s = situacao(item, agora).tipo;
    if (s === 'maduro' || s === 'pronto') return 'colher';
    if (s === 'crescendo') return item.a ? '' : 'regar';
    if (s === 'vazio') return 'plantar';
    if (s === 'faminto') return 'alimentar';
    return '';
  }

  /* ---------- Operações ---------- */
  const falha = (motivo) => ({ ok: false, motivo });
  function marcar(estado, agora) { estado.vila.mexido = agora; }
  function ganharXp(estado, xp) {
    const antes = nivel(estado);
    estado.fazenda.xp += xp;
    const depois = nivel(estado);
    if (depois === antes) return null;
    const moedas = 25 * (depois - antes);
    estado.moedas += moedas;
    estado.fazenda.adubo = Math.min(MAX_ADUBO, estado.fazenda.adubo + 2 * (depois - antes));
    let lista = [];
    for (let n = antes + 1; n <= depois; n++) lista = lista.concat(novidades(n));
    return { nivel: depois, moedas, novidades: lista };
  }

  function plantar(estado, chave, cultura, agora) {
    const f = estado.fazenda, c = CULTURAS[cultura], item = f.lotes[chave];
    if (!c || !dentro(estado, chave)) return falha('');
    if (item && (item.t !== 'solo' || item.c)) return falha('');
    if (nivel(estado) < c.nivel) return falha('Disponível no nível ' + c.nivel + ' da fazenda.');
    const custo = c.custo + (item ? 0 : CUSTO_LOTE);
    if (estado.vila.folhas < custo) return falha('Folhas insuficientes.');
    estado.vila.folhas -= custo;
    f.lotes[chave] = { t: 'solo', c: cultura, p: agora, d: tempoDaCultura(estado, cultura), a: false };
    marcar(estado, agora);
    return { ok: true, acao: 'plantar', custo, produto: cultura };
  }

  function colher(estado, chave, agora) {
    const f = estado.fazenda, item = f.lotes[chave], s = situacao(item, agora).tipo;
    if (!dentro(estado, chave) || (s !== 'maduro' && s !== 'pronto')) return falha('');
    const produto = s === 'maduro' ? item.c : ANIMAIS[item.a].produto;
    f.celeiro[produto] = (f.celeiro[produto] || 0) + 1;
    if (s === 'maduro') f.lotes[chave] = { t: 'solo', c: '', p: 0, d: 0, a: false };
    else item.f = 0;
    marcar(estado, agora);
    return { ok: true, acao: 'colher', produto, subiu: ganharXp(estado, PRODUTOS[produto].xp) };
  }

  /* Regar reduz em 30% o tempo que falta; vale uma vez por plantio. */
  function regar(estado, chave, agora) {
    const item = estado.fazenda.lotes[chave], s = situacao(item, agora);
    if (!dentro(estado, chave) || s.tipo !== 'crescendo' || item.a) return falha('');
    item.d = Math.round(agora - item.p + s.resta * 0.7);
    item.a = true;
    marcar(estado, agora);
    return { ok: true, acao: 'regar' };
  }

  /* O adubo amadurece a plantação na hora. */
  function adubar(estado, chave, agora) {
    const f = estado.fazenda, item = f.lotes[chave];
    if (!dentro(estado, chave) || situacao(item, agora).tipo !== 'crescendo') return falha('');
    if (f.adubo < 1) return falha('Você está sem adubo. Vença um bot na Arena ou suba o nível da fazenda para receber mais.');
    f.adubo--;
    item.d = Math.max(1, agora - item.p);
    marcar(estado, agora);
    return { ok: true, acao: 'adubar' };
  }

  function alimentar(estado, chave, agora) {
    const f = estado.fazenda, item = f.lotes[chave];
    if (!dentro(estado, chave) || situacao(item, agora).tipo !== 'faminto') return falha('');
    const a = ANIMAIS[item.a], tem = f.celeiro[a.come] || 0;
    if (tem < a.quantidade) {
      const p = PRODUTOS[a.come];
      return falha('Para alimentar, colha ' + a.quantidade + ' ' + p.pt[a.quantidade > 1 ? 1 : 0] + ' ' + p.icone + '.');
    }
    f.celeiro[a.come] = tem - a.quantidade;
    item.f = agora;
    marcar(estado, agora);
    return { ok: true, acao: 'alimentar', produto: a.come };
  }

  function cuidar(estado, chave, semente, agora) {
    const acao = dentro(estado, chave) ? acaoDe(estado.fazenda.lotes[chave], agora) : '';
    if (acao === 'colher') return colher(estado, chave, agora);
    if (acao === 'regar') return regar(estado, chave, agora);
    if (acao === 'plantar') return plantar(estado, chave, semente, agora);
    if (acao === 'alimentar') return alimentar(estado, chave, agora);
    return falha('');
  }

  const catalogo = (tipo, id) => (tipo === 'animal' ? ANIMAIS[id] : tipo === 'enfeite' ? ENFEITES[id] : tipo === 'defesa' ? DEFESAS[id] : tipo === 'solo' ? { custo: CUSTO_LOTE } : null);

  function construir(estado, chave, tipo, id, agora) {
    const f = estado.fazenda, modelo = catalogo(tipo, id);
    if (!modelo || !dentro(estado, chave) || f.lotes[chave]) return falha('');
    if (modelo.nivel && nivel(estado) < modelo.nivel) return falha('Disponível no nível ' + modelo.nivel + ' da fazenda.');
    if (modelo.bicho && !temBicho(estado, id)) return falha('Capture o ' + modelo.nome.toLowerCase() + ' para colocá-lo na fazenda.');
    if (tipo === 'defesa' && quantasDefesas(estado, id) >= limiteDeDefesa(id, nivel(estado))) return falha('Limite atingido neste nível: ' + limiteDeDefesa(id, nivel(estado)) + '.');
    if (estado.vila.folhas < modelo.custo) return falha('Folhas insuficientes.');
    estado.vila.folhas -= modelo.custo;
    f.lotes[chave] = tipo === 'animal' ? { t: 'animal', a: id, f: 0 } : tipo === 'solo' ? { t: 'solo', c: '', p: 0, d: 0, a: false } : { t: tipo, e: id };
    marcar(estado, agora);
    return { ok: true, acao: 'construir', custo: modelo.custo };
  }

  function mover(estado, de, para, agora) {
    const lotes = estado.fazenda.lotes;
    if (!dentro(estado, de) || !dentro(estado, para) || !lotes[de] || lotes[para]) return falha('');
    lotes[para] = lotes[de];
    delete lotes[de];
    marcar(estado, agora);
    return { ok: true, acao: 'mover' };
  }

  const modeloDoItem = (item) => catalogo(item.t, item.t === 'animal' ? item.a : item.e);
  const baseDoItem = (modelo) => Math.max(30, Math.round(modelo.custo * 0.6));
  /* Animais, enfeites e defesas devolvem metade do que custaram, incluídas as evoluções; lotes não devolvem nada.
     O cão de guarda volta para a coleção. */
  function valorDeVenda(item) {
    if (!item || item.t === 'solo' || modeloDoItem(item).bicho) return 0;
    const modelo = modeloDoItem(item), pagos = nivelDoItem(item) - (item.o ? 0 : 1);
    let total = modelo.custo;
    for (let n = 1; n <= pagos; n++) total += custoDoNivel(baseDoItem(modelo), n);
    return Math.floor(total / 2);
  }
  function remover(estado, chave, agora) {
    const item = estado.fazenda.lotes[chave];
    if (!dentro(estado, chave) || !item) return falha('');
    const folhas = valorDeVenda(item);
    estado.vila.folhas += folhas;
    delete estado.fazenda.lotes[chave];
    marcar(estado, agora);
    return { ok: true, acao: 'remover', folhas };
  }

  function vender(estado, produto, quantidade, agora) {
    const f = estado.fazenda, p = PRODUTOS[produto];
    const n = p ? Math.min(quantidade, f.celeiro[produto] || 0) : 0;
    if (n < 1) return falha('');
    f.celeiro[produto] -= n;
    const folhas = n * vendaDe(estado, produto);
    estado.vila.folhas += folhas;
    marcar(estado, agora);
    return { ok: true, acao: 'vender', folhas };
  }

  function expandir(estado, agora) {
    const proxima = AREAS[estado.fazenda.area + 1];
    if (!proxima) return falha('O terreno já está no tamanho máximo.');
    if (nivel(estado) < proxima.nivel) return falha('Disponível no nível ' + proxima.nivel + ' da fazenda.');
    if (estado.vila.folhas < proxima.custo) return falha('Folhas insuficientes.');
    estado.vila.folhas -= proxima.custo;
    estado.fazenda.area++;
    marcar(estado, agora);
    return { ok: true, acao: 'expandir' };
  }

  function darAdubo(estado, n, agora) {
    const antes = estado.fazenda.adubo;
    estado.fazenda.adubo = Math.min(MAX_ADUBO, antes + n);
    marcar(estado, agora);
    return estado.fazenda.adubo - antes;
  }

  /* ---------- Evoluções ---------- */
  /* tipo: "item" (id é o lote), "cultura" ou "bicho". */
  function melhoravel(estado, tipo, id) {
    const f = estado.fazenda;
    const proprio = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
    if (tipo === 'bicho') return proprio(PERSONAGENS, id) && temBicho(estado, id) ? { dados: f.bichos[id], base: PERSONAGENS[id].base, nome: PERSONAGENS[id].nome } : null;
    if (tipo === 'cultura') {
      if (!proprio(CULTURAS, id) || nivel(estado) < CULTURAS[id].nivel) return null;
      return { dados: (f.culturas || {})[id] || { n: 1 }, base: CULTURAS[id].custo * 5, nome: PRODUTOS[id].nome };
    }
    const item = tipo === 'item' && dentro(estado, id) ? f.lotes[id] : null;
    if (!item || item.t === 'solo' || modeloDoItem(item).bicho) return null;
    return { dados: item, base: baseDoItem(modeloDoItem(item)), nome: modeloDoItem(item).nome };
  }

  /* Situação da evolução: nível, término da obra em andamento, custo e duração da próxima. */
  function evolucao(estado, tipo, id) {
    const m = melhoravel(estado, tipo, id);
    if (!m) return null;
    const n = nivelDoItem(m.dados), maximo = n >= MAX_NIVEL;
    return { nome: m.nome, nivel: n, maximo, obra: Number(m.dados.o) || 0, custo: maximo ? 0 : custoDoNivel(m.base, n), tempo: maximo ? 0 : TEMPOS[n - 1] };
  }

  function evoluir(estado, tipo, id, agora) {
    const f = estado.fazenda, m = melhoravel(estado, tipo, id), s = evolucao(estado, tipo, id);
    if (!m) return falha('');
    if (s.maximo) return falha('Nível máximo atingido.');
    if (s.obra) return falha('A obra já está em andamento.');
    if (estado.vila.folhas < s.custo) return falha('Folhas insuficientes.');
    estado.vila.folhas -= s.custo;
    if (tipo === 'cultura') { f.culturas = f.culturas || {}; f.culturas[id] = m.dados; }
    m.dados.n = s.nivel;
    m.dados.o = agora + s.tempo;
    marcar(estado, agora);
    return { ok: true, acao: 'evoluir', custo: s.custo, tempo: s.tempo, nome: s.nome };
  }

  function obras(estado) {
    const f = estado.fazenda, lista = [];
    [['item', f.lotes], ['cultura', f.culturas], ['bicho', f.bichos]].forEach(([tipo, grupo]) => {
      Object.entries(grupo || {}).forEach(([id, dados]) => { if (dados && dados.o) lista.push({ tipo, id, dados }); });
    });
    return lista;
  }
  /* Aplica as obras encerradas. Não marca a alteração: o resultado é o mesmo em qualquer aparelho. */
  function concluirObras(estado, agora) {
    return obras(estado).filter((o) => o.dados.o <= agora).map(({ tipo, id, dados }) => {
      dados.n = Math.min(MAX_NIVEL, nivelDoItem(dados) + 1);
      delete dados.o;
      const m = tipo === 'item' ? modeloDoItem(dados) : tipo === 'bicho' ? PERSONAGENS[id] : PRODUTOS[id];
      return { tipo, id, nivel: dados.n, nome: m ? m.nome : '' };
    });
  }
  /* Adianta as obras em andamento; devolve quantas foram adiantadas. */
  function acelerar(estado, ms, agora) {
    const andando = obras(estado).filter((o) => o.dados.o > agora);
    andando.forEach((o) => { o.dados.o = Math.max(agora, o.dados.o - ms); });
    if (andando.length) marcar(estado, agora);
    return andando.length;
  }

  /* ---------- Reforma dos animais (06/12/2026) ----------
     O galo, a cabra, o falcão, o touro e o cão de guarda deixaram o jogo. Cada um é trocado por folhas: o
     preço de captura de hoje mais tudo o que foi gasto nas evoluções dele. Os itens equipados voltam à
     mochila. Quem ficar sem nenhum animal recebe a onça. Roda uma só vez por registro (f.reformulada). */
  const ANTIGOS = { galo: 80, cabra: 120, falcao: 160, touro: 240, cao: 120 };
  const CAPTURA_NA_REFORMA = 280;
  const gastoComEvolucoes = (base, n, emObra) => {
    let total = emObra ? custoDoNivel(base, n) : 0;
    for (let k = 1; k < n; k++) total += custoDoNivel(base, k);
    return total;
  };
  function reformular(estado) {
    const f = estado.fazenda;
    if (!f || f.reformulada) return null;
    f.reformulada = true;
    const bichos = f.bichos && typeof f.bichos === 'object' ? f.bichos : (f.bichos = {});
    const removidos = Object.keys(ANTIGOS).filter((id) => Object.prototype.hasOwnProperty.call(bichos, id));
    let folhas = 0;
    removidos.forEach((id) => {
      const b = bichos[id] || {};
      folhas += CAPTURA_NA_REFORMA + gastoComEvolucoes(ANTIGOS[id], nivelDoItem(b), !!Number(b.o));
      delete bichos[id];
      const itens = estado.mochila && estado.mochila.itens;
      if (itens) Object.keys(itens).forEach((i) => { if (itens[i] && itens[i].em === id) itens[i].em = ''; });
    });
    if (f.captura && ANTIGOS[f.captura.selvagem] !== undefined) f.captura.selvagem = '';
    /* O cão de guarda posto na fazenda dá lugar ao chacal guardião, se o jogador o tiver; senão, o lote fica vazio. */
    Object.keys(f.lotes || {}).forEach((k) => {
      const i = f.lotes[k];
      if (i && i.t === 'defesa' && i.e === 'cao') { if (Object.prototype.hasOwnProperty.call(bichos, 'chacal')) i.e = 'chacal'; else delete f.lotes[k]; }
    });
    const deuOnca = !Object.keys(bichos).length && removidos.length > 0;
    if (deuOnca) bichos.onca = { n: 1 };
    if (!removidos.length) return null;
    if (estado.vila) estado.vila.folhas = (Number(estado.vila.folhas) || 0) + folhas;
    f.avisoReforma = JSON.stringify({ folhas, removidos, onca: deuOnca });
    return { folhas, removidos };
  }

  const Fazenda = {
    PRODUTOS, CULTURAS, ANIMAIS, ENFEITES, DEFESAS, AREAS, CUSTO_LOTE, MAX_ADUBO, ADUBO_POR_VITORIA, limiteDeDefesa, quantasDefesas,
    MAX_NIVEL, TEMPOS, ACELERA_POR_VITORIA, PERSONAGENS, nivelDoItem, fator, aparencia, custoDoNivel, temBicho,
    tempoDoAnimal, nivelDaCultura, tempoDaCultura, vendaDe, evolucao, evoluir, concluirObras, acelerar,
    xpDoNivel, nivelDe, nivel, area, dentro, situacao, acaoDe, prontos, valorDeVenda,
    reformular, ANTIGOS, criar, plantar, colher, regar, adubar, alimentar, cuidar, construir, mover, remover, vender, expandir, darAdubo
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Fazenda;
  else raiz.Fazenda = Fazenda;
})(typeof window !== 'undefined' ? window : globalThis);
