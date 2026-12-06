/* Treino dos animais: o pátio (em Animais) e, na ficha de cada um (js/bichos.js), as sessões, os golpes e o combate
   livre. As regras ficam em treino-regras.js; o duelo, em duelo.js. */
(function () {
  'use strict';

  const BL = window.BL;
  const F = window.Fazenda;
  const D = window.Duelo;
  const T = window.Treino;
  const S = BL.sprites;
  const G = D.GOLPES_ESPECIAIS;
  const calmo = matchMedia('(prefers-reduced-motion: reduce)');
  /* Posição de cada vaga no pátio e ampliação das figuras. */
  const VAGAS_X = [165, 480, 795];
  const CHAO = 196;
  const ESCALA = 1.6;
  const CICLO = 2.4;

  let pedido = 0;

  const num = (n) => BL.vila.formatar(Math.floor(n));
  const bicho = (id) => BL.estado.fazenda.bichos[id];
  const nivelDe = (id) => F.nivelDoItem(bicho(id));
  const nomeDe = (id) => F.PERSONAGENS[id].nome;
  const tempo = (ms) => BL.bichos.tempo(ms);
  const lotado = (id) => !bicho(id).tr && T.treinando(BL.estado).length >= T.VAGAS;
  const avisoDeLotacao = (id) => (lotado(id) ? '<p class="falta-folhas">As três vagas de treino estão ocupadas.</p>' : '');

  /* O que está sendo treinado, em uma frase curta. */
  function assunto(tr) {
    if (tr.t === 'golpe') return G[tr.q] ? G[tr.q].icone + ' ' + G[tr.q].nome : 'Golpe';
    const s = T.SESSOES[tr.q];
    return s ? s.icone + ' ' + s.nome : 'Treino';
  }

  const andamento = (id) => {
    const tr = bicho(id).tr, agora = Date.now();
    return '<span class="barra amarela"><span class="barra-cheia" data-progresso="' + id + '" style="width:' + (100 * T.progresso(tr, agora)).toFixed(1) + '%"></span>' +
      '<em data-resta="' + id + '">' + tempo(tr.fim - agora) + '</em></span>';
  };

  /* ---------- Boneco de treino ---------- */
  /* Desenhado com os pés na origem; usado no pátio e no combate livre. */
  function boneco() {
    return '<g class="boneco"><rect x="-5" y="-30" width="10" height="32" rx="3" fill="#8b5a2b"/><rect x="-22" y="-1" width="44" height="7" rx="3" fill="#6b4220"/>' +
      '<rect x="-38" y="-66" width="76" height="9" rx="4" fill="#b9833f" stroke="#7a5128" stroke-width="2"/>' +
      '<path d="M-23 -26Q-31 -58 -17 -72H17Q31 -58 23 -26Z" fill="#e7bf6e" stroke="#8b5a2b" stroke-width="3"/>' +
      '<path d="M-19 -30l-5 12M-9 -27l-2 13M10 -27l3 13M19 -30l6 11" stroke="#d9a441" stroke-width="3" stroke-linecap="round"/>' +
      '<circle cy="-87" r="17" fill="#e7bf6e" stroke="#8b5a2b" stroke-width="3"/>' +
      '<path d="M-10 -92l6 6M-4 -92l-6 6M4 -92l6 6M10 -92l-6 6M-7 -78q7 4 14 0" stroke="#6b4220" stroke-width="2.5" stroke-linecap="round" fill="none"/>' +
      '<circle cy="-48" r="13" fill="#fff" stroke="#dc2626" stroke-width="5"/><circle cy="-48" r="4.5" fill="#dc2626"/></g>';
  }

  /* ---------- Pátio ---------- */
  function figura(id) {
    return '<g transform="scale(' + ESCALA + ') translate(0,-11)" class="bt-' + id + ((window.ANIMACOES || {})[id] ? ' bt-video' : '') + '">' + BL.batalha.figura(id, nivelDe(id), S.escolhida(id)) + '</g>';
  }

  function patio() {
    const ocupadas = T.treinando(BL.estado);
    const tufos = Array.from({ length: 30 }, (_, i) => {
      const x = 20 + (i * 197) % 920, y = 92 + (i * 71) % 140;
      return '<path d="M' + x + ' ' + y + 'l4 -9 3 9 4 -7 2 7"/>';
    }).join('');
    const cerca = Array.from({ length: 25 }, (_, i) => '<rect x="' + (6 + i * 39.5) + '" y="52" width="9" height="34" rx="3"/>').join('');
    return '<svg viewBox="0 0 960 240" role="img" aria-label="Pátio de treino: ' + ocupadas.length + ' de ' + T.VAGAS + ' vagas em uso">' +
      '<rect width="960" height="240" fill="#bfe6ff"/><rect y="70" width="960" height="170" fill="#7fc043"/>' +
      '<g fill="#b9833f"><rect y="60" width="960" height="6"/><rect y="75" width="960" height="6"/>' + cerca + '</g>' +
      '<g fill="none" stroke="#4f8a2a" stroke-width="2.5" stroke-linecap="round" opacity=".55">' + tufos + '</g>' +
      S.figura('arvore', 62, 52, 112) + S.figura('pinheiro', 58, 912, 108) + S.figura('lanterna', 46, 322, 112) + S.figura('lanterna', 46, 638, 112) +
      VAGAS_X.map((x, k) => {
        const id = ocupadas[k] || '';
        return '<g transform="translate(' + x + ',' + CHAO + ')" data-vaga="' + id + '">' +
          '<ellipse cy="2" rx="140" ry="34" fill="#c9553f"/><ellipse cy="0" rx="122" ry="28" fill="#e9c27a"/><ellipse cy="0" rx="46" ry="11" fill="none" stroke="#fff6d8" stroke-width="3"/>' +
          (id ? '<ellipse class="tr-aura" cx="-52" cy="-34" rx="0" ry="0"/><ellipse cx="62" cy="2" rx="28" ry="7" fill="rgba(40,30,10,.28)"/><g class="tr-boneco" transform="translate(62,0)">' + boneco() + '</g>' +
            '<g class="tr-figura" transform="translate(-52,0)"><ellipse cy="0" rx="40" ry="9" fill="rgba(40,30,10,.28)"/>' + figura(id) + '</g>' +
            '<g class="tr-tiro" opacity="0">' + (bicho(id).tr.t === 'golpe' ? BL.simboloSVG(G[bicho(id).tr.q].icone, 0, 0, 38) : '') + '</g>' +
            '<g class="tr-impacto" opacity="0">' + BL.simboloSVG('💥', 48, -52, 44) + '</g>'
            : '<g opacity=".55" transform="translate(40,0)">' + boneco() + '</g><text class="tr-livre" x="-48" y="-46" text-anchor="middle">Vaga livre</text>') +
          '</g>';
      }).join('') + '</svg>';
  }

  /* Mostra o quadro de caminhada ou de golpe da figura. p: avanço do movimento, de 0 a 1. */
  function quadroDe(g, modo, p) {
    const video = g.querySelector('[data-anim]');
    if (video) {
      const a = window.ANIMACOES[video.dataset.anim];
      const n = modo === 'golpe' ? a.andar + Math.max(0, Math.min(a.golpe - 1, Math.floor(p * a.golpe))) : modo === 'andar' ? Math.floor(p * a.andar) % a.andar : 0;
      video.firstChild.setAttribute('x', -n * a.l);
      return;
    }
    const imagem = g.querySelector('.pose image');
    if (!imagem) return;
    const n = modo === 'golpe' ? (p < 0.4 ? 2 : 3) : Math.floor(p * 4) % 2;
    imagem.style.transform = 'translateX(' + -n * g.querySelector('.pose').viewBox.baseVal.width + 'px)';
  }

  /* O movimento continua enquanto o pátio estiver na tela. */
  function animar(agora) {
    const campoNaTela = document.querySelector('#conteudo .tr-patio');
    pedido = 0;
    if (!campoNaTela) return;
    pedido = requestAnimationFrame(animar);
    campoNaTela.querySelectorAll('[data-vaga]').forEach((vaga, k) => {
      const id = vaga.dataset.vaga, figuraDele = vaga.querySelector('.tr-figura');
      if (!id || !figuraDele || !bicho(id) || !bicho(id).tr) return;
      const t = (agora / 1000 + k * 0.8) % CICLO, golpe = bicho(id).tr.t === 'golpe';
      let x = -52, y = 0, vira = 1, modo = 'parado', p = 0, bate = -1, tiro = -1, aura = 0;
      if (golpe) {
        /* Concentra a energia, solta o golpe no boneco e descansa. */
        if (t < 1.2) { aura = t / 1.2; modo = 'golpe'; p = 0.22 * Math.min(1, t / 0.4); x += Math.sin(agora / 16) * 2.5 * aura; }
        else if (t < 1.65) { modo = 'golpe'; p = 0.55; x -= 8; tiro = (t - 1.2) / 0.35; }
        bate = t - 1.52;
      } else if (t < 0.8) { x += 66 * (t / 0.8); modo = 'andar'; p = t * 2 % 1; }
      else if (t < 1.3) { const k1 = (t - 0.8) / 0.5; modo = 'golpe'; p = k1; x += 66 + Math.sin(Math.PI * k1) * 16; y = -Math.sin(Math.PI * k1) * 12; bate = t - 1.05; }
      else if (t < 2.05) { const k1 = (t - 1.3) / 0.75; x += 66 * (1 - k1); vira = -1; modo = 'andar'; p = k1 * 1.6 % 1; bate = t - 1.05; }
      figuraDele.setAttribute('transform', 'translate(' + x.toFixed(1) + ',' + y.toFixed(1) + ') scale(' + vira + ',1)');
      quadroDe(figuraDele, modo, p);
      const balanco = bate >= 0 && bate < 0.5 ? Math.sin(bate * 30) * 14 * (1 - bate / 0.5) : 0;
      vaga.querySelector('.tr-boneco').setAttribute('transform', 'translate(62,0) rotate(' + balanco.toFixed(1) + ')');
      vaga.querySelector('.tr-impacto').setAttribute('opacity', bate >= 0 && bate < 0.22 ? 1 : 0);
      const solto = vaga.querySelector('.tr-tiro');
      solto.setAttribute('opacity', tiro >= 0 && tiro < 1 ? 1 : 0);
      if (tiro >= 0) solto.setAttribute('transform', 'translate(' + (-16 + 74 * tiro).toFixed(1) + ',' + (-34 - Math.sin(Math.PI * tiro) * 18).toFixed(1) + ')');
      const brilho = vaga.querySelector('.tr-aura');
      brilho.setAttribute('rx', (aura * (52 + Math.sin(agora / 60) * 5)).toFixed(1));
      brilho.setAttribute('ry', (aura * (44 + Math.sin(agora / 60) * 4)).toFixed(1));
    });
  }

  function ligar() {
    if (!pedido && !calmo.matches && document.querySelector('#conteudo .tr-patio')) pedido = requestAnimationFrame(animar);
  }

  /* Pátio em Animais: aparece somente quando há alguém treinando. */
  function campo() {
    const ocupadas = T.treinando(BL.estado);
    if (!ocupadas.length) return '';
    return '<h3>Campo de treino · ' + ocupadas.length + ' de ' + T.VAGAS + ' vagas em uso</h3><div class="tr-patio">' + patio() + '</div><div class="tr-legendas">' +
      VAGAS_X.map((_, k) => {
        const id = ocupadas[k];
        if (!id) return '<div class="tr-vaga vazia"><small>Vaga livre</small></div>';
        return '<div class="tr-vaga"><a class="ligacao" href="#/animais/' + id + '">' + nomeDe(id) + '</a><small>' + assunto(bicho(id).tr) + '</small>' + andamento(id) + '</div>';
      }).join('') + '</div>';
  }

  /* ---------- Partes da ficha do animal ---------- */
  /* O treino em andamento, com a opção de interromper. */
  function situacao(id) {
    const tr = bicho(id).tr;
    return tr ? '<div class="tr-andamento"><div><strong>' + assunto(tr) + '</strong>' + andamento(id) + '<small>Cada vitória inédita na Arena adianta 30 minutos.</small></div>' +
      '<button type="button" class="botao texto vermelho pequeno" data-treino="cancelar">Interromper</button></div>' : '';
  }

  function niveis(id) {
    const sessoes = Object.entries(T.SESSOES).map(([chave, s]) => {
      const motivo = T.impedimento(BL.estado, id, 'nivel', chave);
      return '<button type="button" class="cartela tr-sessao" data-treino="iniciar" data-id="nivel:' + chave + '"' + (motivo ? ' disabled' : '') + '><span>' + s.icone + '</span><b>' + s.nome + '</b>' +
        '<small>' + tempo(s.tempo) + ' · +' + s.xp + ' XP</small></button>';
    }).join('');
    return '<h3>Ou treine para subir de nível</h3><p class="sub">Sem custo em folhas: o animal ganha experiência com o tempo.</p>' + avisoDeLotacao(id) +
      '<div class="tr-sessoes">' + sessoes + '</div>';
  }

  const botaoDeVer = (golpe, rotulo) => '<button type="button" class="botao pequeno contorno" data-treino="demo" data-id="' + golpe + '">▶ ' + rotulo + '</button>';

  function golpes(id) {
    const b = bicho(id), sabidos = T.conhecidos(b, id), forma = D.TRANSFORMACOES[id], final = G[forma.especial];
    const cartas = D.APRENDIVEIS.slice().sort((a, c) => (sabidos.includes(c) - sabidos.includes(a)) || (G[a].aula || 0) - (G[c].aula || 0)).map((g) => {
      const m = G[g], sabe = sabidos.includes(g), agora = b.tr && b.tr.t === 'golpe' && b.tr.q === g;
      const motivo = sabe ? '' : T.impedimento(BL.estado, id, 'golpe', g);
      const rodape = sabe ? '<u class="tr-sabido">✓ Aprendido</u>' : agora ? '<u data-resta="' + id + '">' + tempo(b.tr.fim - Date.now()) + '</u>'
        : '<button type="button" class="botao pequeno" data-treino="iniciar" data-id="golpe:' + g + '"' + (motivo ? ' disabled' : '') + '>Treinar · ' + tempo(T.duracao('golpe', g)) + '</button>';
      return '<div class="du-carta tr-golpe' + (sabe ? ' sabido' : '') + (agora ? ' agora' : '') + '" data-golpe="' + g + '"><span>' + m.icone + '</span><b>' + m.nome + '</b>' + BL.elemento(m.el) + '<small>' + m.resumo + '</small>' +
        '<small class="tr-energia">⚡ ' + m.custo + ' de energia</small>' +
        botaoDeVer(g, 'Ver golpe') + rodape + '</div>';
    }).join('');
    return '<div class="cartao centro"><p>✨ Transformação: <b>' + forma.nome + '</b> · ' + final.icone + ' ' + final.nome + '</p><div class="tr-ver">' +
      botaoDeVer('transformacao', 'Ver transformação') + botaoDeVer(forma.especial, 'Ver especial') +
      '<button type="button" class="botao vermelho pequeno" data-treino="combate">⚔️ Combate livre</button></div></div>' +
      '<h3>Golpes especiais · ' + sabidos.length + ' de ' + D.APRENDIVEIS.length + '</h3><p class="sub">O animal já conhece o Ataque rápido e as habilidades próprias, e pode aprender as demais, uma de cada vez. Em cada duelo, leva o Ataque rápido e mais uma habilidade (duas, no nível máximo). No combate livre, todas podem ser experimentadas, assim como a transformação.</p>' +
      avisoDeLotacao(id) + '<div class="du-golpes">' + cartas + '</div>';
  }

  /* ---------- Ações ---------- */
  /* Os tempos aparecem no pátio e na ficha do animal. */
  function segundo() {
    const raiz = document.getElementById('conteudo');
    if (!raiz || !BL.estado) return;
    const agora = Date.now();
    raiz.querySelectorAll('[data-resta]').forEach((el) => { const b = bicho(el.dataset.resta); if (b && b.tr) el.textContent = tempo(b.tr.fim - agora); });
    raiz.querySelectorAll('[data-progresso]').forEach((el) => { const b = bicho(el.dataset.progresso); if (b && b.tr) el.style.width = (100 * T.progresso(b.tr, agora)).toFixed(1) + '%'; });
  }

  function iniciar(quem, id) {
    const [tipo, qual] = id.split(':');
    const r = T.treinar(BL.estado, quem, tipo, qual, Date.now());
    if (!r.ok) { BL.aviso(r.motivo); return; }
    BL.som('certo');
    BL.salvar();
    BL.aviso(nomeDe(quem) + ' começou a treinar. Pronto em ' + tempo(r.tempo) + '.');
    BL.desenhar();
    window.scrollTo({ top: 0, behavior: calmo.matches ? 'auto' : 'smooth' });
  }

  /* Assiste a um golpe. Se o animal puder aprendê-lo agora, a demonstração permite começar o treino. */
  function mostrarGolpe(quem, golpe) {
    const pode = D.APRENDIVEIS.includes(golpe) && !T.conhecidos(bicho(quem), quem).includes(golpe) && !T.impedimento(BL.estado, quem, 'golpe', golpe);
    BL.duelo.demonstrar(quem, golpe, pode ? 'Colocar no Feramon (' + tempo(T.duracao('golpe', golpe)) + ' de treino)' : '', (colocar) => {
      if (colocar) iniciar(quem, 'golpe:' + golpe);
    });
  }

  async function agir(quem, acao, id) {
    if (acao === 'iniciar') iniciar(quem, id);
    else if (acao === 'demo') mostrarGolpe(quem, id);
    else if (acao === 'cancelar') {
      const ini = bicho(quem).tr && bicho(quem).tr.ini;
      const ok = await BL.dialogo({
        titulo: 'Interromper o treino?', texto: 'O tempo já cumprido por ' + nomeDe(quem) + ' será perdido.',
        botoes: [{ rotulo: 'Continuar treinando', valor: false, classe: 'azul' }, { rotulo: 'Interromper', valor: true, classe: 'texto vermelho' }]
      });
      const b = BL.estado.fazenda.bichos[quem];
      if (ok && b && b.tr && b.tr.ini === ini) { T.cancelar(BL.estado, quem, Date.now()); BL.salvar(); }
      BL.desenhar();
    } else if (acao === 'combate') BL.duelo.treinar(quem, () => BL.desenhar());
  }

  /* Avisa o que os treinos encerrados renderam. */
  function avisar(lista) {
    BL.som('vitoria');
    if (lista.length > 1) { BL.aviso('🥋 ' + lista.length + ' treinos concluídos.'); return; }
    const r = lista[0], nome = nomeDe(r.id);
    if (r.tipo === 'golpe') {
      const g = G[r.golpe];
      BL.aviso('🥋 ' + nome + ' aprendeu o golpe ' + (g ? g.nome : '') + '.');
    } else {
      BL.aviso('🥋 ' + nome + (r.subiu ? ' subiu para o nível ' + r.nivel + '.' : ' ganhou ' + r.xp + ' de experiência.') + (r.folhas ? ' +' + num(r.folhas) + ' folhas da obra devolvidas.' : ''));
    }
  }

  document.addEventListener('click', (ev) => {
    const el = ev.target.closest('#conteudo [data-treino]');
    const quem = el && !el.disabled ? BL.itens.animalAberto() : '';
    if (quem) agir(quem, el.dataset.treino, el.dataset.id);
  });

  setInterval(segundo, 1000);

  BL.treino = { avisar, boneco, campo, ligar, situacao, niveis, golpes };
})();
