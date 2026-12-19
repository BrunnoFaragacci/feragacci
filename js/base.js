/* Utilitários, estado salvo, sons, mascote e diálogos. */
(function () {
  'use strict';

  const BL = window.BL = {};

  /* ---------- Utilitários ---------- */
  BL.embaralhar = function (lista) {
    const a = lista.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  BL.amostra = (lista, n) => BL.embaralhar(lista).slice(0, n);
  BL.escapar = (t) => String(t).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  BL.el = function (html) {
    const t = document.createElement('template');
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  };
  const dois = (n) => String(n).padStart(2, '0');
  BL.dia = (d = new Date()) => d.getFullYear() + '-' + dois(d.getMonth() + 1) + '-' + dois(d.getDate());
  BL.somarDias = function (chave, n) {
    const [a, m, d] = chave.split('-').map(Number);
    return BL.dia(new Date(a, m - 1, d + n));
  };
  BL.diasEntre = function (de, ate) {
    const p = (c) => { const [a, m, d] = c.split('-').map(Number); return Date.UTC(a, m - 1, d); };
    return Math.round((p(ate) - p(de)) / 86400000);
  };
  /* ---------- Estado ---------- */
  /* Até 30/11/2026 o jogo tinha outro nome: o que foi salvo com ele passa para os nomes atuais. */
  const NOME_ANTERIOR = 'brunnolingo.';
  try {
    Object.keys(localStorage).filter((k) => k.startsWith(NOME_ANTERIOR)).forEach((k) => {
      const nova = 'feragacci.' + k.slice(NOME_ANTERIOR.length);
      if (localStorage.getItem(nova) !== null) return;
      localStorage.setItem(nova, localStorage.getItem(k));
      localStorage.removeItem(k);
    });
  } catch (e) { /* sem armazenamento */ }

  const CHAVE = 'feragacci.v1';
  function estadoInicial() {
    return {
      v: 1, nome: '', criado: BL.dia(),
      moedas: 500, itens: {}, personagem: BL.personagemPadrao(),
      /* Quem anda pela fazenda (ver BL.FAZENDEIROS em avatar.js). */
      fazendeiro: 'capi',
      diario: { data: BL.dia(), toques: 0 },
      /* Arena: bots vencidos na escada e resultados contra amigos (ver js/arena-regras.js). */
      arena: { degrau: 0, vitorias: 0, amigos: { v: 0, d: 0 }, derrotasEstreia: 0 },
      /* Guia de primeiras missões da Capi (ver js/fazenda.js): só para quem está começando.
         "encerrado" vale tanto para quem pulou quanto para quem terminou e comemorou. */
      guia: { encerrado: false, colhidas: 0, feitos: { colher: false, plantar: false, regar: false, duelo: false } },
      /* Itens dos animais (ver js/itens-regras.js). "presente": o baú grátis já foi aberto. */
      mochila: { essencia: 0, itens: {}, presente: false },
      /* Modo idle (ver js/vila.js). "predios" guarda somente os níveis comprados. */
      vila: {
        folhas: 40, predios: {}, armazem: 0, guardado: 0, guardadoMs: 0, coletadoEm: Date.now(),
        impulsoAte: 0, marcos: {}, presente: { data: '', dias: 0 }, mexido: 0,
        /* Construções em obra: término e nível a alcançar. */
        obras: {}
      },
      /* Fazenda (ver js/fazenda-regras.js). Os lotes iniciais são criados no primeiro uso. */
      fazenda: {
        criada: false, area: 0, xp: 0, adubo: 3, lotes: {}, celeiro: {},
        /* "bichos": animais de batalha capturados e os seus níveis. "culturas": níveis das plantações. */
        bichos: {}, culturas: {}, captura: { selvagem: '' },
        /* Reforma dos animais (ver Fazenda.reformular): feita uma só vez; "avisoReforma" guarda o aviso a mostrar. */
        reformulada: false, avisoReforma: '',
        /* Batalhas (ver js/batalha-regras.js). "ultimo": último ataque recebido já descontado. */
        guerra: { folego: 3, desde: 0, ultimo: 0, vitorias: 0, rivais: {} }
      },
      config: { som: true, musica: true, tema: 'auto' }
    };
  }

  function objeto(v) { return v && typeof v === 'object' && !Array.isArray(v); }

  /* Mescla o que foi salvo sobre o estado inicial, descartando tipos incompatíveis. */
  function mesclar(base, salvo) {
    if (!objeto(salvo)) return base;
    Object.keys(base).forEach((k) => {
      const b = base[k], s = salvo[k];
      if (s === undefined) return;
      if (objeto(b)) {
        if (!objeto(s)) return;
        base[k] = Object.keys(b).length ? mesclar(b, s) : s;
      } else if (Array.isArray(b)) {
        if (Array.isArray(s)) base[k] = s;
      } else if (typeof b === typeof s) {
        base[k] = s;
      }
    });
    return base;
  }

  /* Registros de versões anteriores que deixaram de ser usados. São mantidos como estão, para nada
     se perder do que já foi salvo. */
  const ANTIGOS = ['xp', 'xpPorDia', 'coracoes', 'coracaoEm', 'ofensiva', 'progresso', 'baus', 'palavras', 'erros', 'contadores', 'jogos'];

  /* Converte dados salvos (inclusive de versões anteriores) para o formato atual. */
  function normalizar(dados) {
    if (objeto(dados) && dados.moedas === undefined && typeof dados.gemas === 'number') dados = Object.assign({}, dados, { moedas: dados.gemas });
    const r = mesclar(estadoInicial(), dados);
    if (objeto(dados)) ANTIGOS.forEach((k) => { if (dados[k] !== undefined) r[k] = dados[k]; });
    /* Save anterior ao guia, já com progresso: o guia não aparece para quem já joga. */
    if (objeto(dados) && !objeto(dados.guia) &&
      (r.fazenda.xp > 0 || r.arena.degrau > 0 || r.vila.mexido > 0 ||
        Object.keys(r.itens).length > 0 || Object.keys(r.mochila.itens).length > 0 ||
        Object.keys(r.fazenda.celeiro).length > 0)) r.guia.encerrado = true;
    if (window.Fazenda) window.Fazenda.reformular(r);
    return r;
  }

  /* Antes da reforma dos animais, guarda no aparelho uma cópia dos dados que ainda os têm. */
  const temAnimaisAntigos = (d) => !!window.Fazenda && objeto(d) && objeto(d.fazenda) && !d.fazenda.reformulada && objeto(d.fazenda.bichos) &&
    Object.keys(window.Fazenda.ANTIGOS).some((id) => Object.prototype.hasOwnProperty.call(d.fazenda.bichos, id));
  function copiaDaReforma(chave, dados) {
    if (!temAnimaisAntigos(dados)) return false;
    if (!ler(chave + '.copia-reforma')) gravar(chave + '.copia-reforma', JSON.stringify(dados));
    return true;
  }

  /* Cada conta tem a sua cópia no aparelho; sem conta, usa-se a chave original. */
  let perfil = null, gravado = '';
  const chaveDe = (id) => (id ? CHAVE + '.u.' + id : CHAVE);
  const ler = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const gravar = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* sem armazenamento */ } };

  BL.perfilAtual = () => perfil;
  BL.existePerfil = (id) => !!ler(chaveDe(id));
  BL.espiar = (id) => { const d = ler(chaveDe(id)); return d ? normalizar(d) : null; };
  BL.meta = () => Object.assign({ versao: 0, pendente: false }, ler(chaveDe(perfil) + '.meta'));
  BL.definirMeta = (m) => gravar(chaveDe(perfil) + '.meta', JSON.stringify(m));

  BL.carregar = function (id) {
    perfil = id || null;
    const salvo = ler(chaveDe(perfil)), reformou = copiaDaReforma(chaveDe(perfil), salvo);
    BL.estado = normalizar(salvo);
    gravado = salvo ? JSON.stringify(BL.estado) : '';
    /* Progresso anterior à vila: grava já, para o relógio da produção não reiniciar a cada abertura. */
    if (salvo && !salvo.vila) gravar(chaveDe(perfil), gravado);
    /* A reforma dos animais também é gravada na hora e, havendo conta, enviada ao servidor. */
    if (reformou) {
      gravar(chaveDe(perfil), gravado);
      if (perfil) BL.definirMeta(Object.assign(BL.meta(), { pendente: true }));
    }
  };
  BL.salvar = function () {
    /* No modo game master, repõe os saldos e encerra as esperas antes de gravar (ver js/mestre.js). */
    if (BL.antesDeSalvar) BL.antesDeSalvar();
    const texto = JSON.stringify(BL.estado);
    if (texto === gravado) return;
    /* Um estado recém-criado ainda não é uma alteração a enviar. */
    const novo = gravado === '';
    gravado = texto;
    gravar(chaveDe(perfil), texto);
    if (perfil && !novo) {
      BL.definirMeta(Object.assign(BL.meta(), { pendente: true }));
      if (BL.aoSalvar) BL.aoSalvar();
    }
  };

  /* Há algo que valha a pena preservar neste estado? */
  BL.temProgresso = (e) => !!e && (e.vila.mexido > 0 || e.arena.degrau > 0 || Object.keys(e.itens).length > 0 || Object.keys(e.mochila.itens).length > 0);

  /* Une dois históricos sem perder itens, animais nem vitórias. O saldo vem do aparelho usado por
     último; em caso de empate, vale o segundo. */
  BL.unir = function (local, remoto) {
    const recente = local.vila.mexido > remoto.vila.mexido ? local : remoto;
    const antiga = recente === local ? remoto : local;
    const r = JSON.parse(JSON.stringify(recente));
    if (window.Itens) window.Itens.unir(r, antiga);
    const maiores = (a, b) => Object.keys(b).forEach((k) => { a[k] = Math.max(Number(a[k]) || 0, Number(b[k]) || 0); });
    Object.assign(r.itens, antiga.itens);
    maiores(r.arena.amigos, antiga.arena.amigos);
    ['degrau', 'vitorias', 'derrotasEstreia'].forEach((k) => { r.arena[k] = Math.max(Number(r.arena[k]) || 0, Number(antiga.arena[k]) || 0); });
    if (antiga.diario.data === r.diario.data) r.diario.toques = Math.max(r.diario.toques, antiga.diario.toques);
    /* A fazenda acompanha o saldo de folhas, pois ambos mudam juntos. */
    const comFazenda = [recente, antiga];
    r.fazenda = JSON.parse(JSON.stringify((comFazenda[0].fazenda.criada ? comFazenda[0] : comFazenda[1]).fazenda));
    /* Animais capturados e níveis não se perdem: vale o maior de cada aparelho. */
    [local, remoto].forEach((lado) => {
      ['bichos', 'culturas'].forEach((grupo) => {
        Object.entries(lado.fazenda[grupo] || {}).forEach(([id, d]) => {
          const meu = r.fazenda[grupo][id];
          if (!meu || (Number(d.n) || 1) > (Number(meu.n) || 1)) r.fazenda[grupo][id] = Object.assign({}, d);
        });
      });
    });
    /* O que cada animal aprendeu no treino é somado; o treino em andamento é o do aparelho usado por último. */
    if (window.Treino) {
      Object.entries(r.fazenda.bichos || {}).forEach(([id, meu]) => {
        const copias = comFazenda.map((lado) => (lado.fazenda.bichos || {})[id]).filter(Boolean);
        if (copias.length) window.Treino.unir(meu, copias, copias[0]);
      });
    }
    maiores(r.vila.predios, antiga.vila.predios);
    r.vila.armazem = Math.max(r.vila.armazem, antiga.vila.armazem);
    Object.assign(r.vila.marcos, antiga.vila.marcos);
    if (antiga.vila.presente.data > r.vila.presente.data) r.vila.presente = Object.assign({}, antiga.vila.presente);
    return r;
  };

  /* Aplica dados vindos do servidor. Com "unirAoAtual", combina-os com o que há no aparelho. */
  BL.receber = function (dados, unirAoAtual, enviar) {
    const reformou = copiaDaReforma(chaveDe(perfil), dados);
    const recebido = normalizar(dados);
    if (reformou) enviar = true;
    BL.estado = unirAoAtual ? BL.unir(BL.estado, recebido) : recebido;
    const texto = JSON.stringify(BL.estado);
    gravado = texto;
    gravar(chaveDe(perfil), texto);
    if (enviar) BL.definirMeta(Object.assign(BL.meta(), { pendente: true }));
  };

  BL.importar = function (texto) {
    const dados = JSON.parse(texto);
    if (!objeto(dados) || dados.v !== 1 || !objeto(dados.vila)) throw new Error('Arquivo inválido');
    if (temAnimaisAntigos(dados)) gravar(chaveDe(perfil) + '.copia-reforma', JSON.stringify(dados));
    BL.estado = normalizar(dados);
    BL.atualizarDia();
    BL.salvar();
  };
  BL.zerar = function () {
    const nome = BL.estado.nome;
    BL.estado = estadoInicial();
    if (perfil) BL.estado.nome = nome;
    BL.salvar();
  };

  /* Vira o dia: reinicia os limites diários. */
  BL.atualizarDia = function () {
    const e = BL.estado, hoje = BL.dia();
    if (e.diario.data !== hoje) e.diario = { data: hoje, toques: 0 };
    BL.salvar();
  };

  /* ---------- Mascote: Capi, a capivara ---------- */
  /* Figuras em imagens/capi, geradas por ferramentas/icones.py. Na pose normal, a figura de olhos fechados alterna para piscar. */
  const POSES_CAPI = ['normal', 'feliz', 'triste', 'comemorando', 'acenando', 'falando', 'pensando', 'lendo'];
  BL.mascote = function (humor = 'normal', tamanho = 96) {
    const pose = POSES_CAPI.includes(humor) ? humor : 'normal';
    const figura = (nome, classe) => '<image class="' + classe + '" href="imagens/capi/' + nome + '.webp" width="120" height="120"/>';
    return '<svg class="mascote capi-' + pose + '" viewBox="0 0 120 120" width="' + tamanho + '" height="' + tamanho + '" role="img" aria-label="Capi, a capivara">' +
      (pose === 'normal' ? figura('normal', 'aberto') + figura('piscando', 'fechado') : figura(pose, 'inteira')) + '</svg>';
  };

  /* Ícones da interface (imagens/icones). São decorativos: o texto ao redor informa o sentido. */
  /* Selo de um elemento (ver js/duelo-regras.js). "curto": somente o ícone. */
  BL.elemento = function (el, curto) {
    const m = window.Duelo.ELEMENTOS[el];
    return '<em class="selo-el" style="--el:' + m.cor + '" title="Elemento: ' + m.nome + '">' + m.icone + (curto ? '' : ' ' + m.nome) + '</em>';
  };
  BL.elementosDe = (id, curto) => window.Duelo.elementosDe(id).map((el) => BL.elemento(el, curto)).join(' ');
  /* Contra quem o elemento rende mais e contra quem rende menos. */
  BL.afinidade = function (el) {
    const todos = window.Duelo.ELEMENTOS, m = todos[el];
    if (!m.vence) return 'sem vantagem nem desvantagem';
    const algoz = Object.keys(todos).find((x) => todos[x].vence === el);
    return 'forte contra ' + todos[m.vence].icone + ' ' + todos[m.vence].nome + ' e fraco contra ' + todos[algoz].icone + ' ' + todos[algoz].nome;
  };

  BL.icone = (nome) => '<img class="ic" src="imagens/' + (/^(nav|hud)-/.test(nome) ? 'interface' : 'icones') + '/' + nome + '.webp" alt="" draggable="false">';

  /* ---------- Personagens com folha de poses (js/poses.js) ---------- */
  /* O personagem fica com "altura" unidades, centralizado em x = 0 e com os pés em y = chao. Sem folha, retorna vazio. */
  BL.pose = function (id, altura, chao) {
    const p = window.POSES && window.POSES[id];
    if (!p) return '';
    const k = altura / p.corpo, n = (v) => v.toFixed(2);
    return '<svg class="pose pose-' + id + '" x="' + n(-p.x * k) + '" y="' + n(chao - p.y * k) + '" width="' + n(p.l * k) + '" height="' + n(p.a * k) +
      '" viewBox="0 0 ' + p.l + ' ' + p.a + '" overflow="hidden" aria-hidden="true"><image href="imagens/' + id + '-poses.webp" width="' + p.l * p.n + '" height="' + p.a +
      '" style="--l:' + p.l + 'px"/></svg>';
  };

  /* ---------- Confete ---------- */
  BL.confete = function () {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const c = BL.el('<canvas class="confete" aria-hidden="true"></canvas>');
    document.body.appendChild(c);
    c.width = innerWidth; c.height = innerHeight;
    const x = c.getContext('2d');
    const cores = ['#58cc02', '#1cb0f6', '#ffc800', '#ff4b4b', '#ce82ff', '#ff9600'];
    const pecas = Array.from({ length: 140 }, () => ({
      x: Math.random() * c.width, y: -Math.random() * c.height * 0.7,
      vx: Math.random() * 3 - 1.5, vy: 2 + Math.random() * 4,
      a: Math.random() * 6, va: Math.random() * 0.3 - 0.15,
      t: 6 + Math.random() * 7, cor: cores[Math.floor(Math.random() * cores.length)]
    }));
    const fim = Date.now() + 3200;
    (function quadro() {
      x.clearRect(0, 0, c.width, c.height);
      pecas.forEach((p) => {
        p.x += p.vx; p.y += p.vy; p.a += p.va;
        x.save(); x.translate(p.x, p.y); x.rotate(p.a);
        x.fillStyle = p.cor; x.fillRect(-p.t / 2, -p.t / 4, p.t, p.t / 2); x.restore();
      });
      if (Date.now() < fim) requestAnimationFrame(quadro); else c.remove();
    })();
  };

  /* ---------- Janela de diálogo ---------- */
  /* "conteudo" aparece acima do título (ilustrações); "corpo", entre o texto e os botões. */
  BL.dialogo = function ({ titulo, texto = '', conteudo = '', corpo = '', botoes }) {
    return new Promise((resolver) => {
      const antes = document.activeElement;
      const d = BL.el('<div class="veu" role="dialog" aria-modal="true"><div class="dialogo">' + conteudo +
        '<h2></h2><p></p>' + corpo + '<div class="dialogo-botoes"></div></div></div>');
      d.querySelector('h2').textContent = titulo;
      d.querySelector('p').textContent = texto;
      botoes.forEach((b) => {
        const botao = BL.el('<button type="button" class="botao ' + (b.classe || '') + '"></button>');
        botao.textContent = b.rotulo;
        if (b.icone) botao.insertAdjacentHTML('afterbegin', BL.icone(b.icone) + ' ');
        botao.disabled = !!b.desativado;
        botao.addEventListener('click', () => { d.remove(); if (antes && antes.focus) antes.focus(); resolver(b.valor); });
        d.querySelector('.dialogo-botoes').appendChild(botao);
      });
      document.body.appendChild(d);
      const primeiro = d.querySelector('.dialogo-botoes button:not(:disabled)');
      if (primeiro) primeiro.focus({ preventScroll: true });
    });
  };

  BL.aviso = function (texto) {
    const a = BL.el('<div class="aviso" role="status"></div>');
    a.textContent = texto;
    document.body.appendChild(a);
    setTimeout(() => a.remove(), 2800);
  };
})();
