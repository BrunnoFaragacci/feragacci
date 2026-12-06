/* Batalhas: ataques, defesa da fazenda, tela de ataque, repetições e comunicação com o servidor.
   As regras ficam em batalha-regras.js. */
(function () {
  'use strict';

  const BL = window.BL;
  const F = window.Fazenda;
  const B = window.Batalha;
  const esc = BL.escapar;

  const DESCANSO_RIVAL = 4 * 60 * 60 * 1000;
  const guerra = () => BL.estado.fazenda.guerra;
  /* No modo game master não há batalhas pela rede, para não prejudicar quem joga normalmente. */
  const sessao = () => (BL.conta && !BL.mestre.ativo() ? BL.conta.sessao() : null);
  const num = (n) => BL.vila.formatar(Math.floor(Number(n) || 0));
  const estrelas = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);
  const protegida = (a) => Date.parse(a.escudo_ate) > Date.now();

  function tempo(ms) {
    const min = Math.max(1, Math.ceil(ms / 60000));
    return min < 60 ? min + ' min' : Math.floor(min / 60) + ' h' + (min % 60 ? ' ' + (min % 60) + ' min' : '');
  }

  /* ---------- Servidor ---------- */
  /* Cópia do que veio do servidor; não faz parte do progresso salvo. */
  let rede = { de: '', quando: 0, eu: null, aldeias: [], ataques: [], erro: '' };
  let publicado = '', carregando = false, verificando = false, verificado = 0;

  async function publicar() {
    const s = sessao();
    if (!s) return;
    F.criar(BL.estado, Date.now());
    const corpo = {
      p_nome: (BL.estado.nome || s.usuario).slice(0, 30), p_personagem: BL.estado.personagem, p_nivel: F.nivel(BL.estado),
      p_folhas: Math.max(0, Math.floor(BL.estado.vila.folhas)), p_mapa: B.mapaDe(BL.estado)
    };
    const texto = s.id + JSON.stringify(corpo);
    if (texto === publicado) return;
    await BL.conta.consultar('/rest/v1/rpc/publicar_aldeia', { metodo: 'POST', corpo });
    publicado = texto;
  }

  /* Desconta o que foi levado nos ataques recebidos e atualiza o retrato publicado. */
  async function verificar(forcar) {
    const s = sessao();
    if (!s || verificando || document.body.classList.contains('em-sessao') || (!forcar && Date.now() - verificado < 30000)) return;
    verificando = true;
    try {
      const recebidos = await BL.conta.consultar('/rest/v1/ataques?select=*&defensor=eq.' + s.id + '&id=gt.' + Number(guerra().ultimo) + '&order=id.asc&limit=50');
      let aviso = null;
      if (recebidos.length) {
        /* Primeiro recebe o progresso de outros aparelhos, para não descontar duas vezes. */
        await BL.conta.sincronizar();
        if (!sessao() || sessao().id !== s.id || document.body.classList.contains('em-sessao')) return;
        const r = B.aplicarAtaques(BL.estado, recebidos, Date.now());
        if (r.novos.length) { BL.salvar(); aviso = r; }
      }
      await publicar();
      verificado = Date.now();
      if (aviso) relatar(aviso);
    } catch (e) {
      /* Sem conexão: tenta novamente na próxima abertura. */
    } finally {
      verificando = false;
    }
  }

  async function relatar({ novos, perdidas }) {
    while (document.querySelector('.veu, .entrada')) await new Promise((r) => setTimeout(r, 500));
    atualizar();
    const ultimo = novos[novos.length - 1];
    const rever = await BL.dialogo({
      titulo: 'Sua fazenda foi atacada!', texto: 'Folhas levadas: ' + num(perdidas) + '. Suas construções continuam intactas.',
      conteudo: '<div class="chama">🛡️</div>',
      corpo: '<ul class="bt-relato">' + novos.slice(-5).map((a) => '<li><b>' + esc(a.atacante_nome) + '</b> ' + estrelas(Number(a.estrelas)) + ' · ' + Number(a.destruicao) + '%</li>').join('') + '</ul>',
      botoes: [{ rotulo: 'Rever o ataque', valor: true, classe: 'azul' }, { rotulo: 'Fechar', valor: false, classe: 'texto' }]
    });
    if (rever) repetirAtaque(ultimo);
  }

  async function carregar() {
    const s = sessao();
    if (!s || carregando) return;
    if (rede.de === s.id && Date.now() - rede.quando < 30000) return;
    carregando = true;
    try {
      await verificar(true);
      await publicar();
      const [aldeias, ataques] = await Promise.all([
        BL.conta.consultar('/rest/v1/aldeias?select=*&order=trofeus.desc&limit=50'),
        BL.conta.consultar('/rest/v1/ataques?select=*&order=id.desc&limit=8')
      ]);
      rede = { de: s.id, quando: Date.now(), eu: aldeias.find((a) => a.user_id === s.id) || null, aldeias: aldeias.filter((a) => a.user_id !== s.id), ataques, erro: '' };
    } catch (e) {
      rede = { de: s.id, quando: Date.now(), eu: null, aldeias: [], ataques: [], erro: e.message };
    } finally {
      carregando = false;
    }
    atualizar();
  }
  /* Redesenha a lista de ataques somente se ela estiver à vista. */
  const atualizar = () => { if (document.querySelector('[data-atacar]') && !document.body.classList.contains('em-sessao')) BL.desenhar(); };
  const recarregar = () => { rede.quando = 0; atualizar(); };

  /* ---------- Painel ---------- */
  function textoFolego() {
    const agora = Date.now(), n = B.folego(guerra(), agora);
    return n >= B.MAX_FOLEGO ? 'Fôlego completo.' : 'Próximo fôlego em ' + tempo(B.proximoFolego(guerra(), agora)) + '. Cada vitória inédita na Arena também rende 1.';
  }

  function linha(icone, nome, detalhe, botao) {
    return '<div class="item linha-alvo"><span class="icone">' + icone + '</span><div><strong>' + nome + '</strong><small>' + detalhe + '</small></div>' + botao + '</div>';
  }
  const botao = (acao, id, rotulo, desativado, classe = 'vermelho') =>
    '<button type="button" class="botao pequeno ' + classe + '" data-guerra="' + acao + '" data-id="' + esc(id) + '"' + (desativado ? ' disabled' : '') + '>' + rotulo + '</button>';

  function listaDePessoas(sem) {
    if (BL.mestre.ativo()) return '<div class="cartao centro">No modo game master, os ataques a fazendas de outras pessoas ficam desativados. Desligue o modo no Perfil para atacar.</div>';
    if (!sessao()) return '<div class="cartao centro">Entre com uma conta para atacar a fazenda de outras pessoas e ser atacado.</div>';
    if (rede.de !== sessao().id) return '<div class="cartao centro">Procurando fazendas...</div>';
    if (rede.erro) return '<div class="cartao centro">' + esc(rede.erro) + '<br>' + botao('recarregar', '', 'Tentar novamente', false, 'azul') + '</div>';
    if (!rede.aldeias.length) return '<div class="cartao centro">Ainda não há outras fazendas. Peça à outra pessoa que entre na própria conta e entre no jogo.</div>';
    return '<div class="cartao">' + rede.aldeias.map((a) => linha(BL.avatar(a.personagem || {}, 40, { rotulo: a.nome }), esc(a.nome),
      'Nível ' + Number(a.nivel) + ' · 🏆 ' + Number(a.trofeus) + ' · até ' + num(B.pote(Number(a.folhas), Number(a.nivel))) + ' 🍃' +
        (protegida(a) ? ' · 🛡️ ' + tempo(Date.parse(a.escudo_ate) - Date.now()) : ''),
      botao('atacar-pessoa', a.user_id, protegida(a) ? 'Protegida' : 'Atacar', sem || protegida(a)))).join('') + '</div>';
  }

  function listaDeRivais(sem) {
    return '<div class="cartao">' + B.RIVAIS.map((r) => {
      const descanso = (Number(guerra().rivais[r.id]) || 0) + DESCANSO_RIVAL - Date.now();
      return linha(r.icone, esc(r.nome),
        'Nível ' + r.nivel + ' · até ' + r.folhas + ' 🍃 e ' + r.moedas + ' 🪙' + (descanso > 0 ? ' · volta em ' + tempo(descanso) : ''),
        botao('atacar-rival', r.id, 'Atacar', sem || descanso > 0));
    }).join('') + '</div>';
  }

  function registro() {
    const s = sessao();
    if (!s || rede.de !== s.id || !rede.ataques.length) return '';
    return '<h3>Últimos ataques</h3><div class="cartao">' + rede.ataques.map((a) => {
      const meu = a.atacante === s.id;
      const revide = !meu && rede.aldeias.find((v) => v.user_id === a.atacante);
      return linha(meu ? '⚔️' : '🛡️', meu ? 'Você atacou ' + esc(a.defensor_nome) : esc(a.atacante_nome) + ' atacou você',
        estrelas(Number(a.estrelas)) + ' · ' + Number(a.destruicao) + '% · ' + (meu ? '+' : '−') + num(a.saque) + ' 🍃',
        '<span class="acoes">' + botao('rever', a.id, 'Rever', false, 'contorno') + (revide && !protegida(revide) ? botao('atacar-pessoa', revide.user_id, 'Revidar', B.folego(guerra(), Date.now()) < 1) : '') + '</span>');
    }).join('') + '</div>';
  }

  function atacar() {
    carregar();
    const n = B.folego(guerra(), Date.now()), sem = n < 1;
    return '<div data-atacar><p class="sub">Lance os animais que você capturou contra outras fazendas e leve parte das folhas. Quanto maior a destruição, maior o prêmio.</p>' +
      '<div class="cartao guerra-status"><strong>⚔️ Fôlego ' + n + '/' + B.MAX_FOLEGO + '</strong>' +
      (rede.eu && sessao() ? '<strong>🏆 ' + Number(rede.eu.trofeus) + '</strong>' + (protegida(rede.eu) ? '<strong>🛡️ ' + tempo(Date.parse(rede.eu.escudo_ate) - Date.now()) + '</strong>' : '') : '') +
      '<small data-folego>' + textoFolego() + '</small></div>' +
      '<h3>Fazendas de outras pessoas</h3>' + listaDePessoas(sem) +
      '<h3>Rivais do jogo</h3>' + listaDeRivais(sem) + registro() + '</div>';
  }

  /* Painel da fazenda: o que a protege. */
  function defesa() {
    const e = BL.estado;
    const defesas = Object.entries(F.DEFESAS).map(([id, d]) => [d, F.quantasDefesas(e, id), id]).filter(([, q]) => q);
    return '<p class="sub">As defesas protegem as suas folhas quando outras pessoas atacam a fazenda.</p>' +
      '<div class="cartao"><p>' + (defesas.length ? defesas.map(([d, q, id]) => BL.sprites.retrato(id) + ' ' + q + ' × ' + d.nome.toLowerCase()).join(' · ') : 'A sua fazenda ainda não tem defesas.') +
      '</p><div class="acoes">' + botao('construir', '', 'Construir defesas', false, 'azul') + botao('treinar', '', 'Testar defesa', false, 'contorno') + '</div></div>';
  }

  /* ---------- Tela de batalha ---------- */
  let luta = null;
  const centro = (x, y) => [(x - y) * 50, (x + y) * 25];
  const losango = (cx, cy, l = 50, a = 25) => cx + ',' + (cy - a) + ' ' + (cx + l) + ',' + cy + ' ' + cx + ',' + (cy + a) + ' ' + (cx - l) + ',' + cy;
  const emoji = (e, x, y, tamanho) => BL.simboloSVG(e, x, y, tamanho * 1.15);
  const vida = (largura, y) => '<g class="bt-vida" hidden><rect class="trilho" x="' + -largura / 2 + '" y="' + y + '" width="' + largura + '" height="5" rx="2.5"/><rect class="avanco" x="' + -largura / 2 + '" y="' + y + '" width="' + largura + '" height="5" rx="2.5"/></g>';
  const SVG = 'http://www.w3.org/2000/svg';
  /* Sprites dos animais de ataque (imagens/), voltados para a direita. Valor: altura no campo. */
  const ALTURA = { galo: 56, cabra: 62, falcao: 70, touro: 80, cao: 62, harpia: 74, boitata: 72, onca: 76, jacare: 78, mico: 76, guara: 80, kraken: 80, lobo: 66, tigre: 82, chacal: 82, golem: 84, komodo: 64, galcao: 78 };
  /* As fusões e os Feramons que não atacam fazendas (js/duelo-regras.js) valem os atributos do duelo. */
  const voa = (tipo) => !!((B.TROPAS[tipo] || window.Duelo.FICHAS_DE_FUSAO[tipo] || window.Duelo.LUTADORES[tipo] || {}).voa);
  /* A aparência do animal depende do nível. O cão usa poses; os demais, animação quadro a quadro. */
  function sprite(tipo, nivel, ap) {
    const lado = ALTURA[tipo], base = voa(tipo) ? -14 : 11;
    const apar = BL.sprites.aparenciaDe(tipo, nivel, ap), a = ANIMADOS[apar.id];
    let desenho;
    if (a) {
      /* Mesma altura e mesmo apoio dos pés da imagem parada. */
      const k = lado * 248 / 256 / a.corpo;
      desenho = quadros(tipo, apar.id, 'x="' + (-a.x * k).toFixed(2) + '" y="' + (base - lado * 4 / 256 - a.y * k).toFixed(2) + '" width="' + (a.l * k).toFixed(2) + '" height="' + (a.a * k).toFixed(2) + '"');
    } else desenho = BL.pose(apar.id, lado, base);
    return '<g class="bt-figura ' + apar.classe + '"><g class="bt-golpe"><g class="bt-corpo">' + desenho + '</g></g></g>';
  }

  /* Animais com animação quadro a quadro (js/animacoes.js): os de caminhada e, depois, os do golpe. */
  const ANIMADOS = window.ANIMACOES || {};
  const DURACAO_GOLPE = 460;
  function quadros(tipo, id, posicao) {
    const a = ANIMADOS[id];
    return '<svg class="bt-quadros" data-anim="' + id + '" data-tipo="' + tipo + '" ' + posicao + ' viewBox="0 0 ' + a.l + ' ' + a.a + '" overflow="hidden" aria-hidden="true">' +
      '<image href="imagens/' + id + '-anim.webp" width="' + a.l * (a.andar + a.golpe) + '" height="' + a.a + '"/></svg>';
  }
  /* Mostra, em cada desenho animado da tela, o quadro correspondente ao instante atual. */
  function animar(agora) {
    if (!luta) return;
    const rapidez = luta.repeticao ? 2 : 1;
    luta.tela.querySelectorAll('[data-anim]').forEach((el) => {
      const a = ANIMADOS[el.dataset.anim], tropa = el.closest('[data-tropa]');
      let n = 0;
      if (calmo.matches) n = 0;
      else if (tropa && tropa.dataset.golpe && agora - tropa.dataset.golpe < DURACAO_GOLPE / rapidez) {
        n = a.andar + Math.max(0, Math.min(a.golpe - 1, Math.floor((agora - tropa.dataset.golpe) * rapidez / DURACAO_GOLPE * a.golpe)));
      } else if (!tropa || tropa.classList.contains('andando') || voa(el.dataset.tipo)) {
        /* Quem voa bate as asas mesmo parado. */
        const desvio = tropa ? (Number(tropa.dataset.tropa) || 0) * 137 : 0;
        n = Math.floor((agora * rapidez + desvio) % a.ciclo / a.ciclo * a.andar);
      }
      if (el.dataset.quadro !== String(n)) { el.dataset.quadro = n; el.firstChild.setAttribute('x', -n * a.l); }
    });
    requestAnimationFrame(animar);
  }

  /* Movimentos curtos (golpe, queda, impacto), dispensados quando o aparelho pede menos animação. */
  const calmo = matchMedia('(prefers-reduced-motion: reduce)');
  function mover(el, quadros, duracao, extra) {
    if (el && el.animate && !calmo.matches) el.animate(quadros, Object.assign({ duration: duracao, easing: 'ease-out' }, extra));
  }
  const passos = (...lista) => lista.map((t) => ({ transform: t }));
  const GOLPES = {
    galo: passos('none', 'translate(-6px,0) rotate(-12deg)', 'translate(15px,-4px) rotate(14deg)', 'none'),
    cabra: passos('none', 'translate(-10px,0) rotate(-6deg)', 'translate(18px,0) rotate(18deg)', 'none'),
    falcao: passos('none', 'translate(-8px,-10px) rotate(-16deg)', 'translate(16px,14px) rotate(24deg)', 'none'),
    touro: passos('none', 'translate(-12px,0) rotate(-5deg)', 'translate(20px,0) rotate(11deg)', 'none'),
    cao: passos('none', 'translate(-6px,0) rotate(-8deg)', 'translate(18px,-8px) rotate(10deg)', 'none')
  };

  function desenhoDoAlvo(a, sentido) {
    if (a.t === 'solo') {
      return '<polygon class="terra" points="' + losango(0, 0, 40, 20) + '"/>' + (a.id ? '<g transform="scale(.9)">' + BL.sprites.cultura(a.id, 'maduro') + '</g>' : '');
    }
    const sombra = '<ellipse class="sombra" cx="0" cy="7" rx="22" ry="8"/>';
    if (a.t === 'animal') return sombra + BL.sprites.animal(a.id);
    if (a.t === 'enfeite') return sombra + BL.sprites.enfeite(a.id);
    /* As defesas se viram para o alvo e se movem ao atacar. */
    return sombra + '<g class="bt-flip"><g class="bt-golpe">' + BL.sprites.defesa(a.id, a.n, sentido) + '</g></g>';
  }

  function campoDeBatalha(b) {
    const { c, l } = b.mapa, M = B.MARGEM;
    const esquerda = centro(-M, l + M - 1)[0] - 55, direita = centro(c + M - 1, -M)[0] + 55;
    const alto = centro(-M, -M)[1] - 50, baixo = centro(c + M - 1, l + M - 1)[1] + 30;
    let chao = '';
    for (let y = -M; y < l + M; y++) {
      for (let x = -M; x < c + M; x++) {
        const zona = B.podeLancarEm(b.mapa, x, y);
        chao += '<polygon class="' + (zona ? 'bt-zona' : 'lote' + ((x + y) % 2 ? ' impar' : '')) + '"' + (zona ? ' data-celula="' + x + ',' + y + '"' : '') +
          ' points="' + losango(...centro(x, y)) + '"/>';
      }
    }
    const temCerca = (x, y) => b.alvos.some((o) => o.t === 'defesa' && o.id === 'cerca' && o.x === x && o.y === y);
    const sentido = (a) => (a.id === 'cerca' ? BL.sprites.sentidoDaCerca(temCerca, a.x, a.y, c, l) : '');
    const alvos = b.alvos.map((a, i) => [a, i]).sort(([p], [q]) => p.x + p.y - q.x - q.y).map(([a, i]) =>
      '<g class="bt-lugar" style="transform:translate(' + centro(a.x, a.y).map((v) => v + 'px').join(',') + ')"><g data-alvo="' + i + '">' + desenhoDoAlvo(a, sentido(a)) +
        vida(40, 14) + '</g></g>').join('');
    return '<svg viewBox="' + esquerda + ' ' + alto + ' ' + (direita - esquerda) + ' ' + (baixo - alto) + '" role="group" aria-label="Campo de batalha">' +
      chao + '<g class="bt-itens">' + alvos + '</g><g class="bt-animais"></g><g class="bt-tiros"></g></svg>';
  }

  function barraDeVida(g, atual, total) {
    const barra = g.querySelector('.bt-vida');
    if (!barra) return;
    barra.toggleAttribute('hidden', atual >= total);
    const avanco = barra.querySelector('.avanco');
    avanco.setAttribute('width', (Number(barra.querySelector('.trilho').getAttribute('width')) * atual / total).toFixed(1));
  }

  /* Defesa com poses: vira-se para o alvo, agacha e salta para morder (poses 3 e 4). */
  function morder(g, tipo, dx, dy, rapidez) {
    const largura = g.querySelector('.pose').viewBox.baseVal.width, quadro = (n, offset) => ({ transform: 'translateX(' + -n * largura + 'px)', easing: 'step-end', offset });
    g.querySelector('.bt-flip').setAttribute('transform', dx < -1 ? 'scale(-1,1)' : '');
    mover(g.querySelector('.pose image'), [quadro(2, 0), quadro(3, 0.25), quadro(0, 0.82), quadro(0, 1)], 620 / rapidez, { easing: 'linear' });
    const salto = 'translate(' + (Math.abs(dx) * 0.55).toFixed(1) + 'px,' + (dy * 0.55 - 8).toFixed(1) + 'px)';
    mover(g.querySelector('.bt-golpe'), [{ transform: 'none' }, { transform: 'translate(-4px,0)', offset: 0.22 }, { transform: salto, offset: 0.55 }, { transform: 'none' }], 620 / rapidez);
  }

  function pintar() {
    const { b, tela } = luta;
    const rapidez = luta.repeticao ? 2 : 1;
    /* A tela também é redesenhada a cada lançamento; os movimentos só mudam quando o tempo avança. */
    const avancou = b.passos !== luta.pintado;
    luta.pintado = b.passos;
    b.alvos.forEach((a, i) => {
      const g = tela.querySelector('[data-alvo="' + i + '"]');
      if (a.vida > 0) {
        if (a.vida < Number(g.dataset.vida || a.total)) mover(g, passos('none', 'translate(-3px,1px) scale(1.05,.94)', 'translate(3px,0)', 'none'), 220 / rapidez);
        g.dataset.vida = a.vida;
        barraDeVida(g, a.vida, a.total);
      } else if (!g.classList.contains('caido')) {
        g.classList.add('caido');
        g.innerHTML = '<polygon class="bt-entulho" points="' + losango(0, 0, 30, 15) + '"/><g class="bt-estouro">' + emoji('💥', 0, -6, 26) + '</g>';
        mover(g.querySelector('.bt-estouro'), [{ transform: 'scale(.2)' }, { transform: 'scale(1.8)', offset: 0.4 }, { transform: 'scale(1)' }], 420 / rapidez);
        if (!a.muro) BL.som('toque');
      }
    });
    const camada = tela.querySelector('.bt-animais');
    b.tropas.forEach((t) => {
      let g = camada.querySelector('[data-tropa="' + t.n + '"]');
      const novo = !g;
      if (novo) {
        g = document.createElementNS(SVG, 'g');
        g.dataset.tropa = t.n;
        g.innerHTML = '<ellipse class="sombra" cx="0" cy="8" rx="16" ry="5"/>' + sprite(t.tipo, t.nivel, minhaAparencia(t.tipo)) + vida(28, (voa(t.tipo) ? -18 : 5) - ALTURA[t.tipo]);
        /* Cada animal começa em um ponto diferente do passo. */
        g.style.setProperty('--atraso', -(t.n % 7) * 0.13 + 's');
        g.setAttribute('class', 'bt-' + t.tipo + (ANIMADOS[t.tipo] ? ' bt-video' : ''));
        camada.appendChild(g);
        mover(g.querySelector('.bt-golpe'), [{ transform: 'translate(0,-34px) scale(.5)', opacity: 0 }, { transform: 'translate(0,0) scale(1.15,.85)', opacity: 1, offset: 0.7 }, { transform: 'none' }], 320 / rapidez);
      }
      const [px, py] = centro(t.x, t.y);
      const lugar = px.toFixed(1) + ',' + py.toFixed(1);
      if (avancou) g.classList.toggle('andando', !novo && g.dataset.lugar !== lugar);
      g.dataset.lugar = lugar;
      g.style.transform = 'translate(' + px.toFixed(1) + 'px,' + py.toFixed(1) + 'px)';
      /* Vira o animal para o lado do alvo. */
      const lado = g.querySelector('.bt-figura');
      if (lado && t.alvo) lado.setAttribute('transform', centro(t.alvo.x, t.alvo.y)[0] < px - 1 ? 'scale(-1,1)' : '');
      if (t.vida > 0) barraDeVida(g, t.vida, t.total);
      else if (!g.classList.contains('caido')) {
        g.classList.add('caido');
        g.innerHTML = '<g class="bt-fumaca">' + emoji('💨', 0, -6, 22) + '</g>';
        mover(g.querySelector('.bt-fumaca'), [{ transform: 'translate(0,0) scale(.6)', opacity: 1 }, { transform: 'translate(0,-28px) scale(1.5)', opacity: 0 }], 600, { fill: 'forwards' });
        setTimeout(() => g.setAttribute('hidden', ''), 600);
      }
    });
    const tiros = tela.querySelector('.bt-tiros');
    (avancou ? b.tiros : []).forEach((t) => {
      if (t.tipo === 'golpe') {
        const tropa = camada.querySelector('[data-tropa="' + t.de.n + '"]');
        if (!tropa) return;
        if (ANIMADOS[t.de.tipo]) tropa.dataset.golpe = performance.now();
        else mover(tropa.querySelector('.bt-golpe'), GOLPES[t.de.tipo], 360 / rapidez);
        return;
      }
      const [x1, y1] = centro(t.de.x, t.de.y), [x2, y2] = centro(t.para.x, t.para.y);
      const defesa = tela.querySelector('[data-alvo="' + b.alvos.indexOf(t.de) + '"]');
      if (defesa.querySelector('.pose')) { morder(defesa, t.tipo, x2 - x1, y2 - y1, rapidez); return; }
      if (t.tipo === 'canhao') defesa.querySelector('.bt-flip').setAttribute('transform', x2 < x1 ? 'scale(-1,1)' : '');
      /* A defesa que atirou recua. */
      mover(defesa, passos('none', 'translate(0,-6px) scale(.92,1.12)', 'none'), 260 / rapidez);
      const el = document.createElementNS(SVG, 'g');
      el.innerHTML = t.tipo === 'canhao' ? BL.sprites.figura('item-abobora', 34, 0, 14)
        : '<line class="bt-tiro ' + t.tipo + '" x1="' + x1 + '" y1="' + (y1 - 20) + '" x2="' + x2 + '" y2="' + (y2 - 12) + '"/>';
      tiros.appendChild(el);
      if (t.tipo === 'canhao') {
        /* A abóbora voa em arco até o ponto atingido. */
        el.style.transform = 'translate(' + x2 + 'px,' + (y2 - 10) + 'px)';
        mover(el, passos('translate(' + x1 + 'px,' + (y1 - 20) + 'px)', 'translate(' + (x1 + x2) / 2 + 'px,' + (Math.min(y1, y2) - 70) + 'px) scale(1.25)', el.style.transform), 300 / rapidez, { easing: 'linear' });
      }
      setTimeout(() => el.remove(), t.tipo === 'canhao' ? 360 / rapidez : 220);
    });
    tela.querySelector('.bt-relogio').textContent = Math.max(0, Math.ceil(B.DURACAO - b.passos * B.PASSO)) + ' s';
    tela.querySelector('.bt-destruicao').textContent = b.destruicao + '%';
    tela.querySelector('.bt-estrelas').textContent = estrelas(b.estrelas);
  }

  /* A aparência escolhida vale para as próprias tropas; nas repetições, as tropas são de quem atacou. */
  const minhaAparencia = (id) => (luta.repeticao ? undefined : BL.sprites.escolhida(id));
  const doExercito = (b) => Object.keys(B.TROPAS).filter((id) => b.exercito[id]);
  function tropas() {
    const { b, escolhida } = luta;
    return doExercito(b).map((id, i) => {
      const t = B.TROPAS[id], apar = BL.sprites.aparenciaDe(id, b.exercito[id], minhaAparencia(id)), a = ANIMADOS[apar.id];
      return '<button type="button" class="cartela" data-guerra="tropa" data-id="' + id + '" aria-pressed="' + (id === escolhida) + '"' + (t.vagas > b.vagas ? ' disabled' : '') +
        ' title="Tecla ' + (i + 1) + '"><span class="' + apar.classe + '">' + quadros(id, apar.id, 'width="' + (56 * a.l / a.a).toFixed(2) + '" height="56"') + '</span><b>' + t.nome + '</b><small>nível ' + b.exercito[id] + ' · ' + t.vagas + (t.vagas > 1 ? ' vagas' : ' vaga') + (t.dica ? '<br>' + t.dica : '') + '</small></button>';
    }).join('');
  }

  function atualizarTropas() {
    if (luta.repeticao) return;
    const { b } = luta;
    const cabem = doExercito(b).filter((id) => B.TROPAS[id].vagas <= b.vagas);
    if (cabem.length && !cabem.includes(luta.escolhida)) luta.escolhida = cabem[0];
    luta.tela.querySelector('.bt-tropas').innerHTML = tropas();
    luta.tela.querySelector('.bt-dica').textContent = b.vagas ? 'Toque ou arraste na faixa clara para lançar os animais. Vagas restantes: ' + b.vagas + '.' : 'Todos os animais foram lançados.';
  }

  /* opcoes: { mapa, nivel, exercito, titulo, subtitulo, repeticao (lançamentos gravados), aoLancar, aoTerminar(b) } */
  function abrir(opcoes) {
    if (luta) return;
    const b = B.criar(opcoes.mapa, opcoes.nivel, opcoes.exercito);
    const tela = BL.el('<div class="batalha-tela" role="dialog" aria-modal="true" aria-label="Batalha"><div class="bt-caixa">' +
      '<header><button type="button" class="bt-fechar" data-guerra="encerrar" aria-label="Encerrar">✕</button><div><strong></strong><small></small></div>' +
      '<span class="bt-relogio"></span><span class="bt-destruicao"></span><span class="bt-estrelas" aria-label="Estrelas"></span></header>' +
      '<div class="bt-campo">' + campoDeBatalha(b) + '</div><p class="bt-dica" aria-live="polite"></p>' +
      '<div class="bt-tropas cartelas"></div><button type="button" class="botao contorno pequeno" data-guerra="encerrar">' + (opcoes.repeticao ? 'Sair' : 'Encerrar batalha') + '</button></div></div>');
    tela.querySelector('header strong').textContent = opcoes.titulo;
    tela.querySelector('header small').textContent = opcoes.subtitulo || '';
    document.body.appendChild(tela);
    document.body.classList.add('em-sessao');
    luta = { b, tela, repeticao: opcoes.repeticao || null, opcoes, escolhida: 'galo', arrasto: null, relogio: null };
    if (luta.repeticao) tela.querySelector('.bt-dica').textContent = 'Repetição em velocidade dobrada.';
    else atualizarTropas();
    pintar();
    requestAnimationFrame(animar);
    if (luta.repeticao) ligar(B.PASSO * 500);
  }

  function ligar(intervalo) {
    if (luta.relogio) return;
    luta.relogio = setInterval(() => {
      const { b, repeticao } = luta;
      if (repeticao) B.repetir(b, repeticao);
      B.avancar(b);
      pintar();
      const semAnimais = repeticao && !b.tropas.some((t) => t.vida > 0) && b.passos > Math.max(0, ...repeticao.map((e) => e[0]));
      if (b.fim || semAnimais) terminar();
    }, intervalo);
  }

  function terminar() {
    if (!luta) return;
    const { b, tela, relogio, opcoes } = luta;
    clearInterval(relogio);
    luta = null;
    document.body.classList.remove('em-sessao');
    /* Mantém o campo visível por um instante antes do resultado. */
    setTimeout(() => { tela.remove(); if (opcoes.aoTerminar) opcoes.aoTerminar(b); }, b.eventos.length ? 700 : 0);
  }

  function lancarEm(celula) {
    if (!luta || luta.repeticao) return;
    const { b, opcoes } = luta;
    const [x, y] = celula.split(',').map(Number);
    const primeiro = !b.eventos.length;
    if (primeiro && opcoes.aoLancar && !opcoes.aoLancar()) return;
    if (!B.lancar(b, luta.escolhida, x, y)) return;
    BL.vibrar(15);
    BL.som('toque');
    atualizarTropas();
    pintar();
    ligar(B.PASSO * 1000);
  }

  function resultado(b, titulo, texto, ganhou) {
    BL.som(ganhou ? 'triunfo' : 'derrota');
    if (ganhou) BL.confete();
    return BL.dialogo({
      titulo, texto, conteudo: '<div class="bt-estrelas grande">' + estrelas(b.estrelas) + '</div>', botoes: [{ rotulo: 'Continuar', valor: true }]
    });
  }

  /* ---------- Ataques ---------- */
  function conferirFolego() {
    if (B.folego(guerra(), Date.now()) > 0) return true;
    BL.aviso('Sem fôlego. Aguarde a recarga ou vença um bot na Arena.');
    return false;
  }
  function consumirFolego() {
    const ok = B.gastarFolego(BL.estado, Date.now());
    if (ok) BL.salvar();
    return ok;
  }
  function premiar(folhas, moedas) {
    BL.estado.vila.folhas += folhas;
    BL.estado.moedas += moedas;
    BL.estado.vila.mexido = Date.now();
    BL.salvar();
  }
  function depois() { BL.desenhar(); }

  function atacarRival(id) {
    const r = B.RIVAIS.find((x) => x.id === id);
    if (!r || !conferirFolego() || (Number(guerra().rivais[id]) || 0) + DESCANSO_RIVAL > Date.now()) return;
    abrir({
      mapa: r.mapa, nivel: F.nivel(BL.estado), exercito: B.exercitoDe(BL.estado), titulo: r.icone + ' ' + r.nome, subtitulo: 'Nível ' + r.nivel, aoLancar: consumirFolego,
      aoTerminar: async (b) => {
        if (!b.eventos.length) return;
        const folhas = Math.floor(r.folhas * b.destruicao / 100), moedas = b.estrelas ? Math.round(r.moedas * b.estrelas / 3) : 0;
        if (b.estrelas) { guerra().rivais[id] = Date.now(); guerra().vitorias++; }
        premiar(folhas, moedas);
        depois();
        await resultado(b, b.destruicao + '% de destruição', 'Você trouxe ' + num(folhas) + ' folhas' + (moedas ? ' e ' + moedas + ' moedas' : '') + '.', b.estrelas > 0);
      }
    });
  }

  async function atacarPessoa(id) {
    if (!sessao() || !conferirFolego()) return;
    let alvo;
    try {
      await publicar();
      alvo = (await BL.conta.consultar('/rest/v1/aldeias?select=*&user_id=eq.' + encodeURIComponent(id)))[0];
    } catch (e) { BL.aviso(e.message); return; }
    if (!alvo || protegida(alvo)) { BL.aviso(alvo ? 'Esta fazenda está protegida por um escudo.' : 'Esta fazenda não está disponível.'); recarregar(); return; }
    const mapa = B.validarMapa(alvo.mapa, Number(alvo.nivel)), nivel = F.nivel(BL.estado), exercito = B.exercitoDe(BL.estado);
    if (!mapa.itens.length) { BL.aviso('Esta fazenda ainda está vazia.'); return; }
    abrir({
      mapa, nivel, exercito, titulo: 'Fazenda de ' + alvo.nome, subtitulo: 'Em disputa: até ' + num(B.pote(Number(alvo.folhas), Number(alvo.nivel))) + ' folhas', aoLancar: consumirFolego,
      aoTerminar: async (b) => {
        if (!b.eventos.length) return;
        let r;
        try {
          r = await BL.conta.consultar('/rest/v1/rpc/registrar_ataque', {
            metodo: 'POST', corpo: { p_defensor: id, p_destruicao: b.destruicao, p_replay: { mapa, nivel, nivelAlvo: Number(alvo.nivel), exercito, eventos: b.eventos } }
          });
        } catch (e) {
          B.darFolego(BL.estado, Date.now());
          BL.salvar();
          recarregar();
          depois();
          await BL.dialogo({ titulo: 'Ataque não registrado', texto: e.message + ' O seu fôlego foi devolvido.', botoes: [{ rotulo: 'Fechar', valor: true }] });
          return;
        }
        if (Number(r.estrelas)) guerra().vitorias++;
        premiar(Math.max(0, Math.floor(Number(r.saque)) || 0), 0);
        recarregar();
        depois();
        const t = Number(r.trofeus);
        await resultado(b, b.destruicao + '% de destruição', 'Você levou ' + num(r.saque) + ' folhas. Troféus: ' + (t >= 0 ? '+' : '−') + Math.abs(t) + '.', Number(r.estrelas) > 0);
      }
    });
  }

  /* A repetição usa somente dados conferidos, pois eles vêm de outra pessoa. */
  function repetirAtaque(a) {
    const r = (a && a.replay) || {};
    const eventos = (Array.isArray(r.eventos) ? r.eventos : []).slice(0, 40).filter((e) => Array.isArray(e) && Number.isInteger(e[0]) && e[0] >= 0);
    if (!eventos.length) { BL.aviso('A repetição deste ataque não está disponível.'); return; }
    abrir({
      mapa: B.validarMapa(r.mapa, Number(r.nivelAlvo) || 1), nivel: Math.max(1, Math.min(99, Number(r.nivel) || 1)), exercito: B.validarExercito(r.exercito),
      titulo: a.atacante_nome + ' contra ' + a.defensor_nome, subtitulo: estrelas(Number(a.estrelas)) + ' · ' + Number(a.destruicao) + '%', repeticao: eventos
    });
  }

  function treinar() {
    const mapa = B.mapaDe(BL.estado), nivel = F.nivel(BL.estado), exercito = B.exercitoDe(BL.estado);
    abrir({
      mapa, nivel, exercito, titulo: 'Teste da sua defesa', subtitulo: 'Ataque simulado com os seus animais; nada é perdido.', repeticao: B.ataqueDeTreino(mapa, nivel, exercito),
      aoTerminar: (b) => BL.dialogo({
        titulo: b.destruicao < 40 ? 'Sua fazenda resistiu!' : 'A defesa pode melhorar',
        texto: 'O ataque simulado destruiu ' + b.destruicao + '% da fazenda.', conteudo: '<div class="bt-estrelas grande">' + estrelas(b.estrelas) + '</div>',
        botoes: [{ rotulo: 'Continuar', valor: true }]
      })
    });
  }

  /* ---------- Eventos ---------- */
  document.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-guerra]');
    if (!el || el.disabled) return;
    const acao = el.dataset.guerra, id = el.dataset.id;
    if (acao === 'atacar-rival') atacarRival(id);
    else if (acao === 'atacar-pessoa') atacarPessoa(id);
    else if (acao === 'rever') repetirAtaque(rede.ataques.find((a) => String(a.id) === id));
    else if (acao === 'treinar') treinar();
    else if (acao === 'construir') BL.fazenda.construirDefesas();
    else if (acao === 'recarregar') { rede = Object.assign(rede, { de: '', quando: 0 }); atualizar(); }
    else if (acao === 'tropa' && luta) { luta.escolhida = id; BL.som('toque'); atualizarTropas(); }
    else if (acao === 'encerrar') terminar();
  });

  const celulaEm = (el) => (el && el.closest ? el.closest('.batalha-tela [data-celula]') : null);
  document.addEventListener('pointerdown', (ev) => {
    const c = celulaEm(ev.target);
    if (!c || ev.button > 0 || !ev.isPrimary || !luta) return;
    ev.preventDefault();
    luta.arrasto = new Set([c.dataset.celula]);
    lancarEm(c.dataset.celula);
  });
  /* Arrastar lança um animal em cada novo lote percorrido. */
  document.addEventListener('pointermove', (ev) => {
    if (!luta || !luta.arrasto || !ev.isPrimary) return;
    const c = celulaEm(document.elementFromPoint(ev.clientX, ev.clientY));
    if (c && !luta.arrasto.has(c.dataset.celula)) { luta.arrasto.add(c.dataset.celula); lancarEm(c.dataset.celula); }
  });
  const soltar = () => { if (luta) luta.arrasto = null; };
  document.addEventListener('pointerup', soltar);
  document.addEventListener('pointercancel', soltar);
  document.addEventListener('keydown', (ev) => {
    if (!luta || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (ev.key === 'Escape') { terminar(); return; }
    const id = doExercito(luta.b)[Number(ev.key) - 1];
    if (id && !luta.repeticao && B.TROPAS[id].vagas <= luta.b.vagas) { luta.escolhida = id; atualizarTropas(); }
  });

  const quandoVisivel = () => { if (BL.estado && !document.body.classList.contains('na-entrada')) verificar(); };
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) quandoVisivel();
    else if (BL.estado && sessao() && !luta) publicar().catch(() => {});
  });
  window.addEventListener('hashchange', quandoVisivel);

  setInterval(() => {
    const el = document.querySelector('[data-folego]');
    if (el && BL.estado) el.textContent = textoFolego();
  }, 15000);

  /* A figura do animal também é usada no duelo de captura. */
  BL.batalha = { atacar, defesa, verificar, figura: sprite, ALTURA };
})();
