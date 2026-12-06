/* Glossário: todos os animais do jogo, com as evoluções, os atributos e como consegui-los. */
(function () {
  'use strict';

  const BL = window.BL;
  const F = window.Fazenda;
  const B = window.Batalha;
  const D = window.Duelo;
  const S = BL.sprites;
  const G = D.GOLPES_ESPECIAIS;

  const num = (n) => BL.vila.formatar(Math.floor(n));

  const SOBRE = {
    galo: 'Veloz nos golpes e equilibrado. Começa na coleção de todos os jogadores.',
    cabra: 'Resistente e firme. Nas batalhas entre fazendas, é especialista em derrubar cercas.',
    falcao: 'O mais rápido, e voa. Em compensação, tem pouca vida.',
    harpia: 'Guerreira alada de elemento neutro, sem vantagem nem fraqueza. Voa e domina o vento.',
    boitata: 'A serpente de fogo do folclore brasileiro. Flutua e ataca com chamas.',
    onca: 'Caçadora das sombras: desaparece de vista e recupera vida com os golpes.',
    jacare: 'Grande e resistente, domina a água. É lento, porém aguenta muito.',
    mico: 'Pequeno, veloz e elétrico. Tem pouca vida e confunde o rival com clones.',
    guara: 'Combate de perto e de longe, sem vantagem nem fraqueza de elemento.',
    kraken: 'Colosso dos abismos, de elemento água. Lento e resistente, fisga o rival com as âncoras.',
    lobo: 'Lobo de pelagem elétrica, veloz e cheio de energia. Domina os raios.',
    tigre: 'Guerreiro samurai de elemento neutro, preciso e veloz com a lâmina.',
    chacal: 'Guardião das almas, de elemento sombra. Domina a mente do rival.',
    golem: 'Gigante de pedra e cristal, de elemento terra. Lento, porém muito resistente.',
    komodo: 'Dragão de lava, de elemento fogo. Pesado e de couraça grossa.',
    touro: 'O mais forte e resistente, porém o mais lento.',
    cao: 'Ágil. É o guardião da fazenda e a mordida dele protege contra os ataques.',
    galinha: 'Come trigo e põe ovos. É o primeiro animal de produção da fazenda.',
    vaca: 'Come milho e dá leite.',
    ovelha: 'Come cenouras e fornece lã.',
    abelha: 'A colmeia usa girassóis e produz mel, o produto de animal mais valioso.'
  };
  /* Papel nas batalhas entre fazendas. */
  const PAPEIS = { galo: 'ataca fazendas rivais', cabra: 'derruba cercas', falcao: 'voa sobre as cercas', touro: 'investe contra as defesas', cao: 'defende a sua fazenda', harpia: 'ainda não participa', boitata: 'ainda não participa', onca: 'ainda não participa', jacare: 'ainda não participa', mico: 'ainda não participa', guara: 'ainda não participa', kraken: 'ainda não participa', lobo: 'ainda não participa', tigre: 'ainda não participa', chacal: 'ainda não participa', golem: 'ainda não participa', komodo: 'ainda não participa' };
  /* Botão que demonstra o golpe com um Feramon da coleção: de preferência, um que já o conhece. */
  function botaoDeVer(golpe, preferido) {
    const meus = Object.keys(D.NATURAIS).filter((id) => F.temBicho(BL.estado, id));
    const quem = meus.includes(preferido) ? preferido : meus.find((id) => D.NATURAIS[id].includes(golpe)) || meus[0];
    return quem ? ' <button type="button" class="botao pequeno contorno gl-ver" data-glossario="ver" data-golpe="' + golpe + '" data-id="' + quem + '">▶ Ver</button>' : '';
  }
  const habilidades = (lista, dono) => lista.map((g) => '<li><span aria-hidden="true">' + G[g].icone + '</span> <b>' + G[g].nome + '</b> ' + BL.elemento(G[g].el) + ': ' + G[g].resumo + botaoDeVer(g, dono) + '</li>').join('');

  function deBatalha([id, p]) {
    const tem = F.temBicho(BL.estado, id), n = tem ? F.nivelDoItem(BL.estado.fazenda.bichos[id]) : 0;
    const um = D.atributos(id, 1), max = D.atributos(id, F.MAX_NIVEL), t = D.TRANSFORMACOES[id], final = G[t.especial];
    const evolucoes = [1, 5, 10, 15].map((nivel) => '<figure class="' + (n >= nivel ? 'alcancada' : '') + '">' + S.personagem(id, nivel) + '<figcaption>Nível ' + nivel + (n >= nivel ? ' ✓' : '') + '</figcaption></figure>').join('');
    return '<article class="cartao gl-animal"><header><h3>' + p.nome + '</h3><span class="gl-selo' + (tem ? ' meu' : '') + '">' + (tem ? 'Na coleção · nível ' + n : 'Ainda não capturado') + '</span></header>' +
      '<p>' + BL.elementosDe(id) + ' ' + SOBRE[id] + '</p><div class="gl-evolucoes">' + evolucoes + '</div>' +
      '<ul class="gl-dados"><li>❤️ Vida: <b>' + um.vida + '</b> no nível 1 e <b>' + max.vida + '</b> no nível ' + F.MAX_NIVEL + '</li>' +
      '<li>⚔️ Golpe comum: <b>' + Math.round(um.golpe) + '</b> no nível 1 e <b>' + Math.round(max.golpe) + '</b> no nível ' + F.MAX_NIVEL + '</li>' +
      '<li>🧬 Passiva: <b>' + D.PASSIVA_DE[id].nome + '</b>. ' + D.PASSIVAS[D.PASSIVA_DE[id].tipo].resumo + '</li>' +
      '<li>🏰 Nas batalhas entre fazendas: ' + PAPEIS[id] + '</li>' +
      '<li>🧺 Como conseguir: captura' + (tem ? '; capturar um repetido sobe um nível' : '') + (n >= F.MAX_NIVEL ? '' : ' (tentativa por ' + num(B.custoDaCaptura(BL.estado, id)) + ' 🍃)') + '</li></ul>' +
      '<details><summary>Habilidades, passiva e transformação</summary><ul class="gl-golpes">' + habilidades(D.NATURAIS[id], id) + '</ul>' +
      '<p><b>✨ ' + t.nome + '</b>' + (tem ? botaoDeVer('transformacao', id) : '') + ' libera ' + final.icone + ' <b>' + final.nome + '</b>: ' + final.resumo + (tem ? botaoDeVer(t.especial, id) : '') + '</p></details></article>';
  }

  function deProducao([id, a]) {
    const produto = F.PRODUTOS[a.produto], comida = F.PRODUTOS[a.come];
    const quantos = Object.values(BL.estado.fazenda.lotes || {}).filter((i) => i.t === 'animal' && i.a === id).length;
    return '<article class="cartao gl-animal producao"><header><h3>' + a.nome + '</h3><span class="gl-selo' + (quantos ? ' meu' : '') + '">' +
      (quantos ? 'Na fazenda: ' + quantos : F.nivel(BL.estado) >= a.nivel ? 'Disponível para comprar' : 'Liberado no nível ' + a.nivel) + '</span></header>' +
      '<div class="gl-topo">' + S.retrato(id) + '<p>' + SOBRE[id] + '</p></div>' +
      '<ul class="gl-dados"><li>🌱 Nível da fazenda: <b>' + a.nivel + '</b></li><li>🍃 Preço: <b>' + num(a.custo) + '</b> folhas</li>' +
      '<li>' + comida.icone + ' Alimento: <b>' + a.quantidade + ' × ' + comida.nome.toLowerCase() + '</b></li>' +
      '<li>' + produto.icone + ' Produz: <b>' + produto.nome.toLowerCase() + '</b> em ' + BL.bichos.tempo(a.tempo) + ' (venda: ' + num(produto.venda) + ' 🍃)</li></ul></article>';
  }

  /* Todas as habilidades que podem ser escolhidas, com o custo, o tempo de treino e quem já as conhece. */
  function habilidade(g) {
    const m = G[g], donos = Object.keys(D.NATURAIS).filter((id) => D.NATURAIS[id].includes(g)).map((id) => F.PERSONAGENS[id].nome);
    return '<li><span aria-hidden="true">' + m.icone + '</span> <b>' + m.nome + '</b> ' + BL.elemento(m.el) + ' (⚡ ' + m.custo + '): ' + m.resumo +
      ' <small>' + (donos.length ? 'Própria de: ' + donos.join(', ') + '. Os demais aprendem' : 'Aprendida') + ' em ' + BL.bichos.tempo(m.aula * 60000) + ' de treino.</small>' + botaoDeVer(g) + '</li>';
  }
  const todasAsHabilidades = () => '<h2>Habilidades</h2><p class="sub">São ' + D.APRENDIVEIS.length + ' habilidades. Em cada duelo, o animal leva o Ataque rápido e mais uma das que conhece; no nível máximo, leva mais uma. No combate livre, é possível experimentar todas.</p>' +
    '<div class="cartao gl-animal"><details><summary>Ver todas as habilidades</summary><ul class="gl-golpes">' +
    D.APRENDIVEIS.slice().sort((a, b) => G[a].nome.localeCompare(G[b].nome, 'pt-BR')).map(habilidade).join('') + '</ul></details></div>';

  function elementos() {
    const todos = Object.keys(D.ELEMENTOS).filter((el) => D.ELEMENTOS[el].vence);
    return '<h2>Elementos</h2><p class="sub">O golpe com vantagem causa 25% a mais de dano; em desvantagem, 20% a menos. Os golpes neutros não mudam. O golpe comum leva o elemento do animal.</p>' +
      '<div class="cartao gl-animal"><ul class="gl-golpes">' + todos.map((el) => {
        const donos = Object.keys(D.LUTADORES).filter((id) => D.elementosDe(id).includes(el)).map((id) => F.PERSONAGENS[id].nome);
        return '<li>' + BL.elemento(el) + ' ' + BL.afinidade(el) + '.' + (donos.length ? ' <small>' + donos.join(', ') + '</small>' : '') + '</li>';
      }).join('') + '</ul></div>';
  }

  const capi = () => '<article class="cartao gl-animal producao"><header><h3>Capi, a capivara</h3><span class="gl-selo">Mascote</span></header><div class="gl-topo">' + BL.mascote('acenando', 96) +
    '<p>Cuida da fazenda e acompanha a sua jornada. Não pode ser capturada: quem leva o nome “Capi, a Lenda Suprema” é a última adversária da Arena.</p></div></article>';

  function painel() {
    const total = Object.keys(F.PERSONAGENS).length;
    const meus = Object.keys(F.PERSONAGENS).filter((id) => F.temBicho(BL.estado, id)).length;
    return '<p class="sub">Todos os animais do jogo. Você tem ' + meus + ' de ' + total + ' animais de batalha. A aparência deles muda nos níveis 5, 10 e 15.</p>' +
      '<h2>Animais de batalha</h2><div class="gl-lista">' + Object.entries(F.PERSONAGENS).map(deBatalha).join('') + '</div>' +
      elementos() + todasAsHabilidades() +
      '<h2>Animais de produção</h2><div class="gl-lista">' + Object.entries(F.ANIMAIS).map(deProducao).join('') + '</div>' +
      '<h2>Mascote</h2><div class="gl-lista">' + capi() + '</div>';
  }

  document.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-glossario="ver"]');
    if (el) BL.duelo.demonstrar(el.dataset.id, el.dataset.golpe, '', () => {});
  });

  BL.glossario = { painel };
})();
