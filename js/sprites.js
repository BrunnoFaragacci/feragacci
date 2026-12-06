/* Desenhos da fazenda feitos com as figuras de js/figuras.js e js/animacoes.js: usados no campo, nas batalhas e nas listas. */
(function () {
  'use strict';

  const BL = window.BL;
  const FIGURAS = window.FIGURAS || {};
  const ANIMACOES = window.ANIMACOES || {};
  const n = (v) => +v.toFixed(2);
  const caminho = (id) => 'imagens/fazenda/' + id + '.webp';

  /* Retângulo ocupado por uma figura centralizada em x e apoiada em chao; "escala" é o tamanho de uma célula da folha. */
  function medida(id, escala, x = 0, chao = 0) {
    const [l, a] = FIGURAS[id];
    const w = l * escala / 100, h = a * escala / 100;
    return { x: x - w / 2, y: chao - h, w, h };
  }
  function figura(id, escala, x = 0, chao = 0, classe = '') {
    if (!FIGURAS[id]) return '';
    const m = medida(id, escala, x, chao);
    return '<image class="figura ' + classe + '" href="' + caminho(id) + '" x="' + n(m.x) + '" y="' + n(m.y) + '" width="' + n(m.w) + '" height="' + n(m.h) + '"/>';
  }
  const icone = (id, classe = '') => '<img class="ico ' + classe + '" src="' + caminho(id) + '" alt="" draggable="false">';

  /* ---------- Folhas de animação ---------- */
  /* "corpo": maior lado do personagem, em unidades do campo. O desenho começa parado (primeiro quadro da ação). */
  function folha(tipo, corpo, chao = 0) {
    const a = ANIMACOES[tipo], k = corpo / a.corpo;
    return '<svg class="quadros" data-folha="' + tipo + '" data-quadro="' + a.andar + '" x="' + n(-a.x * k) + '" y="' + n(chao - a.y * k) + '" width="' + n(a.l * k) +
      '" height="' + n(a.a * k) + '" viewBox="0 0 ' + a.l + ' ' + a.a + '" overflow="hidden" aria-hidden="true"><image href="imagens/' + tipo +
      '-anim.webp" x="' + -a.andar * a.l + '" width="' + a.l * (a.andar + a.golpe) + '" height="' + a.a + '"/></svg>';
  }
  function quadro(el, numero) {
    if (el.dataset.quadro === String(numero)) return;
    el.dataset.quadro = numero;
    el.firstChild.setAttribute('x', -numero * ANIMACOES[el.dataset.folha].l);
  }

  /* ---------- Itens do campo (o centro do lote fica em 0,0) ---------- */
  const ENFEITES = { flor: 52, arvore: 70, pinheiro: 70, lanterna: 62, barraca: 62, fonte: 66, estatua: 60, casa: 76 };
  const DEFESAS = { cerca: 64, torre: 76, canhao: 64 };
  const ANIMAIS = { galinha: 36, vaca: 52, ovelha: 46 };
  const BALANCAM = ['arvore', 'pinheiro', 'flor'];

  /* Fumaça de chaminé: três nuvens que sobem em sequência. */
  function fumaca(x, y) {
    return [0, 1, 2].map((i) => '<g transform="translate(' + n(x) + ',' + n(y) + ')"><circle class="fumaca" r="3.4" style="animation-delay:' + -i * 1.1 + 's"/></g>').join('');
  }

  function enfeite(id) {
    const escala = ENFEITES[id], chao = 13, m = medida(id, escala, 0, chao);
    let antes = '', depois = '';
    if (id === 'lanterna') antes = '<circle class="halo" cx="' + n(m.x + m.w * 0.27) + '" cy="' + n(m.y + m.h * 0.5) + '" r="' + n(m.h * 0.27) + '"/>';
    if (id === 'casa') depois = fumaca(m.x + m.w * 0.68, m.y + m.h * 0.08);
    if (id === 'fonte') {
      depois = [-17, -9, 9, 17, -13, 13].map((dx, i) => '<g transform="translate(0,' + n(m.y + m.h * 0.14) + ')"><circle class="gota" r="1.8" style="--dx:' + dx +
        'px;animation-delay:' + -i * 0.23 + 's"/></g>').join('');
    }
    return antes + figura(id, escala, 0, chao, BALANCAM.includes(id) ? 'balanca' : '') + depois;
  }

  /* Sentido da cerca conforme as vizinhas: ao longo das colunas ("x"), das linhas ("y") ou em canto ("canto:dx:dy").
     Uma cerca isolada acompanha a borda do terreno em que está. */
  function sentidoDaCerca(tem, x, y, colunas, linhas) {
    if (tem(x - 1, y) && tem(x + 1, y)) return 'x';
    if (tem(x, y - 1) && tem(x, y + 1)) return 'y';
    const dx = tem(x + 1, y) ? 1 : tem(x - 1, y) ? -1 : 0, dy = tem(x, y + 1) ? 1 : tem(x, y - 1) ? -1 : 0;
    if (dx && dy) return 'canto:' + dx + ':' + dy;
    if (dx || dy) return dy ? 'y' : 'x';
    return (x === 0 || x === colunas - 1) && y > 0 && y < linhas - 1 ? 'y' : 'x';
  }
  /* A figura da cerca segue as colunas; espelhada, segue as linhas. */
  function cerca(sentido = 'x') {
    const espelhar = (html, x = 0, y = 0) => '<g transform="translate(' + x + ',' + y + ') scale(-1,1)">' + html + '</g>';
    if (sentido === 'x') return figura('cerca', DEFESAS.cerca, 0, 13);
    if (sentido === 'y') return espelhar(figura('cerca', DEFESAS.cerca, 0, 13));
    const [, dx, dy] = sentido.split(':').map(Number), meia = figura('cerca', 46, 0, 12);
    const partes = [[dx * 6.5, '<g transform="translate(' + dx * 13 + ',' + dx * 6.5 + ')">' + meia + '</g>'], [dy * 6.5, espelhar(meia, -dy * 13, dy * 6.5)]];
    /* A metade mais ao fundo é desenhada primeiro. */
    return partes.sort((a, b) => a[0] - b[0]).map((p) => p[1]).join('');
  }

  /* ap: aparência escolhida pelo dono (entre as defesas, somente o cão de guarda tem mais de uma). */
  function defesa(id, nivel = 1, sentido, ap) {
    if (id === 'cerca') return cerca(sentido);
    if (id !== 'cao') return figura(id, DEFESAS[id], 0, 13);
    const a = aparenciaDe(id, nivel, ap);
    return '<g class="' + a.classe + '">' + BL.pose(a.id, 52, 11) + '</g>';
  }

  /* ---------- Animais de batalha: a aparência muda nos níveis 5, 10 e 15 ---------- */
  const POSES = window.POSES || {};
  /* Usa o desenho próprio da faixa de nível. Enquanto ele não existe, vale o anterior com um brilho na cor da faixa. */
  function aparenciaDe(tipo, nivel, ap) {
    let faixa = window.Fazenda.aparencia(nivel);
    /* A fusão já nasce com a aparência final. */
    if (window.Duelo.FUSOES[tipo]) return { id: tipo, faixa, classe: '' };
    /* Uma aparência anterior pode ser escolhida; as de níveis ainda não alcançados, não. */
    if (Number.isInteger(ap) && ap >= 0 && ap < faixa) faixa = ap;
    for (let k = faixa; k > 0; k--) {
      const id = tipo + '-' + k;
      if (ANIMACOES[id] || POSES[id]) return { id, faixa, classe: k === faixa ? '' : 'brilho-' + faixa };
    }
    return { id: tipo, faixa, classe: faixa ? 'brilho-' + faixa : '' };
  }
  /* Imagem do personagem para as listas: o primeiro quadro parado da aparência atual.
     Em RECORTE, o trecho mostrado (início e largura) quando uma lança comprida deixaria o corpo pequeno. */
  const RECORTE = { cabra: [0, 184], 'galo-1': [24, 202], 'galo-2': [34, 190], 'cabra-2': [74, 164], 'galo-3': [38, 190], 'cabra-3': [79, 164], 'touro-3': [57, 160], boitata: [48, 164], onca: [0, 180], jacare: [6, 178], mico: [4, 176], guara: [22, 180] };
  function personagem(tipo, nivel = 1, classe = '', ap) {
    const a = aparenciaDe(tipo, nivel, ap), folhaDele = ANIMACOES[a.id], pose = POSES[a.id];
    const d = folhaDele || pose;
    if (!d) return icone(tipo, 'retrato ' + classe);
    const x = folhaDele ? -folhaDele.andar * d.l : 0, largura = d.l * (folhaDele ? folhaDele.andar + folhaDele.golpe : pose.n);
    const [de, largo] = RECORTE[a.id] || [0, d.l];
    return '<svg class="personagem ' + a.classe + ' ' + classe + '" viewBox="' + de + ' 0 ' + largo + ' ' + d.a + '" overflow="hidden" aria-hidden="true"><image href="imagens/' + a.id +
      (folhaDele ? '-anim' : '-poses') + '.webp" x="' + x + '" width="' + largura + '" height="' + d.a + '"/></svg>';
  }

  /* ---------- Escolha da aparência dos próprios animais ---------- */
  /* Sem escolha (undefined), vale a mais recente liberada pelo nível. */
  const meuBicho = (id) => (BL.estado.fazenda.bichos || {})[id];
  const escolhida = (id) => (meuBicho(id) || {}).ap;
  const meu = (id, nivel, classe) => personagem(id, nivel, classe, escolhida(id));
  function escolher(id, faixa) {
    const b = meuBicho(id);
    if (!b) return;
    const liberada = window.Fazenda.aparencia(window.Fazenda.nivelDoItem(b));
    if (!Number.isInteger(faixa) || faixa < 0 || faixa > liberada) return;
    /* Quem fica com a mais recente continua recebendo as próximas. */
    if (faixa === liberada) delete b.ap;
    else b.ap = faixa;
    BL.estado.vila.mexido = Date.now();
    BL.salvar();
  }
  const NOMES_DE_APARENCIA = ['Original', 'Nível 5', 'Nível 10', 'Nível 15'];
  /* Botões das aparências, a partir do nível 5. "atributo": o da tela que trata o toque. */
  function aparencias(id, nivel, atributo) {
    const liberada = window.Fazenda.aparencia(nivel);
    if (!liberada) return '';
    const atual = aparenciaDe(id, nivel, escolhida(id)).faixa;
    return '<div class="aparencias" role="group" aria-label="Aparência"><small>Aparência:</small>' + NOMES_DE_APARENCIA.map((nome, k) =>
      '<button type="button" class="botao pequeno ' + (k === atual ? 'azul' : 'contorno') + '" ' + atributo + '="aparencia" data-id="' + id + ':' + k + '" aria-pressed="' + (k === atual) + '"' +
      (k > liberada ? ' disabled' : '') + '>' + nome + '</button>').join('') + '</div>';
  }

  /* Colmeia com três abelhas em voo. */
  const colmeia = () => figura('colmeia', 66, 0, 12) +
    [1, 2, 3].map((i) => '<g class="abelha a' + i + '">' + figura('abelhinha', 68, 0, 4) + '</g>').join('');

  const animal = (id) => (id === 'abelha' ? colmeia() : folha(id, ANIMAIS[id], 7));

  /* Quatro pés de uma cultura; estagio: muda, broto ou maduro. */
  const PES = [[1, -9], [-21, 1], [21, 1], [0, 11]];
  function cultura(id, estagio) {
    const nome = estagio === 'maduro' ? 'planta-' + id : estagio === 'broto' ? 'broto-' + id : 'muda';
    const escala = estagio === 'maduro' ? 40 : estagio === 'broto' ? 34 : 26;
    return PES.map(([x, y], i) => '<g transform="translate(' + x + ',' + y + ')"><g class="pe pe' + i + '">' + figura(nome, escala, 0, 5) + '</g></g>').join('');
  }

  /* Imagem parada de um animal, enfeite ou defesa para as listas. */
  const retrato = (id) => icone(id === 'abelha' ? 'colmeia' : id, 'retrato');

  BL.sprites = { figura, medida, icone, folha, quadro, fumaca, enfeite, defesa, animal, colmeia, cultura, retrato, aparenciaDe, personagem, sentidoDaCerca, escolhida, escolher, meu, aparencias };
})();
