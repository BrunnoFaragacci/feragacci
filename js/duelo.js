/* Duelo de um contra um: captura, Arena (contra os bots e contra um amigo em tempo real) e combate livre do
   campo de treino. As regras ficam em duelo-regras.js, batalha-regras.js e arena-regras.js; os efeitos, em
   duelo-efeitos.js; as salas, em rede.js. */
(function () {
  'use strict';

  const BL = window.BL;
  const F = window.Fazenda;
  const B = window.Batalha;
  const D = window.Duelo;
  const I = window.Itens;
  const T = window.Treino;
  const A = window.Arena;
  const S = BL.sprites;
  const G = D.GOLPES_ESPECIAIS;
  const calmo = matchMedia('(prefers-reduced-motion: reduce)');
  /* Ampliação das figuras em relação ao campo de batalha das fazendas. */
  const ESCALA = 2;
  const CONTAGEM = 1.6;
  /* Contra um amigo: intervalo entre os envios da luta e tempos sem notícia que encerram o contato, em ms. */
  const ENVIO = 75, SILENCIO_NA_LUTA = 10000, SILENCIO_NA_SALA = 20000;
  const SVG = 'http://www.w3.org/2000/svg';
  /* Cor dos riscos de lançamento, cor dos números de dano e som de cada golpe. */
  const ESTILO = {
    agua: ['125,211,252', '#7dd3fc', 'jato'], clones: ['196,181,253', '#c4b5fd', 'clone'], fogo: ['253,186,116', '#fdba74', 'fogo'],
    gelo: ['207,250,254', '#a5f3fc', 'gelo'], pedras: ['253,230,138', '#fcd34d', 'pedras'], investida: ['241,245,249', '#e2e8f0', 'desvio'],
    descarga: ['254,240,138', '#fde047', 'raio'], raio: ['254,240,138', '#fde047', 'raio'], rolamento: ['253,215,170', '#fdba74', 'terra'],
    redemoinho: ['186,236,255', '#7dd3fc', 'jato'], escavar: ['214,178,120', '#fcd34d', 'terra'], lancachamas: ['253,186,116', '#fb923c', 'fogo'],
    salto: ['220,252,231', '#86efac', 'desvio'], turbilhao: ['253,186,116', '#fb923c', 'vento'], orbes: ['233,213,255', '#d8b4fe', 'orbe'],
    drenar: ['254,205,211', '#fda4af', 'dreno'], esfera: ['196,181,253', '#c4b5fd', 'mente'], psiquico: ['251,207,232', '#f9a8d4', 'mente'],
    telecinese: ['245,208,254', '#f0abfc', 'mente'], tempestade: ['231,229,228', '#e7e5e4', 'vento'], transformacao: ['254,240,138', '#fde047', 'evolucao'],
    tronco: ['231,196,150', '#fcd34d', 'terra'], espirito: ['187,247,208', '#86efac', 'cura'], grito: ['254,202,202', '#fca5a5', 'grito'],
    tornado: ['226,232,240', '#e2e8f0', 'vento'], reflexo: ['224,242,254', '#bae6fd', 'espelho'], flechas: ['254,243,199', '#fde68a', 'vento'],
    veneno: ['190,242,100', '#bef264', 'jato'], barril: ['253,215,170', '#fdba74', 'pedras'], anzol: ['226,232,240', '#e2e8f0', 'desvio'],
    feixe: ['254,215,170', '#fb923c', 'fogo'], canhao: ['207,250,254', '#7dd3fc', 'explosao'], couraca: ['254,240,138', '#fde047', 'raio'],
    manto: ['221,214,254', '#c4b5fd', 'clone'], disparada: ['254,240,138', '#fde047', 'terra'], machado: ['226,232,240', '#e2e8f0', 'desvio'],
    porquinho: ['251,207,232', '#f9a8d4', 'porco'], vendaval: ['167,243,208', '#a7f3d0', 'vento'], mardechamas: ['253,186,116', '#fb923c', 'fogo'],
    bote: ['199,210,254', '#a5b4fc', 'desvio'], trombadagua: ['125,211,252', '#7dd3fc', 'jato'], pancada: ['254,240,138', '#fde047', 'raio'], laminagiratoria: ['254,205,211', '#fda4af', 'desvio'],
    mare: ['125,211,252', '#5eead4', 'jato'], uivo: ['254,240,138', '#fde047', 'raio'], cortes: ['254,202,202', '#fca5a5', 'desvio'], julgamento: ['233,213,255', '#d8b4fe', 'mente'],
    cristais: ['199,210,254', '#a5b4fc', 'vento'], erupcao: ['253,186,116', '#fb923c', 'terra']
  };
  /* Sinais exibidos no placar enquanto os efeitos temporários durarem. */
  const EFEITOS_NO_PLACAR = { reflexo: '🪞 reflexo', grito: '📣 enfurecido', couraca: '🛡️ couraça', manto: '🫥 invisível', porquinho: '🐷 porquinho', lento: '🧪 lento' };
  /* Porquinho que substitui a figura de quem foi amaldiçoado. */
  const PORQUINHO = '<g class="du-porco"><g stroke="#9d174d" stroke-width="3" stroke-linejoin="round">' +
    '<g fill="#db6a9c"><rect x="-34" y="-18" width="13" height="19" rx="5"/><rect x="-12" y="-16" width="13" height="17" rx="5"/><rect x="14" y="-18" width="13" height="19" rx="5"/></g>' +
    '<path d="M-48 -46q-18 -4 -10 -18q9 -4 6 8" fill="none" stroke="#db6a9c" stroke-width="5" stroke-linecap="round"/>' +
    '<ellipse cx="-6" cy="-40" rx="46" ry="30" fill="#f9a8d4"/><path d="M18 -82l4 -26 20 18zM50 -92l24 -12 -4 26z" fill="#f472b6"/>' +
    '<circle cx="40" cy="-60" r="29" fill="#fbcfe8"/><ellipse cx="58" cy="-52" rx="15" ry="12" fill="#f472b6"/></g>' +
    '<g fill="#500724"><circle cx="34" cy="-70" r="4"/><circle cx="52" cy="-72" r="4"/><circle cx="53" cy="-52" r="2.6"/><circle cx="64" cy="-52" r="2.6"/></g></g>';
  /* Nomes femininos, para dizer "dupla" ou "duplo" quando as cópias repetem o golpe. */
  const FEMININOS = ['fogo', 'gelo', 'pedras', 'descarga', 'escavar', 'orbes', 'esfera', 'telecinese', 'tempestade', 'flechas', 'veneno', 'disparada', 'porquinho', 'trombadagua', 'pancada', 'laminagiratoria', 'mare', 'cristais', 'erupcao'];
  /* Golpes que arremessam o alvo. */
  const ARREMESSAM = ['pedras', 'salto', 'escavar', 'tempestade'];
  const forma = (tipo) => G[tipo].forma;
  /* Os especiais das transformações aproveitam o desenho de outro golpe. */
  const visual = (tipo) => G[tipo].como || tipo;
  const esc = BL.escapar;
  const suave = (v) => { const t = Math.max(0, Math.min(1, v)); return t * t * (3 - 2 * t); };

  let duelo = null;
  /* Batalha automática: o jogo comanda o animal do jogador, como comanda o rival. Vale para as próximas lutas. */
  let automatico = false;
  const num = (n) => BL.vila.formatar(Math.floor(n));

  /* ---------- Cenário ---------- */
  function cenario() {
    const enfeites = [['arvore', 105, 62, 178], ['pinheiro', 96, 178, 150], ['flor', 38, 262, 170], ['pinheiro', 80, 352, 138], ['arvore', 88, 612, 140], ['flor', 34, 690, 166], ['pinheiro', 100, 786, 154],
      ['arvore', 112, 900, 186], ['flor', 36, 40, 532], ['flor', 30, 924, 540]];
    const tufos = Array.from({ length: 46 }, (_, i) => {
      const x = 24 + (i * 193) % 915, y = 175 + (i * 89) % 370;
      return '<path d="M' + x + ' ' + y + 'l4 -9 3 9 4 -7 2 7"/>';
    }).join('');
    return '<svg class="du-fundo" viewBox="0 0 960 560" aria-hidden="true"><defs>' +
      '<linearGradient id="du-grama" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5b9a34"/><stop offset=".35" stop-color="#85c647"/><stop offset="1" stop-color="#6fb23a"/></linearGradient>' +
      '<radialGradient id="du-areia"><stop offset="0" stop-color="#f1dba6"/><stop offset="1" stop-color="#d9b872"/></radialGradient></defs>' +
      '<rect width="960" height="560" fill="url(#du-grama)"/>' +
      '<ellipse cx="480" cy="372" rx="446" ry="180" fill="#5f9d33"/><ellipse cx="480" cy="366" rx="434" ry="172" fill="url(#du-areia)"/>' +
      '<g fill="none" stroke="#fff6d8" stroke-width="5" opacity=".75"><ellipse cx="480" cy="366" rx="392" ry="148"/><ellipse cx="480" cy="366" rx="94" ry="36"/><path d="M480 218V514"/></g>' +
      '<g fill="none" stroke="#4f8a2a" stroke-width="2.5" stroke-linecap="round" opacity=".55">' + tufos + '</g>' +
      enfeites.map(([id, escala, x, y]) => S.figura(id, escala, x, y)).join('') + '</svg>';
  }

  /* ---------- Escolha do animal e dos golpes ---------- */
  const meus = () => Object.keys(D.LUTADORES).filter((id) => F.temBicho(BL.estado, id));
  const nivelDe = (id) => F.nivelDoItem(BL.estado.fazenda.bichos[id]);
  const nomeDe = (id) => F.PERSONAGENS[id].nome;
  const sabidosDe = (id) => T.conhecidos(BL.estado.fazenda.bichos[id], id);
  const golpesDe = (id) => D.validarGolpes(BL.estado.fazenda.bichos[id].g, sabidosDe(id), nivelDe(id));
  const vagasDe = (id) => D.vagas(nivelDe(id));
  /* Animal escolhido para os duelos nas telas Animais e Batalhar. Não é guardado: sem escolha, vale o de nível mais alto. */
  let preferido = '';
  const escolhido = () => (preferido && meus().includes(preferido) ? preferido : meus().sort((a, b) => nivelDe(b) - nivelDe(a))[0]);
  const definirPreferido = (id) => { if (meus().includes(id)) preferido = id; };
  /* A batalha automática não existe entre amigos: lá, cada pessoa comanda o seu animal. */
  const podeAutomatico = () => duelo.modo !== 'amigo';

  function adversario() {
    const { modo, selvagem, bot, sala, anfitriao, amigo } = duelo;
    if (modo === 'captura') return '<div class="du-adversario">' + S.personagem(selvagem, 1, 'surge') + '<span>Adversário ' + BL.elementosDe(selvagem) + '</span></div>';
    if (modo === 'bot') {
      return '<div class="du-adversario">' + S.personagem(bot.id, bot.nivel, 'surge') + '<span>' + F.PERSONAGENS[bot.id].nome + ' · nível ' + bot.nivel + ' ' + BL.elementosDe(bot.id) + ' · ' + bot.golpes.map((g) => G[g].icone).join(' ') + '</span></div>';
    }
    const situacao = amigo ? '<b>' + esc(amigo.nome) + '</b> está na sala' + (amigo.pronto ? ' e já está pronto.' : '. Aguardando a escolha.')
      : anfitriao ? 'Envie o convite ao seu amigo e aguarde.' : 'Procurando a sala...';
    return '<div class="cartao du-sala"><p>Código da sala</p><p class="du-codigo">' + sala.codigo + '</p><p class="sub" role="status">' + situacao + '</p>' +
      (anfitriao && !amigo ? BL.arena.botoesConvite(sala.codigo) : '') + '</div>';
  }

  function botaoDeLutar() {
    const { modo, golpes, amigo, pronto, selvagem } = duelo;
    let rotulo = 'Lutar', bloqueado = golpes.length < vagasDe(duelo.animal), nota = '';
    if (modo === 'captura') {
      const custo = B.custoDaCaptura(BL.estado, selvagem), falta = custo - Math.floor(BL.estado.vila.folhas);
      rotulo = 'Lutar · ' + num(custo) + ' 🍃';
      bloqueado = bloqueado || falta > 0;
      nota = falta > 0 ? 'Faltam ' + num(falta) + ' 🍃 para tentar a captura.' : 'As folhas são cobradas ao começar, com vitória ou derrota.';
    } else if (modo === 'amigo') {
      rotulo = pronto ? 'Cancelar (aguardando o amigo)' : 'Estou pronto';
      bloqueado = bloqueado || !amigo;
      nota = 'A luta começa quando os dois estiverem prontos.';
    }
    return '<button type="button" class="botao du-lutar" data-duelo="lutar"' + (bloqueado ? ' disabled' : '') + '>' + rotulo + '</button>' + (nota ? '<p class="sub">' + nota + '</p>' : '');
  }

  function botaoAutomatico() {
    return '<div class="cartao du-forma"><button type="button" class="botao pequeno contorno du-auto" data-duelo="automatico" aria-pressed="' + automatico + '">🤖 Batalha automática: ' + (automatico ? 'ligada' : 'desligada') + '</button>' +
      '<p class="sub">Ligada, o jogo usa as habilidades, a transformação e o desvio no lugar do jogador. As recompensas são as mesmas. Também pode ser ligada ou desligada durante a luta.</p></div>';
  }

  const botaoDeVer = (id, rotulo) => '<button type="button" class="botao pequeno contorno du-ver" data-duelo="ver" data-id="' + id + '">▶ ' + rotulo + '</button>';

  function escolha() {
    const { animal, golpes } = duelo, vagas = vagasDe(animal), cheio = golpes.length >= vagas, sabidos = sabidosDe(animal), faltam = D.APRENDIVEIS.length - sabidos.length;
    const muda = D.TRANSFORMACOES[animal], final = G[muda.especial], passiva = D.PASSIVA_DE[animal];
    return '<div class="du-escolha">' + adversario() +
      '<h3>1. Escolha o seu animal</h3><div class="du-opcoes">' +
      meus().map((id) => {
        const n = nivelDe(id), a = D.atributos(id, n), b = I.bonusDe(BL.estado, id);
        return '<button type="button" class="cartela" data-duelo="animal" data-id="' + id + '" aria-pressed="' + (id === animal) + '">' + S.meu(id, n) + '<b>' + F.PERSONAGENS[id].nome + '</b>' + BL.elementosDe(id) + '<small>nível ' + n +
          '<br>❤️ ' + Math.round(a.vida * (1 + b.vida)) + ' · ⚔️ ' + Math.round(a.golpe * (1 + b.golpe)) + '</small>' + BL.itens.marcas(id) + '</button>';
      }).join('') + '</div>' +
      '<h3>2. Habilidades (' + golpes.length + ' de ' + vagas + ')</h3>' +
      '<p class="sub">O Ataque rápido está sempre equipado. Escolha ' + (vagas > 2 ? 'mais duas habilidades' : 'mais uma habilidade') + (vagas > 2 ? '.' : '; a segunda só abre no nível máximo (' + F.MAX_NIVEL + ').') + '</p><div class="du-golpes">' +
      sabidos.map((id) => {
        const g = G[id], n = golpes.indexOf(id), fixo = id === D.ATAQUE_RAPIDO;
        return '<div class="du-item"><button type="button" class="du-carta' + (fixo ? ' fixa' : '') + '" data-duelo="golpe" data-id="' + id + '" data-golpe="' + id + '" aria-pressed="' + (n >= 0) + '"' + (fixo || (n < 0 && cheio && vagas > 2) ? ' disabled' : '') + '>' +
          (n >= 0 ? '<i>' + (n + 1) + '</i>' : '') + '<span>' + g.icone + '</span><b>' + g.nome + '</b>' + BL.elemento(g.el) + '<small>' + g.resumo + '</small><u>⚡ ' + g.custo + '</u></button>' +
          botaoDeVer(id, 'Ver golpe') + '</div>';
      }).join('') + '</div>' +
      (cheio && vagas > 2 && sabidos.length > vagas ? '<p class="sub">Para trocar uma habilidade, toque primeiro em uma das escolhidas.</p>' : '') +
      (faltam ? '<p class="sub">Na ficha do animal, em Animais, é possível ensinar outras ' + faltam + ' habilidades.</p>' : '') +
      '<div class="cartao du-forma"><p><b>🧬 Passiva: ' + passiva.nome + '</b></p><p class="sub">' + D.PASSIVAS[passiva.tipo].resumo + ' Está sempre ativa.</p></div>' +
      (podeAutomatico() ? botaoAutomatico() : '') +
      '<div class="cartao du-forma"><p><b>✨ Transformação: ' + muda.nome + '</b></p><p class="sub">Com a barra de fúria cheia, o animal se transforma, causa 25% a mais de dano e libera ' +
      final.icone + ' <b>' + final.nome + '</b>, uma vez por luta.</p><div class="du-demo-acoes">' + botaoDeVer('transformacao', 'Ver transformação') + botaoDeVer(muda.especial, 'Ver especial') + '</div></div>' +
      '<p class="du-combos"><b>Combinações:</b> 👥 e depois um ataque · 💧 ou 🌊 e depois ❄️, ⚡ ou 🔆 · ❄️ e depois 🪨, 🔥, ♨️, 🦘, 🛞, 🪵, 🐎 ou 🪓 · 🌪️, 🔮, ✋, 🌬️ ou 🪝 e depois 🌀, ☄️ ou 🟣</p>' +
      '<p class="du-combos"><b>Elementos:</b> 💧 vence 🔥, que vence 🌑, que vence ⛰️, que vence ⚡, que vence 💧. O golpe com vantagem causa 25% a mais de dano; em desvantagem, 20% a menos. O golpe comum leva o elemento do animal.</p>' +
      botaoDeLutar() + '</div>';
  }

  function mostrarEscolha() {
    const corpoDaTela = duelo.tela.querySelector('.du-corpo'), foco = document.activeElement;
    const marcado = foco && corpoDaTela.contains(foco) ? '[data-duelo="' + foco.dataset.duelo + '"]' + (foco.dataset.id ? '[data-id="' + foco.dataset.id + '"]' : '') : '';
    corpoDaTela.innerHTML = escolha();
    if (marcado) { const el = corpoDaTela.querySelector(marcado); if (el && !el.disabled) el.focus({ preventScroll: true }); }
  }

  function escolherAnimal(id) {
    if (!F.temBicho(BL.estado, id)) return;
    duelo.animal = id;
    duelo.golpes = golpesDe(id);
    desistirDePronto();
    BL.som('toque');
    mostrarEscolha();
  }

  /* Assiste a um golpe sem escolhê-lo; havendo vaga, a demonstração permite colocá-lo. */
  function verGolpe(id) {
    const { golpes } = duelo, cabe = D.APRENDIVEIS.includes(id) && id !== D.ATAQUE_RAPIDO && !golpes.includes(id);
    demonstrar(duelo.animal, id, cabe ? 'Colocar no Feramon' : '', (colocar) => {
      if (colocar) {
        colocarGolpe(id);
        desistirDePronto();
      }
      mostrarEscolha();
    });
  }

  /* Com uma só vaga livre para escolher, a nova habilidade toma o lugar da anterior. */
  function colocarGolpe(id) {
    const { golpes } = duelo, vagas = vagasDe(duelo.animal);
    if (golpes.length >= vagas && vagas <= 2) golpes.splice(1, 1);
    if (golpes.length < vagas) golpes.push(id);
  }

  function marcarGolpe(id) {
    const { golpes } = duelo, n = golpes.indexOf(id);
    if (id === D.ATAQUE_RAPIDO) return;
    if (n >= 0) golpes.splice(n, 1);
    else colocarGolpe(id);
    desistirDePronto();
    BL.som('toque');
    mostrarEscolha();
  }

  /* ---------- Tela ---------- */
  function nomeNoPlacar(i, f) {
    const muda = f.transformado ? D.TRANSFORMACOES[f.id].nome : '';
    const animal = muda || (f.id === 'boneco' ? 'Boneco de treino' : nomeDe(f.id));
    if (duelo.modo === 'bot' && i) return duelo.bot.nome + ' · ' + animal;
    if (duelo.modo === 'amigo') return (i === duelo.eu ? 'Você' : duelo.amigo ? duelo.amigo.nome : 'Amigo') + ' · ' + animal;
    return duelo.modo === 'captura' && i && !muda ? animal + ' selvagem' : animal;
  }
  /* O nome é escrito depois, como texto, pois pode vir de outra pessoa. */
  function placar(i, f) {
    const boneco = f.id === 'boneco';
    return '<div class="du-lado' + (i ? ' ele' : '') + '" data-lado="' + i + '"><strong><span class="du-nome"></span>' + (boneco ? '' : ' <small>nível ' + Number(f.nivel) + '</small> ' + BL.elementosDe(f.id, true)) + '</strong>' +
      '<span class="du-barra vida" role="img"><i></i></span><span class="du-barra energia" aria-hidden="true"><i></i></span>' +
      (boneco ? '' : '<span class="du-barra furia" title="Fúria" aria-hidden="true"><i></i></span>') + '<span class="du-estados"></span></div>';
  }

  function criarTela(rotulo, titulo, sub) {
    const tela = BL.el('<div class="batalha-tela duelo" role="dialog" aria-modal="true" aria-label="' + rotulo + '"><div class="bt-caixa">' +
      '<header><button type="button" class="bt-fechar" data-duelo="sair" aria-label="Encerrar">✕</button><div><strong></strong><small></small></div></header>' +
      '<div class="du-corpo"></div></div></div>');
    tela.querySelector('header strong').textContent = titulo;
    tela.querySelector('header small').textContent = sub;
    document.body.appendChild(tela);
    document.body.classList.add('em-sessao');
    return tela;
  }

  /* Abre a escolha do animal e das habilidades. */
  function abrirEscolha(rotulo, titulo, sub, dados) {
    const tela = criarTela(rotulo, titulo, sub);
    /* Começa com o animal escolhido nas telas Animais e Batalhar (ou, sem escolha, o de nível mais alto). */
    const animal = escolhido();
    duelo = Object.assign({ tela, eu: 0, animal, golpes: golpesDe(animal), d: null }, dados);
    mostrarEscolha();
  }

  function enfrentarBot(n) {
    F.criar(BL.estado, Date.now());
    if (duelo || !A.liberado(BL.estado, n)) return;
    const bot = A.botPara(BL.estado, n), divisao = A.DIVISOES[bot.divisao];
    /* O duelo de estreia (Bento ainda não vencido) ganha dicas uma de cada vez. */
    const estreia = n === 0 && A.vencidos(BL.estado) === 0;
    abrirEscolha('Arena', bot.nome, divisao.icone + ' ' + divisao.nome + ' · adversário ' + (n + 1) + ' de ' + A.BOTS.length +
      (estreia && A.cansaco(BL.estado) ? ' · Bento está cansado: −' + A.cansaco(BL.estado) + '% de vida' : ''), { modo: 'bot', bot, estreia });
  }

  /* Figura de um lutador no campo. */
  function figuraDe(f, i) {
    /* No duelo entre amigos, a aparência de cada um vem junto com a luta; nos demais, só a do jogador é escolhida. */
    const ap = duelo.modo === 'amigo' ? f.ap : i === duelo.eu ? S.escolhida(f.id) : undefined;
    const g = document.createElementNS(SVG, 'g');
    g.setAttribute('class', 'du-lutador bt-' + f.id + ((window.ANIMACOES || {})[f.id] ? ' bt-video' : ''));
    const desenho = f.id === 'boneco' ? '<g class="bt-figura"><g transform="scale(1.4)">' + BL.treino.boneco() + '</g></g>'
      : '<g transform="translate(0,' + -11 * ESCALA + ') scale(' + ESCALA + ')">' + BL.batalha.figura(f.id, f.nivel, ap) + '</g>';
    g.innerHTML = '<ellipse class="du-sombra" cx="0" cy="0" rx="' + alturaDe(f) * 0.75 + '" ry="13"/><g class="du-pose">' + desenho + '<g class="du-espelho">' + PORQUINHO + '</g></g>';
    return g;
  }

  const seloDoBotao = (id) => (G[id].el === 'neutro' || G[id].icone === D.ELEMENTOS[G[id].el].icone ? '' : '<em class="du-el" title="Elemento: ' + D.ELEMENTOS[G[id].el].nome + '">' + D.ELEMENTOS[G[id].el].icone + '</em>');
  const rotuloDe = (id, curto) => seloDoBotao(id) + (curto ? '<span>' + G[id].icone + '</span><small>' + G[id].nome + '</small>'
    : '<span>' + G[id].icone + ' ' + G[id].nome + '</span><small>' + (id === 'transformacao' ? 'fúria cheia' : G[id].final ? 'uma vez' : '⚡ ' + G[id].custo));
  const teclaDe = (id, k) => rotuloDe(id, false) + '<kbd> · tecla ' + k + '</kbd></small>';
  const botaoDeGolpe = (id, k) => '<button type="button" class="du-botao golpe" data-duelo="especial" data-golpe="' + id + '" disabled><i></i><b hidden>Combo</b>' + teclaDe(id, k + 1) + '</button>';
  const botaoCurto = (id) => '<button type="button" class="du-botao golpe curto" data-duelo="especial" data-golpe="' + id + '" title="' + G[id].resumo + '" disabled><i></i><b hidden>Combo</b>' +
    rotuloDe(id, true) + '</button>';
  /* Depois da transformação, o mesmo botão passa a lançar o especial liberado. */
  const conteudoDaForma = (id, curto) => '<i></i><b hidden>Combo</b>' + (curto ? rotuloDe(id, true) : teclaDe(id, 4));
  const botaoDaForma = (curto) => '<button type="button" class="du-botao golpe transformar' + (curto ? ' curto' : '') + '" data-duelo="especial" data-golpe="transformacao" disabled>' +
    conteudoDaForma('transformacao', curto) + '</button>';
  const ESQUIVA = '<button type="button" class="du-botao esquiva" data-duelo="desviar"><i></i><span>💨 Desviar</span><small>salto<kbd> · D ou Espaço</kbd></small></button>';

  function comandos(d) {
    if (!d.treino) {
      return '<div class="du-comandos">' + d.lutadores[duelo.eu].golpes.map(botaoDeGolpe).join('') + botaoDaForma(false) + ESQUIVA + '</div>' +
        (duelo.estreia
          ? '<p class="bt-dica du-dica-estreia" role="status">Eles lutam sozinhos! Toque em Ataque rápido quando o botão acender.</p>'
          : '<p class="bt-dica">Os animais lutam sozinhos. Use as habilidades quando houver energia, transforme-se quando a fúria (barra vermelha) encher e desvie quando surgir o aviso vermelho. O rival traz ' +
            d.lutadores[1 - duelo.eu].golpes.map((g) => G[g].icone).join(' ') + '.</p>') +
        (podeAutomatico() && !d.amistoso ? '<button type="button" class="botao pequeno contorno du-auto" data-duelo="automatico" aria-pressed="' + automatico + '">🤖 Automático: ' + (automatico ? 'ligado' : 'desligado') + '</button>' : '');
    }
    const rival = (id, nome) => '<button type="button" class="botao pequeno ' + (d.treino === id ? 'azul' : 'contorno') + '" data-duelo="rival" data-id="' + id + '" aria-pressed="' + (d.treino === id) + '">' + nome + '</button>';
    return '<div class="du-livre"><div class="du-rivais"><span>Adversário:</span>' + rival('boneco', '🎯 Boneco') + rival('animal', '🐾 Animal que reage') + '</div>' + ESQUIVA + '</div>' +
      '<div class="du-paleta">' + (D.TRANSFORMACOES[d.lutadores[0].id] ? botaoDaForma(true) : '') + d.lutadores[0].golpes.map(botaoCurto).join('') + '</div>' +
      '<p class="bt-dica">Toque em uma habilidade para usá-la. Contra o animal que reage, desvie quando surgir o aviso vermelho.</p>';
  }

  function montar(d) {
    const tela = duelo.tela;
    tela.querySelector('.du-corpo').innerHTML =
      '<div class="du-placar">' + placar(0, d.lutadores[0]) + '<span class="du-relogio"></span>' + placar(1, d.lutadores[1]) + '</div>' +
      '<div class="du-palco"><div class="du-tremor">' + cenario() + '<canvas class="du-chao"></canvas><svg class="du-figuras" viewBox="0 0 960 560" role="img" aria-label="Arena do duelo"></svg><canvas class="du-frente"></canvas></div>' +
      '<div class="du-grito" aria-live="polite"></div></div>' + (duelo.modo === 'demo' ? painelDaDemonstracao() : comandos(d));
    const camada = tela.querySelector('.du-figuras');
    const figuras = d.lutadores.map((f, i) => { const g = figuraDe(f, i); camada.appendChild(g); return g; });
    Object.assign(duelo, {
      d, figuras, camada, copias: new Map(), contagem: d.treino ? 0.3 : CONTAGEM, acumulado: 0, tempo: 0, antes: performance.now(), depois: 0, anunciado: false, ameaca: false, grito: 0, tom: '',
      efeitos: BL.efeitosDoDuelo(tela.querySelector('.du-chao'), tela.querySelector('.du-frente'), () => calmo.matches),
      olhar: [1, -1], soma: [{ v: 0, t: -9 }, { v: 0, t: -9 }], golpeado: ['', ''], gelado: [false, false], acertos: [false, false], caiu: false
    });
  }

  /* ---------- Combate livre ---------- */
  function recomecar() {
    cancelAnimationFrame(duelo.pedido);
    const id = duelo.animal, nivel = nivelDe(id), rivais = Object.keys(D.LUTADORES).filter((r) => r !== id);
    montar(D.criar(id, nivel, rivais[Math.floor(Math.random() * rivais.length)], nivel, Math.random, [], duelo.treino, I.bonusDe(BL.estado, id)));
    gritar('Treine!', 0.8);
    desenhar(0);
    duelo.pedido = requestAnimationFrame(quadro);
  }

  /* aoSair: chamado quando o combate livre é encerrado. */
  function treinar(id, aoSair) {
    if (duelo || !F.temBicho(BL.estado, id)) return;
    const tela = criarTela('Combate livre', 'Combate livre', 'Todos os golpes liberados e energia sem fim. Nada é gasto.');
    tela.classList.add('livre');
    duelo = { tela, modo: 'treino', eu: 0, animal: id, treino: 'boneco', aoSair, d: null };
    recomecar();
  }

  /* ---------- Demonstração de um golpe ---------- */
  /* A pedido ("Ver golpe"), o golpe é mostrado em uma luta de ensaio, feita pelo mesmo motor do duelo.
     O que acontece em cada demonstração está em js/ensaio.js. */

  /* acao: rótulo do botão que confirma (vazio: somente assistir). aoFechar recebe se foi confirmado. */
  function demonstrar(id, golpe, acao, aoFechar) {
    const anterior = duelo, p = F.PERSONAGENS[id], g = G[golpe];
    if ((anterior && anterior.d) || !g || !F.temBicho(BL.estado, id)) return;
    const tela = criarTela('Demonstração do golpe', g.icone + ' ' + g.nome, 'Demonstração com ' + (p.fem ? 'a ' : 'o ') + p.nome.toLowerCase() + '. Nada é gasto.');
    tela.classList.add('demo');
    duelo = { tela, modo: 'demo', eu: 0, animal: id, golpe, acao, anterior, aoFechar, d: null };
    const nivel = nivelDe(id);
    montar(D.criar(id, nivel, id, nivel, Math.random, [], 'boneco', I.bonusDe(BL.estado, id)));
    duelo.ensaio = window.Ensaio.criar(duelo.d, golpe);
    legenda('Observe o golpe. A demonstração se repete.');
    desenhar(0);
    duelo.pedido = requestAnimationFrame(quadro);
  }

  function painelDaDemonstracao() {
    const g = G[duelo.golpe];
    const preco = duelo.golpe === 'transformacao' ? ' Exige a barra de fúria cheia.' : g.final ? ' Vale uma vez por luta, depois da transformação.' : ' Custa ⚡ ' + g.custo + ' de energia.';
    return '<div class="cartao du-demo"><p><b>Elemento do golpe:</b> ' + BL.elemento(g.el) + ' ' + BL.afinidade(g.el) + '.</p><p>' + g.resumo + preco +
      (duelo.golpe === 'clones' ? ' As cópias não ferem sozinhas: repetem o golpe seguinte, que mantém o próprio elemento.' : '') + '</p><p class="du-passo" role="status"></p></div>' +
      '<div class="du-demo-acoes">' + (duelo.acao ? '<button type="button" class="botao" data-duelo="colocar">' + duelo.acao + '</button>' : '') +
      '<button type="button" class="botao contorno" data-duelo="sair">Voltar</button></div>';
  }
  const legenda = (texto) => { duelo.tela.querySelector('.du-passo').textContent = texto; };

  /* Na sala com um amigo, a sala que está por baixo da demonstração. */
  const salaCoberta = () => (duelo && duelo.modo === 'demo' && duelo.anterior && duelo.anterior.modo === 'amigo' ? duelo.anterior : null);

  function fecharDemonstracao(colocar) {
    const antes = duelo;
    if (!antes || antes.modo !== 'demo') return;
    cancelAnimationFrame(antes.pedido);
    antes.tela.remove();
    duelo = antes.anterior;
    if (!duelo) document.body.classList.remove('em-sessao');
    antes.aoFechar(colocar);
  }

  function lutar() {
    if (!duelo || duelo.d || duelo.golpes.length !== vagasDe(duelo.animal) || !F.temBicho(BL.estado, duelo.animal)) return;
    const id = duelo.animal, golpes = duelo.golpes.slice();
    if (duelo.modo === 'captura') {
      /* O animal pode ter sido enfrentado em outro aparelho enquanto a escolha estava aberta. */
      if (B.selvagemDe(BL.estado) !== duelo.selvagem) { fechar(); return; }
      const r = B.pagarCaptura(BL.estado, Date.now());
      if (!r.ok) { BL.aviso(r.motivo); return; }
      duelo.pago = r.custo;
    }
    /* A escolha fica guardada para o próximo duelo deste animal. */
    BL.estado.fazenda.bichos[id].g = golpes;
    BL.salvar();
    BL.atualizarIndicadores();
    if (duelo.modo === 'amigo') { alternarPronto(); return; }
    const niveis = meus().map(nivelDe), media = niveis.reduce((t, n) => t + n, 0) / niveis.length;
    const bonus = I.bonusDe(BL.estado, id);
    comecar(duelo.modo === 'bot' ? D.criarContraBot(id, nivelDe(id), golpes, duelo.bot, Math.random, bonus)
      : D.criar(id, nivelDe(id), duelo.selvagem, media, Math.random, golpes, '', bonus));
  }

  /* Liga ou desliga o comando do jogo sobre o animal do jogador (nunca entre amigos nem no combate livre). */
  function aplicarAutomatico(d) {
    const f = d.lutadores[duelo.eu];
    if (d.treino || d.amistoso || duelo.modo === 'amigo' || duelo.modo === 'demo') return;
    f.ia = automatico ? D.IA_AUTOMATICA : null;
    f.pensando = null;
    f.proximo = '';
  }

  function alternarAutomatico() {
    automatico = !automatico;
    BL.som('toque');
    if (!duelo.d) { mostrarEscolha(); return; }
    aplicarAutomatico(duelo.d);
    const botao = duelo.tela.querySelector('[data-duelo="automatico"]');
    if (botao) {
      botao.setAttribute('aria-pressed', String(automatico));
      botao.textContent = '🤖 Automático: ' + (automatico ? 'ligado' : 'desligado');
    }
  }

  function comecar(d) {
    aplicarAutomatico(d);
    montar(d);
    duelo.tela.scrollTop = 0;
    gritar('Preparado?', CONTAGEM - 0.5);
    desenhar(0);
    duelo.pedido = requestAnimationFrame(quadro);
  }

  /* O anúncio de uma combinação não é encoberto por comentários comuns. */
  function gritar(texto, duracao = 1.1, tom = '') {
    if (duelo.grito > 0.25 && duelo.tom === 'combo' && !tom) return;
    const el = duelo.tela.querySelector('.du-grito');
    el.innerHTML = '<p class="' + tom + '"><b></b></p>';
    el.querySelector('b').textContent = texto;
    duelo.grito = duracao;
    duelo.tom = tom;
  }

  /* ---------- Geometria na tela ---------- */
  const alturaDe = (f) => (f.id === 'boneco' ? 72 : BL.batalha.ALTURA[f.id]);
  /* Altura do centro do corpo em relação aos pés. */
  const alturaDoCorpo = (f) => (alturaDe(f) * 0.5 + (f.voa ? 25 : 0)) * ESCALA;
  /* Quanto o animal está acima do chão: saltando, preso em uma esfera ou erguido pela mente. */
  function elevacao(f) {
    const m = f.manobra;
    if (m && visual(m.tipo) === 'salto') return Math.sin(Math.PI * Math.min(1, m.t / G[m.tipo].percurso)) * 250;
    if (f.estado !== 'preso') return 0;
    if (f.preso === 'mao') return 150 * suave(f.t / 0.7);
    return f.preso === 'esfera' ? 80 * suave(f.t / 0.5) + (calmo.matches ? 0 : Math.sin(f.t * 4) * 7) : 0;
  }
  const corpo = (f) => ({ x: f.x, y: f.y - alturaDoCorpo(f) - elevacao(f) });
  /* Corpo de quem lança um golpe: o próprio animal ou uma cópia. */
  const vulto = (dono, p) => ({ id: dono.id, voa: dono.voa, x: p.x, y: p.y });
  function direcao(de, para) {
    const dx = para.x - de.x, dy = para.y - de.y, n = Math.hypot(dx, dy) || 1;
    return { x: dx / n, y: dy / n, n };
  }
  /* Pontos de onde a água sai: um acima e outro abaixo da frente do animal. */
  function bocas(f, mira) {
    const o = corpo(f), u = direcao(f, mira);
    return [-1, 1].map((s) => ({ x: o.x + u.x * 52 - u.y * 40 * s, y: o.y + u.y * 28 + u.x * 40 * s - 8 }));
  }
  /* Onde a energia se acumula, conforme o golpe. */
  function pontosDaCarga(f, golpe) {
    const o = corpo(f), u = direcao(f, f.mira);
    if (golpe === 'agua') return bocas(f, f.mira);
    if (['fogo', 'lancachamas', 'raio', 'psiquico', 'canhao', 'feixe', 'anzol', 'machado'].includes(golpe)) return [{ x: o.x + u.x * 80, y: o.y + u.y * 40 - 10 }];
    if (golpe === 'gelo') return [{ x: f.x + u.x * 75, y: f.y + u.y * 35 - 18 }];
    if (['pedras', 'escavar', 'rolamento', 'salto', 'tronco', 'disparada'].includes(golpe)) return [{ x: f.x - 68, y: f.y - 6 }, { x: f.x + 68, y: f.y - 6 }];
    if (['tempestade', 'telecinese', 'esfera', 'orbes', 'tornado', 'flechas', 'veneno', 'barril', 'porquinho', 'espirito'].includes(golpe)) return [{ x: o.x, y: o.y - 105 }];
    return [{ x: o.x - 75, y: o.y }, { x: o.x + 75, y: o.y }];
  }
  const prolongar = (de, ate, mais) => { const u = direcao(de, ate); return { x: de.x + u.x * (u.n + mais), y: de.y + u.y * (u.n + mais) }; };

  /* ---------- Acontecimentos ---------- */
  function consumir() {
    const { d, efeitos, eu } = duelo, lote = d.eventos.splice(0);
    /* Quem criou a sala repassa os acontecimentos ao amigo. */
    if (duelo.modo === 'amigo' && duelo.anfitriao) duelo.saida.push(...lote);
    lote.forEach((e) => {
      const i = e.de !== undefined ? e.de : e.em, f = d.lutadores[i], doRival = e.de !== undefined && e.de !== eu;
      if (e.tipo === 'carga') {
        BL.som('carga');
        if (doRival && forma(e.golpe) !== 'apoio') gritar('Cuidado: ' + G[e.golpe].nome.toLowerCase() + '!', 0.9, 'perigo');
      } else if ((e.tipo === 'trava' || e.tipo === 'ligou') && doRival) {
        duelo.ameaca = true;
        gritar('Desvie!', 0.8, 'perigo');
      } else if (e.tipo === 'lancar') {
        duelo.acertos[e.de] = false;
        const o = corpo(f), g = G[e.golpe];
        BL.som(ESTILO[e.golpe][2]);
        efeitos.linhas(o.x, o.y, ESTILO[e.golpe][0]);
        efeitos.tremer(g.final ? 16 : 7);
        if (g.final) efeitos.piscar(0.6);
        if (['pedras', 'escavar', 'salto', 'rolamento'].includes(visual(e.golpe))) efeitos.vapor(f.x, f.y, 6, 50, '214,190,150');
        if (doRival) { if (g.final) gritar(g.nome + '!', 1.2, 'perigo'); return; }
        if (e.copias) gritar(g.nome + ' ' + (e.copias > 1 ? 'tripl' : 'dupl') + (FEMININOS.includes(e.golpe) ? 'a' : 'o') + '!', 1.4, 'combo');
        else gritar(g.nome + '!', g.final ? 1.3 : 0.9, g.final ? 'combo' : '');
      } else if (e.tipo === 'apoio') {
        const o = corpo(f), g = G[e.golpe];
        BL.som(ESTILO[e.golpe][2]);
        if (g.cura) {
          efeitos.cura(o.x, o.y);
          efeitos.numero(o.x, o.y - 60, '+' + (Number(e.valor) || 0), true, null, '#86efac');
        } else {
          efeitos.anel(o.x, o.y, 150, ESTILO[e.golpe][0], 0.55);
          efeitos.linhas(o.x, o.y, ESTILO[e.golpe][0]);
          if (e.golpe === 'manto') efeitos.fumaca(f.x, f.y);
        }
        gritar(doRival ? 'Rival: ' + g.nome + '!' : g.nome + '!', 1, doRival ? 'perigo' : '');
      } else if (e.tipo === 'refletiu') {
        const o = corpo(f);
        efeitos.anel(o.x, o.y, 170, '224,242,254', 0.5);
        efeitos.piscar(0.6);
        BL.som('espelho');
        gritar('Devolvido!', 1, doRival ? 'perigo' : 'combo');
      } else if (e.tipo === 'revide') {
        const o = corpo(d.lutadores[1 - e.de]);
        efeitos.relampago(corpo(f), o, 0.8, 0.6);
        BL.som('raio');
      } else if (e.tipo === 'enfeiticou') {
        const o = corpo(f);
        efeitos.fumaca(f.x, f.y);
        efeitos.anel(o.x, o.y, 130, '244,114,182', 0.5);
        BL.som('porco');
        gritar(e.em === eu ? 'Você virou porquinho!' : 'Porquinho!', 1.2, e.em === eu ? 'perigo' : 'combo');
      } else if (e.tipo === 'clones') {
        [0, -D.CLONES.afastamento, D.CLONES.afastamento].forEach((dy) => efeitos.fumaca(f.x, f.y + dy));
        BL.som('clone');
        gritar(doRival ? 'Qual é o verdadeiro?' : 'Clones!', 1, doRival ? 'perigo' : '');
      } else if (e.tipo === 'transformou') {
        const o = corpo(f), muda = D.TRANSFORMACOES[f.id];
        efeitos.transformar(o.x, o.y);
        efeitos.anel(o.x, o.y, 230, muda.cor, 0.7);
        BL.som('evolucao');
        BL.vibrar(80);
        duelo.grito = 0;
        gritar(doRival ? 'O rival virou ' + muda.nome + '!' : muda.nome + '!', 1.4, doRival ? 'perigo' : 'combo');
      } else if (e.tipo === 'sumiu') {
        efeitos.fumaca(e.x, e.y);
        BL.som('clone');
      } else if (e.tipo === 'contato') {
        const o = corpo(f);
        duelo.golpeado[e.em] = e.golpe;
        duelo.acertos[1 - e.em] = true;
        efeitos.impacto(visual(e.golpe), o.x, o.y, f);
        BL.som(visual(e.golpe) === 'orbes' ? 'orbe' : 'impacto');
        BL.vibrar(60);
      } else if (e.tipo === 'elemento') {
        const o = corpo(f), forte = e.af > 0;
        efeitos.numero(o.x, o.y - 100, forte ? 'Vantagem!' : 'Resistiu', false, 'elemento' + e.em, forte ? '#fde047' : '#cbd5e1');
      } else if (e.tipo === 'combo') {
        const c = D.COMBOS[e.golpe], alvo = corpo(d.lutadores[1 - e.de]);
        efeitos.anel(alvo.x, alvo.y, 190, '253,224,71', 0.6);
        efeitos.piscar(0.7);
        efeitos.tremer(18);
        /* Em golpes repetidos, como os orbes, o anúncio não se acumula. */
        if (duelo.tom === 'combo' && duelo.grito > 1) return;
        BL.som('combo');
        gritar(c.nome, 1.5, 'combo');
      } else if (e.tipo === 'choque') {
        efeitos.piscar(0.5);
        BL.som('choque');
        gritar('Choque de jatos!', 1.2, 'combo');
      } else if (e.tipo === 'rompeu') {
        const o = corpo(d.lutadores[e.em]);
        duelo.golpeado[e.em] = e.golpe;
        duelo.acertos[e.de] = true;
        efeitos.impacto(visual(e.golpe), o.x, o.y, d.lutadores[e.em]);
        efeitos.anel(o.x, o.y, 230, '255,255,255', 0.6);
        efeitos.vapor(o.x, o.y, 16, 90);
        efeitos.piscar(0.8);
        efeitos.tremer(22);
        BL.som('explosao');
      } else if (e.tipo === 'explosao') {
        efeitos.explosao(e.x, e.y);
        BL.som('explosao');
      } else if (e.tipo === 'erupcao') {
        if (e.golpe === 'barril') {
          efeitos.pedacos(e.x, e.y - 20, 16, 460, '160,101,47', 'pedra');
          efeitos.vapor(e.x, e.y - 20, 8, 50, '214,190,150');
          BL.som('queda');
        } else if (e.golpe === 'flechas') {
          efeitos.vapor(e.x, e.y, 6, 110, '214,190,150');
          efeitos.tremer(8);
          BL.som('toque');
        } else if (e.golpe === 'pedras') { efeitos.estouroDePedras(e.x, e.y); BL.som('explosao'); }
        else if (visual(e.golpe) === 'tempestade') {
          [-90, 0, 90].forEach((dx) => efeitos.estouroDePedras(e.x + dx, e.y));
          if (G[e.golpe].final) efeitos.explosao(e.x, e.y);
          efeitos.piscar(0.9);
          efeitos.tremer(26);
          BL.som('queda');
        } else efeitos.anel(e.x, e.y, G[e.golpe].raio * 1.3, ESTILO[e.golpe][0], 0.5);
      } else if (e.tipo === 'queda') {
        efeitos.estouroDePedras(e.x, e.y);
        if (visual(e.golpe) === 'salto') efeitos.anel(e.x, e.y, 200, '255,255,255', 0.55);
        BL.som('queda');
      } else if (e.tipo === 'reposto') {
        const o = corpo(f);
        efeitos.anel(o.x, o.y, 120, '134,239,172', 0.6);
      } else if (e.tipo === 'secou') {
        const alvo = d.lutadores[1 - e.de], tipo = visual(e.golpe);
        if (tipo === 'agua') {
          const o = corpo(alvo);
          if (e.acertou) { efeitos.vapor(o.x, o.y, 8); efeitos.gotas(o.x, o.y, 14, 360); } else efeitos.marca('poca', e.x, e.y);
        }
        if (tipo === 'lancachamas') efeitos.marca('queimado', e.x, e.y);
        if (e.copia || e.mudo || e.golpe === 'fogo' || duelo.acertos[e.de]) return;
        if (doRival) { duelo.ameaca = false; gritar('Ótimo!', 0.8); }
        else gritar('Errou!', 0.8, 'perigo');
      } else if (e.tipo === 'esquivou') {
        const o = corpo(f);
        efeitos.numero(o.x, o.y - 52, 'Esquivou!', false, null, '#93c5fd');
        efeitos.vapor(o.x, o.y, 3, 20);
      } else if (e.tipo === 'desvio') {
        if (!f.desvio) return;
        const { de, para } = f.desvio, u = direcao(de, para);
        efeitos.rastro(de.x, de.y - alturaDoCorpo(f), u.x * 520, u.y * 520);
        efeitos.vapor(de.x, de.y, 3, 20);
        BL.som('desvio');
      } else if (e.tipo === 'dano') {
        const o = corpo(f);
        if (e.especial) {
          /* Os danos especiais próximos no tempo são somados em um só número. */
          const soma = duelo.soma[e.em], golpe = duelo.golpeado[e.em];
          if (duelo.tempo - soma.t > 0.7) soma.v = 0;
          soma.v += Number(e.valor) || 0;
          soma.t = duelo.tempo;
          efeitos.numero(o.x, o.y - 52, '-' + soma.v, true, 'especial' + e.em, golpe && ESTILO[golpe][1]);
          if (golpe && visual(golpe) === 'agua') efeitos.gotas(o.x, o.y, 8, 300);
          efeitos.tremer(6);
        } else {
          efeitos.numero(o.x, o.y - 40, '-' + (Number(e.valor) || 0), false, null, e.af > 0 ? '#fde047' : e.af < 0 ? '#cbd5e1' : undefined);
          efeitos.estrela(o.x + duelo.olhar[e.em] * 40, o.y);
          const autor = d.lutadores[1 - e.em];
          if (autor.estado === 'golpe' && fluida(duelo.figuras[1 - e.em])) efeitos.vapor(autor.x, autor.y, 6, 44, '214,190,150');
          efeitos.tremer(4);
          BL.som('toque');
        }
      }
    });
  }

  /* ---------- Desenho de cada quadro ---------- */
  /* Folhas de movimento fluido (js/animacoes.js) recebem também o movimento do corpo. */
  const fluida = (g) => { const video = g && g.querySelector('[data-anim]'); return !!video && !!window.ANIMACOES[video.dataset.anim].fluido && !calmo.matches; };
  /* No golpe fluido, o corpo recua, dispara, achata no impacto e volta.
     Cada linha: instante, avanço, altura, giro, largura e altura do corpo. */
  const INVESTIDA = [[0, 0, 0, 0, 1, 1], [0.28, -16, 0, -6, 1.06, 0.92], [0.52, 50, -14, 8, 0.95, 1.05], [0.64, 54, 0, 5, 1.08, 0.9], [0.84, 12, -6, -3, 0.97, 1.03], [1, 0, 0, 0, 1, 1]];
  function investida(k) {
    const i = Math.max(1, INVESTIDA.findIndex((q) => q[0] >= k)), a = INVESTIDA[i - 1], b = INVESTIDA[i];
    const p = (k - a[0]) / (b[0] - a[0]), m = p * p * (3 - 2 * p);
    return a.map((v, j) => v + (b[j] - v) * m);
  }

  /* p: o animal ou a cópia desenhada, que pode estar em um avanço próprio. */
  function quadroDoAnimal(g, f, fase, p) {
    /* Congelado, o animal permanece no mesmo quadro. */
    if (f.estado === 'congelado') return;
    const { tempo } = duelo, video = g.querySelector('[data-anim]'), m = p.manobra;
    const lancando = f.estado === 'lancando' && forma(f.especial) !== 'apoio';
    const rolando = !!m && m.tipo === 'rolamento';
    if (video) {
      const a = window.ANIMACOES[video.dataset.anim];
      const golpe = (k) => a.andar + Math.max(0, Math.min(a.golpe - 1, Math.floor(k * a.golpe)));
      let n = 0;
      if (calmo.matches) n = 0;
      else if (f.estado === 'golpe') n = golpe(f.t / D.GOLPE.duracao);
      else if (f.estado === 'carga') n = golpe(0.22 * Math.min(1, f.t / 0.4));
      else if (lancando && !rolando) n = golpe(0.55);
      else if (f.estado !== 'atingido' && (f.andando || f.voa || rolando || f.estado === 'desvio')) n = Math.floor((tempo * 1000 * (f.estado === 'desvio' || rolando ? 1.8 : 1) + fase * 410) % a.ciclo / a.ciclo * a.andar);
      video.firstChild.setAttribute('x', -n * a.l);
      return;
    }
    /* Animais com quatro poses: parado, parado em movimento, preparo e bote. */
    const imagem = g.querySelector('.pose image');
    if (!imagem) return;
    let n;
    if (f.estado === 'golpe') n = f.t < 0.12 ? 2 : f.t < 0.36 ? 3 : 0;
    else if (f.estado === 'carga') n = 2;
    else if (lancando || f.estado === 'desvio') n = 3;
    else n = calmo.matches || f.estado === 'atingido' ? 0 : Math.floor(tempo / (f.andando ? 0.16 : 0.55) + fase) % 2;
    imagem.style.transform = 'translateX(' + -n * g.querySelector('.pose').viewBox.baseVal.width + 'px)';
  }

  /* p: onde desenhar (o próprio animal ou uma cópia, que repete a pose). */
  function desenharAnimal(g, i, p, fase) {
    const { d, olhar, tempo } = duelo, f = d.lutadores[i], m = p.manobra;
    const lado = olhar[i], meio = alturaDoCorpo(f);
    let dx = 0, dy = 0, giro = 0, ex = 1, ey = 1, roda = 0, oculto = false;
    if (m) {
      const k = Math.min(1, m.t / G[m.tipo].percurso), arco = Math.sin(Math.PI * k);
      if (m.tipo === 'investida' || m.tipo === 'disparada') { ex = 1.3; ey = 0.82; giro = lado * 9; }
      else if (m.tipo === 'rolamento') { roda = calmo.matches ? 0 : lado * k * 1080; ex = ey = 0.82; }
      else if (visual(m.tipo) === 'salto') { dy = -250 * arco; giro = lado * (k * 50 - 15); }
      else { oculto = k > 0.12 && k < 0.95; dy = k <= 0.12 ? k / 0.12 * 34 : 0; ey = k <= 0.12 ? 1 - k * 3 : 1; }
    } else if (f.estado === 'golpe' && fluida(g)) {
      const [, avanco, alto, tombo, largo, esticado] = investida(Math.min(1, f.t / D.GOLPE.duracao));
      dx = lado * avanco; dy = alto; giro = lado * tombo; ex = largo; ey = esticado;
    } else if (f.estado === 'golpe') {
      const k = Math.sin(Math.PI * Math.min(1, f.t / D.GOLPE.duracao));
      dx = lado * 46 * k; dy = -14 * k; giro = lado * 7 * k;
    } else if (f.estado === 'carga') {
      const k = Math.min(1, f.t / G[f.especial].carga);
      dx = -lado * 14 * k + (calmo.matches ? 0 : Math.sin(tempo * 70) * 3 * k); ex = 1 + 0.08 * k; ey = 1 - 0.08 * k;
    } else if (f.estado === 'lancando') {
      const k = Math.sin(Math.PI * Math.min(1, f.t / f.dura)), tipo = forma(f.especial);
      if (tipo === 'jato' || tipo === 'continuo') { dx = -lado * 24 + (calmo.matches ? 0 : Math.sin(tempo * 80) * 3); giro = -lado * 6; }
      else if (['bola', 'dreno', 'orbes', 'rolo', 'anzol', 'bumerangue', 'bando'].includes(tipo)) { dx = lado * 24 * k; giro = lado * 9 * k; }
      /* Gelo e pedras: o animal salta e golpeia o chão. */
      else if (tipo === 'trilha' || f.especial === 'pedras') { dy = -36 * k; giro = lado * 10 * k; ex = 1 + 0.05 * k; }
      /* Redemoinho: o animal gira; descarga: treme. */
      else if (visual(f.especial) === 'redemoinho') { ex = calmo.matches ? 1 : Math.cos(f.t * 22); dy = -20 * k; }
      else if (tipo === 'area' || tipo === 'nuvem') { dy = -24 * k; ey = 1 + 0.1 * k; giro = -lado * 8 * k; }
      else if (visual(f.especial) === 'descarga') { dx = calmo.matches ? 0 : Math.sin(tempo * 90) * 6; ex = ey = 1 + 0.1 * k; }
    } else if (f.estado === 'preso') {
      dy = -elevacao(f);
      if (!calmo.matches) { giro = Math.sin(tempo * (f.preso === 'giro' ? 20 : 8)) * (f.preso === 'mao' ? 20 : 12); dx = Math.sin(tempo * 31) * 3; }
    } else if (f.estado === 'atingido') {
      dx = calmo.matches ? 0 : Math.sin(tempo * 65) * (f.feridas.length ? 8 : 3); giro = -lado * (f.feridas.length ? 15 : 6);
      if (duelo.golpeado[i] && ARREMESSAM.includes(visual(duelo.golpeado[i]))) { const k = Math.sin(Math.PI * Math.min(1, f.t / 0.65)); dy = -95 * k; giro = -lado * 28 * k; }
      else if (duelo.golpeado[i] === 'telecinese') { dy = -150 * Math.max(0, 1 - f.t / 0.12); giro = -lado * 30 * Math.max(0, 1 - f.t / 0.5); }
    } else if (f.estado === 'desvio') {
      const k = Math.sin(Math.PI * Math.min(1, f.t / D.DESVIO.duracao));
      dy = -44 * k; ex = 1 - 0.1 * k; ey = 1 + 0.1 * k;
    }
    /* Fora das ações, o corpo fluido balança a cada passo e respira quando parado. */
    if (!m && f.vida > 0 && fluida(g) && !['golpe', 'carga', 'lancando', 'preso', 'atingido', 'desvio', 'congelado'].includes(f.estado)) {
      const a = window.ANIMACOES[g.querySelector('[data-anim]').dataset.anim];
      if (f.andando) dy = -3 * (1 - Math.cos((tempo * 1000 + fase * 410) / a.ciclo * 4 * Math.PI));
      else ey = 1 + 0.012 * Math.sin(tempo * 5 + fase);
    }
    if (f.transformado) {
      const cresce = 1 + 0.3 * Math.max(0, Math.min(1, (d.passos - f.transformadoEm) * D.PASSO / 0.4));
      ex *= cresce; ey *= cresce;
    }
    if (f.vida <= 0) {
      const k = Math.min(1, duelo.depois / 0.5);
      dx = 0; dy = 4 * k; giro = -lado * 24 * k; ex = 1 + 0.12 * k; ey = 1 - 0.32 * k;
    }
    g.setAttribute('transform', 'translate(' + p.x.toFixed(1) + ',' + p.y.toFixed(1) + ')');
    const pose = g.querySelector('.du-pose');
    pose.setAttribute('transform', 'translate(' + dx.toFixed(1) + ',' + dy.toFixed(1) + ') ' + (roda ? 'rotate(' + roda.toFixed(1) + ',0,' + -meio.toFixed(1) + ') translate(0,' + (-meio * (1 - ey)).toFixed(1) + ') ' : '') +
      'rotate(' + giro.toFixed(1) + ') scale(' + ex.toFixed(3) + ',' + ey.toFixed(3) + ')');
    pose.style.visibility = oculto ? 'hidden' : '';
    const sombra = g.querySelector('.du-sombra');
    sombra.style.visibility = oculto ? 'hidden' : '';
    sombra.setAttribute('transform', 'scale(' + Math.max(0.45, 1 + Math.min(0, dy) / 400).toFixed(2) + ')');
    const virar = g.querySelector('.bt-figura');
    virar.setAttribute('transform', lado < 0 ? 'scale(-1,1)' : '');
    g.querySelector('.du-espelho').setAttribute('transform', 'scale(' + (lado < 0 ? -1.25 : 1.25) + ',1.25)');
    g.classList.toggle('andando', f.andando);
    g.classList.toggle('atingido', f.estado === 'atingido' && (!!f.feridas.length || f.t < 0.2));
    g.classList.toggle('congelado', f.estado === 'congelado');
    g.classList.toggle('preso', f.estado === 'preso' && f.preso !== 'giro');
    g.classList.toggle('evoluido', !!f.transformado);
    g.classList.toggle('saltando', f.estado === 'desvio');
    g.classList.toggle('porco', f.porquinho > 0);
    /* Invisível: o próprio animal fica translúcido; o rival quase desaparece. */
    g.classList.toggle('sumido', f.manto > 0 && f.vida > 0 && i === duelo.eu);
    g.classList.toggle('invisivel', f.manto > 0 && f.vida > 0 && i !== duelo.eu);
    quadroDoAnimal(g, f, fase, p);
  }

  function desenharLutadores() {
    const { d, figuras, copias, olhar, camada } = duelo, vistas = new Set(), ordem = [];
    d.lutadores.forEach((f, i) => {
      const outro = d.lutadores[1 - i];
      const lancado = f.estado === 'lancando' && d.ataques.find((a) => a.de === i && !a.copia);
      const mira = f.manobra ? f.manobra.destino : lancado ? lancado.mira : f.estado === 'carga' && forma(f.especial) !== 'apoio' ? f.mira : outro;
      if (!['desvio', 'congelado', 'preso'].includes(f.estado) && Math.abs(mira.x - f.x) > 12) olhar[i] = mira.x < f.x ? -1 : 1;
      desenharAnimal(figuras[i], i, f, i);
      ordem.push([f.y, figuras[i]]);
      f.clones.forEach((c) => {
        const chave = i + ':' + c.n;
        let g = copias.get(chave);
        if (!g) { g = figuraDe(f, i); g.classList.add('du-clone'); camada.appendChild(g); copias.set(chave, g); }
        vistas.add(chave);
        desenharAnimal(g, i, c, i + c.n);
        ordem.push([c.y, g]);
      });
    });
    copias.forEach((g, chave) => { if (!vistas.has(chave)) { g.remove(); copias.delete(chave); } });
    /* Quem está mais abaixo no campo fica à frente. */
    const naOrdem = ordem.sort((a, b) => a[0] - b[0]).map((o) => o[1]);
    if (naOrdem.some((g, n) => camada.children[n] !== g)) naOrdem.forEach((g) => camada.appendChild(g));
  }

  /* Ponto à frente do corpo de onde partem os feixes. */
  function saidaDe(f, mira) {
    const o = corpo(f), u = direcao(f, mira);
    return { x: o.x + u.x * 62, y: o.y + u.y * 30 - 6 };
  }
  const entre = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });

  /* Dois jatos que se encontram no meio do caminho. */
  function desenharChoque(c) {
    const { d, efeitos, tempo } = duelo, lados = [c.a, c.b].map((a) => d.lutadores[a.de]);
    const pontas = [saidaDe(lados[0], lados[1]), saidaDe(lados[1], lados[0])], meio = entre(pontas[0], pontas[1], D.encontro(c, c.a));
    [c.a, c.b].forEach((a, i) => {
      const tipo = visual(a.tipo);
      if (tipo === 'raio') efeitos.relampago(pontas[i], meio, 1);
      else if (tipo === 'lancachamas') efeitos.torrente(pontas[i], meio, 1, tempo);
      else efeitos.feixe(pontas[i], meio, tipo, tipo === 'agua' ? 46 : 58, 1, tempo, tipo === 'psiquico');
    });
    efeitos.clarear(meio.x, meio.y, visual(c.a.tipo), visual(c.b.tipo), Math.min(1, c.t / 0.5), tempo);
  }

  function desenharAtaque(a) {
    if (a.choque) { if (a === a.choque.a) desenharChoque(a.choque); return; }
    const { d, efeitos, tempo } = duelo, dono = d.lutadores[a.de], alvo = d.lutadores[1 - a.de], g = G[a.tipo];
    const origem = vulto(dono, a.origem), porte = a.copia ? 0.65 : 1, tipo = visual(a.tipo);
    /* Feixes e esferas dos especiais das transformações são desenhados maiores. */
    const cheio = porte * (g.final ? 1.45 : 1);
    /* Aparece em "entra" segundos e some nos últimos "sai". */
    const forca = (entra, sai) => Math.max(0, Math.min(1, a.t / entra, (g.duracao - a.t) / sai));
    if (g.forma === 'rolo') {
      const u = direcao(a.origem, a.mira), ao = D.alcance(a);
      efeitos.tronco(a.origem.x + u.x * ao, a.origem.y + u.y * ao, u.x, ao / 60, forca(0.05, 0.25), porte);
    } else if (g.forma === 'anzol') {
      const u = direcao(a.origem, a.mira), ao = D.alcance(a), de = saidaDe(origem, a.mira);
      /* Preso o rival, a linha o acompanha; senão, a ponta segue o lançamento. */
      const k = Math.min(1, ao / u.n), altura = alturaDoCorpo(origem) * (1 - k) + alturaDoCorpo(alvo) * k;
      efeitos.anzol(de, { x: a.origem.x + u.x * ao, y: a.origem.y + u.y * ao - altura }, forca(0.02, 0.2));
    } else if (g.forma === 'bumerangue') {
      efeitos.machado(a.x === undefined ? a.origem.x : a.x, (a.y === undefined ? a.origem.y : a.y) - alturaDoCorpo(alvo), tempo * 22, porte * (g.final ? 2.3 : 1.1));
    } else if (g.forma === 'continuo') {
      if (!a.ligado) return;
      const cresce = (a.feitos || 0) / g.partes, de = saidaDe(vulto(dono, a.quem), a.mira);
      efeitos.feixe(de, corpo(alvo), 'feixe', (16 + 42 * cresce) * porte, 1, tempo * (1 + cresce * 2), false);
    } else if (g.forma === 'nuvem') {
      if (a.estourou) efeitos.nuvem(a.mira.x, a.mira.y, g.raio * porte, forca(g.atraso + 0.3, 0.6), tempo, a.n);
      else efeitos.barril(a.mira.x, a.mira.y - 40 - 200 * (1 - a.t / g.atraso), tempo * 6, 0.5);
    } else if (g.forma === 'bando') {
      if (a.t < 0) {
        if (a.ordem) return;
        const k = 1 + a.t / g.atraso, de = corpo(origem);
        efeitos.barril(de.x + (a.mira.x - de.x) * k, de.y + (a.mira.y - 30 - de.y) * k - Math.sin(Math.PI * k) * 170, k * 9, porte);
      } else if (a.estourou) {
        const pulo = calmo.matches ? 0 : Math.abs(Math.sin(tempo * 13 + a.ordem * 2)) * 9;
        efeitos.capivara(a.x, a.y, alvo.x < a.x ? -1 : 1, pulo, porte * 1.15);
      }
    } else if (g.forma === 'jato') {
      const acertou = a.atingidos.includes(alvo), longe = prolongar(a.origem, a.mira, 260);
      const destino = acertou ? corpo(alvo) : { x: longe.x, y: longe.y - alturaDoCorpo(alvo) };
      const saida = tipo === 'agua' ? corpo(origem) : saidaDe(origem, a.mira), inteiro = Math.hypot(destino.x - saida.x, destino.y - saida.y) || 1;
      const avanco = acertou ? 1 : Math.min(1, g.velocidade * a.t / inteiro), ponta = entre(saida, destino, avanco);
      if (tipo === 'agua') efeitos.jato(bocas(origem, a.mira), destino, avanco, forca(0.08, 0.2), tempo, porte * (g.final ? 2.2 : 1));
      else if (tipo === 'raio') (g.final ? [-70, 0, 70] : [0]).forEach((dy) => efeitos.relampago(saida, { x: destino.x, y: destino.y + dy }, forca(0.02, 0.25), cheio));
      else if (tipo === 'lancachamas') efeitos.torrente(saida, ponta, forca(0.1, 0.25), tempo, cheio);
      else efeitos.feixe(saida, ponta, tipo, (tipo === 'canhao' ? 112 : 64) * porte, forca(0.1, 0.2), tempo);
    } else if (g.forma === 'trilha') {
      efeitos.trilha(a.origem, a.mira, D.alcance(a), Math.min(1, (g.duracao - a.t) / 0.3), a.n, porte);
    } else if (g.forma === 'area') desenharArea(a, g, dono, alvo, porte);
    else if (g.forma === 'volta') {
      const raio = g.raio * porte * Math.min(1, a.t / g.abre);
      if (tipo === 'redemoinho') {
        efeitos.redemoinho(a.mira.x, a.mira.y, raio, forca(0.08, 0.25), tempo);
        if (g.congela) efeitos.redemoinho(a.mira.x, a.mira.y - 40, raio * 0.6, forca(0.08, 0.25), -tempo * 1.4);
      } else efeitos.descarga(a.mira.x, a.mira.y - 55, raio, forca(0.05, 0.2), tempo);
    } else if (g.forma === 'corpo') {
      const q = vulto(dono, a.quem), k = a.t / g.percurso;
      if (a.tipo === 'investida') efeitos.feixe(corpo(origem), corpo(q), 'investida', 50 * porte, 0.8, tempo, false);
      else if (a.tipo === 'disparada') { efeitos.feixe(corpo(origem), corpo(q), 'disparada', (24 + 60 * k) * porte, 0.85, tempo, false); efeitos.poeira(q.x, q.y); }
      else if (a.tipo === 'rolamento') { const o = corpo(q); efeitos.giro(o.x, o.y, 72 * porte, tempo); efeitos.poeira(q.x, q.y); }
      else if (a.tipo === 'escavar') { if (k > 0.08) efeitos.monte(q.x, q.y, tempo); }
      else if (k > 0.55 && Math.random() < 0.4) efeitos.poeira(a.destino.x, a.destino.y);
    } else if (g.forma === 'orbes') {
      if (a.t < 0) {
        /* Antes de partir, as esferas giram em torno de quem as criou. */
        const o = corpo(vulto(dono, a)), angulo = a.ordem * Math.PI * 2 / g.quantos + tempo * 4;
        efeitos.esfera(o.x + Math.cos(angulo) * 88 * porte, o.y - 35 + Math.sin(angulo) * 48 * porte, 13 * cheio, tempo, tipo);
      } else {
        const sobe = alturaDoCorpo(dono) + (alturaDoCorpo(alvo) - alturaDoCorpo(dono)) * Math.min(1, a.t / 0.25);
        efeitos.esfera(a.x, a.y - sobe, (a.tipo === 'porquinho' ? 24 : 16) * cheio, tempo, tipo);
      }
    } else if (g.forma === 'dreno') {
      if (a.ligado) efeitos.laco(corpo(vulto(dono, a.quem)), corpo(alvo), tempo, porte);
    } else if (!a.estourou) {
      const u = direcao(a.origem, a.mira), percorrido = D.alcance(a), k = Math.min(1, percorrido / u.n);
      const altura = alturaDoCorpo(origem) * (1 - k) + alturaDoCorpo(alvo) * k;
      efeitos.bola(a.origem.x + u.x * percorrido, a.origem.y + u.y * percorrido - altura, 24 * porte, tempo, a.mira.x - a.origem.x, a.mira.y - alturaDoCorpo(alvo) - (a.origem.y - alturaDoCorpo(origem)));
    } else {
      const idade = a.t - a.estourouEm;
      efeitos.chamas(a.mira.x, a.mira.y, D.CHAMAS.raio * 0.9 * porte, Math.min(1, idade / 0.15, (D.CHAMAS.duracao - idade) / 0.5), tempo, a.n);
    }
  }

  /* Golpes que acontecem sobre um ponto do campo. */
  function desenharArea(a, g, dono, alvo, porte) {
    const { efeitos, tempo } = duelo;
    const idade = a.estourou ? a.t - a.estourouEm : 0;
    const k = a.estourou ? idade / (g.duracao - g.atraso) : a.t / g.atraso - 1;
    const sumindo = Math.max(0, Math.min(1, idade / 0.2, (g.duracao - a.t) / 0.4));
    const preso = alvo.estado === 'preso' && a.atingidos.includes(alvo);
    if (visual(a.tipo) === 'tornado') {
      if (a.estourou) efeitos.tornado(a.mira.x, a.mira.y, g.raio * porte, sumindo, tempo);
      else efeitos.tornado(a.mira.x, a.mira.y, g.raio * 0.5 * porte, a.t / g.atraso * 0.6, tempo);
    } else if (a.tipo === 'flechas') {
      const proxima = a.onda || 0, falta = g.atraso + proxima * g.intervalo - a.t;
      if (proxima < g.ondas) efeitos.flechas(a.mira.x, a.mira.y, g.raio * porte, 1 - falta / g.intervalo, 1, a.n + proxima);
      if (proxima) efeitos.flechas(a.mira.x, a.mira.y, g.raio * porte, 1, Math.max(0, 1 - (a.t - a.estourouEm) / 0.45), a.n + proxima - 1);
    } else if (a.tipo === 'pedras') efeitos.erupcao(a.mira.x, a.mira.y, g.raio * porte, k, tempo, a.n);
    else if (visual(a.tipo) === 'tempestade') {
      efeitos.meteoros(a.mira.x, a.mira.y, g.raio * porte, k, tempo, a.n);
      /* Os meteoros do Touro de Magma deixam o chão em brasa. */
      if (g.final && a.estourou) efeitos.chamas(a.mira.x, a.mira.y, g.raio * 0.8 * porte, sumindo, tempo, a.n);
    }
    else if (visual(a.tipo) === 'turbilhao') {
      const p = preso ? alvo : a.mira;
      /* O especial do Boitatá deixa toda a área em chamas. */
      if (g.final && a.estourou) efeitos.chamas(a.mira.x, a.mira.y, g.raio * porte, sumindo, tempo, a.n);
      if (!a.estourou) efeitos.chamas(a.mira.x, a.mira.y, g.raio * 0.6 * porte, a.t / g.atraso, tempo, a.n);
      else efeitos.turbilhao(p.x, p.y, g.raio * 0.85 * porte, preso ? sumindo : Math.min(sumindo, 1 - idade / 0.9), tempo, a.n);
    } else if (a.tipo === 'esfera') {
      if (!a.estourou) return;
      const p = preso ? corpo(alvo) : { x: a.mira.x, y: a.mira.y - 90 };
      efeitos.prisao(p.x, p.y, (preso ? 105 : 80) * porte, preso ? sumindo : Math.min(sumindo, 1 - idade / 0.8), tempo);
    } else if (a.dano) {
      /* Telecinese: contorno no alvo erguido e em quem o ergue. */
      const o = corpo(alvo), meu = corpo(dono);
      efeitos.halo(o.x, o.y, 82 * porte, tempo);
      efeitos.halo(meu.x, meu.y, 48 * porte, tempo);
    }
  }

  /* Avisos vermelhos dos especiais do selvagem: a hora de desviar. */
  function avisos() {
    const { d, efeitos, tempo } = duelo, rival = 1 - duelo.eu, f = d.lutadores[rival], vermelho = '239,68,68';
    if (f.estado === 'carga' && f.travada) {
      const g = G[f.especial], area = (p, raio) => efeitos.area(p.x, p.y, raio, tempo, vermelho);
      const alem = { jato: 260, trilha: 140, anzol: 200, rolo: 320, bumerangue: g.alem }[g.forma];
      if (alem) {
        [f, ...f.clones].forEach((origem, n) => efeitos.mira(origem, prolongar(origem, f.mira, alem), g.largura * (n ? 0.8 : 1.5), tempo, vermelho));
      } else if (g.forma === 'volta') area(f, g.raio);
      else if (g.forma === 'corpo') {
        [f, ...f.clones].forEach((origem, n) => efeitos.mira(origem, prolongar(origem, f.mira, g.alem || 0), (g.largura || 26) * (n ? 0.6 : 1), tempo, vermelho));
        if (g.raio) area(f.mira, g.raio);
      } else {
        if (!['area', 'nuvem', 'bando'].includes(g.forma)) efeitos.mira(f, f.mira, ['dreno', 'continuo'].includes(g.forma) ? 18 : 34, tempo, vermelho);
        area(f.mira, g.raio || 60);
      }
    }
    d.ataques.forEach((a) => {
      const g = G[a.tipo];
      if (a.de !== rival || a.estourou || !g.raio || g.forma === 'volta') return;
      const p = g.forma === 'corpo' ? a.destino : a.mira;
      efeitos.area(p.x, p.y, g.raio * (a.copia ? 0.8 : 1), tempo, vermelho);
    });
  }

  function desenhar(dt) {
    const { d, efeitos, tela, tempo } = duelo, acabou = d.fim && duelo.depois > 0.6;
    desenharLutadores();

    efeitos.limpar(dt);
    efeitos.marcas();
    const escuro = Math.max(0,
      ...d.lutadores.map((f) => (f.estado === 'carga' && forma(f.especial) !== 'apoio' ? Math.min(1, f.t / 0.4) : 0)),
      ...d.ataques.map((a) => Math.min(1, (0.9 - a.t) / 0.25)));
    efeitos.escurecer(d.fim ? 0 : escuro);
    if (!d.fim) avisos();
    d.lutadores.forEach((f, i) => {
      const oculto = f.manto > 0 && i !== duelo.eu;
      if (f.energia >= 100 && !d.fim && !d.treino && !oculto) efeitos.aura(f, tempo);
      if (f.transformado && !d.fim && !oculto) efeitos.poder(f, alturaDe(f) * ESCALA * 1.4, tempo, D.TRANSFORMACOES[f.id].cor);
      if (f.estado === 'carga' && !d.fim) efeitos.carga(visual(f.especial), pontosDaCarga(f, visual(f.especial)), f.t / G[f.especial].carga, f, tempo);
      if (d.fim) return;
      const o = corpo(f), raio = alturaDe(f) * ESCALA * 0.75;
      if (f.molhado > 0) efeitos.pingar(o.x, o.y);
      /* De um rival invisível, nada o denuncia. */
      if (f.manto > 0 && i !== duelo.eu) return;
      if (f.reflexo > 0) efeitos.escudo(o.x, o.y, raio, tempo);
      if (f.couraca > 0) efeitos.arcos(o.x, o.y, raio * 0.9);
      if (f.grito > 0) efeitos.subindo(o.x, o.y, '248,113,113', 0.5);
      if (f.lento > 0) efeitos.subindo(o.x, o.y, '163,230,53', 0.3);
    });
    if (!acabou) d.ataques.forEach(desenharAtaque);
    d.lutadores.forEach((f, i) => {
      const gelado = f.estado === 'congelado' && f.vida > 0, altura = alturaDe(f) * ESCALA;
      if (gelado) efeitos.bloco(f.x, f.y - (f.voa ? 30 : 0), altura * 1.35, altura * 1.05, Math.min(1, 0.4 + f.t / 0.15, (f.dura - f.t) / 0.15 + 0.4));
      else if (duelo.gelado[i]) { const o = corpo(f); efeitos.pedacos(o.x, o.y, 18, 460, '207,250,254'); }
      duelo.gelado[i] = gelado;
    });
    const tremor = efeitos.particular(dt);
    tela.querySelector('.du-tremor').style.transform = 'translate(' + tremor.x.toFixed(1) + 'px,' + tremor.y.toFixed(1) + 'px)';
    atualizarPlacar();
  }

  function atualizarPlacar() {
    const { d, tela } = duelo;
    d.lutadores.forEach((f, i) => {
      const lado = tela.querySelector('[data-lado="' + i + '"]'), vida = lado.querySelector('.vida');
      const nome = lado.querySelector('.du-nome'), texto = nomeNoPlacar(i, f);
      if (nome.textContent !== texto) nome.textContent = texto;
      vida.firstChild.style.width = 100 * f.vida / f.total + '%';
      vida.classList.toggle('baixa', f.vida < f.total * 0.3);
      vida.setAttribute('aria-label', 'Vida: ' + Math.ceil(f.vida) + ' de ' + f.total);
      lado.querySelector('.energia').firstChild.style.width = f.energia + '%';
      const furia = lado.querySelector('.furia');
      if (furia) {
        furia.firstChild.style.width = (f.transformado ? 100 : f.furia) + '%';
        furia.classList.toggle('cheia', f.transformado || f.furia >= 100);
      }
      lado.classList.toggle('pronto', f.energia >= 100 && !d.treino);
      const estados = [f.estado === 'congelado' ? '❄️ congelado' : '', f.estado === 'preso' ? '⛓️ preso' : '', f.molhado > 0 ? '💧 molhado' : '', f.transformado ? '✨ transformado' : '',
        f.clones.length ? '👥 ' + f.clones.length + (f.clones.length > 1 ? ' clones' : ' clone') : '',
        ...Object.keys(EFEITOS_NO_PLACAR).map((k) => (f[k] > 0 ? EFEITOS_NO_PLACAR[k] : ''))].filter(Boolean).join(' · ');
      const el = lado.querySelector('.du-estados');
      if (el.textContent !== estados) el.textContent = estados;
    });
    tela.querySelector('.du-relogio').textContent = d.treino ? '∞' : Math.max(0, Math.ceil(D.DURACAO - d.passos * D.PASSO)) + ' s';

    const eu = d.lutadores[duelo.eu], ativo = !d.fim && duelo.contagem <= 0;
    const muda = tela.querySelector('.du-botao.transformar');
    if (muda) {
      const id = eu.transformado ? D.TRANSFORMACOES[eu.id].especial : 'transformacao';
      if (muda.dataset.golpe !== id) {
        muda.dataset.golpe = id;
        muda.title = G[id].resumo;
        muda.innerHTML = conteudoDaForma(id, muda.classList.contains('curto'));
      }
    }
    tela.querySelectorAll('.du-botao.golpe').forEach((botao) => {
      const id = botao.dataset.golpe, motivo = D.impedimento(d, duelo.eu, id), pode = ativo && !motivo;
      const cheio = id === 'transformacao' ? eu.furia : G[id].final ? (eu.usouEspecial ? 0 : 100) : 100 * eu.energia / G[id].custo;
      botao.disabled = !pode;
      botao.querySelector('i').style.width = Math.min(100, cheio) + '%';
      botao.classList.toggle('pronto', pode);
      /* Há combinação à vista: o rival está vulnerável ou há cópias para repetir o ataque. */
      const combo = ativo && forma(id) !== 'apoio' && (D.combina(d, duelo.eu, id) || eu.clones.length > 0);
      botao.querySelector('b').hidden = !combo;
      botao.classList.toggle('combo', combo && pode);
    });
    const esquiva = tela.querySelector('[data-duelo="desviar"]');
    /* A demonstração não tem comandos. */
    if (!esquiva) return;
    esquiva.disabled = !(ativo && (eu.estado === 'livre' || eu.estado === 'golpe') && eu.recarga <= 0);
    esquiva.querySelector('i').style.width = 100 * (1 - eu.recarga / D.DESVIO.recarga) + '%';
    const ele = d.lutadores[1 - duelo.eu];
    if (ele.estado !== 'carga' && !d.ataques.some((a) => a.de !== duelo.eu && (a.ligado && forma(a.tipo) === 'continuo' || a.t < Math.max(0.7, G[a.tipo].atraso || 0)))) duelo.ameaca = false;
    esquiva.classList.toggle('urgente', duelo.ameaca && !esquiva.disabled);
    /* Duelo de estreia: uma dica por vez, só a que serve agora. */
    if (duelo.estreia) {
      const dica = tela.querySelector('.du-dica-estreia');
      if (dica) {
        const segundo = eu.golpes[1];
        const texto = d.fim ? 'Luta encerrada.'
          : duelo.ameaca && !esquiva.disabled ? 'Desvie agora! Toque em Desviar para sair do golpe do Bento.'
          : !eu.transformado && eu.furia >= 100 ? 'A fúria encheu! Toque em Transformação para ficar mais forte.'
          : !eu.transformado && eu.furia >= 70 ? 'A barra vermelha é a fúria: quando encher, você poderá se transformar.'
          : segundo && ativo && !D.impedimento(d, duelo.eu, segundo)
            ? 'Sua energia liberou ' + G[segundo].nome + ': toque no botão para usar.'
            : 'Eles lutam sozinhos! Toque em Ataque rápido quando o botão acender.';
        if (dica.textContent !== texto) dica.textContent = texto;
      }
    }
  }

  const convidado = () => duelo.modo === 'amigo' && !duelo.anfitriao;

  /* Entre uma mensagem e outra, o convidado continua o movimento por conta própria, por pouco tempo.
     Quem decide o resultado é o aparelho de quem criou a sala. */
  function adiantar(dt) {
    const { d } = duelo;
    duelo.acumulado += dt;
    while (duelo.acumulado >= D.PASSO && duelo.adiante < 0.2) {
      D.avancar(d);
      d.eventos = [];
      if (d.fim) Object.assign(d, { fim: false, vencedor: null, porTempo: false });
      duelo.acumulado -= D.PASSO;
      duelo.adiante += D.PASSO;
    }
    duelo.acumulado = Math.min(duelo.acumulado, D.PASSO);
  }

  function anunciar(d) {
    duelo.grito = 0;
    if (d.vencedor === duelo.eu) gritar('Você venceu!', 3);
    else if (d.vencedor < 0) gritar('Empate!', 3);
    else gritar(d.porTempo && !d.amistoso ? 'O tempo acabou!' : 'Você perdeu!', 3, 'perigo');
  }

  function quadro(agora) {
    if (!duelo || !duelo.d) return;
    const dt = Math.max(0, Math.min(0.1, (agora - duelo.antes) / 1000));
    duelo.antes = agora;
    duelo.tempo += dt;
    if (duelo.modo === 'amigo' && agora - duelo.noticia > SILENCIO_NA_LUTA) { perderAmigo('A conexão com o seu amigo foi perdida.'); return; }
    const { d } = duelo;
    if (duelo.grito > 0 && (duelo.grito -= dt) <= 0) duelo.tela.querySelector('.du-grito').innerHTML = '';
    if (duelo.contagem > 0) {
      duelo.contagem -= dt;
      if (duelo.contagem <= 0 && !d.treino) gritar('Lutem!', 0.7);
    } else if (!d.fim) {
      if (duelo.modo === 'demo') {
        const texto = window.Ensaio.avancar(duelo.ensaio, dt);
        if (texto) legenda(texto);
      }
      if (convidado()) adiantar(dt);
      else {
        duelo.acumulado += dt;
        while (duelo.acumulado >= D.PASSO && !d.fim) { D.avancar(d); consumir(); duelo.acumulado -= D.PASSO; }
      }
    }
    if (duelo.modo === 'amigo' && duelo.anfitriao) transmitir(agora);
    if (d.fim) {
      if (!duelo.anunciado) { duelo.anunciado = true; anunciar(d); }
      else {
        duelo.depois += dt;
        const caido = d.vencedor >= 0 ? d.lutadores[1 - d.vencedor] : null;
        if (caido && caido.vida <= 0 && !duelo.caiu) { duelo.caiu = true; duelo.efeitos.vapor(caido.x, caido.y - 20, 8); duelo.efeitos.tremer(8); }
        if (duelo.depois > 1.8) { terminar(); return; }
      }
    }
    desenhar(dt);
    duelo.pedido = requestAnimationFrame(quadro);
  }

  /* ---------- Comandos e resultado ---------- */
  function comandar(acao, golpe) {
    if (!duelo || !duelo.d || duelo.contagem > 0 || duelo.modo === 'demo') return;
    if (convidado()) { enviar({ t: 'cmd', acao, golpe }); BL.vibrar(15); return; }
    const feito = acao === 'desviar' ? D.desviar(duelo.d, duelo.eu) : D.especial(duelo.d, duelo.eu, golpe);
    if (feito) { BL.vibrar(15); consumir(); }
  }

  function fechar() {
    if (!duelo) return null;
    const antes = duelo;
    cancelAnimationFrame(antes.pedido);
    clearInterval(antes.pulso);
    if (antes.sala) {
      if (antes.amigo) enviar({ t: 'saiu' });
      antes.sala.aoReceber = antes.sala.aoCair = null;
      antes.sala.fechar();
    }
    duelo = null;
    antes.tela.remove();
    document.body.classList.remove('em-sessao');
    return antes;
  }

  /* Encerrar a luta antes do fim conta como derrota na captura e na Arena. */
  function terminar() {
    if (!duelo) return;
    if (duelo.modo === 'demo') { fecharDemonstracao(false); return; }
    if (duelo.modo === 'amigo' && duelo.d && duelo.d.fim) { fimDoAmistoso(); return; }
    const antes = fechar();
    if (!antes.d) return;
    if (antes.modo === 'treino') { if (antes.aoSair) antes.aoSair(); }
    else if (antes.modo === 'bot') fimContraBot(antes);
    else if (antes.modo === 'captura') fimDaCaptura(antes);
  }

  async function fimDaCaptura(antes) {
    const id = antes.selvagem, p = F.PERSONAGENS[id];
    const r = B.concluirCaptura(BL.estado, id, antes.d.fim && antes.d.vencedor === 0, Date.now(), antes.pago);
    const premio = r.capturado ? I.premiarCaptura(BL.estado) : null;
    BL.salvar();
    BL.desenhar();
    if (!r.capturado) {
      BL.som('derrota');
      await BL.dialogo({
        titulo: (p.fem ? 'A ' : 'O ') + p.nome.toLowerCase() + ' fugiu', texto: 'Desvie nos avisos vermelhos, combine as habilidades e transforme-se quando a fúria encher.',
        botoes: [{ rotulo: 'Continuar', valor: true }]
      });
      return;
    }
    await BL.dialogo({
      titulo: 'Você venceu!', texto: (p.fem ? 'A ' : 'O ') + p.nome.toLowerCase() + ' selvagem está ' + (p.fem ? 'tonta' : 'tonto') + '. É a hora da captura.',
      conteudo: '<div class="premio-bicho">' + S.personagem(id, 1, 'tonto') + '</div>', botoes: [{ rotulo: 'Capturar 🧺', valor: true }]
    });
    BL.som('triunfo');
    BL.confete();
    const texto = r.novo ? p.nome + ' entrou na sua coleção.'
      : r.folhas ? p.nome + ' já estava no nível máximo da coleção ou chegou a ele: +' + num(r.folhas) + ' folhas.' : p.nome + ' subiu para o nível ' + r.nivel + '.';
    await BL.dialogo({
      titulo: 'Capturado!', texto,
      conteudo: '<div class="premio-bicho">' + S.meu(id, r.nivel, 'surge') + '</div>',
      corpo: '<ul class="du-ganhos"><li>+' + premio.essencia + ' de essência</li></ul>' + (premio.item ? BL.itens.premio(premio.item) : ''),
      botoes: [{ rotulo: 'Continuar', valor: true }]
    });
  }

  async function fimContraBot(antes) {
    const n = antes.bot.n, r = A.concluir(BL.estado, n, antes.d.fim && antes.d.vencedor === 0, Date.now());
    const extra = r.venceu ? BL.vila.aoVencer(r.primeira) : null;
    BL.salvar();
    BL.atualizarIndicadores();
    BL.desenhar();
    if (!r.venceu) {
      BL.som('derrota');
      const outra = await BL.dialogo({
        titulo: 'Derrota', texto: antes.bot.nome + ' venceu desta vez. Nada foi perdido: ' +
          (r.cansaco ? 'ele ficou cansado e volta com −' + r.cansaco + '% de vida. Tente novamente!' : 'treine o animal, troque as habilidades ou tente novamente.'),
        botoes: [{ rotulo: 'Tentar novamente', valor: true }, { rotulo: 'Fechar', valor: false, classe: 'texto' }]
      });
      if (outra) enfrentarBot(n);
      return;
    }
    BL.som('triunfo');
    BL.confete();
    const ganhos = ['+' + num(r.folhas) + ' folhas' + (r.moedas ? ' e +' + r.moedas + ' moedas' : '')];
    if (extra.folhas) ganhos.push('+' + num(extra.folhas) + ' folhas da vila');
    if (extra.adubo) ganhos.push('+' + extra.adubo + ' de adubo');
    if (extra.folego) ganhos.push('+1 de fôlego para atacar fazendas');
    if (extra.obras || extra.treinos) ganhos.push('Obras e treinos adiantados em ' + extra.adianta);
    if (r.primeira) ganhos.push('Produção da vila em dobro por 30 minutos');
    ganhos.push('+' + r.essencia + ' de essência');
    const seguinte = r.primeira && A.BOTS[n + 1];
    const continuar = await BL.dialogo({
      titulo: r.divisao ? 'Divisão ' + r.divisao + ' conquistada!' : 'Vitória!', texto: 'Você venceu ' + antes.bot.nome + '.',
      conteudo: '<div class="premio-bicho">' + S.meu(antes.animal, nivelDe(antes.animal), 'surge') + '</div>',
      corpo: '<ul class="du-ganhos">' + ganhos.map((g) => '<li>' + g + '</li>').join('') + '</ul>' + (r.item ? BL.itens.premio(r.item) : ''),
      botoes: seguinte ? [{ rotulo: 'Próximo adversário', valor: true }, { rotulo: 'Fechar', valor: false, classe: 'texto' }] : [{ rotulo: 'Continuar', valor: false }]
    });
    if (continuar) enfrentarBot(n + 1);
  }

  /* ---------- Contra um amigo ---------- */
  const nomeLimpo = (n) => String(n || '').trim().slice(0, 30) || 'Amigo';
  const meuNome = () => { const s = BL.conta.sessao(); return nomeLimpo(BL.estado.nome || (s && s.usuario) || 'Jogador'); };
  /* O convidado se identifica ("de"); quem criou a sala indica o destinatário ("para"). */
  function enviar(mensagem) {
    duelo.sala.enviar(Object.assign(duelo.anfitriao ? { para: duelo.amigo && duelo.amigo.id } : { de: duelo.id }, mensagem));
  }
  const atualizarSala = () => { if (!duelo.d) mostrarEscolha(); };

  /* Chamado pela Arena com a sala já conectada. */
  function amigo(sala, anfitriao) {
    F.criar(BL.estado, Date.now());
    if (duelo || !meus().length) { sala.fechar(); return; }
    const agora = performance.now();
    abrirEscolha('Duelo contra um amigo', 'Contra um amigo', anfitriao ? 'Você criou a sala.' : 'Você entrou em uma sala.', {
      modo: 'amigo', sala, anfitriao, eu: anfitriao ? 0 : 1, amigo: null, pronto: false, id: Math.random().toString(36).slice(2, 10), noticia: agora, aberta: agora, saida: [], pacote: 0, enviado: 0, adiante: 0
    });
    sala.aoReceber = receber;
    sala.aoCair = () => {
      if (salaCoberta()) fecharDemonstracao(false);
      fechar();
      BL.aviso('A conexão com a sala caiu.');
    };
    duelo.pulso = setInterval(pulsar, 2000);
    pulsar();
  }

  /* Sinal de presença; enquanto não é aceito, o convidado se apresenta. */
  function pulsar() {
    /* Enquanto um golpe é demonstrado, a presença na sala continua a ser avisada. */
    const coberta = salaCoberta();
    if (coberta) {
      if (coberta.amigo) coberta.sala.enviar(Object.assign(coberta.anfitriao ? { para: coberta.amigo.id } : { de: coberta.id }, { t: 'vivo' }));
      return;
    }
    if (!duelo || duelo.modo !== 'amigo') return;
    const agora = performance.now();
    if (!duelo.amigo) {
      if (duelo.anfitriao) return;
      if (agora - duelo.aberta > SILENCIO_NA_SALA) { fechar(); BL.aviso('Sala não encontrada. Confira o código com o seu amigo.'); return; }
      enviar({ t: 'ola', nome: meuNome() });
      return;
    }
    if (!duelo.d && agora - duelo.noticia > SILENCIO_NA_SALA) { perderAmigo('O seu amigo saiu da sala ou perdeu a conexão.'); return; }
    enviar({ t: 'vivo' });
  }

  /* Quem criou a sala continua nela, à espera de outra pessoa; o convidado volta à Arena. */
  function perderAmigo(motivo) {
    if (duelo.d && duelo.d.fim) fimDoAmistoso();
    if (!duelo.anfitriao) { duelo.amigo = null; fechar(); }
    else {
      cancelAnimationFrame(duelo.pedido);
      Object.assign(duelo, { d: null, amigo: null, pronto: false });
      mostrarEscolha();
    }
    BL.aviso(motivo);
  }

  function receber(m) {
    const coberta = salaCoberta();
    if (coberta) {
      const doAmigo = coberta.anfitriao ? coberta.amigo && m.de === coberta.amigo.id : m.para === coberta.id;
      if (m.t === 'vivo' && doAmigo) { coberta.noticia = performance.now(); return; }
      /* Qualquer outra novidade da sala encerra a demonstração, para ser atendida. */
      fecharDemonstracao(false);
    }
    if (!duelo || duelo.modo !== 'amigo') return;
    if (duelo.anfitriao) {
      if (m.t === 'ola') {
        if (typeof m.de !== 'string' || !m.de) return;
        if (duelo.amigo && duelo.amigo.id !== m.de) { duelo.sala.enviar({ t: 'cheia', para: m.de }); return; }
        const novo = !duelo.amigo;
        if (novo) duelo.amigo = { id: m.de, nome: nomeLimpo(m.nome), pronto: false };
        duelo.noticia = performance.now();
        enviar({ t: 'aceito', nome: meuNome() });
        if (novo) { BL.som('certo'); atualizarSala(); }
        return;
      }
      if (!duelo.amigo || m.de !== duelo.amigo.id) return;
    } else if (m.para !== duelo.id) return;
    duelo.noticia = performance.now();
    if (!duelo.amigo) {
      if (m.t === 'aceito') { duelo.amigo = { id: '', nome: nomeLimpo(m.nome), pronto: false }; BL.som('certo'); atualizarSala(); }
      else if (m.t === 'cheia') { fechar(); BL.aviso('Esta sala já está cheia.'); }
      return;
    }
    if (m.t === 'saiu') perderAmigo(duelo.amigo.nome + ' saiu da sala.');
    else if (m.t === 'pronto') {
      duelo.amigo.pronto = !!m.sim;
      duelo.amigo.escolha = m.escolha;
      atualizarSala();
      tentarComecar();
    } else if (duelo.anfitriao) {
      if (m.t !== 'cmd' || !duelo.d || duelo.contagem > 0) return;
      const feito = m.acao === 'desviar' ? D.desviar(duelo.d, 1) : m.acao === 'especial' && D.especial(duelo.d, 1, String(m.golpe));
      if (feito) consumir();
    } else if (m.t === 'inicio') {
      const d = receberLuta(m.d);
      if (!d) return;
      Object.assign(duelo, { pronto: false, pacote: 0, adiante: 0 });
      duelo.amigo.pronto = false;
      cancelAnimationFrame(duelo.pedido);
      comecar(d);
    } else if (m.t === 'estado') atualizarLuta(m);
  }

  const minhaEscolha = () => ({ id: duelo.animal, nivel: nivelDe(duelo.animal), golpes: duelo.golpes.slice(), itens: I.equipados(BL.estado, duelo.animal), ap: S.escolhida(duelo.animal) });
  function alternarPronto() {
    if (!duelo.amigo) return;
    duelo.pronto = !duelo.pronto;
    enviar({ t: 'pronto', sim: duelo.pronto, escolha: minhaEscolha() });
    mostrarEscolha();
    tentarComecar();
  }
  /* Mudar a escolha cancela o aviso de "pronto". */
  function desistirDePronto() {
    if (duelo.modo !== 'amigo' || !duelo.pronto) return;
    duelo.pronto = false;
    enviar({ t: 'pronto', sim: false });
  }

  /* A luta é criada e conduzida no aparelho de quem criou a sala. */
  function tentarComecar() {
    const outro = duelo.amigo;
    if (!duelo.anfitriao || duelo.d || !duelo.pronto || !outro || !outro.pronto) return;
    const e = outro.escolha || {};
    if (!Object.prototype.hasOwnProperty.call(D.LUTADORES, e.id)) return;
    const d = D.criarAmistoso(minhaEscolha(), { id: e.id, nivel: e.nivel, golpes: e.golpes, itens: e.itens, ap: e.ap });
    Object.assign(duelo, { pronto: false, pacote: 0, enviado: 0, saida: [], noticia: performance.now() });
    outro.pronto = false;
    enviar({ t: 'inicio', d: D.empacotar(d) });
    comecar(d);
  }

  function transmitir(agora) {
    if (agora - duelo.enviado < ENVIO) return;
    duelo.enviado = agora;
    const { d } = duelo;
    d.eventos = duelo.saida.splice(0);
    const pacote = D.empacotar(d);
    d.eventos = [];
    enviar({ t: 'estado', n: ++duelo.pacote, d: pacote, c: duelo.contagem });
  }

  /* A luta recebida só é usada depois de conferida. */
  function receberLuta(dados) {
    try {
      const d = D.desempacotar(dados);
      if (!D.conferir(d)) return null;
      d.sorteio = Math.random;
      d.treino = '';
      d.amistoso = true;
      d.lutadores.forEach((f) => { f.ia = null; });
      return d;
    } catch (e) {
      return null;
    }
  }

  function atualizarLuta(m) {
    if (!duelo.d || duelo.d.fim || !(m.n > duelo.pacote)) return;
    const d = receberLuta(m.d);
    if (!d || d.lutadores.some((f, i) => f.id !== duelo.d.lutadores[i].id)) return;
    const contagem = Number(m.c) || 0;
    if (duelo.contagem > 0 && contagem <= 0) gritar('Lutem!', 0.7);
    Object.assign(duelo, { d, pacote: m.n, adiante: 0, acumulado: 0, contagem });
    consumir();
  }

  /* Depois do resultado, os dois voltam à sala e podem lutar novamente. */
  async function fimDoAmistoso() {
    const { d, eu } = duelo, nome = duelo.amigo ? duelo.amigo.nome : 'Amigo';
    const resultado = d.vencedor < 0 ? -1 : d.vencedor === eu ? 1 : 0;
    cancelAnimationFrame(duelo.pedido);
    duelo.d = null;
    A.registrarAmistoso(BL.estado, resultado, Date.now());
    BL.salvar();
    BL.desenhar();
    mostrarEscolha();
    BL.som(resultado === 0 ? 'derrota' : 'triunfo');
    if (resultado === 1) BL.confete();
    await BL.dialogo({
      titulo: resultado === 1 ? 'Você venceu!' : resultado === 0 ? 'Vitória de ' + nome : 'Empate',
      texto: 'Os dois continuam na sala. Para a revanche, toque em "Estou pronto".', botoes: [{ rotulo: 'Voltar à sala', valor: true }]
    });
  }

  function capturar() {
    const id = B.selvagemDe(BL.estado);
    if (duelo || !id || !meus().length) return;
    const p = F.PERSONAGENS[id];
    abrirEscolha('Duelo de captura', p.nome + ' selvagem', p.fem ? 'Vença-a para capturá-la.' : 'Vença-o para capturá-lo.', { modo: 'captura', selvagem: id });
  }

  document.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-duelo]');
    if (!el || el.disabled || !duelo) return;
    const acao = el.dataset.duelo;
    if (acao === 'sair') terminar();
    else if (acao === 'automatico') alternarAutomatico();
    else if (acao === 'colocar') fecharDemonstracao(true);
    else if (acao === 'rival') { duelo.treino = el.dataset.id; recomecar(); }
    else if (!duelo.d) {
      if (acao === 'animal') escolherAnimal(el.dataset.id);
      else if (acao === 'golpe') marcarGolpe(el.dataset.id);
      else if (acao === 'ver') verGolpe(el.dataset.id);
      else if (acao === 'lutar') lutar();
    } else if (ev.detail === 0 || el.classList.contains('curto')) {
      /* Acionamentos pelo teclado chegam como clique sem coordenadas de toque. Na lista do combate
         livre, o comando espera o clique, para que a tela possa ser rolada com o dedo. */
      comandar(acao, el.dataset.golpe);
    }
  });
  /* No toque, o comando vale no instante em que o botão é pressionado. */
  document.addEventListener('pointerdown', (ev) => {
    const el = ev.target.closest && ev.target.closest('.du-botao:not(.curto)');
    if (!el || el.disabled || ev.button > 0) return;
    ev.preventDefault();
    comandar(el.dataset.duelo, el.dataset.golpe);
  });
  document.addEventListener('keydown', (ev) => {
    if (!duelo || ev.ctrlKey || ev.metaKey || ev.altKey || document.querySelector('.veu')) return;
    /* A tecla encerra somente esta tela, e não a que for reaberta em seguida. */
    if (ev.key === 'Escape') { ev.stopImmediatePropagation(); terminar(); return; }
    if (!duelo.d) return;
    const muda = duelo.tela.querySelector('.du-botao.transformar');
    const golpe = duelo.treino ? undefined : duelo.d.lutadores[duelo.eu].golpes[['1', '2', '3'].indexOf(ev.key)];
    const especial = golpe || (muda && ['4', 't', 'T'].includes(ev.key) ? muda.dataset.golpe : undefined);
    if (especial || ev.key === ' ' || ev.key === 'd' || ev.key === 'D') {
      ev.preventDefault();
      if (!ev.repeat) comandar(especial ? 'especial' : 'desviar', especial);
    }
  });

  /* A batalha automática também pode ser ligada na tela Batalhar, antes da luta. */
  const automaticoLigado = () => automatico;
  const ligarAutomatico = (v) => { automatico = !!v; };
  /* Os golpes que o animal levaria para o duelo agora (ver as habilidades na tela Batalhar). */
  const habilidadesDe = (id) => (F.temBicho(BL.estado, id) ? golpesDe(id).map((g) => ({ id: g, nome: G[g].nome, icone: G[g].icone, custo: G[g].custo })) : []);
  BL.duelo = { capturar, treinar, enfrentarBot, amigo, demonstrar, automaticoLigado, ligarAutomatico, escolhido, definirPreferido, habilidadesDe };
})();
