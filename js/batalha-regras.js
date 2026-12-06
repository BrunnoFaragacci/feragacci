/* Regras das batalhas entre fazendas. Simulação sem sorteio: o mesmo mapa e os mesmos lançamentos
   produzem sempre o mesmo resultado, o que permite rever os ataques (ver testes/batalha.js). */
(function (raiz) {
  'use strict';

  const F = typeof module !== 'undefined' && module.exports ? require('./fazenda-regras.js') : raiz.Fazenda;

  const PASSO = 0.1;
  const DURACAO = 60;
  /* Faixa de terreno, em lotes, ao redor da fazenda: é onde os animais são lançados. */
  const MARGEM = 2;
  const MAX_FOLEGO = 5;
  const MS_FOLEGO = 2 * 60 * 60 * 1000;

  const TROPAS = {
    onca: { icone: '🌑', nome: 'Onça Noturna', vagas: 1, vida: 70, dano: 10, ritmo: 0.5, passo: 1.3 },
    jacare: { icone: '💧', nome: 'Jacaré-açu', vagas: 2, vida: 140, dano: 12, ritmo: 0.6, passo: 1.1, contraCerca: 5, dica: 'derruba cercas' },
    harpia: { icone: '⚪', nome: 'Harpia', vagas: 2, vida: 60, dano: 15, ritmo: 0.6, passo: 1.7, voa: true, dica: 'voa sobre cercas' },
    golem: { icone: '🗿', nome: 'Golem de Cristal', vagas: 4, vida: 380, dano: 24, ritmo: 0.8, passo: 0.8, preferir: 'defesa', dica: 'ataca as defesas' }
  };
  /* Nomes antigos, que ainda aparecem em repetições e exércitos gravados antes da reforma dos animais. */
  const LEGADO = { galo: 'onca', cabra: 'jacare', falcao: 'harpia', touro: 'golem', cao: 'chacal' };
  const atual = (id) => (typeof id === 'string' && Object.prototype.hasOwnProperty.call(LEGADO, id) ? LEGADO[id] : id);

  /* Resistência das construções comuns. */
  const VIDA = { solo: 160, animal: 260, enfeite: 220 };

  const capacidade = (nivel) => Math.min(30, 8 + 2 * nivel);

  /* ---------- Exército: os animais de ataque capturados e os seus níveis ---------- */
  const exercitoDe = (estado) => Object.fromEntries(Object.keys(TROPAS).filter((id) => F.temBicho(estado, id))
    .map((id) => [id, F.nivelDoItem(estado.fazenda.bichos[id])]));
  const todos = () => Object.fromEntries(Object.keys(TROPAS).map((id) => [id, 1]));
  /* Dados vindos de outra pessoa (repetições). As gravadas antes dos níveis usam todos no nível 1. */
  function validarExercito(dados) {
    const traduzido = {};
    if (dados && typeof dados === 'object') Object.keys(dados).forEach((id) => { const novo = atual(id); if (!tem(traduzido, novo) || novo === id) traduzido[novo] = dados[id]; });
    const lista = Object.keys(TROPAS).filter((id) => tem(traduzido, id)).map((id) => [id, F.nivelDoItem({ n: traduzido[id] })]);
    return lista.length ? Object.fromEntries(lista) : todos();
  }

  /* Folhas em disputa: um quinto do saldo, com teto conforme o nível. */
  const pote = (folhas, nivel) => Math.max(0, Math.min(Math.floor(folhas * 0.2), 100 + 100 * nivel));
  const estrelasDe = (destruicao) => (destruicao >= 100 ? 3 : destruicao >= 70 ? 2 : destruicao >= 40 ? 1 : 0);

  /* ---------- Fôlego: cada ataque consome um ---------- */
  function folego(guerra, agora) {
    if (guerra.folego >= MAX_FOLEGO || !guerra.desde) return Math.min(MAX_FOLEGO, guerra.folego);
    return Math.min(MAX_FOLEGO, guerra.folego + Math.max(0, Math.floor((agora - guerra.desde) / MS_FOLEGO)));
  }
  const proximoFolego = (guerra, agora) => (folego(guerra, agora) >= MAX_FOLEGO ? 0 : MS_FOLEGO - ((agora - (guerra.desde || agora)) % MS_FOLEGO));
  function ajustar(guerra, diferenca, agora) {
    const atual = folego(guerra, agora);
    /* A contagem da recarga é preservada; começa quando o fôlego deixa de estar cheio. */
    const sobra = atual < MAX_FOLEGO && guerra.desde ? (agora - guerra.desde) % MS_FOLEGO : 0;
    const novo = Math.max(0, Math.min(MAX_FOLEGO, atual + diferenca));
    guerra.folego = novo;
    guerra.desde = novo >= MAX_FOLEGO ? 0 : agora - sobra;
    return novo - atual;
  }
  function gastarFolego(estado, agora) {
    const g = estado.fazenda.guerra;
    if (folego(g, agora) < 1) return false;
    ajustar(g, -1, agora);
    estado.vila.mexido = agora;
    return true;
  }
  function darFolego(estado, agora) {
    estado.vila.mexido = agora;
    return ajustar(estado.fazenda.guerra, 1, agora);
  }

  /* ---------- Mapa: a parte da fazenda que os outros veem ---------- */
  const tabela = (t) => (t === 'animal' ? F.ANIMAIS : t === 'enfeite' ? F.ENFEITES : t === 'defesa' ? F.DEFESAS : F.CULTURAS);
  const tem = (objeto, chave) => Object.prototype.hasOwnProperty.call(objeto, chave);

  function mapaDe(estado) {
    const a = F.area(estado);
    const itens = Object.entries(estado.fazenda.lotes || {}).filter(([k]) => F.dentro(estado, k)).map(([k, item]) => {
      const [x, y] = k.split(',').map(Number), f = estado.fazenda;
      const linha = [x, y, item.t, (item.t === 'solo' ? item.c : item.t === 'animal' ? item.a : item.e) || ''];
      /* O chacal guardião usa o nível da coleção; as plantações, o da cultura. */
      const n = F.nivelDoItem(item.t === 'solo' ? (f.culturas || {})[item.c] : item.t === 'defesa' && item.e === 'chacal' ? (f.bichos || {}).chacal : item);
      if (n > 1) linha.push(n);
      return linha;
    });
    return { c: a.colunas, l: a.linhas, itens };
  }

  /* Dados vindos de outra pessoa: aceita somente itens conhecidos, dentro do terreno e dos limites. */
  function validarMapa(mapa, nivel) {
    const inteiro = (v, min, max) => Math.max(min, Math.min(max, Math.floor(Number(v)) || min));
    const c = inteiro(mapa && mapa.c, 4, 6), l = inteiro(mapa && mapa.l, 4, 6);
    const ocupados = new Set(), contagem = {}, itens = [];
    (Array.isArray(mapa && mapa.itens) ? mapa.itens : []).slice(0, 64).forEach((linha) => {
      if (!Array.isArray(linha)) return;
      const [x, y, t] = linha, id = t === 'defesa' ? atual(linha[3]) : linha[3];
      if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= c || y >= l || ocupados.has(x + ',' + y)) return;
      if (!['solo', 'animal', 'enfeite', 'defesa'].includes(t)) return;
      if (!(t === 'solo' && id === '') && !(typeof id === 'string' && tem(tabela(t), id))) return;
      if (t === 'defesa') {
        contagem[id] = (contagem[id] || 0) + 1;
        if (contagem[id] > F.limiteDeDefesa(id, nivel)) return;
      }
      ocupados.add(x + ',' + y);
      const n = F.nivelDoItem({ n: linha[4] });
      itens.push(n > 1 ? [x, y, t, id, n] : [x, y, t, id]);
    });
    return { c, l, itens };
  }

  /* ---------- Simulação ---------- */
  function criar(mapa, nivelAtacante, exercito) {
    const alvos = mapa.itens.map(([x, y, t, id, nivel]) => {
      const d = t === 'defesa' ? F.DEFESAS[id] : null, n = F.nivelDoItem({ n: nivel }), k = F.fator(n);
      const vida = Math.round((d ? d.vida : t === 'enfeite' && id === 'casa' ? 600 : VIDA[t]) * k);
      return { x, y, t, id, n, vida, total: vida, muro: !!(d && d.muro), arma: d && d.dano ? Object.assign({}, d, { dano: d.dano * k }) : null, espera: 0 };
    });
    return {
      mapa, alvos, tropas: [], eventos: [], tiros: [], passos: 0, vagas: capacidade(nivelAtacante), nivel: nivelAtacante,
      exercito: exercito || todos(), destruicao: 0, estrelas: 0, fim: false
    };
  }

  /* Só é possível lançar na faixa ao redor da fazenda. */
  const podeLancarEm = (mapa, x, y) => Number.isInteger(x) && Number.isInteger(y) &&
    x >= -MARGEM && y >= -MARGEM && x < mapa.c + MARGEM && y < mapa.l + MARGEM && (x < 0 || y < 0 || x >= mapa.c || y >= mapa.l);

  function lancar(b, tipo, x, y) {
    tipo = atual(tipo);
    const t = typeof tipo === 'string' && tem(TROPAS, tipo) ? TROPAS[tipo] : null;
    if (b.fim || !t || !tem(b.exercito, tipo) || t.vagas > b.vagas || !podeLancarEm(b.mapa, x, y)) return false;
    b.vagas -= t.vagas;
    b.eventos.push([b.passos, tipo, x, y]);
    /* Pequeno afastamento para que animais lançados no mesmo lote não se sobreponham. */
    const n = b.tropas.length;
    const nivel = b.exercito[tipo], k = F.fator(nivel), vida = Math.round(t.vida * k);
    b.tropas.push({ n, tipo, nivel, x: x + ((n % 3) - 1) * 0.15, y: y + ((Math.floor(n / 3) % 3) - 1) * 0.15, vida, total: vida, dano: t.dano * k, espera: 0, alvo: null });
    return true;
  }

  const distancia = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function maisProximo(lista, de) {
    let melhor = null, menor = Infinity;
    lista.forEach((item) => { const d = distancia(item, de); if (d < menor) { menor = d; melhor = item; } });
    return melhor;
  }

  function escolherAlvo(b, tropa) {
    const modelo = TROPAS[tropa.tipo];
    const vivos = b.alvos.filter((a) => a.vida > 0 && !a.muro);
    const preferidos = modelo.preferir ? vivos.filter((a) => a.t === modelo.preferir) : [];
    return maisProximo(preferidos.length ? preferidos : vivos, tropa);
  }

  function ferir(b, alvo, dano) {
    if (alvo.vida <= 0) return;
    alvo.vida = Math.max(0, alvo.vida - dano);
    if (alvo.vida) return;
    const contam = b.alvos.filter((a) => !a.muro);
    const caidos = contam.filter((a) => a.vida <= 0).length;
    b.destruicao = contam.length ? Math.floor(100 * caidos / contam.length) : 0;
    b.estrelas = estrelasDe(b.destruicao);
  }

  function moverTropa(b, tropa) {
    const modelo = TROPAS[tropa.tipo];
    if (!tropa.alvo || tropa.alvo.vida <= 0) tropa.alvo = escolherAlvo(b, tropa);
    if (!tropa.alvo) return;
    let alvo = tropa.alvo;
    const d = distancia(tropa, alvo);
    const passo = modelo.passo * PASSO;
    if (d > 0.75) {
      const nx = tropa.x + (alvo.x - tropa.x) / d * Math.min(passo, d - 0.7);
      const ny = tropa.y + (alvo.y - tropa.y) / d * Math.min(passo, d - 0.7);
      /* Cercas barram quem anda pelo chão: o animal precisa derrubá-las. */
      const cerca = modelo.voa ? null : b.alvos.find((a) => a.muro && a.vida > 0 && Math.abs(a.x - nx) < 0.55 && Math.abs(a.y - ny) < 0.55);
      if (!cerca) { tropa.x = nx; tropa.y = ny; return; }
      alvo = cerca;
    }
    if (tropa.espera > 0) return;
    tropa.espera = modelo.ritmo;
    ferir(b, alvo, tropa.dano * (alvo.muro && modelo.contraCerca ? modelo.contraCerca : 1));
    b.tiros.push({ de: tropa, para: alvo, tipo: 'golpe' });
  }

  function atirar(b, defesa) {
    const arma = defesa.arma;
    if (defesa.espera > 0) return;
    const aoAlcance = b.tropas.filter((t) => t.vida > 0 && (arma.antiaerea || !TROPAS[t.tipo].voa) && distancia(t, defesa) <= arma.alcance);
    const alvo = maisProximo(aoAlcance, defesa);
    if (!alvo) return;
    defesa.espera = arma.ritmo;
    const atingidos = arma.area ? aoAlcance.concat().filter((t) => distancia(t, alvo) <= arma.area) : [alvo];
    atingidos.forEach((t) => { t.vida = Math.max(0, t.vida - arma.dano); });
    b.tiros.push({ de: defesa, para: { x: alvo.x, y: alvo.y }, tipo: defesa.id });
  }

  const acabou = (b) => b.passos >= DURACAO / PASSO || !b.alvos.some((a) => !a.muro && a.vida > 0) ||
    (!b.tropas.some((t) => t.vida > 0) && (b.eventos.length > 0 && !Object.keys(b.exercito).some((id) => TROPAS[id].vagas <= b.vagas)));

  function avancar(b) {
    if (b.fim) return;
    b.passos++;
    b.tiros = [];
    b.tropas.forEach((t) => { if (t.vida > 0) { t.espera = Math.max(0, t.espera - PASSO); moverTropa(b, t); } });
    b.alvos.forEach((a) => {
      if (a.vida <= 0 || !a.arma) return;
      a.espera = Math.max(0, a.espera - PASSO);
      atirar(b, a);
    });
    if (acabou(b)) b.fim = true;
  }

  /* Reaplica os lançamentos gravados; usado para rever um ataque. */
  function repetir(b, eventos) {
    eventos.filter((e) => e[0] === b.passos).forEach((e) => lancar(b, e[1], e[2], e[3]));
  }
  function simular(mapa, nivel, eventos, exercito) {
    const b = criar(mapa, nivel, exercito);
    const ultimo = eventos.reduce((m, e) => Math.max(m, e[0]), 0);
    while (!b.fim) {
      repetir(b, eventos);
      avancar(b);
      if (b.passos > ultimo && !b.tropas.some((t) => t.vida > 0)) b.fim = true;
    }
    return b;
  }

  /* ---------- Fazendas rivais, controladas pelo jogo ---------- */
  const rival = (id, nome, icone, nivel, folhas, moedas, desenho) => {
    const c = desenho[0].length, l = desenho.length, itens = [];
    const codigos = {
      s: ['solo', 'trigo'], m: ['solo', 'milho'], t: ['solo', 'tomate'], g: ['animal', 'galinha'], v: ['animal', 'vaca'],
      a: ['enfeite', 'arvore'], h: ['enfeite', 'casa'], '#': ['defesa', 'cerca'], d: ['defesa', 'chacal'], T: ['defesa', 'torre'], C: ['defesa', 'canhao']
    };
    desenho.forEach((linha, y) => Array.from(linha).forEach((letra, x) => { if (codigos[letra]) itens.push([x, y, ...codigos[letra]]); }));
    return { id, nome, icone, nivel, folhas, moedas, mapa: { c, l, itens } };
  };
  const RIVAIS = [
    rival('raposa', 'A horta do Sr. Raposa', '🦊', 1, 40, 5, [
      's.s.',
      '.ss.',
      '.d.s',
      'a..a']),
    rival('corvo', 'O campo do Velho Corvo', '🐦', 3, 90, 8, [
      'ss.mm',
      '.#d#.',
      '.gTg.',
      'a.h.a']),
    rival('lobo', 'O rancho do Lobo', '🐺', 4, 220, 14, [
      'mm.vv',
      '.#T#.',
      's#h#s',
      '.#d#.',
      'ag.ga']),
    rival('dragao', 'O vale do Dragão', '🐉', 6, 500, 25, [
      'tt.mmt',
      '.###d.',
      'v#T#v.',
      '.#h#C.',
      'g###dg',
      'aT..ta'])
  ];

  /* Exército usado para testar a própria defesa: ataca pelos quatro lados. */
  function ataqueDeTreino(mapa, nivel, exercito = todos()) {
    const tipos = Object.keys(TROPAS).filter((id) => tem(exercito, id)).reverse(), eventos = [];
    const lados = [[-1, 1], [mapa.c, 2], [1, -1], [2, mapa.l]];
    let vagas = capacidade(nivel), i = 0;
    while (tipos.length && vagas >= TROPAS[tipos[tipos.length - 1]].vagas) {
      const tipo = tipos.find((id, n) => n >= i % tipos.length && TROPAS[id].vagas <= vagas) || tipos[tipos.length - 1];
      const [x, y] = lados[i % lados.length];
      eventos.push([5 + i * 8, tipo, x, y]);
      vagas -= TROPAS[tipo].vagas;
      i++;
    }
    return eventos;
  }

  /* ---------- Captura ---------- */
  const selvagemDe = (estado) => {
    const c = estado.fazenda.captura;
    return c && tem(F.PERSONAGENS, c.selvagem) ? c.selvagem : '';
  };
  const noMaximo = (estado, id) => F.temBicho(estado, id) && F.nivelDoItem(estado.fazenda.bichos[id]) >= F.MAX_NIVEL;
  /* Folhas cobradas por tentativa. Um animal novo custa o valor base; um repetido, que faz o seu subir um nível,
     custa metade da evolução correspondente, nunca menos que o valor base. */
  function custoDaCaptura(estado, id) {
    const base = F.PERSONAGENS[id].base;
    if (!F.temBicho(estado, id)) return base;
    return Math.max(base, Math.round(F.custoDoNivel(base, F.nivelDoItem(estado.fazenda.bichos[id])) / 20) * 10);
  }
  /* Sorteia o animal que aparece, entre os que ainda podem evoluir. Ele permanece até ser enfrentado,
     para que não se escolha. */
  function procurar(estado, agora, sorteio = Math.random) {
    const atual = selvagemDe(estado);
    if (!atual || noMaximo(estado, atual)) {
      const ids = Object.keys(F.PERSONAGENS).filter((id) => !noMaximo(estado, id));
      if (!ids.length) return { ok: false, motivo: 'Todos os seus animais já estão no nível máximo.' };
      estado.fazenda.captura = { selvagem: ids[Math.floor(sorteio() * ids.length)] };
      estado.vila.mexido = agora;
    }
    return { ok: true, selvagem: estado.fazenda.captura.selvagem };
  }
  /* Cobra a tentativa de capturar o animal que apareceu, no início do confronto. */
  function pagarCaptura(estado, agora) {
    const id = selvagemDe(estado);
    if (!id) return { ok: false, motivo: 'Nenhum animal selvagem à vista.' };
    if (noMaximo(estado, id)) return { ok: false, motivo: 'Esse animal já está no nível máximo. Procure outro.' };
    const custo = custoDaCaptura(estado, id);
    if (estado.vila.folhas < custo) return { ok: false, motivo: 'Folhas insuficientes: a tentativa custa ' + custo + '.' };
    estado.vila.folhas -= custo;
    estado.vila.mexido = agora;
    return { ok: true, id, custo };
  }
  /* Encerra o confronto. Vencido, o animal é capturado: se já estiver na coleção, sobe um nível.
     "pago" é o valor cobrado pela tentativa, devolvido caso não haja mais nível a ganhar. */
  function concluirCaptura(estado, id, venceu, agora, pago = 0) {
    const f = estado.fazenda;
    if (f.captura) f.captura.selvagem = '';
    estado.vila.mexido = agora;
    if (!venceu || !tem(F.PERSONAGENS, id)) return { id, capturado: false };
    f.bichos = f.bichos || {};
    const meu = f.bichos[id];
    if (!meu) { f.bichos[id] = { n: 1 }; return { id, capturado: true, novo: true, nivel: 1 }; }
    const n = F.nivelDoItem(meu);
    if (n >= F.MAX_NIVEL) {
      estado.vila.folhas += pago;
      return { id, capturado: true, nivel: n, folhas: pago };
    }
    meu.n = n + 1;
    /* No nível máximo não há mais obra: o que foi pago por ela é devolvido. */
    let folhas = 0;
    if (meu.n >= F.MAX_NIVEL && meu.o) {
      folhas = F.custoDoNivel(F.PERSONAGENS[id].base, n);
      estado.vila.folhas += folhas;
      delete meu.o;
    }
    return { id, capturado: true, nivel: meu.n, folhas };
  }
  /* Desconta as folhas levadas nos ataques recebidos que ainda não foram aplicados. */
  function aplicarAtaques(estado, ataques, agora) {
    const g = estado.fazenda.guerra;
    const novos = ataques.filter((a) => Number(a.id) > g.ultimo).sort((a, b) => a.id - b.id);
    let perdidas = 0;
    novos.forEach((a) => {
      const perda = Math.max(0, Math.min(Math.floor(estado.vila.folhas), Math.floor(Number(a.saque)) || 0));
      estado.vila.folhas -= perda;
      perdidas += perda;
      g.ultimo = Number(a.id);
    });
    if (novos.length) estado.vila.mexido = agora;
    return { novos, perdidas };
  }

  const Batalha = {
    PASSO, DURACAO, MARGEM, MAX_FOLEGO, MS_FOLEGO, TROPAS, LEGADO, RIVAIS, capacidade, exercitoDe, validarExercito, pote, estrelasDe,
    selvagemDe, custoDaCaptura, procurar, pagarCaptura, concluirCaptura,
    folego, proximoFolego, gastarFolego, darFolego, mapaDe, validarMapa, criar, podeLancarEm, lancar, avancar, repetir, simular,
    ataqueDeTreino, aplicarAtaques
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Batalha;
  else raiz.Batalha = Batalha;
})(typeof window !== 'undefined' ? window : globalThis);
