/* Tela Batalhar: a Arena, os ataques a fazendas e as salas contra um amigo. As regras ficam em arena-regras.js;
   a luta, em duelo.js. */
(function () {
  'use strict';

  const BL = window.BL;
  const F = window.Fazenda;
  const A = window.Arena;
  const D = window.Duelo;
  const S = BL.sprites;

  let modo = 'bots', conectando = false, outrasAbertas = false;

  const golpes = (lista) => lista.map((g) => '<span title="' + D.GOLPES_ESPECIAIS[g].nome + '">' + D.GOLPES_ESPECIAIS[g].icone + '</span>').join(' ');
  const premioDe = (n, primeira) => {
    const p = A.premio(n, primeira);
    return p.folhas + ' 🍃' + (p.moedas ? ' e ' + p.moedas + ' 🪙' : '');
  };
  const lutar = (n, rotulo, classe) => '<button type="button" class="botao ' + classe + '" data-arena="bot" data-id="' + n + '">' + rotulo + '</button>';

  /* Palco da Arena: divisão atual, trilha de progresso com os marcos de cada divisão, o rival e o botão grande Duelar. */
  function trilha(n) {
    const total = A.BOTS.length, ultimo = A.DIVISOES.length - 1;
    const marcos = A.DIVISOES.map((d, i) => {
      const fim = (i + 1) * A.POR_DIVISAO, feito = n >= fim, atual = n >= i * A.POR_DIVISAO && n < fim;
      return '<li class="marco' + (feito ? ' feito' : '') + (atual ? ' atual' : '') + '" style="left:' + (100 * fim / total) + '%" title="' + d.nome + (feito ? ' (concluída)' : '') + '"><span>' + d.icone + '</span></li>';
    }).join('');
    return '<div class="trilha" role="img" aria-label="' + n + ' de ' + total + ' adversários vencidos. Divisões: ' + A.DIVISOES.map((d) => d.nome).join(', ') + '"><div class="trilha-barra"><div class="trilha-cheia" style="width:' + (100 * n / total) + '%"></div></div>' +
      '<ol class="trilha-marcos">' + marcos + '</ol><small>' + n + ' de ' + total + ' vencidos · o campeão de cada divisão rende um item melhor' + (n >= total ? ' · ' + A.DIVISOES[ultimo].nome + ' completa' : '') + '</small></div>';
  }

  function seusFeramons() {
    const meus = Object.keys(F.PERSONAGENS).filter((id) => F.temBicho(BL.estado, id));
    if (!meus.length) return '';
    return '<h3>Seus Feramons</h3><p class="sub">Toque em um para ver e trocar as habilidades antes de duelar.</p><div class="duelo-faixa">' + meus.map((id) => {
      const el = D.ELEMENTOS[D.elementosDe(id)[0] || 'neutro'], n = F.nivelDoItem(BL.estado.fazenda.bichos[id]);
      return '<a class="mini-carta" style="--el:' + el.cor + '" href="#/animais/' + id + '" title="' + F.PERSONAGENS[id].nome + ' · nível ' + n + '"><span class="carta-nivel">' + n + '</span>' + S.meu(id, n) + '<small>' + F.PERSONAGENS[id].nome + '</small></a>';
    }).join('') + '</div>';
  }

  function proximo() {
    const n = A.vencidos(BL.estado), b = A.BOTS[n], auto = BL.duelo.automaticoLigado();
    const ladoAuto = '<button type="button" class="arena-lado" data-arena="auto" aria-pressed="' + auto + '"><span aria-hidden="true">🤖</span><b>Automática</b><small>' + (auto ? 'ligada' : 'desligada') + '</small></button>';
    const ladoAmigo = '<button type="button" class="arena-lado" data-arena="modo" data-id="amigo"><span aria-hidden="true">🤝</span><b>Amigo</b><small>com código</small></button>';
    if (!b) return '<section class="arena-palco"><div class="cartao centro">' + BL.mascote('comemorando', 110) + '<h2>Você venceu toda a Arena!</h2><p>Escolha qualquer adversário para uma revanche.</p></div>' + trilha(n) + '<div class="arena-comando">' + ladoAuto + ladoAmigo + '</div></section>' + seusFeramons();
    const dados = A.DIVISOES[b.divisao];
    return '<section class="arena-palco"><div class="arena-plataforma"><span class="arena-selo" aria-hidden="true">' + dados.icone + '</span><div><h2>Arena ' + dados.nome + '</h2><small>Adversário ' + (n + 1) + ' de ' + A.BOTS.length + '</small></div></div>' + trilha(n) +
      '<div class="arena-proximo" style="--el:' + D.ELEMENTOS[D.elementosDe(b.id)[0] || 'neutro'].cor + '"><b class="rival-nome">' + b.nome + '</b><div class="rival-carta"><span class="carta-nivel">Nv ' + b.nivel + '</span><span class="carta-retrato">' + S.personagem(b.id, b.nivel, 'surge') + '</span><b class="carta-nome">' + F.PERSONAGENS[b.id].nome + '</b></div>' +
      '<p class="rival-info">' + golpes(b.golpes) + (b.ia.transforma ? ' · ✨ transforma-se' : '') + ' · Prêmio: ' + premioDe(n, true) + '</p></div>' +
      '<div class="arena-comando">' + ladoAuto + '<button type="button" class="duelar" data-arena="bot" data-id="' + n + '"><span aria-hidden="true">' + BL.icone('nav-batalhar') + '</span>Duelar</button>' + ladoAmigo + '</div></section>' + seusFeramons();
  }

  function divisao(d) {
    const vencidos = A.vencidos(BL.estado), dados = A.DIVISOES[d];
    const bots = A.BOTS.filter((b) => b.divisao === d), feitos = bots.filter((b) => b.n < vencidos).length;
    return '<h3>' + dados.icone + ' ' + dados.nome + ' <small>' + feitos + ' de ' + bots.length + '</small></h3><div class="cartao">' + bots.map((b) => {
      const vencido = b.n < vencidos, atual = b.n === vencidos;
      return '<div class="item arena-linha' + (atual ? ' atual' : '') + (b.n > vencidos ? ' bloqueada' : '') + '"><span class="icone">' + (vencido ? '✅' : atual ? '⚔️' : '🔒') + '</span><div><strong>' + b.nome + '</strong>' +
        '<small>' + F.PERSONAGENS[b.id].nome + ' · nível ' + b.nivel + (vencido ? ' · revanche: ' + premioDe(b.n, false) : '') + '</small></div>' +
        (vencido ? lutar(b.n, 'Revanche', 'pequeno contorno') : atual ? lutar(b.n, 'Lutar', 'pequeno vermelho') : '') + '</div>';
    }).join('') + '</div>';
  }

  /* À vista, somente a divisão em disputa; as demais ficam recolhidas. */
  function escada() {
    const bot = A.BOTS[A.vencidos(BL.estado)], atual = bot ? bot.divisao : -1;
    const outras = A.DIVISOES.map((_, d) => d).filter((d) => d !== atual);
    return (bot ? divisao(atual) : '') + '<details class="arena-outras"' + (outrasAbertas ? ' open' : '') + '><summary>' + (bot ? 'Ver as outras divisões' : 'Ver todas as divisões') + '</summary>' +
      outras.map(divisao).join('') + '</details>';
  }

  function bots() {
    return proximo() + '<p class="sub">Vença os adversários em ordem para subir do Bronze à Lenda. Perder não tira posições.</p>' + escada();
  }

  function amigo() {
    const r = BL.estado.arena.amigos;
    return '<p class="sub">Uma pessoa cria a sala e envia o código à outra. As duas precisam estar com o site aberto ao mesmo tempo.</p>' +
      '<div class="cartao"><h2>Criar uma sala</h2><p class="sub">Você recebe um código de cinco caracteres.</p><button type="button" class="botao largo vermelho" data-arena="criar"' + (conectando ? ' disabled' : '') + '>Criar sala</button></div>' +
      '<div class="cartao"><h2>Entrar na sala de um amigo</h2><form class="arena-entrar" data-arena-form><input type="text" name="codigo" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Código" aria-label="Código da sala">' +
      '<button type="submit" class="botao azul"' + (conectando ? ' disabled' : '') + '>Entrar</button></form></div>' +
      '<div class="cartao centro"><p><strong>Contra amigos:</strong> ' + Number(r.v) + (r.v === 1 ? ' vitória' : ' vitórias') + ' e ' + Number(r.d) + (r.d === 1 ? ' derrota' : ' derrotas') + '.</p></div>';
  }

  function tela() {
    F.criar(BL.estado, Date.now());
    const aba = (id, nome) => '<button type="button" role="tab" data-arena="modo" data-id="' + id + '" aria-selected="' + (id === modo) + '">' + nome + '</button>';
    return '<h1>Batalhar</h1><div class="abas-livre arena-abas" role="tablist">' + aba('bots', '🏆 Arena') + aba('atacar', '⚔️ Atacar fazendas') + aba('amigo', '🤝 Contra um amigo') + '</div>' +
      (modo === 'amigo' ? amigo() : modo === 'atacar' ? BL.batalha.atacar() : bots());
  }

  async function conectar(codigo, anfitriao) {
    if (conectando) return;
    conectando = true;
    BL.desenhar();
    BL.aviso('Conectando...');
    try {
      const sala = await BL.rede.entrar(codigo);
      BL.duelo.amigo(sala, anfitriao);
    } catch (erro) {
      BL.aviso(erro.message);
    } finally {
      conectando = false;
      BL.desenhar();
    }
  }

  document.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-arena]');
    if (!el || el.disabled) return;
    const acao = el.dataset.arena, id = el.dataset.id;
    if (acao === 'modo') { modo = id; BL.som('toque'); BL.desenhar(); }
    else if (acao === 'bot') BL.duelo.enfrentarBot(Number(id));
    else if (acao === 'auto') { BL.duelo.ligarAutomatico(!BL.duelo.automaticoLigado()); BL.som('toque'); BL.desenhar(); }
    else if (acao === 'criar') conectar(A.novoCodigo(), true);
  });
  /* O "toggle" não sobe na árvore: é ouvido na descida. */
  document.addEventListener('toggle', (ev) => { if (ev.target.matches && ev.target.matches('.arena-outras')) outrasAbertas = ev.target.open; }, true);
  document.addEventListener('submit', (ev) => {
    if (!ev.target.matches('[data-arena-form]')) return;
    ev.preventDefault();
    const codigo = A.lerCodigo(ev.target.elements.codigo.value);
    if (!codigo) { BL.aviso('Digite os cinco caracteres do código.'); return; }
    conectar(codigo, false);
  });

  BL.arena = { tela };
})();
