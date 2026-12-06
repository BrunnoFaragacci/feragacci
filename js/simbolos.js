/* Símbolos: os emojis escritos nas telas aparecem como as figuras do jogo (geradas no Gemini).
   O texto continua o mesmo; o emoji é apenas envolvido em <e-s>, que mostra a figura no lugar do desenho
   do aparelho. Em desenhos SVG, usar BL.simboloSVG. Todo emoji novo precisa de uma entrada aqui (ver
   testes/simbolos.js). */
(function (raiz) {
  'use strict';

  /* Pasta (dentro de imagens/) e, para cada arquivo, o emoji que ele representa. */
  const PASTAS = {
    simbolos: {
      agua: '💧', fogo: '🔥', sombra: '🌑', terra: '⛰', raio: '⚡', neutro: '⚪', gelo: '❄', clones: '👥', pedras: '🪨', investida: '💨', descarga: '🔆',
      rolamento: '🛞', redemoinho: '🌊', escavar: '🕳', lancachamas: '♨', salto: '🦘', turbilhao: '🌪', orbes: '🟣', drenar: '🩸', esfera: '🔮',
      psiquico: '🌀', telecinese: '✋', tempestade: '☄', tronco: '🪵', espirito: '💚', grito: '📣', reflexo: '🪞', flechas: '🏹', veneno: '🧪', barril: '🛢',
      anzol: '🪝', feixe: '🐲', canhao: '💥', couraca: '🛡', manto: '🫥', disparada: '🐎', machado: '🪓', porquinho: '🐷', sopro: '🐦‍🔥', nevasca: '🌨',
      trovoada: '🌩', meteoros: '🌋', tornado: '🌬', batalha: '⚔', treino: '🥋', martelo: '🔨 ⚒', cesta: '🧺', mapa: '🗺', moita: '🌿', fusao: '🧬',
      mochila: '🎒', certo: '✅', robo: '🤖', amigos: '🤝', pata: '🐾', corrida: '🏃', festa: '🎉', castelo: '🏰', corrente: '⛓', delicia: '😋', ver: '▶',
      mover: '↔', lixeira: '🗑', guindaste: '🏗', bronze: '🥉', prata: '🥈', ouro: '🥇', platina: '💠', diamante: '💎', raposa: '🦊', corvo: '🐦',
      lobo: '🐺', dragao: '🐉', presente: '🎁', vila: '🏘', sino: '🔔'
    },
    icones: { coroa: '👑', moeda: '🪙', trofeu: '🏆', coracao: '❤', cadeado: '🔒', alvo: '🎯', celeiro: '📦', livro: '📖', haltere: '🏋' },
    fazenda: {
      'item-folha': '🍃', 'item-brilho': '✨', muda: '🌱', 'item-cenoura': '🥕', 'item-trigo': '🌾', 'item-milho': '🌽', 'item-batata': '🥔', 'item-tomate': '🍅',
      'item-morango': '🍓', 'item-girassol': '🌻', 'item-abobora': '🎃', 'item-ovo': '🥚', 'item-leite': '🥛', 'item-la': '🧶', 'item-mel': '🍯', galinha: '🐔',
      vaca: '🐄', ovelha: '🐑', colmeia: '🐝', flor: '🌷', arvore: '🌳', pinheiro: '🌲', lanterna: '🏮', barraca: '⛺', fonte: '⛲', estatua: '🗿', casa: '🏡',
      cerca: '🚧', torre: '🗼', canhao: '💣', quiosque: '🧃', livraria: '📚', escola: '🏫', museu: '🏛', foguete: '🚀'
    }
  };

  /* emoji (sem o seletor de apresentação U+FE0F) -> arquivo */
  const ARQUIVOS = {};
  Object.entries(PASTAS).forEach(([pasta, nomes]) => Object.entries(nomes).forEach(([nome, emojis]) =>
    emojis.split(' ').forEach((e) => { ARQUIVOS[e] = 'imagens/' + (pasta ? pasta + '/' : '') + nome + '.webp'; })));

  /* Os mais longos primeiro, para que uma sequência não seja lida como o seu primeiro emoji. */
  const FONTE = '(?:' + Object.keys(ARQUIVOS).sort((a, b) => b.length - a.length).join('|') + ')\\uFE0F?';
  /* PADRAO percorre todas as ocorrências; TEM, sem a marca "g" (que guarda a posição), só responde se há alguma. */
  const PADRAO = new RegExp(FONTE, 'gu'), TEM = new RegExp(FONTE, 'u');
  const arquivoDe = (emoji) => ARQUIVOS[String(emoji).replace(/️/g, '')] || '';

  /* Separa o texto em trechos: [texto, arquivo da figura ou vazio]. */
  function partir(texto) {
    const trechos = [];
    let fim = 0;
    for (const m of texto.matchAll(PADRAO)) {
      if (m.index > fim) trechos.push([texto.slice(fim, m.index), '']);
      trechos.push([m[0], arquivoDe(m[0])]);
      fim = m.index + m[0].length;
    }
    if (fim < texto.length) trechos.push([texto.slice(fim), '']);
    return trechos;
  }

  const Simbolos = { ARQUIVOS, arquivoDe, partir };
  if (typeof module !== 'undefined' && module.exports) { module.exports = Simbolos; return; }
  raiz.Simbolos = Simbolos;

  /* Figura dentro de um desenho SVG, centralizada em x e apoiada perto da linha de base y. */
  raiz.BL.simboloSVG = (emoji, x, y, lado) => {
    const arquivo = arquivoDe(emoji);
    return arquivo ? '<image href="' + arquivo + '" x="' + (x - lado / 2) + '" y="' + (y - lado * 0.85) + '" width="' + lado + '" height="' + lado + '"/>' : '';
  };

  /* Elementos cujo texto não aceita figuras. */
  const SEM_FIGURA = /^(E-S|SCRIPT|STYLE|TEXTAREA|OPTION|TITLE|NOSCRIPT)$/;
  const aceita = (el) => el && el.namespaceURI === 'http://www.w3.org/1999/xhtml' && !SEM_FIGURA.test(el.nodeName);

  function trocar(no) {
    const pai = no.parentNode;
    if (!aceita(pai) || !TEM.test(no.data)) return;
    const partes = document.createDocumentFragment();
    partir(no.data).forEach(([texto, arquivo]) => {
      if (!arquivo) { partes.appendChild(document.createTextNode(texto)); return; }
      const figura = document.createElement('e-s');
      figura.style.backgroundImage = 'url("' + arquivo + '")';
      figura.textContent = texto;
      partes.appendChild(figura);
    });
    /* Em caixas flexíveis, o texto com a figura continua a ser um único item. */
    if (/flex|grid/.test(getComputedStyle(pai).display)) {
      const junto = document.createElement('t-s');
      junto.appendChild(partes);
      pai.replaceChild(junto, no);
    } else pai.replaceChild(partes, no);
  }

  function percorrer(raizDoTrecho) {
    if (raizDoTrecho.nodeType === 3) { trocar(raizDoTrecho); return; }
    if (raizDoTrecho.nodeType !== 1 || !aceita(raizDoTrecho)) return;
    const caminho = document.createTreeWalker(raizDoTrecho, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode: (no) => (no.nodeType === 1 && !aceita(no) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT)
    });
    const textos = [];
    while (caminho.nextNode()) if (caminho.currentNode.nodeType === 3) textos.push(caminho.currentNode);
    textos.forEach(trocar);
  }

  /* As telas são montadas a qualquer momento: cada trecho novo é tratado assim que entra na página. */
  new MutationObserver((mudancas) => mudancas.forEach((m) => {
    if (m.type === 'characterData') trocar(m.target);
    else m.addedNodes.forEach((no) => { if (no.isConnected) percorrer(no); });
  })).observe(document.body, { childList: true, characterData: true, subtree: true });
  percorrer(document.body);
})(typeof window !== 'undefined' ? window : globalThis);
