/* Fazenda da Capi: campo interativo, opções por lote e celeiro. As regras ficam em fazenda-regras.js. */
(function () {
  'use strict';

  const BL = window.BL;
  const F = window.Fazenda;
  const S = BL.sprites;
  const esc = BL.escapar;
  const calmo = matchMedia('(prefers-reduced-motion: reduce)');

  /* Painéis ao lado do campo, somente com o que é da própria fazenda. Cada um: ícone, nome da aba e título. */
  const PAINEIS = {
    celeiro: ['📦', 'Celeiro', 'Celeiro'], vila: ['🏘️', 'Vila', 'Vila da Capi'], defesa: ['🛡️', 'Defesa', 'Defesa da fazenda']
  };

  /* Escolhas da tela; não fazem parte do progresso salvo.
     "aberto": lote com as opções à mostra. "movendo": lote cujo item está sendo mudado de lugar.
     "destaque": os lotes livres aparecem marcados, a pedido do painel de batalhas. */
  let semente = 'cenoura', aberto = '', movendo = '', abaLivre = 'plantar', destaque = false;
  let foco = '', painel = 'celeiro';
  let gesto = null;
  let ondeCapi = '', quandoCapi = 0;
  /* Tempo, em ms, que a Capi permanece no lote antes de voltar para a beira do terreno. */
  const PAUSA_CAPI = 5000;

  const faz = () => BL.estado.fazenda;
  const folhas = () => BL.estado.vila.folhas;
  const num = (n) => BL.vila.formatar(n);

  function preparar() {
    const agora = Date.now();
    F.criar(BL.estado, agora);
    concluir(agora, true);
  }

  /* Aplica as obras encerradas e avisa. Devolve se houve alguma. */
  function concluir(agora, semRedesenhar) {
    F.criar(BL.estado, agora);
    const daFazenda = F.concluirObras(BL.estado, agora);
    const prontas = daFazenda.concat(BL.vila.concluir(agora));
    const treinos = window.Treino.concluir(BL.estado, agora);
    if (!prontas.length && !treinos.length) return false;
    BL.salvar();
    if (prontas.length) BL.aviso('🔨 ' + (prontas.length === 1 ? prontas[0].nome + ' agora está no nível ' + prontas[0].nivel + '.' : prontas.length + ' obras concluídas.'));
    if (treinos.length) BL.treino.avisar(treinos);
    /* A aparência muda ao alcançar os níveis 5, 10 e 15, por obra ou por treino. */
    const nova = daFazenda.find((o) => o.tipo === 'bicho' && o.nivel % 5 === 0) ||
      treinos.find((t) => t.subiu && F.aparencia(t.nivel) > F.aparencia(t.nivel - t.subiu));
    if (nova) novaAparencia(nova.id, nova.nivel);
    if (!semRedesenhar && $('.fazenda')) {
      refazer();
      trocar('.painel-fazenda', conteudoDoPainel());
      BL.vila.atualizar();
    } else if (!semRedesenhar && location.hash.startsWith('#/animais')) BL.desenhar();
    return true;
  }

  async function novaAparencia(id, nivel) {
    while (document.querySelector('.veu, .entrada, .batalha-tela')) await new Promise((r) => setTimeout(r, 500));
    BL.som('vitoria');
    BL.confete();
    await BL.dialogo({
      titulo: 'Nova aparência!', texto: F.PERSONAGENS[id].nome + ' chegou ao nível ' + nivel + ' e mudou de visual.',
      conteudo: '<div class="premio-bicho">' + S.personagem(id, nivel, 'surge') + '</div>', botoes: [{ rotulo: 'Continuar', valor: true }]
    });
  }

  function tempo(ms) {
    const s = Math.max(1, Math.ceil(ms / 1000));
    if (s < 60) return s + ' s';
    const min = Math.ceil(s / 60);
    if (min < 60) return min + ' min';
    return Math.floor(min / 60) + ' h' + (min % 60 ? ' ' + (min % 60) + ' min' : '');
  }

  /* ---------- Desenho do campo (visão isométrica) ---------- */
  const centro = (chave) => { const [x, y] = chave.split(',').map(Number); return [(x - y) * 50, (x + y) * 25]; };
  const losango = (cx, cy, l = 50, a = 25) => cx + ',' + (cy - a) + ' ' + (cx + l) + ',' + cy + ' ' + cx + ',' + (cy + a) + ' ' + (cx - l) + ',' + cy;

  /* Lotes do fundo para a frente, para a sobreposição correta. */
  function chaves() {
    const a = F.area(BL.estado), lista = [];
    for (let soma = 0; soma < a.colunas + a.linhas - 1; soma++) {
      for (let x = 0; x < a.colunas; x++) {
        const y = soma - x;
        if (y >= 0 && y < a.linhas) lista.push(x + ',' + y);
      }
    }
    return lista;
  }

  const estagio = (s) => (s.tipo === 'crescendo' ? (s.parte < 0.35 ? 'muda' : 'broto') : s.tipo);
  /* O chacal guardião usa o nível da coleção; os demais itens, o próprio. */
  const dadosDoNivel = (item) => (item.t === 'defesa' && item.e === 'chacal' ? (faz().bichos || {}).chacal : item);
  const ehCerca = (item) => !!item && item.t === 'defesa' && item.e === 'cerca';
  function sentido(chave) {
    const [x, y] = chave.split(',').map(Number), a = F.area(BL.estado);
    return S.sentidoDaCerca((i, j) => F.dentro(BL.estado, i + ',' + j) && ehCerca(faz().lotes[i + ',' + j]), x, y, a.colunas, a.linhas);
  }
  const assinatura = (item, s, chave) => (item ? [item.t, item.c || item.a || item.e, estagio(s), item.a === true, item.t === 'solo' ? '' : F.nivelDoItem(dadosDoNivel(item)), !!(dadosDoNivel(item) || {}).o, (dadosDoNivel(item) || {}).ap, ehCerca(item) ? sentido(chave) : ''].join('|') : '');
  /* Marca do nível e, durante a obra, do martelo. */
  function selo(item) {
    const d = dadosDoNivel(item) || {}, n = F.nivelDoItem(d);
    return (n > 1 ? '<g class="selo"><circle cx="-31" cy="7" r="10"/><text x="-31" y="11">' + n + '</text></g>' : '') +
      (d.o ? '<g class="selo-obra">' + BL.simboloSVG('🔨', -27, -30, 24) + '</g>' : '');
  }
  const barra = (parte) => '<rect class="trilho" x="-22" y="18" width="44" height="6" rx="3"/><rect class="avanco" x="-22" y="18" width="' + (44 * parte).toFixed(1) + '" height="6" rx="3"/>';
  const bolha = (id, classe) => '<g class="bolha ' + classe + '"><circle cx="25" cy="-44" r="15"/>' + S.figura('item-' + id, 23, 25, -34) + '</g>';
  const sombra = (rx, ry, y = 7) => '<ellipse class="sombra" cx="0" cy="' + y + '" rx="' + rx + '" ry="' + ry + '"/>';
  /* Figura de um produto nas listas. */
  const produto = (id) => S.icone('item-' + id);

  /* Área de toque sobre a figura: tocar no desenho vale o mesmo que tocar no lote. */
  const conteudo = (item, s, chave) => desenhoDoItem(item, s, chave) +
    (item && !(item.t === 'solo' && !item.c) ? '<ellipse class="toque" data-lote="' + chave + '" cx="0" cy="-20" rx="28" ry="' + (item.t === 'enfeite' ? 36 : 28) + '"/>' : '');

  function desenhoDoItem(item, s, chave) {
    if (!item) return '';
    if (item.t === 'enfeite') return sombra(24, 8) + '<g class="enfeite ' + item.e + '">' + S.enfeite(item.e) + '</g>' + selo(item);
    if (item.t === 'defesa') return sombra(22, 8) + '<g class="defesa ' + item.e + '">' + S.defesa(item.e, F.nivelDoItem(dadosDoNivel(item)), ehCerca(item) ? sentido(chave) : '', S.escolhida(item.e)) + '</g>' + selo(item);
    if (item.t === 'animal') {
      const a = F.ANIMAIS[item.a];
      let extra = '';
      if (s.tipo === 'faminto') extra = bolha(a.come, 'fome');
      else if (s.tipo === 'pronto') extra = bolha(a.produto, 'maduro');
      else extra = barra(s.parte);
      const corpo = item.a === 'abelha' ? sombra(20, 7) + '<g class="animal ' + s.tipo + '">' + S.colmeia() + '</g>'
        : '<g class="animal ' + s.tipo + '"><g class="ator" data-ator="' + item.a + '" data-situacao="' + s.tipo + '">' + sombra(17, 5, 6) +
          '<g class="ator-corpo">' + S.animal(item.a) + '</g></g></g>';
      return '<polygon class="cercado" points="' + losango(0, 0, 44, 22) + '"/>' + corpo + extra + selo(item);
    }
    let html = '<polygon class="terra' + (item.a ? ' regada' : '') + '" points="' + losango(0, 0, 44, 22) + '"/>' +
      '<path class="sulco" d="M-29,-7L7,11M-18,-13L18,5M-7,-18L29,-1"/>';
    if (s.tipo === 'vazio') return html;
    html += '<g class="' + s.tipo + '">' + S.cultura(item.c, estagio(s)) + '</g>';
    if (s.tipo === 'maduro') return html + S.figura('item-brilho', 21, 29, -20, 'brilho');
    return html + barra(s.parte) + (item.a ? S.figura('item-agua', 18, -32, -8, 'pingo') : '');
  }

  /* Faixa de grama ao redor dos lotes, em fração de lote. */
  const MARGEM = 0.45;
  /* Lugar da Capi: ao lado do lote em que está trabalhando; depois, na faixa de grama à esquerda. */
  function capi() {
    if (ondeCapi && Date.now() - quandoCapi < PAUSA_CAPI && F.dentro(BL.estado, ondeCapi)) {
      const [cx, cy] = centro(ondeCapi);
      return [cx - 33, cy + 10];
    }
    const u = -0.72, v = F.area(BL.estado).linhas - 0.45;
    return [(u - v) * 50, (u + v) * 25];
  }

  /* Céu e borboletas dão vida ao campo; os movimentos estão no CSS. */
  const nuvem = (y, escala, i) => '<g transform="translate(0,' + y + ') scale(' + escala + ')"><g class="nuvem n' + i + '"><ellipse rx="30" ry="11"/><ellipse cx="-14" cy="-6" rx="16" ry="11"/><ellipse cx="10" cy="-9" rx="19" ry="13"/></g></g>';
  const borboleta = (x, y, i) => '<g transform="translate(' + x + ',' + y + ')"><g class="borboleta b' + i + '"><g class="asas"><path d="M0,0C-4,-10 -14,-7 -9,0C-13,6 -4,8 0,1C4,8 13,6 9,0C14,-7 4,-10 0,0Z"/></g><path class="corpinho" d="M0,-5V5"/></g></g>';

  function campo() {
    const agora = Date.now(), a = F.area(BL.estado), lista = chaves();
    /* Contorno do terreno: os lotes mais a faixa de grama. */
    const ponto = (u, v) => [(u - v) * 50, (u + v) * 25];
    const min = -0.5 - MARGEM, maxU = a.colunas - 0.5 + MARGEM, maxV = a.linhas - 0.5 + MARGEM;
    const topo = ponto(min, min), lado = ponto(maxU, min), ponta = ponto(maxU, maxV), base = ponto(min, maxV);
    const esquerda = base[0], direita = lado[0], fundo = ponta[1];
    const par = ([x, y], d = 0) => x + ',' + (y + d);
    BL.vidaFazenda.irPara(...capi());
    const onde = BL.vidaFazenda.posicao();

    return '<svg class="terreno" viewBox="' + (esquerda - 8) + ' -100 ' + (direita - esquerda + 16) + ' ' + (fundo + 122) + '" role="group" aria-label="Campo da fazenda">' +
      '<g class="ceu" aria-hidden="true">' + nuvem(-82, 1, 1) + nuvem(-62, 0.7, 2) + nuvem(-90, 0.55, 3) + '</g>' +
      '<polygon class="lateral-terra" points="' + [par(base), par(ponta), par(lado), par(lado, 16), par(ponta, 16), par(base, 16)].join(' ') + '"/>' +
      '<polygon class="gramado" points="' + [topo, lado, ponta, base].map((p) => par(p)).join(' ') + '"/>' +
      lista.map((k) => {
        const [cx, cy] = centro(k), [x, y] = k.split(',').map(Number);
        return '<polygon class="lote' + ((x + y) % 2 ? ' impar' : '') + (lotesGuia().includes(k) ? ' guia-alvo' : '') + '" data-lote="' + k + '" points="' + losango(cx, cy) + '" tabindex="0" role="button" aria-label="' + esc(descricao(k, true)) + '"/>';
      }).join('') +
      '<polygon class="selecao" points="' + (movendo || aberto ? losango(...centro(movendo || aberto)) : '') + '"/>' +
      '<g class="itens" aria-hidden="true">' + lista.map((k) => {
        const [cx, cy] = centro(k), item = faz().lotes[k], s = F.situacao(item, agora);
        return '<g transform="translate(' + cx + ',' + cy + ')"><g data-item="' + k + '" data-assinatura="' + assinatura(item, s, k) + '">' + conteudo(item, s, k) + '</g></g>';
      }).join('') + '</g>' +
      /* As marcas ficam sobre os itens, para aparecerem também nos lotes ocupados. */
      '<g class="alvos" aria-hidden="true" data-lista="' + alvos().join(';') + '">' + marcas(alvos()) + '</g>' +
      '<g class="fazendeiro parada" transform="translate(' + onde.x + ',' + onde.y + ')" aria-hidden="true">' + sombra(15, 5, 2) +
      '<g class="vira"><g class="capi-corpo">' + S.folha(BL.fazendeiro(), 60, 3) + '</g></g></g>' +
      '<g class="borboletas" aria-hidden="true">' + borboleta(esquerda * 0.55, -12, 1) + borboleta(direita * 0.5, fundo * 0.55, 2) + '</g>' +
      '<g class="flutuantes" aria-hidden="true"></g></svg>';
  }

  /* Com "semMarcacao" (rótulo para leitores de tela), usa texto e emojis; senão, as figuras. */
  function descricao(chave, semMarcacao) {
    const agora = Date.now(), item = faz().lotes[chave], s = F.situacao(item, agora);
    const forte = (t) => (semMarcacao ? t : '<b>' + esc(t) + '</b>');
    const dos = (id) => (semMarcacao ? F.PRODUTOS[id].icone : produto(id));
    const de = (id, modelo) => (semMarcacao ? modelo.icone : S.retrato(id));
    if (s.tipo === 'grama') return 'Terreno livre';
    if (s.tipo === 'vazio') return 'Lote vazio: pronto para plantar';
    const nivelAtual = () => {
      const d = dadosDoNivel(item) || {};
      return ' · nível ' + F.nivelDoItem(d) + (d.o ? ' · em obra (' + tempo(d.o - agora) + ')' : '');
    };
    if (item.t === 'enfeite') { const e = F.ENFEITES[item.e]; return de(item.e, e) + ' ' + forte(e.nome) + nivelAtual(); }
    if (item.t === 'defesa') { const d = F.DEFESAS[item.e]; return de(item.e, d) + ' ' + forte(d.nome) + ' · ' + d.dica + nivelAtual(); }
    if (item.t === 'solo') {
      const p = F.PRODUTOS[item.c];
      return dos(item.c) + ' ' + forte(p.nome) + ' · nível ' + F.nivelDaCultura(BL.estado, item.c) + ' · ' +
        (s.tipo === 'maduro' ? 'hora de colher' : 'colheita em ' + tempo(s.resta) + (item.a ? ' · com água' : ''));
    }
    const a = F.ANIMAIS[item.a], p = F.PRODUTOS[a.produto];
    return de(item.a, a) + ' ' + forte(a.nome) + ' · ' +
      (s.tipo === 'faminto' ? 'precisa comer ' + a.quantidade + ' ' + dos(a.come)
        : s.tipo === 'pronto' ? dos(a.produto) + ' ' + forte(p.nome) + ' para recolher' : dos(a.produto) + ' em ' + tempo(s.resta)) + nivelAtual();
  }

  /* ---------- Marcas e cabeçalho ---------- */
  const livres = () => chaves().filter((k) => !faz().lotes[k]);
  const alvos = () => (movendo || destaque ? livres() : []);
  const marcas = (lista) => lista.map((k) => '<polygon class="alvo" points="' + losango(...centro(k), 43, 21.5) + '"/>').join('');
  /* Lotes em que a ação ("colher" ou "regar") está disponível agora. */
  const prontosPara = (acao) => { const agora = Date.now(); return chaves().filter((k) => F.acaoDe(faz().lotes[k], agora) === acao); };

  /* ---------- Guia de primeiras missões da Capi ----------
     Só para quem está começando (saves antigos com progresso nascem com o guia encerrado,
     ver js/base.js). Acompanha as ações reais; o que for feito fora de ordem também conta. */
  const MISSOES_GUIA = [
    ['colher', '🥕 Colha as cenouras prontas'],
    ['plantar', '🌱 Plante no lote vazio que está brilhando'],
    ['regar', '💧 Regue o trigo para crescer mais rápido'],
    ['duelo', '🐾 Conheça sua Onça Noturna e vença o duelo de estreia contra o Bento']
  ];
  const guia = () => BL.estado.guia;
  const guiaAtivo = () => !!guia() && !guia().encerrado && !(BL.mestre && BL.mestre.ativo());
  /* O que já dá para saber olhando o estado, sem depender do caminho que o jogador fez. */
  function sincronizarGuia() {
    if (!guiaAtivo()) return;
    const feitos = guia().feitos, agora = Date.now();
    if (BL.estado.arena.degrau > 0) feitos.duelo = true;
    if (guia().colhidas >= 1 && !chaves().some((k) => {
      const item = faz().lotes[k];
      return item && item.t === 'solo' && item.c === 'cenoura' && F.situacao(item, agora).tipo === 'maduro';
    })) feitos.colher = true;
    if (Object.values(faz().lotes).some((item) => item && item.t === 'solo' && item.c && item.a)) feitos.regar = true;
  }
  const missaoAtual = () => { const m = MISSOES_GUIA.find(([id]) => !guia().feitos[id]); return m ? m[0] : ''; };
  /* Lotes que pulsam no campo: os da missão atual. */
  function lotesGuia() {
    if (!guiaAtivo()) return [];
    sincronizarGuia();
    const atual = missaoAtual(), agora = Date.now();
    if (atual === 'colher') return prontosPara('colher');
    if (atual === 'plantar') return chaves().filter((k) => F.situacao(faz().lotes[k], agora).tipo === 'vazio');
    if (atual === 'regar') return prontosPara('regar');
    return [];
  }
  /* Registra uma ação de verdade no campo (colher, plantar, regar) e comemora sem bloquear. */
  function marcarGuia(acao) {
    if (!guiaAtivo() || !guia().feitos.hasOwnProperty(acao)) return;
    if (acao === 'colher') guia().colhidas++;
    const antes = guia().feitos[acao];
    if (acao !== 'colher' || guia().colhidas >= 2) guia().feitos[acao] = true;
    sincronizarGuia();
    if (!antes && guia().feitos[acao]) {
      const rotulo = MISSOES_GUIA.find(([id]) => id === acao)[1].replace(/^\S+\s/, '');
      BL.aviso('✅ Missão cumprida: ' + rotulo.charAt(0).toLowerCase() + rotulo.slice(1));
    }
  }
  function cartaoGuia() {
    if (!guiaAtivo()) return '';
    sincronizarGuia();
    const feitos = guia().feitos, atual = missaoAtual();
    if (!atual) {
      return '<div class="cartao centro guia-cartao">' + BL.mascote('comemorando', 96) +
        '<h2>Você pegou o jeito! 🎉</h2><p class="sub">Fazenda cuidada e primeiro duelo vencido. Agora é com você: capture novos Feramons e suba na Arena, do Bronze à Lenda.</p>' +
        '<button type="button" class="botao verde" data-faz="guia-fechar">Continuar jogando</button></div>';
    }
    return '<div class="cartao guia-cartao"><div class="guia-topo">' + BL.mascote('falando', 72) +
      '<div><strong>Oi! Eu sou a Capi.</strong><p class="sub guia-sub">Vamos cuidar da fazenda juntos?</p></div></div>' +
      '<ol class="guia-passos">' + MISSOES_GUIA.map(([id, rotulo]) =>
        '<li class="' + (feitos[id] ? 'feito' : id === atual ? 'atual' : '') + '">' + (feitos[id] ? '✅ ' : '') + rotulo + '</li>').join('') + '</ol>' +
      (atual === 'duelo' ? '<a class="botao verde guia-arena" href="#/batalhar">Ir para a Arena</a>' : '') +
      '<button type="button" class="botao texto guia-pular" data-faz="guia-pular">Pular o guia</button></div>';
  }

  function status() {
    const f = faz(), n = F.nivel(BL.estado), de = F.xpDoNivel(n), ate = F.xpDoNivel(n + 1);
    const mestre = BL.mestre.ativo();
    /* Canto superior esquerdo: o nível num escudo e a experiência. À direita: as três barras de recursos. */
    return '<div class="hud-nivel"><span class="escudo" title="Nível da fazenda"><b>' + n + '</b><i aria-hidden="true">★</i></span><div class="hud-xp"><small>Nível da fazenda</small>' +
      '<div class="barra amarela" title="Experiência da fazenda"><div class="barra-cheia" style="width:' + (100 * (f.xp - de) / (ate - de)) + '%"></div><em>' + (f.xp - de) + ' / ' + (ate - de) + '</em></div></div></div>' +
      '<div class="hud-recursos">' +
      '<span class="recurso" title="Folhas">' + S.icone('item-folha') + '<span class="rec-corpo"><small>Folhas</small><b>' + (mestre ? '∞' : num(folhas())) + '</b></span></span>' +
      '<span class="recurso" title="Porções de adubo">' + S.icone('item-adubo') + '<span class="rec-corpo"><small>Adubo</small><b>' + Number(f.adubo) + '</b></span></span>' +
      '<a class="recurso" href="#/loja" title="Moedas">' + BL.icone('moeda') + '<span class="rec-corpo"><small>Moedas</small><b>' + (mestre ? '∞' : num(Number(BL.estado.moedas))) + '</b></span><i class="mais" aria-hidden="true">+</i></a></div>';
  }

  /* Abaixo do campo: somente o que vale para o terreno inteiro. */
  function barraDoCampo() {
    if (movendo) return '<p class="instrucao">Toque em um lote marcado para mudar o item de lugar.</p><button type="button" class="botao contorno pequeno" data-faz="cancelar">Cancelar</button>';
    if (destaque) return '<p class="instrucao">Toque em um lote marcado para colocar uma defesa.</p><button type="button" class="botao contorno pequeno" data-faz="cancelar">Concluir</button>';
    const n = prontosPara('colher').length, secos = prontosPara('regar').length, proxima = F.AREAS[faz().area + 1];
    const emLote = (acao, rotulo, quantos, classe) => '<button type="button" class="botao pequeno ' + classe + '" data-faz="' + acao + '"' + (quantos ? '' : ' disabled') + '>' + rotulo + ' (' + quantos + ')</button>';
    const falta = proxima && (F.nivel(BL.estado) < proxima.nivel ? 'nível ' + proxima.nivel : folhas() < proxima.custo ? 'faltam folhas' : '');
    /* Coluna de botões redondos à esquerda do campo e dois botões grandes nos cantos de baixo. */
    const redondo = (atributo, icone, rotulo, quantos, classe, extra, bloqueado) => '<button type="button" class="hud-redondo ' + classe + '" ' + atributo +
      (quantos === 0 || bloqueado ? ' disabled' : '') + '><span class="hud-icone" aria-hidden="true">' + icone + '</span><span class="hud-rotulo">' + rotulo +
      (quantos === undefined || quantos === null ? '' : ' (' + quantos + ')') + '</span>' + (extra ? '<small class="hud-extra">' + extra + '</small>' : '') + '</button>';
    const presente = BL.vila.temPresente() ? redondo('data-vila="presente"', BL.icone('hud-presente'), 'Presente do dia', null, 'presente') : '';
    const folego = window.Batalha.folego(faz().guerra, Date.now());
    return '<div class="hud-lateral">' + presente + redondo('data-faz="regar-tudo"', BL.icone('hud-regar'), 'Regar tudo', secos, 'azul') + redondo('data-faz="colher-tudo"', BL.icone('hud-colher'), 'Colher tudo', n, 'verde') +
      (proxima ? redondo('data-faz="expandir"', BL.icone('hud-mapa'), 'Ampliar ' + proxima.colunas + '×' + proxima.linhas, null, 'mapa', falta || num(proxima.custo) + ' 🍃', !!falta) : '') + '</div>' +
      '<button type="button" class="hud-grande hud-batalhar" data-faz="ir-batalhar"><span class="hud-icone" aria-hidden="true">' + BL.icone('nav-batalhar') + '</span><b>Batalhar</b><small>Fôlego ' + folego + '/' + window.Batalha.MAX_FOLEGO + '</small></button>' +
      '<button type="button" class="hud-grande hud-construir" data-faz="construir"><span class="hud-icone" aria-hidden="true">' + BL.icone('hud-construir') + '</span><b>Construir</b><small>Vila e defesas</small></button>';
  }

  /* ---------- Opções do lote tocado ---------- */
  function cartela(acao, id, icone, nome, detalhe, bloqueado) {
    return '<button type="button" class="cartela" data-faz="' + acao + '" data-id="' + id + '"' + (bloqueado ? ' disabled' : '') + '>' +
      '<span>' + (bloqueado ? '🔒' : icone) + '</span><b>' + nome + '</b><small>' + (bloqueado || detalhe) + '</small></button>';
  }
  const botaoDe = (acao, rotulo, classe = '', desativado = false) =>
    '<button type="button" class="botao pequeno ' + classe + '" data-faz="' + acao + '"' + (desativado ? ' disabled' : '') + '>' + rotulo + '</button>';
  const bloqueio = (m) => (m.nivel && F.nivel(BL.estado) < m.nivel ? 'Nível ' + m.nivel : '');

  /* Sementes; na grama, o preço inclui o lote novo. */
  function sementes(extra) {
    return '<div class="cartelas">' + Object.entries(F.CULTURAS).map(([id, c]) => {
      const p = F.PRODUTOS[id], custo = c.custo + extra;
      return cartela('semente', id, produto(id), p.nome, custo + ' 🍃 · ' + tempo(F.tempoDaCultura(BL.estado, id)),
        bloqueio(c) || (folhas() < custo ? custo + ' 🍃: faltam folhas' : ''));
    }).join('') + '</div>';
  }

  function construcoes(tipo) {
    const n = F.nivel(BL.estado), sem = (m) => (folhas() < m.custo ? num(m.custo) + ' 🍃: faltam folhas' : '');
    if (tipo === 'defesa') {
      return '<div class="cartelas">' + Object.entries(F.DEFESAS).map(([id, d]) => cartela('obra', 'defesa:' + id, S.retrato(id), d.nome,
        (d.bicho ? 'Seu animal' : num(d.custo) + ' 🍃') + '<br>' + F.quantasDefesas(BL.estado, id) + ' de ' + F.limiteDeDefesa(id, n),
        d.bicho && !F.temBicho(BL.estado, id) ? 'Capture-o' : bloqueio(d) || (F.quantasDefesas(BL.estado, id) >= F.limiteDeDefesa(id, n) ? 'Limite atingido' : sem(d)))).join('') + '</div>';
    }
    if (tipo === 'animal') {
      return '<div class="cartelas">' + Object.entries(F.ANIMAIS).map(([id, a]) => cartela('obra', 'animal:' + id, S.retrato(id), a.nome,
        num(a.custo) + ' 🍃<br>' + produto(a.come) + ' → ' + produto(a.produto), bloqueio(a) || sem(a))).join('') + '</div>';
    }
    return '<div class="cartelas">' + Object.entries(F.ENFEITES).map(([id, e]) => cartela('obra', 'enfeite:' + id, S.retrato(id), e.nome,
      num(e.custo) + ' 🍃', sem(e))).join('') + '</div>';
  }

  const ABAS_LIVRE = [['plantar', 'Plantar'], ['defesa', 'Defesas'], ['animal', 'Animais'], ['enfeite', 'Enfeites']];
  function livre() {
    return '<div class="abas-livre" role="tablist">' + ABAS_LIVRE.map(([id, nome]) =>
      '<button type="button" role="tab" data-faz="aba" data-id="' + id + '" aria-selected="' + (id === abaLivre) + '">' + nome + '</button>').join('') + '</div>' +
      (abaLivre === 'plantar' ? sementes(F.CUSTO_LOTE) + '<button type="button" class="botao contorno pequeno" data-faz="obra" data-id="solo:"' + (folhas() < F.CUSTO_LOTE ? ' disabled' : '') + '>Somente o lote · ' + F.CUSTO_LOTE + ' 🍃</button>'
        : construcoes(abaLivre));
  }

  /* Conteúdo do quadro aberto sobre o lote. Os tempos são atualizados no lugar (data-lote-tempo). */
  function opcoesDoLote(chave) {
    const agora = Date.now(), item = faz().lotes[chave], s = F.situacao(item, agora);
    const cabecalho = (titulo, sub) => '<header><div><strong>' + titulo + '</strong>' + (sub ? '<small>' + sub + '</small>' : '') + '</div><button type="button" class="bt-fechar" data-faz="fechar" aria-label="Fechar">✕</button></header>';
    const resta = () => '<b data-lote-tempo="' + chave + '">' + tempo(s.resta) + '</b>';
    if (!item) return cabecalho('Terreno livre', 'O que colocar aqui?') + livre();
    const valor = F.valorDeVenda(item);
    const rodape = '<div class="rodape">' + botaoDe('mover', '↔️ Mover', 'contorno') + botaoDe('remover', '🗑️ Remover' + (valor ? ' (+' + num(valor) + ' 🍃)' : ''), 'texto vermelho') + '</div>';
    if (item.t === 'solo') {
      if (s.tipo === 'vazio') {
        const vazios = chaves().filter((k) => F.situacao(faz().lotes[k], agora).tipo === 'vazio').length;
        return cabecalho('Lote vazio', 'Toque na semente para plantar.') + sementes(0) +
          (vazios > 1 ? botaoDe('plantar-todos', 'Plantar ' + F.PRODUTOS[semente].nome.toLowerCase() + ' nos ' + vazios + ' lotes vazios') : '') + rodape;
      }
      const p = F.PRODUTOS[item.c];
      return cabecalho(p.nome, 'Colheita em ' + resta() + (item.a ? ' · com água' : '')) +
        '<div class="rapidas">' + botaoDe('regar', '💧 Regar', 'azul', item.a) + botaoDe('adubar', '🧪 Adubar (' + Number(faz().adubo) + ')', '', faz().adubo < 1) + '</div>' +
        BL.bichos.ficha('cultura', item.c) + '<p class="sub">A evolução vale para todas as plantações deste tipo.</p>' + rodape;
    }
    if (item.t === 'animal') {
      const a = F.ANIMAIS[item.a], p = F.PRODUTOS[a.produto], tem = faz().celeiro[a.come] || 0;
      return cabecalho(a.nome, s.tipo === 'faminto' ? 'Com fome.' : p.nome + ' em ' + resta()) +
        (s.tipo === 'faminto' ? '<div class="rapidas">' + botaoDe('alimentar', 'Alimentar: ' + a.quantidade + ' ' + produto(a.come) + ' (você tem ' + Number(tem) + ')', '', tem < a.quantidade) + '</div>' +
          (tem < a.quantidade ? '<p class="sub">Colha ' + F.PRODUTOS[a.come].nome.toLowerCase() + ' para alimentá-lo.</p>' : '') : '') +
        BL.bichos.ficha('item', chave) + rodape;
    }
    const modelo = item.t === 'defesa' ? F.DEFESAS[item.e] : F.ENFEITES[item.e];
    return cabecalho(modelo.nome, modelo.dica ? modelo.dica.charAt(0).toUpperCase() + modelo.dica.slice(1) + '.' : '') +
      BL.bichos.ficha(modelo.bicho ? 'bicho' : 'item', modelo.bicho ? item.e : chave) + rodape;
  }

  /* ---------- Painéis ---------- */
  function celeiro() {
    const guardados = Object.entries(faz().celeiro).filter(([id, n]) => F.PRODUTOS[id] && n > 0);
    if (!guardados.length) return '<div class="cartao centro">O celeiro está vazio. Colha plantações para enchê-lo.</div>';
    return '<p class="sub">Venda os produtos ou guarde-os para alimentar os animais.</p><div class="cartao">' + guardados.map(([id, n]) => {
      const p = F.PRODUTOS[id];
      return '<div class="item produto-celeiro"><span class="icone">' + produto(id) + '</span><div><strong>' + p.nome + ' × ' + Number(n) + '</strong></div>' +
        '<button type="button" class="botao pequeno contorno" data-faz="vender" data-id="' + id + '">1 por ' + num(F.vendaDe(BL.estado, id)) + '</button>' +
        '<button type="button" class="botao pequeno" data-faz="vender-tudo" data-id="' + id + '">Tudo +' + num(F.vendaDe(BL.estado, id) * n) + '</button></div>';
    }).join('') + '</div>';
  }

  const conteudoDoPainel = () => '<h2 class="titulo-painel">' + PAINEIS[painel][2] + '</h2>' +
    ({ celeiro, vila: () => BL.vila.producao() + BL.vila.marcos(), defesa: () => BL.batalha.defesa() })[painel]();

  function abas() {
    const aviso = { vila: BL.vila.armazemCheio() || BL.vila.temMarco() };
    const aba = (id) => '<button type="button" role="tab" data-faz="painel" data-id="' + id + '" aria-selected="' + (id === painel) + '"><span>' + PAINEIS[id][0] + '</span>' + PAINEIS[id][1] +
      (aviso[id] ? '<i class="alerta"></i>' : '') + '</button>';
    return Object.keys(PAINEIS).map(aba).join('');
  }

  function tela() {
    preparar();
    BL.vidaFazenda.ligar();
    aberto = movendo = '';
    destaque = false;
    return '<div class="fazenda"><div class="coluna-campo"><h1>Fazenda da Capi</h1><div class="guia-capi">' + cartaoGuia() + '</div>' +
      '<div class="palco-campo"><div class="moldura-campo"><div class="campo">' + campo() + '</div><div class="status-fazenda">' + status() + '</div><div class="barra-campo">' + barraDoCampo() + '</div></div>' +
      '<div class="ficha-lote" role="dialog" aria-label="Opções do lote" hidden></div></div>' +
      '<p class="info-lote" aria-live="polite">' + info() + '</p></div>' +
      '<div class="coluna-painel"><div class="abas-fazenda" role="tablist">' + abas() + '</div><div class="painel-fazenda">' + conteudoDoPainel() + '</div></div></div>';
  }

  function info() {
    if (foco && F.dentro(BL.estado, foco)) return descricao(foco);
    const n = F.prontos(BL.estado, Date.now());
    return n ? n + (n === 1 ? ' item pronto: toque nele para colher.' : ' itens prontos: toque neles para colher.') : 'Toque em um item para ver as opções.';
  }

  const $ = (s) => document.querySelector(s);
  function trocar(seletor, html) {
    const el = $(seletor);
    if (el && el.innerHTML !== html) el.innerHTML = html;
  }

  /* Atualiza somente o que mudou, sem redesenhar a página (o arraste continua válido). */
  function atualizarCampo() {
    const agora = Date.now();
    document.querySelectorAll('.campo [data-item]').forEach((g) => {
      const chave = g.dataset.item, item = faz().lotes[chave], s = F.situacao(item, agora), nova = assinatura(item, s, chave);
      if (g.dataset.assinatura !== nova) {
        g.dataset.assinatura = nova;
        g.innerHTML = conteudo(item, s, chave);
        /* O que mudou surge com um pequeno salto. */
        if (g.animate && !calmo.matches) g.animate([{ transform: 'scale(.72)' }, { transform: 'scale(1.1)', offset: 0.6 }, { transform: 'scale(1)' }], { duration: 340, easing: 'ease-out' });
        const lote = $('.campo [data-lote="' + chave + '"]');
        if (lote) lote.setAttribute('aria-label', descricao(chave, true));
      } else {
        const avanco = g.querySelector('.avanco');
        if (avanco) avanco.setAttribute('width', (44 * s.parte).toFixed(1));
      }
    });
    const camada = $('.campo .alvos'), lista = alvos();
    if (camada && camada.dataset.lista !== lista.join(';')) {
      camada.dataset.lista = lista.join(';');
      camada.innerHTML = marcas(lista);
    }
    const selecao = $('.campo .selecao');
    if (selecao) selecao.setAttribute('points', movendo || aberto ? losango(...centro(movendo || aberto)) : '');
    BL.vidaFazenda.irPara(...capi());
    atualizarFicha();
  }

  /* O quadro só é redesenhado quando o conteúdo muda; assim os botões não somem durante o toque. */
  function atualizarFicha() {
    const caixa = $('.ficha-lote');
    if (!caixa) return;
    if (!aberto || !F.dentro(BL.estado, aberto)) { aberto = ''; caixa.hidden = true; caixa.dataset.assinatura = ''; return; }
    const html = opcoesDoLote(aberto), marca = html.replace(/(data-(?:lote-tempo|obra)="[^"]*">)[^<]*/g, '$1');
    if (caixa.dataset.assinatura !== marca) {
      const nova = caixa.hidden || caixa.dataset.lote !== aberto;
      caixa.dataset.assinatura = marca;
      caixa.dataset.lote = aberto;
      caixa.innerHTML = html;
      caixa.hidden = false;
      posicionarFicha(nova);
    }
    const s = F.situacao(faz().lotes[aberto], Date.now());
    caixa.querySelectorAll('[data-lote-tempo]').forEach((el) => { el.textContent = tempo(s.resta); });
  }

  /* Em telas largas, o quadro fica ao lado do lote; nas estreitas, abaixo do campo (ver o CSS). */
  function posicionarFicha(nova) {
    const caixa = $('.ficha-lote'), svg = $('.campo .terreno'), palco = $('.palco-campo');
    if (!caixa || !svg || !aberto) return;
    caixa.style.left = caixa.style.top = '';
    if (getComputedStyle(caixa).position !== 'absolute') {
      if (nova) caixa.scrollIntoView({ block: 'nearest', behavior: calmo.matches ? 'auto' : 'smooth' });
      return;
    }
    const m = svg.getScreenCTM(), r = palco.getBoundingClientRect(), [cx, cy] = centro(aberto);
    const meio = new DOMPoint(cx, cy).matrixTransform(m), x = meio.x - r.left, y = meio.y - r.top, vao = 52 * m.a;
    const largura = caixa.offsetWidth, altura = caixa.offsetHeight;
    const esquerda = x < r.width / 2 ? x + vao : x - vao - largura;
    /* Não deixa o quadro passar das bordas da janela. */
    const alto = Math.max(8 - r.top, Math.min(y - altura / 2, window.innerHeight - r.top - altura - 8));
    caixa.style.left = Math.max(0, Math.min(r.width - largura, esquerda)) + 'px';
    caixa.style.top = alto + 'px';
  }

  function refazer() {
    if (!$('.fazenda')) return;
    trocar('.guia-capi', cartaoGuia());
    const alvosGuia = lotesGuia();
    document.querySelectorAll('.campo polygon.lote[data-lote]').forEach((el) =>
      el.classList.toggle('guia-alvo', alvosGuia.includes(el.dataset.lote)));
    atualizarCampo();
    trocar('.status-fazenda', status());
    trocar('.info-lote', info());
    trocar('.barra-campo', barraDoCampo());
    trocar('.abas-fazenda', abas());
    /* A vila atualiza os próprios números; redesenhar o painel a cada toque atrapalharia a Capi. */
    if (['celeiro', 'defesa'].includes(painel)) trocar('.painel-fazenda', conteudoDoPainel());
    BL.atualizarIndicadores();
  }

  /* ---------- Ações no campo ---------- */
  const SVG = 'http://www.w3.org/2000/svg';
  /* Aviso que sobe do lote: figura e, abaixo dela, um texto curto. */
  function flutuar(chave, texto, figura) {
    const camada = $('.campo .flutuantes');
    if (!camada) return;
    const [cx, cy] = centro(chave);
    const g = document.createElementNS(SVG, 'g');
    g.setAttribute('transform', 'translate(' + cx + ',' + (cy - 20) + ')');
    /* Um aviso feito só de um símbolo aparece como figura. */
    const desenho = BL.simboloSVG(texto, 0, 0, 30);
    g.innerHTML = '<g class="sobe-campo">' + (figura ? S.figura(figura, 30, 0, -8) : '') + (desenho || '<text y="0"></text>') + '</g>';
    if (!desenho) g.querySelector('text').textContent = texto;
    camada.appendChild(g);
    setTimeout(() => g.remove(), 1100);
  }

  /* Partículas que saltam do lote: terra, água ou brilho, conforme a cor. */
  function estalo(chave, cor) {
    const camada = $('.campo .flutuantes');
    if (!camada || calmo.matches) return;
    const [cx, cy] = centro(chave);
    for (let i = 0; i < 9; i++) {
      const p = document.createElementNS(SVG, 'circle');
      p.setAttribute('r', (2 + Math.random() * 2.5).toFixed(1));
      p.setAttribute('fill', cor);
      camada.appendChild(p);
      const x = cx + (Math.random() - 0.5) * 70, alto = cy - 18 - Math.random() * 34;
      p.animate([{ transform: 'translate(' + cx + 'px,' + (cy - 4) + 'px)', opacity: 1 },
        { transform: 'translate(' + (cx + x) / 2 + 'px,' + alto + 'px)', opacity: 1, offset: 0.5 },
        { transform: 'translate(' + x + 'px,' + (cy + Math.random() * 12) + 'px)', opacity: 0 }], { duration: 560, easing: 'ease-in-out', fill: 'forwards' });
      setTimeout(() => p.remove(), 580);
    }
  }

  /* O produto colhido voa até a aba do celeiro. */
  function voar(chave, id) {
    const svg = $('.campo .terreno'), alvo = $('.abas-fazenda [data-id="celeiro"]');
    if (!svg || !alvo || calmo.matches) return;
    const de = new DOMPoint(...centro(chave)).matrixTransform(svg.getScreenCTM()), r = alvo.getBoundingClientRect();
    const img = BL.el(produto(id));
    img.classList.add('voador');
    img.style.left = de.x + 'px';
    img.style.top = de.y + 'px';
    document.body.appendChild(img);
    const dx = r.left + r.width / 2 - de.x, dy = r.top + r.height / 2 - de.y;
    const em = (x, y, escala) => ({ transform: 'translate(calc(-50% + ' + x + 'px), calc(-50% + ' + y + 'px)) scale(' + escala + ')' });
    img.animate([em(0, 0, 0.6), Object.assign(em(dx * 0.4, dy * 0.4 - 80, 1.3), { offset: 0.45 }), em(dx, dy, 0.5)], { duration: 750, easing: 'ease-in-out', fill: 'forwards' });
    setTimeout(() => img.remove(), 770);
  }

  function efeito(r, chave) {
    /* Texto, figura e cor das partículas de cada ação. */
    const avisos = {
      colher: () => ['+1', 'item-' + r.produto, '#ffd21f'],
      plantar: () => ['−' + r.custo, 'item-folha', '#8a5a30'],
      regar: () => ['', 'item-agua', '#4fc3f7'],
      adubar: () => ['', 'item-brilho', '#ffd21f'],
      alimentar: () => ['😋', '', '#ff8a80'],
      construir: () => ['−' + num(r.custo), 'item-folha', '#c89a64']
    };
    if (avisos[r.acao]) {
      const [texto, figura, cor] = avisos[r.acao]();
      flutuar(chave, texto, figura);
      estalo(chave, cor);
      BL.vidaFazenda.trabalho();
    }
    if (r.acao === 'colher') voar(chave, r.produto);
    const agora = Date.now();
    if (!gesto || agora - gesto.som > 120) {
      BL.som(r.acao === 'colher' ? 'certo' : 'toque');
      BL.vibrar(15);
      if (gesto) gesto.som = agora;
    }
    if (r.subiu && gesto) gesto.subiu = r.subiu;
  }

  /* Executa uma operação no lote e mostra o que aconteceu. */
  function operar(chave, operacao) {
    const r = operacao(chave, Date.now());
    if (r && r.ok) { ondeCapi = chave; quandoCapi = Date.now(); efeito(r, chave); marcarGuia(r.acao); return true; }
    if (r && r.motivo && gesto && !gesto.avisou) { gesto.avisou = true; BL.som('errado'); BL.aviso(r.motivo); }
    return false;
  }
  function colher(chave) {
    if (!gesto || gesto.feitos.has(chave) || F.acaoDe(faz().lotes[chave], Date.now()) !== 'colher') return;
    gesto.feitos.add(chave);
    foco = chave;
    operar(chave, (k, agora) => F.colher(BL.estado, k, agora));
    atualizarCampo();
    trocar('.status-fazenda', status());
    trocar('.info-lote', info());
  }

  /* Toque em um lote que não está pronto: muda o item de lugar ou abre as opções. */
  function tocar(chave) {
    foco = chave;
    if (movendo) {
      if (!faz().lotes[chave]) {
        iniciarGesto();
        if (operar(chave, (k, agora) => F.mover(BL.estado, movendo, k, agora))) movendo = '';
        encerrarGesto();
        return;
      }
      if (chave !== movendo) BL.aviso('Escolha um lote livre.');
      movendo = '';
    } else {
      aberto = aberto === chave ? '' : chave;
      if (destaque && !faz().lotes[chave]) abaLivre = 'defesa';
      BL.som('toque');
    }
    refazer();
  }

  async function celebrar(subiu) {
    BL.som('vitoria');
    BL.confete();
    await BL.dialogo({
      titulo: 'Fazenda no nível ' + subiu.nivel + '!',
      texto: 'Você ganhou ' + subiu.moedas + ' moedas e adubo.',
      conteudo: '<div class="chama">🎉</div>',
      corpo: subiu.novidades.length ? '<p><strong>Novidades:</strong> ' + subiu.novidades.map(esc).join(' · ') + '</p>' : '',
      botoes: [{ rotulo: 'Continuar', valor: true }]
    });
  }

  const iniciarGesto = () => { gesto = { feitos: new Set(), avisou: false, som: 0, subiu: null, colhendo: false, toque: '' }; };
  function encerrarGesto() {
    if (!gesto) return;
    const subiu = gesto.subiu;
    gesto = null;
    BL.salvar();
    refazer();
    if (subiu) celebrar(subiu);
  }
  /* O que está pronto é colhido assim que tocado; arrastando, colhem-se os demais. */
  function comecar(chave) {
    iniciarGesto();
    if (!movendo && F.acaoDe(faz().lotes[chave], Date.now()) === 'colher') {
      gesto.colhendo = true;
      aberto = '';
      colher(chave);
    } else gesto.toque = chave;
  }
  function soltar(chave) {
    if (!gesto) return;
    const toque = gesto.toque;
    if (toque) {
      gesto = null;
      if (toque === chave) tocar(toque);
    } else encerrarGesto();
  }

  const loteEm = (el) => (el && el.closest ? el.closest('.campo [data-lote]') : null);
  const loteNoPonto = (ev) => loteEm(document.elementFromPoint(ev.clientX, ev.clientY));
  document.addEventListener('pointerdown', (ev) => {
    const lote = loteEm(ev.target);
    if (!lote) {
      /* Tocar fora do quadro e do campo fecha as opções. */
      if (aberto && ev.target.closest && !ev.target.closest('.ficha-lote, .veu, .campo')) { aberto = ''; atualizarCampo(); }
      return;
    }
    if (ev.button > 0 || !ev.isPrimary) return;
    ev.preventDefault();
    comecar(lote.dataset.lote);
  });
  document.addEventListener('pointermove', (ev) => {
    if (!gesto || !gesto.colhendo || !ev.isPrimary) return;
    const lote = loteNoPonto(ev);
    if (lote) colher(lote.dataset.lote);
  });
  document.addEventListener('pointerup', (ev) => {
    if (!gesto) return;
    const lote = loteNoPonto(ev);
    soltar(lote ? lote.dataset.lote : '');
  });
  document.addEventListener('pointercancel', () => soltar(''));
  /* Computador: passar o mouse mostra os detalhes do lote. */
  document.addEventListener('pointerover', (ev) => {
    const lote = loteEm(ev.target);
    if (!lote || ev.pointerType !== 'mouse') return;
    foco = lote.dataset.lote;
    trocar('.info-lote', info());
  });
  window.addEventListener('resize', () => posicionarFicha(false));

  /* ---------- Botões ---------- */
  function resultado(r, som) {
    if (!r.ok) { if (r.motivo) BL.aviso(r.motivo); return false; }
    BL.som(som || 'certo');
    BL.salvar();
    return true;
  }

  async function agir(acao, id) {
    const agora = Date.now(), e = BL.estado;
    /* Ações que usam o lote aberto e encerram o quadro quando dão certo. */
    const noLote = (operacao) => {
      const chave = aberto;
      if (!chave) return;
      iniciarGesto();
      if (operar(chave, operacao)) aberto = '';
      encerrarGesto();
    };
    if (acao === 'guia-pular' || acao === 'guia-fechar') { guia().encerrado = true; BL.salvar(); BL.som('toque'); }
    else if (acao === 'fechar') aberto = '';
    else if (acao === 'cancelar') { movendo = ''; destaque = false; }
    else if (acao === 'aba') { abaLivre = id; BL.som('toque'); }
    else if (acao === 'regar' || acao === 'adubar' || acao === 'alimentar') { noLote((k, t) => F[acao](e, k, t)); return; }
    else if (acao === 'semente') { semente = id; noLote((k, t) => F.plantar(e, k, id, t)); return; }
    else if (acao === 'obra') {
      const [tipo, nome] = id.split(':');
      noLote((k, t) => F.construir(e, k, tipo, nome, t));
      return;
    } else if (acao === 'plantar-todos' || acao === 'colher-tudo' || acao === 'regar-tudo') {
      const lista = acao === 'colher-tudo' ? prontosPara('colher') : acao === 'regar-tudo' ? prontosPara('regar')
        : chaves().filter((k) => F.situacao(faz().lotes[k], agora).tipo === 'vazio');
      iniciarGesto();
      lista.forEach((k) => operar(k, (c, t) => (acao === 'colher-tudo' ? F.colher(e, c, t) : acao === 'regar-tudo' ? F.regar(e, c, t) : F.plantar(e, c, semente, t))));
      aberto = '';
      encerrarGesto();
      return;
    } else if (acao === 'mover') { movendo = aberto; aberto = ''; BL.som('toque'); }
    else if (acao === 'evoluir') {
      const [tipo, ...resto] = id.split(':');
      const r = F.evoluir(e, tipo, resto.join(':'), agora);
      if (resultado(r)) BL.aviso('Obra iniciada: ' + r.nome + ' fica pronto em ' + tempo(r.tempo) + '.');
    } else if (acao === 'procurar') {
      resultado(window.Batalha.procurar(e, agora), 'vitoria');
    } else if (acao === 'enfrentar') BL.duelo.capturar();
    else if (acao === 'aparencia') { const [quem, faixa] = id.split(':'); S.escolher(quem, Number(faixa)); BL.som('toque'); }
    else if (acao === 'expandir') {
      if (resultado(F.expandir(e, agora), 'vitoria')) { BL.desenhar(); return; }
    } else if (acao === 'remover') {
      const chave = aberto, item = faz().lotes[chave];
      if (!item) return;
      const valor = F.valorDeVenda(item);
      const ok = await BL.dialogo({
        titulo: 'Remover este item?',
        texto: valor ? 'Você receberá ' + num(valor) + ' folhas. Os níveis do item serão perdidos.'
          : item.t === 'defesa' ? 'O chacal guardião volta para a sua coleção, com o mesmo nível.' : 'O lote e o que estiver plantado serão perdidos.',
        botoes: [{ rotulo: 'Cancelar', valor: false, classe: 'azul' }, { rotulo: 'Remover', valor: true, classe: 'texto vermelho' }]
      });
      aberto = '';
      if (ok && faz().lotes[chave] === item) resultado(F.remover(BL.estado, chave, Date.now()), 'toque');
    } else if (acao === 'ir-batalhar') {
      BL.som('toque');
      location.hash = '#/batalhar';
      return;
    } else if (acao === 'construir') {
      /* As construções da vila ficam no painel abaixo do campo. */
      painel = 'vila';
      aberto = '';
      atualizarCampo();
      BL.som('toque');
      trocar('.abas-fazenda', abas());
      trocar('.painel-fazenda', conteudoDoPainel());
      BL.vila.atualizar();
      const alvo = $('.coluna-painel');
      if (alvo && alvo.scrollIntoView) alvo.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
      return;
    } else if (acao === 'painel') {
      painel = id;
      aberto = '';
      atualizarCampo();
      BL.som('toque');
      trocar('.abas-fazenda', abas());
      trocar('.painel-fazenda', conteudoDoPainel());
      BL.vila.atualizar();
      return;
    } else if (acao === 'vender' || acao === 'vender-tudo') {
      const r = F.vender(e, id, acao === 'vender' ? 1 : Infinity, agora);
      if (resultado(r)) BL.aviso('Venda: +' + num(r.folhas) + ' folhas.');
    }
    /* A captura, a evolução e a aparência também são acionadas na tela Animais. */
    if ($('.fazenda')) refazer();
    else BL.desenhar();
  }

  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-faz]');
    if (b && !b.disabled) agir(b.dataset.faz, b.dataset.id);
  });
  document.addEventListener('keydown', (ev) => {
    if (!$('.fazenda') || document.querySelector('.veu, .batalha-tela') || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (ev.key === 'Escape') { aberto = movendo = ''; destaque = false; refazer(); return; }
    const lote = loteEm(ev.target);
    if (lote && (ev.key === 'Enter' || ev.key === ' ')) {
      ev.preventDefault();
      comecar(lote.dataset.lote);
      soltar(lote.dataset.lote);
    }
  });

  /* ---------- Relógio ---------- */
  function relogio() {
    if (!BL.estado || document.hidden || document.body.classList.contains('na-entrada')) return;
    if (!gesto && !document.body.classList.contains('em-sessao')) concluir(Date.now());
    BL.atualizarAlerta();
    if (document.body.classList.contains('em-sessao')) return;
    document.querySelectorAll('#conteudo [data-obra]').forEach((el) => { el.textContent = tempo(Number(el.dataset.obra) - Date.now()); });
    if (!$('.fazenda')) return;
    const agora = Date.now();
    atualizarCampo();
    trocar('.status-fazenda', status());
    trocar('.info-lote', info());
    if (!gesto) trocar('.barra-campo', barraDoCampo());
  }
  setInterval(relogio, 1000);

  BL.fazenda = {
    tela,
    refazer,
    construirDefesas() {
      destaque = true;
      abaLivre = 'defesa';
      aberto = movendo = '';
      refazer();
      $('.coluna-campo').scrollIntoView({ block: 'start', behavior: 'smooth' });
    },
    alerta: () => { F.criar(BL.estado, Date.now()); return F.prontos(BL.estado, Date.now()) > 0; },
    prontos: () => { F.criar(BL.estado, Date.now()); return F.prontos(BL.estado, Date.now()); }
  };
})();
