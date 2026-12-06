/* Tela Animais: coleção, captura e ficha de cada animal (js/bichos.js), mochila, baús, fusão e glossário (js/glossario.js).
   As regras ficam em itens-regras.js. */
(function () {
  'use strict';

  const BL = window.BL;
  const F = window.Fazenda;
  const I = window.Itens;
  const S = BL.sprites;

  let secao = 'colecao', escolha = null, parte = 'nivel', visto = '';

  const num = (n) => BL.vila.formatar(Math.floor(n));
  const dec = (n) => n.toLocaleString('pt-BR');
  const imagem = (id) => '<img class="it-figura" src="imagens/itens/' + id + '.webp" alt="" draggable="false">';
  const raridade = (id) => I.RARIDADES[I.ITENS[id].r];
  const quadro = (id) => '<span class="it-quadro ' + raridade(id).id + '">' + imagem(id) + '</span>';
  const efeitos = (id, nivel, tier) => Object.entries(I.efeitosDe(id, nivel, tier)).map(([e, v]) => '+' + dec(v) + '% ' + I.EFEITOS[e]).join(' · ');
  const selo = (t) => '<em class="it-tier t' + t + '">Tier ' + I.TIERS[t - 1] + '</em>';
  const nomeDoBicho = (id) => F.PERSONAGENS[id].nome;
  const meusBichos = () => Object.keys(F.PERSONAGENS).filter((id) => F.temBicho(BL.estado, id));
  const meusItens = () => Object.keys(I.ITENS).filter((id) => I.possui(BL.estado, id))
    .sort((a, b) => I.ITENS[b].r - I.ITENS[a].r || I.nivelDe(BL.estado, b) - I.nivelDe(BL.estado, a));

  /* Ícones dos itens que o animal usa, para as listas de escolha. */
  function marcas(bicho) {
    const usados = I.equipados(BL.estado, bicho);
    return usados.length ? '<span class="it-marcas">' + usados.map((x) => '<span class="it-quadro ' + raridade(x.id).id + '" title="' + I.ITENS[x.id].nome + ', nível ' + x.n + ', tier ' + I.TIERS[x.t - 1] + '">' + imagem(x.id) + '</span>').join('') + '</span>' : '';
  }

  /* Anúncio de um item recebido, usado nas janelas de prêmio. */
  function premio(r) {
    const it = I.ITENS[r.id], rar = raridade(r.id);
    return '<div class="it-premio ' + rar.id + '">' + quadro(r.id) + '<div><b>' + it.nome + '</b><small>' + rar.nome + ' · ' + I.TIPOS[it.tipo] + '</small><small>' +
      (r.novo ? 'Item novo! Equipe-o na ficha de um animal.' : 'Você já tinha este item: +' + r.essencia + ' de essência e +1 cópia para a forja.') + '</small></div></div>';
  }

  /* ---------- Equipar ---------- */
  function opcoes(bicho, tipo) {
    const lista = meusItens().filter((id) => I.ITENS[id].tipo === tipo);
    if (!lista.length) return '<div class="it-opcoes"><p class="sub">Você ainda não tem itens deste tipo. Abra baús ou vença na Arena.</p></div>';
    return '<div class="it-opcoes">' + lista.map((id) => {
      const dono = I.donoDe(BL.estado, id), meu = dono === bicho;
      const n = I.nivelDe(BL.estado, id), t = I.tierDe(BL.estado, id);
      return '<div class="it-linha">' + quadro(id) + '<div><b>' + I.ITENS[id].nome + ' · nível ' + n + '</b> ' + selo(t) + '<small>' + efeitos(id, n, t) + '</small>' +
        (dono && !meu ? '<small>Em uso: ' + nomeDoBicho(dono) + '</small>' : '') + '</div>' +
        (meu ? '<button type="button" class="botao pequeno contorno" data-itens="retirar" data-id="' + id + '">Retirar</button>'
          : '<button type="button" class="botao pequeno" data-itens="equipar" data-id="' + id + ':' + bicho + '">Equipar</button>') + '</div>';
    }).join('') + '</div>';
  }

  /* As três vagas de um animal, na ficha dele. */
  function equipamento(bicho) {
    const usados = I.equipados(BL.estado, bicho);
    const soma = Object.entries(I.bonusDe(BL.estado, bicho)).filter(([, v]) => v > 0).map(([e, v]) => '+' + dec(Math.round(v * 1000) / 10) + '% ' + I.EFEITOS[e]);
    const vagas = Object.entries(I.TIPOS).map(([tipo, nome]) => {
      const x = usados.find((u) => I.ITENS[u.id].tipo === tipo), aberta = escolha === bicho + ':' + tipo;
      return '<button type="button" class="it-vaga' + (x ? ' ' + raridade(x.id).id : ' vazia') + '" data-itens="vaga" data-id="' + bicho + ':' + tipo + '" aria-expanded="' + aberta + '">' +
        (x ? imagem(x.id) + '<b>' + I.ITENS[x.id].nome + '</b><small>nível ' + x.n + '</small>' + selo(x.t) : '<span aria-hidden="true">＋</span><b>' + nome + '</b><small>vazio</small>') + '</button>';
    }).join('');
    const [aberto, tipo] = (escolha || '').split(':');
    return '<p class="sub">Uma arma, uma armadura e um amuleto. Os efeitos valem nos duelos: captura, Arena e combate livre. Toque em uma vaga para trocar.</p>' +
      '<div class="cartao it-animal"><small>' + (soma.length ? soma.join(' · ') : 'Sem itens equipados.') + '</small><div class="it-vagas">' + vagas + '</div>' +
      (aberto === bicho ? opcoes(bicho, tipo) : '') + '</div><div class="acoes">' + irPara('itens', '🎒 Evoluir e forjar itens') + irPara('baus', '🎁 Abrir baús') + '</div>';
  }

  /* ---------- Mochila e evolução ---------- */
  function cartaoDoItem(id) {
    const it = I.ITENS[id], n = I.nivelDe(BL.estado, id), custo = I.custoDaEvolucao(BL.estado, id), dono = I.donoDe(BL.estado, id), m = I.mochila(BL.estado);
    const falta = custo && (m.essencia < custo.essencia || BL.estado.vila.folhas < custo.folhas);
    const t = I.tierDe(BL.estado, id), forja = I.custoDaForja(BL.estado, id), copias = I.copiasDe(BL.estado, id);
    const semForja = forja && (copias < forja.copias || m.essencia < forja.essencia);
    return '<div class="cartao it-cartao">' + quadro(id) + '<div><b>' + it.nome + '</b> ' + selo(t) + '<small class="it-raridade ' + raridade(id).id + '">' + raridade(id).nome + ' · ' + I.TIPOS[it.tipo] + ' · nível ' + n + ' de ' + I.MAX_NIVEL + '</small>' +
      '<small>' + efeitos(id, n, t) + '</small>' + (custo ? '<small>No nível ' + (n + 1) + ': ' + efeitos(id, n + 1, t) + '</small>' : '') +
      (forja ? '<small>No tier ' + I.TIERS[t] + ': ' + efeitos(id, n, t + 1) + '</small><small>Cópias para a forja: ' + copias + ' de ' + forja.copias + '</small>' : '') +
      (dono ? '<small>Em uso: ' + nomeDoBicho(dono) + '</small>' : '') + '</div><span class="it-acoes">' +
      (custo ? '<button type="button" class="botao pequeno" data-itens="evoluir" data-id="' + id + '"' + (falta ? ' disabled' : '') + '>Evoluir<br>' + num(custo.essencia) + ' ✨ · ' + num(custo.folhas) + ' 🍃</button>'
        : '<span class="it-maximo">🏆 Nível máximo</span>') +
      (forja ? '<button type="button" class="botao pequeno azul" data-itens="forjar" data-id="' + id + '"' + (semForja ? ' disabled' : '') + '>Forjar<br>' + forja.copias + (forja.copias > 1 ? ' cópias' : ' cópia') + ' · ' + num(forja.essencia) + ' ✨</button>'
        : '<span class="it-maximo">⚒️ Tier máximo</span>') + '</span></div>';
  }

  function itens() {
    const lista = meusItens();
    return '<p class="sub">Para equipar um item, abra a ficha de um animal na coleção.</p><h2>Meus itens · ' + lista.length + ' de ' + Object.keys(I.ITENS).length + '</h2>' +
      (lista.length ? '<p class="sub">Evoluir um item custa essência ✨ e folhas. A essência vem das vitórias, das capturas e dos itens repetidos.</p>' +
        '<p class="sub">Cada item vai do tier I ao V. Forjar o tier seguinte usa cópias repetidas do próprio item e essência, e cada tier soma 15% aos efeitos.</p><div class="it-lista">' + lista.map(cartaoDoItem).join('') + '</div>'
        : '<div class="cartao centro"><p>Você ainda não tem itens.</p><button type="button" class="botao azul" data-itens="secao" data-id="baus">Abrir o baú grátis</button></div>');
  }

  /* ---------- Baús ---------- */
  function baus() {
    const cartoes = Object.entries(I.BAUS).map(([id, b]) => {
      const preco = I.precoDoBau(BL.estado, id), tenho = b.moeda === 'folhas' ? BL.estado.vila.folhas : BL.estado.moedas;
      const chances = b.chances.map((c, r) => (c ? '<li class="it-raridade ' + I.RARIDADES[r].id + '">' + I.RARIDADES[r].nome + ': ' + dec(c) + '%</li>' : '')).join('');
      return '<div class="cartao it-bau ' + id + '">' + imagem('bau') + '<h3>' + b.nome + '</h3><ul>' + chances + '</ul><button type="button" class="botao largo" data-itens="bau" data-id="' + id + '"' + (tenho < preco ? ' disabled' : '') + '>' +
        (preco ? 'Abrir · ' + num(preco) + (b.moeda === 'folhas' ? ' 🍃' : ' 🪙') : 'Abrir de graça') + '</button></div>';
    }).join('');
    return '<p class="sub">Cada baú entrega um item. Um item repetido vira essência e uma cópia para a forja. Vitórias na Arena e capturas também rendem itens.</p><div class="it-baus">' + cartoes + '</div>' +
      '<div class="cartao"><h3>Raridades</h3><p class="sub">' + I.RARIDADES.map((r) => '<span class="it-raridade ' + r.id + '">' + r.nome + '</span>: repetido vale ' + r.repetido + ' ✨').join(' · ') + '</p></div>';
  }

  const saldo = () => '<p class="it-saldo"><b>✨ ' + num(I.mochila(BL.estado).essencia) + '</b> de essência · <b>🍃 ' + num(BL.estado.vila.folhas) + '</b> folhas · <b>🪙 ' + num(BL.estado.moedas) + '</b> moedas</p>';
  const irPara = (id, rotulo) => '<button type="button" class="botao contorno pequeno" data-itens="secao" data-id="' + id + '">' + rotulo + '</button>';

  function conteudo() {
    if (secao === 'itens') return saldo() + itens();
    if (secao === 'baus') return saldo() + baus();
    if (secao === 'glossario') return '<p>' + irPara('colecao', '← Voltar à coleção') + '</p>' + BL.glossario.painel();
    return BL.bichos.painel() + '<h3>Mais sobre os animais</h3><div class="acoes">' + irPara('glossario', '📖 Guia dos animais') + '</div>';
  }

  /* Endereço da ficha: #/animais/<animal>. */
  function animalAberto() {
    const [, tela, id] = location.hash.split('/');
    return tela === 'animais' && id && Object.prototype.hasOwnProperty.call(F.PERSONAGENS, id) && F.temBicho(BL.estado, id) ? id : '';
  }

  function tela() {
    F.criar(BL.estado, Date.now());
    const id = animalAberto();
    /* Ao trocar de animal, a ficha recomeça pelo nível. */
    if (id !== visto) { visto = id; parte = 'nivel'; escolha = null; }
    if (id) return BL.bichos.perfil(id, parte);
    /* O guia é parte da coleção. */
    const marcada = secao === 'glossario' ? 'colecao' : secao;
    const aba = (id, nome) => '<button type="button" role="tab" data-itens="secao" data-id="' + id + '" aria-selected="' + (id === marcada) + '">' + nome + '</button>';
    return '<h1>Animais</h1><div class="abas-livre arena-abas" role="tablist">' + aba('colecao', '🐾 Coleção') + aba('itens', '🎒 Mochila') + aba('baus', '🎁 Baús') + '</div>' + conteudo();
  }

  function redesenhar() {
    BL.salvar();
    BL.desenhar();
  }

  async function abrirBau(id) {
    const r = I.abrirBau(BL.estado, id, Date.now());
    if (!r) return;
    redesenhar();
    BL.som('vitoria');
    if (r.novo && I.ITENS[r.id].r >= 2) BL.confete();
    await BL.dialogo({ titulo: I.BAUS[id].nome, texto: '', corpo: premio(r), botoes: [{ rotulo: 'Continuar', valor: true }] });
  }

  document.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-itens]');
    if (!el || el.disabled) return;
    const acao = el.dataset.itens, id = el.dataset.id;
    if (acao === 'secao') {
      secao = id;
      escolha = null;
      BL.som('toque');
      /* A partir da ficha, volta primeiro à lista (a troca de endereço redesenha). */
      if (animalAberto()) location.hash = '#/animais';
      else BL.desenhar();
    } else if (acao === 'parte') { parte = id; escolha = null; BL.som('toque'); BL.desenhar(); }
    else if (acao === 'vaga') { escolha = escolha === id ? null : id; BL.som('toque'); BL.desenhar(); }
    else if (acao === 'equipar') {
      const [item, bicho] = id.split(':');
      if (I.equipar(BL.estado, item, bicho, Date.now())) { escolha = null; BL.som('certo'); redesenhar(); }
    } else if (acao === 'retirar') {
      if (I.retirar(BL.estado, id, Date.now())) { escolha = null; BL.som('toque'); redesenhar(); }
    } else if (acao === 'evoluir') {
      if (I.evoluir(BL.estado, id, Date.now())) { BL.som('certo'); redesenhar(); BL.aviso(I.ITENS[id].nome + ' subiu para o nível ' + I.nivelDe(BL.estado, id) + '.'); }
    } else if (acao === 'forjar') {
      if (I.forjar(BL.estado, id, Date.now())) { BL.som('vitoria'); redesenhar(); BL.aviso('⚒️ ' + I.ITENS[id].nome + ' chegou ao tier ' + I.TIERS[I.tierDe(BL.estado, id) - 1] + '.'); }
    } else if (acao === 'bau') abrirBau(id);
  });

  BL.itens = { tela, marcas, premio, equipamento, animalAberto };
})();
