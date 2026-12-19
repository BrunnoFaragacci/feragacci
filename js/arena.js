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

  /* Convite por link: ?sala=CÓDIGO na abertura do site. O código continua valendo como reserva. */
  let convite = A.lerCodigo(new URLSearchParams(location.search).get('sala'));
  const linkDaSala = (codigo) => location.origin + location.pathname + '?sala=' + codigo;
  const textoDoConvite = (codigo) => 'Te desafiei no Feragacci! Toca no link pra entrar na minha sala e duelar: ' + linkDaSala(codigo);

  /* Botões de convite mostrados na sala de quem criou (ver js/duelo.js). */
  function botoesConvite(codigo) {
    return '<p class="du-link">' + linkDaSala(codigo).replace(/^https?:\/\//, '') + '</p>' +
      '<div class="du-convite">' +
      '<button type="button" class="botao verde" data-convite="whatsapp" data-codigo="' + codigo + '">Enviar no WhatsApp</button>' +
      '<button type="button" class="botao contorno" data-convite="copiar" data-codigo="' + codigo + '">Copiar link</button>' +
      '</div>';
  }

  async function convidar(acao, codigo) {
    const texto = textoDoConvite(codigo);
    if (acao === 'whatsapp') {
      window.open('https://wa.me/?text=' + encodeURIComponent(texto), '_blank', 'noopener');
    } else if (navigator.share) {
      try { await navigator.share({ title: 'Feragacci', text: texto, url: linkDaSala(codigo) }); } catch (e) { /* cancelado */ }
    } else {
      try {
        await navigator.clipboard.writeText(linkDaSala(codigo));
        BL.aviso('Link copiado. Envie ao seu amigo.');
      } catch (e) {
        BL.aviso('Copie o link da sala: ' + linkDaSala(codigo));
      }
    }
  }

  /* Depois da entrada no site, quem chegou por um link de convite entra direto na sala. */
  function entrarPorConvite() {
    if (!convite) return;
    const codigo = convite;
    convite = '';
    history.replaceState(null, '', location.pathname + location.hash);
    modo = 'amigo';
    if (!location.hash.startsWith('#/batalhar')) location.hash = '#/batalhar';
    conectar(codigo, false);
  }

  const premioDe = (n, primeira) => {
    const p = A.premio(n, primeira);
    return p.folhas + ' 🍃' + (p.moedas ? ' e ' + p.moedas + ' 🪙' : '');
  };
  const lutar = (n, rotulo, classe) => '<button type="button" class="botao ' + classe + '" data-arena="bot" data-id="' + n + '">' + rotulo + '</button>';

  /* Cena da Arena: a plataforma com o escudo da divisão, uma coluna de troféus (um por divisão) e os baús do campeão de cada uma. */
  function cena(n) {
    const total = A.BOTS.length, b = A.BOTS[n], atual = b ? b.divisao : A.DIVISOES.length - 1, dados = A.DIVISOES[atual];
    const dentro = b ? n - atual * A.POR_DIVISAO : A.POR_DIVISAO, feita = (i) => n >= (i + 1) * A.POR_DIVISAO;
    /* Lenda no alto e Bronze embaixo; os baús ficam na mesma linha do troféu da sua divisão. */
    const ordem = A.DIVISOES.map((d, i) => i).reverse();
    const trofeus = ordem.map((i) => '<li class="' + (feita(i) ? 'feito' : i === atual ? 'atual' : 'futuro') + '" title="' + A.DIVISOES[i].nome + (feita(i) ? ' (concluída)' : '') + '">' + BL.icone('trofeu') + '</li>').join('');
    const baus = ordem.map((i) => '<li class="' + (feita(i) ? 'feito' : 'futuro') + '" title="Campeão de ' + A.DIVISOES[i].nome + ': item melhor">' + BL.icone(feita(i) ? 'bau-aberto' : 'bau') + '</li>').join('');
    return '<div class="arena-cena" role="group" aria-label="Divisão ' + dados.nome + ': ' + n + ' de ' + total + ' adversários vencidos"><span class="cena-divisao">Divisão ' + dados.nome + '</span>' +
      '<div class="cena-escudo" title="Divisão ' + dados.nome + '"><span aria-hidden="true">' + dados.icone + '</span><b>' + Math.min(dentro, A.POR_DIVISAO) + '/' + A.POR_DIVISAO + '</b></div>' +
      '<ol class="cena-trofeus">' + trofeus + '</ol><ul class="cena-baus">' + baus + '</ul>' +
      '<div class="cena-barra">' + BL.icone('trofeu') + '<b>' + n + '/' + total + '</b></div></div>';
  }

  /* Os Feramons que podem duelar, do nível mais alto ao mais baixo. */
  const lutadores = () => Object.keys(D.LUTADORES).filter((id) => F.temBicho(BL.estado, id))
    .sort((a, b) => F.nivelDoItem(BL.estado.fazenda.bichos[b]) - F.nivelDoItem(BL.estado.fazenda.bichos[a]) || (a < b ? -1 : 1));

  /* Faixa de madeira com as habilidades do Feramon escolhido; as setas trocam de Feramon. */
  function habilidades() {
    const id = BL.duelo.escolhido();
    if (!id) return '';
    const seta = (delta, simbolo, rotulo) => '<button type="button" class="baralho-seta" data-arena="feramon" data-id="' + delta + '" aria-label="' + rotulo + '"' + (lutadores().length < 2 ? ' disabled' : '') + '>' + simbolo + '</button>';
    const cartas = BL.duelo.habilidadesDe(id).slice(0, 3).map((h) => '<div class="habilidade" title="' + h.nome + ' · custo de energia ' + h.custo + '"><b>' + h.nome + '</b><span class="hab-icone" aria-hidden="true">' + h.icone + '</span>' +
      '<span class="hab-energia"><i style="width:' + Math.min(100, h.custo) + '%"></i><em>' + h.custo + '</em></span></div>').join('');
    return '<section class="habilidades-faixa"><div class="baralho-faixa">' + seta(-1, '‹', 'Feramon anterior') + '<div class="habilidades-cartas">' + cartas + '</div>' + seta(1, '›', 'Próximo Feramon') + '</div>' +
      '<p class="baralho-dica">Habilidades de <b>' + F.PERSONAGENS[id].nome + '</b> · <a href="#/animais/' + id + '">trocar</a></p></section>';
  }

  function proximo() {
    const n = A.vencidos(BL.estado), b = A.BOTS[n], auto = BL.duelo.automaticoLigado();
    const ladoAuto = '<button type="button" class="arena-lado" data-arena="auto" aria-pressed="' + auto + '"><span aria-hidden="true">🤖</span><b>Batalha<br>Automática</b><small class="liga">' + (auto ? 'Liga' : 'Desliga') + '</small></button>';
    const ladoAmigo = '<button type="button" class="arena-lado" data-arena="modo" data-id="amigo"><span aria-hidden="true">🤝</span><b>Amigo</b></button>';
    if (!b) return '<section class="arena-palco">' + cena(n) + '<div class="cartao centro">' + BL.mascote('comemorando', 110) + '<h2>Você venceu toda a Arena!</h2><p>Escolha qualquer adversário para uma revanche.</p></div><div class="arena-comando">' + ladoAuto + ladoAmigo + '</div>' + habilidades() + '</section>';
    return '<section class="arena-palco">' + cena(n) +
      '<div class="arena-proximo" style="--el:' + D.ELEMENTOS[D.elementosDe(b.id)[0] || 'neutro'].cor + '"><b class="rival-nome">' + b.nome + '</b>' +
      (n === 0 && A.cansaco(BL.estado) ? '<p class="sub arena-cansaco">Bento está cansado: −' + A.cansaco(BL.estado) + '% de vida</p>' : '') +
      '<div class="rival-carta"><span class="carta-nivel">Nível ' + b.nivel + '</span><span class="carta-retrato">' + S.personagem(b.id, b.nivel, 'surge') + '</span><b class="carta-nome">' + F.PERSONAGENS[b.id].nome + '</b></div></div>' +
      '<div class="arena-comando">' + ladoAuto + '<button type="button" class="duelar" data-arena="bot" data-id="' + n + '"><span aria-hidden="true">' + BL.icone('nav-batalhar') + '</span>Duelar</button>' + ladoAmigo + '</div>' + habilidades() + '</section>';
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
    return '<p class="sub">Uma pessoa cria a sala e envia o link de convite à outra. As duas precisam estar com o site aberto ao mesmo tempo.</p>' +
      '<div class="cartao"><h2>Criar uma sala</h2><p class="sub">Você recebe um link para enviar ao amigo (e um código de cinco caracteres, se preferir).</p><button type="button" class="botao largo vermelho" data-arena="criar"' + (conectando ? ' disabled' : '') + '>Criar sala</button></div>' +
      '<div class="cartao"><h2>Entrar na sala de um amigo</h2><form class="arena-entrar" data-arena-form><input type="text" name="codigo" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Código" aria-label="Código da sala">' +
      '<button type="submit" class="botao azul"' + (conectando ? ' disabled' : '') + '>Entrar</button></form></div>' +
      '<div class="cartao centro"><p><strong>Contra amigos:</strong> ' + Number(r.v) + (r.v === 1 ? ' vitória' : ' vitórias') + ' e ' + Number(r.d) + (r.d === 1 ? ' derrota' : ' derrotas') + '.</p></div>';
  }

  function tela() {
    F.criar(BL.estado, Date.now());
    const aba = (id, nome) => '<button type="button" role="tab" data-arena="modo" data-id="' + id + '" aria-selected="' + (id === modo) + '">' + nome + '</button>';
    return '<div class="batalhar-fundo modo-' + modo + '"><h1 class="sr-only">Batalhar</h1><div class="abas-livre arena-abas" role="tablist">' + aba('bots', 'Arena') + aba('atacar', 'Atacar Fazendas') + aba('amigo', 'Contra um Amigo') + '</div>' +
      (modo === 'amigo' ? amigo() : modo === 'atacar' ? BL.batalha.atacar() : bots()) + '</div>';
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
    const conv = ev.target.closest('[data-convite]');
    if (conv && !conv.disabled) { convidar(conv.dataset.convite, conv.dataset.codigo); return; }
    const el = ev.target.closest('[data-arena]');
    if (!el || el.disabled) return;
    const acao = el.dataset.arena, id = el.dataset.id;
    if (acao === 'modo') { modo = id; BL.som('toque'); BL.desenhar(); }
    else if (acao === 'bot') BL.duelo.enfrentarBot(Number(id));
    else if (acao === 'auto') { BL.duelo.ligarAutomatico(!BL.duelo.automaticoLigado()); BL.som('toque'); BL.desenhar(); }
    else if (acao === 'feramon') {
      const ids = lutadores(), i = ids.indexOf(BL.duelo.escolhido());
      if (ids.length > 1) { BL.duelo.definirPreferido(ids[(i + Number(id) + ids.length) % ids.length]); BL.som('toque'); BL.desenhar(); }
    } else if (acao === 'criar') conectar(A.novoCodigo(), true);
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

  BL.arena = { tela, botoesConvite, entrarPorConvite, convitePendente: () => convite };
})();
