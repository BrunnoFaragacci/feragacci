/* Animais de batalha: coleção, captura, a ficha única de cada um e os quadros de evolução da fazenda.
   As regras ficam em fazenda-regras.js e batalha-regras.js. */
(function () {
  'use strict';

  const BL = window.BL;
  const F = window.Fazenda;
  const B = window.Batalha;
  const S = BL.sprites;

  const num = (n) => BL.vila.formatar(Math.floor(n));
  const folhas = () => BL.estado.vila.folhas;
  /* Número com no máximo uma casa decimal. */
  const dec = (n) => (Math.round(n * 10) / 10).toLocaleString('pt-BR');

  function tempo(ms) {
    const s = Math.max(1, Math.ceil(ms / 1000));
    if (s < 60) return s + ' s';
    const min = Math.ceil(s / 60);
    if (min < 60) return min + ' min';
    return Math.floor(min / 60) + ' h' + (min % 60 ? ' ' + (min % 60) + ' min' : '');
  }

  /* Há Feramons que lutam somente nos duelos: não atacam nem defendem fazendas. */
  const soDuelos = (id) => id !== 'chacal' && !B.TROPAS[id];

  /* O que melhora com o próximo nível: [rótulo, valor no nível n]. */
  function atributos(tipo, id) {
    if (tipo === 'cultura') {
      return [['Tempo de colheita', (n) => tempo(F.tempoDaCultura(BL.estado, id, n))], ['Valor de venda', (n) => num(F.vendaDe(BL.estado, id, n)) + ' 🍃']];
    }
    if (tipo === 'bicho') {
      if (soDuelos(id)) return [['Vida', (n) => num(window.Duelo.atributos(id, n).vida)], ['Força', (n) => dec(window.Duelo.atributos(id, n).golpe)]];
      const t = id === 'chacal' ? F.DEFESAS.chacal : B.TROPAS[id];
      return [['Vida', (n) => num(t.vida * F.fator(n))], ['Força', (n) => dec(t.dano * F.fator(n))]];
    }
    const item = BL.estado.fazenda.lotes[id];
    if (item.t === 'animal') return [['Tempo de produção', (n) => tempo(F.tempoDoAnimal(item, n))], ['Vida na batalha', (n) => num(260 * F.fator(n))]];
    if (item.t === 'enfeite') return [['Vida na batalha', (n) => num((item.e === 'casa' ? 600 : 220) * F.fator(n))]];
    const d = F.DEFESAS[item.e];
    return [['Vida', (n) => num(d.vida * F.fator(n))]].concat(d.dano ? [['Força', (n) => dec(d.dano * F.fator(n))]] : []);
  }

  /* Botão de evoluir ou situação da obra. */
  function acao(tipo, id) {
    const s = F.evolucao(BL.estado, tipo, id);
    if (s.obra) return '<p class="em-obra">🔨 Em obra: <b data-obra="' + s.obra + '">' + tempo(s.obra - Date.now()) + '</b><small>Cada vitória inédita na Arena adianta 30 minutos.</small></p>';
    if (s.maximo) return '<p class="em-obra">🏆 Nível máximo</p>';
    return '<button type="button" class="botao pequeno" data-faz="evoluir" data-id="' + tipo + ':' + id + '"' + (folhas() < s.custo ? ' disabled' : '') + '>Evoluir para o nível ' + (s.nivel + 1) +
      '<br>' + num(s.custo) + ' 🍃 · ' + tempo(s.tempo) + '</button>' +
      (folhas() < s.custo ? '<p class="falta-folhas">Faltam ' + num(s.custo - Math.floor(folhas())) + ' 🍃. Colha e venda produtos para juntar.</p>' : '');
  }

  function comparacao(tipo, id) {
    const s = F.evolucao(BL.estado, tipo, id);
    return '<ul class="atributos">' + atributos(tipo, id).map(([rotulo, valor]) =>
      '<li>' + rotulo + ': <b>' + valor(s.nivel) + '</b>' + (s.maximo ? '' : ' <span>→ ' + valor(s.nivel + 1) + '</span>') + '</li>').join('') + '</ul>';
  }

  const imagem = (tipo, id) => {
    if (tipo === 'cultura') return S.icone('item-' + id);
    if (tipo === 'bicho') return S.meu(id, F.nivelDoItem(BL.estado.fazenda.bichos[id]));
    const item = BL.estado.fazenda.lotes[id];
    return S.retrato(item.t === 'animal' ? item.a : item.e);
  };

  function ficha(tipo, id) {
    const s = F.evolucao(BL.estado, tipo, id);
    if (!s) return '';
    return '<div class="cartao ficha-nivel"><span class="ficha-imagem">' + imagem(tipo, id) + '</span><div><strong>' + s.nome + ' · nível ' + s.nivel + ' de ' + F.MAX_NIVEL + '</strong>' +
      (tipo === 'bicho' ? S.aparencias(id, s.nivel, 'data-faz') : '') + comparacao(tipo, id) + acao(tipo, id) + '</div></div>';
  }

  /* ---------- Captura ---------- */
  const nomeDe = (id) => F.PERSONAGENS[id].nome;

  function captura() {
    const selvagem = B.selvagemDe(BL.estado);
    let corpo;
    if (selvagem) {
      const p = F.PERSONAGENS[selvagem], tem = F.temBicho(BL.estado, selvagem), custo = B.custoDaCaptura(BL.estado, selvagem);
      const maximo = tem && F.nivelDoItem(BL.estado.fazenda.bichos[selvagem]) >= F.MAX_NIVEL;
      corpo = '<div class="selvagem">' + S.personagem(selvagem, 1, 'surge') + '<p><b>' + (p.fem ? 'Uma ' : 'Um ') + p.nome.toLowerCase() + ' selvagem apareceu!</b><small>' +
        (maximo ? 'O seu já está no nível máximo.' : tem ? 'Você já tem esse animal: ' + (p.fem ? 'capturá-la' : 'capturá-lo') + ' sobe um nível.' : (p.fem ? 'Ela' : 'Ele') + ' ainda não está na sua coleção.') + '</small></p></div>' +
        (maximo ? '<button type="button" class="botao largo" data-faz="procurar">Procurar outro animal</button>'
          : '<button type="button" class="botao largo vermelho" data-faz="enfrentar"' + (folhas() < custo ? ' disabled' : '') + '>Tentar capturar · ' + num(custo) + ' 🍃</button>' +
            (folhas() < custo ? '<p class="falta-folhas">Faltam ' + num(custo - Math.floor(folhas())) + ' 🍃. O animal espera por você.</p>'
              : '<p class="sub">As folhas são cobradas ao começar o confronto, com vitória ou derrota.</p>'));
    } else corpo = '<div class="selvagem"><span class="moita" aria-hidden="true">🌿</span></div><button type="button" class="botao largo" data-faz="procurar">Procurar um animal</button>';
    return '<div class="cartao captura">' + corpo + '</div>';
  }

  const papelDe = (id) => (id === 'chacal' ? 'Defende a fazenda' : soDuelos(id) ? 'Duela' : 'Ataca');

  /* Coleção em cartas: moldura na cor do elemento, nível no canto, nome na base, barra de nível e o botão
     Evoluir sempre abaixo. A ficha completa abre ao tocar na carta. */
  function carta(id, p) {
    const el = window.Duelo.ELEMENTOS[window.Duelo.elementosDe(id)[0] || 'neutro'];
    const estilo = ' style="--el:' + el.cor + '"';
    if (!F.temBicho(BL.estado, id)) {
      return '<div class="carta ausente"' + estilo + '><span class="carta-corpo"><span class="carta-elemento" aria-hidden="true">' + el.icone + '</span><span class="carta-nivel">Lvl ?</span><span class="carta-retrato">' + S.personagem(id, 1) + '</span><b class="carta-nome">' + p.nome + '</b></span>' +
        '<span class="carta-trava" aria-hidden="true">🔒</span><span class="barra carta-barra"><em>0/…</em></span><span class="botao pequeno carta-evoluir" aria-hidden="true">Evoluir</span></div>';
    }
    const b = BL.estado.fazenda.bichos[id], n = F.nivelDoItem(b), s = F.evolucao(BL.estado, 'bicho', id);
    const T = window.Treino, cheia = n >= F.MAX_NIVEL, xp = T.xpDe(b), exigido = T.xpNecessario(n);
    const pronta = !s.obra && !s.maximo && folhas() >= s.custo;
    const rotulo = s.obra ? 'Em obra' : s.maximo ? 'Máximo' : 'Evoluir<small>' + num(s.custo) + ' 🍃</small>';
    return '<div class="carta' + (pronta ? ' pronta' : '') + '"' + estilo + '><a class="carta-corpo" href="#/animais/' + id + '" aria-label="' + p.nome + ', nível ' + n + '">' +
      '<span class="carta-elemento" aria-hidden="true">' + el.icone + '</span><span class="carta-nivel" title="Nível">Lvl ' + n + '</span><span class="carta-retrato">' + imagem('bicho', id) + '</span>' +
      '<b class="carta-nome">' + p.nome + '</b></a>' +
      '<span class="barra carta-barra" title="Experiência de treino"><span class="barra-cheia" style="width:' + (cheia ? 100 : Math.min(100, 100 * xp / exigido)) + '%"></span><em>' + (cheia ? 'MÁX' : num(xp) + '/' + num(exigido)) + '</em></span>' +
      '<button type="button" class="botao pequeno carta-evoluir" data-faz="evoluir" data-id="bicho:' + id + '"' + (pronta ? '' : ' disabled') + '>' + rotulo + '</button></div>';
  }

  function colecao() {
    return '<div class="colecao-cartas">' + Object.entries(F.PERSONAGENS).map(([id, p]) => carta(id, p)).join('') + '</div>';
  }

  const total = () => Object.keys(F.PERSONAGENS).filter((id) => F.temBicho(BL.estado, id)).length;

  /* ---------- Baralho de batalha: o Feramon que vai duelar ---------- */
  const JANELA = 4;
  let baralhoInicio = 0;
  const lutadores = () => Object.keys(F.PERSONAGENS).filter((id) => window.Duelo.LUTADORES[id] && F.temBicho(BL.estado, id))
    .sort((a, b) => F.nivelDoItem(BL.estado.fazenda.bichos[b]) - F.nivelDoItem(BL.estado.fazenda.bichos[a]) || (a < b ? -1 : 1));

  function baralho() {
    const ids = lutadores();
    if (!ids.length) return '';
    const escolhido = BL.duelo.escolhido(), maximo = Math.max(0, ids.length - JANELA);
    baralhoInicio = Math.max(0, Math.min(baralhoInicio, maximo));
    const mostradas = ids.slice(baralhoInicio, baralhoInicio + JANELA);
    const seta = (delta, simbolo, rotulo, desligada) => '<button type="button" class="baralho-seta" data-bichos="baralho" data-id="' + delta + '" aria-label="' + rotulo + '"' + (desligada ? ' disabled' : '') + '>' + simbolo + '</button>';
    const cartas = mostradas.map((id) => {
      const el = window.Duelo.ELEMENTOS[window.Duelo.elementosDe(id)[0] || 'neutro'], n = F.nivelDoItem(BL.estado.fazenda.bichos[id]), p = F.PERSONAGENS[id];
      return '<button type="button" class="baralho-carta" style="--el:' + el.cor + '" data-bichos="escolher" data-id="' + id + '" aria-pressed="' + (id === escolhido) + '" title="Escolher ' + p.nome + ' para duelar">' +
        '<span class="carta-elemento" aria-hidden="true">' + el.icone + '</span><span class="carta-nivel">Lvl ' + n + '</span><span class="carta-retrato">' + imagem('bicho', id) + '</span><b class="carta-nome">' + p.nome + '</b></button>';
    }).join('');
    return '<section class="baralho"><h2 class="fita">Baralho de batalha</h2><div class="baralho-faixa">' + seta(-1, '‹', 'Cartas anteriores', baralhoInicio === 0) +
      '<div class="baralho-cartas">' + cartas + '</div>' + seta(1, '›', 'Próximas cartas', baralhoInicio >= maximo) + '</div>' +
      '<p class="baralho-dica">Vai duelar: <b>' + nomeDe(escolhido) + '</b>. Toque em uma carta para trocar.</p></section>';
  }

  document.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-bichos]');
    if (!el || el.disabled) return;
    if (el.dataset.bichos === 'escolher') BL.duelo.definirPreferido(el.dataset.id);
    else baralhoInicio += Number(el.dataset.id) || 0;
    BL.som('toque');
    BL.desenhar();
  });

  const painel = () => '<section class="quadro-animais"><h2 class="sr-only">Sua coleção</h2>' + colecao() +
    '<p class="sub">' + total() + ' de ' + Object.keys(F.PERSONAGENS).length + ' animais · toque em uma carta para ver golpes e itens</p></section>' +
    baralho() + '<h3>Capturar e treinar</h3><p class="sub">Cada tentativa custa folhas. Vença o animal selvagem em um duelo de um contra um para capturá-lo; capturar um repetido faz o seu subir um nível.</p>' +
    captura() + BL.treino.campo();

  /* ---------- Ficha única ---------- */
  const PARTES = { nivel: 'Nível e aparência', golpes: 'Golpes', itens: 'Itens' };

  function perfil(id, parte) {
    const D = window.Duelo, T = window.Treino, b = BL.estado.fazenda.bichos[id];
    const n = F.nivelDoItem(b), a = D.atributos(id, n), itens = window.Itens.bonusDe(BL.estado, id), maximo = n >= F.MAX_NIVEL;
    const de = T.xpDe(b), ate = T.xpNecessario(n), faixa = F.aparencia(n);
    const topo = '<div class="cartao ficha-nivel"><span class="ficha-imagem">' + imagem('bicho', id) + '</span><div><strong>Nível ' + n + ' de ' + F.MAX_NIVEL + ' · ' + papelDe(id) + '</strong>' +
      '<span class="barra amarela"><span class="barra-cheia" style="width:' + (maximo ? 100 : Math.min(100, 100 * de / ate)) + '%"></span><em>' + (maximo ? 'Nível máximo' : num(de) + ' / ' + num(ate) + ' XP') + '</em></span>' +
      '<small>❤️ ' + Math.round(a.vida * (1 + itens.vida)) + ' de vida · ⚔️ ' + Math.round(a.golpe * (1 + itens.golpe)) + ' de força nos duelos</small>' +
      '<small>Elemento: ' + BL.elementosDe(id) + ' ' + BL.afinidade(D.elementosDe(id)[0]) + '</small>' + BL.itens.marcas(id) + '</div></div>';
    const abas = '<div class="abas-livre arena-abas" role="tablist">' + Object.entries(PARTES).map(([chave, nome]) =>
      '<button type="button" role="tab" data-itens="parte" data-id="' + chave + '" aria-selected="' + (chave === parte) + '">' + nome + '</button>').join('') + '</div>';
    const corpo = parte === 'golpes' ? BL.treino.golpes(id)
      : parte === 'itens' ? BL.itens.equipamento(id)
        : '<div class="cartao ficha-nivel"><div><strong>' + (maximo ? 'Evolução' : 'Evoluir com folhas') + '</strong><small>' + (soDuelos(id) ? 'Nos duelos (não participa das batalhas entre fazendas):' : 'Nos ataques e na defesa de fazendas:') + '</small>' + comparacao('bicho', id) + acao('bicho', id) + S.aparencias(id, n, 'data-faz') +
          (faixa < 3 ? '<small>A próxima aparência chega no nível ' + (faixa + 1) * 5 + '.</small>' : '') + '</div></div>' + (maximo ? '' : BL.treino.niveis(id));
    return '<h1>' + nomeDe(id) + '</h1><p><a class="botao contorno pequeno" href="#/animais">← Todos os animais</a></p><div class="ficha-animal">' +
      topo + BL.treino.situacao(id) + abas + corpo + '</div>';
  }

  BL.bichos = { painel, perfil, ficha, tempo, nomeDe };
})();
