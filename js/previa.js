/* Mostra ampliadas as animações dos personagens: caminhada e golpe, lado a lado. */
(function () {
  'use strict';
  const NOMES = { galo: 'Galo', cabra: 'Cabra', falcao: 'Falcão', touro: 'Touro', harpia: 'Harpia', boitata: 'Boitatá', onca: 'Onça Noturna', jacare: 'Jacaré-açu', mico: 'Mico-leão', guara: 'Lobo-guará', kraken: 'Kraken', lobo: 'Lobo do Trovão', tigre: 'Tigre Samurai', chacal: 'Chacal', golem: 'Golem de Cristal', komodo: 'Dragão-de-komodo', galinha: 'Galinha', vaca: 'Vaca', ovelha: 'Ovelha', capi: 'Capi fazendeira', astronauta: 'Capi astronauta', cavaleira: 'Cavaleira',
    'galo-1': 'Galo, nível 5', 'cabra-1': 'Cabra, nível 5', 'falcao-1': 'Falcão, nível 5', 'touro-1': 'Touro, nível 5', 'galo-2': 'Galo, nível 10', 'cabra-2': 'Cabra, nível 10', 'falcao-2': 'Falcão, nível 10', 'touro-2': 'Touro, nível 10',
    'galo-3': 'Galo, nível 15', 'cabra-3': 'Cabra, nível 15', 'falcao-3': 'Falcão, nível 15', 'touro-3': 'Touro, nível 15' };
  /* Nos animais da fazenda e na Capi, o segundo trecho é a ação: comer ou trabalhar. */
  const FAZENDA = ['galinha', 'vaca', 'ovelha', 'capi', 'astronauta', 'cavaleira'];
  const palco = document.querySelector('main');
  const itens = [];
  Object.entries(window.ANIMACOES).forEach(([tipo, a]) => {
    [['caminhada', false], [FAZENDA.includes(tipo) ? 'ação' : 'golpe', true]].forEach(([rotulo, golpe]) => {
      const caixa = document.createElement('figure');
      caixa.innerHTML = '<svg viewBox="0 0 ' + a.l + ' ' + a.a + '" role="img" aria-label="' + NOMES[tipo] + ': ' + rotulo + '">' +
        '<image href="imagens/' + tipo + '-anim.webp" width="' + a.l * (a.andar + a.golpe) + '" height="' + a.a + '"/></svg><figcaption>' + NOMES[tipo] + ': ' + rotulo + '</figcaption>';
      palco.appendChild(caixa);
      itens.push({ a, golpe, imagem: caixa.querySelector('image') });
    });
  });
  /* Cão de guarda: folha de 4 poses. Cada quadro é [pose, duração em milissegundos]. */
  const NOMES_POSES = { cao: 'Cão de guarda', 'cao-1': 'Cão de guarda, nível 5', 'cao-2': 'Cão de guarda, nível 10', 'cao-3': 'Cão de guarda, nível 15' };
  const ROTEIROS = {
    parado: [[0, 1400], [1, 220], [0, 220], [1, 220], [0, 220], [1, 220]],
    mordida: [[0, 800], [2, 160], [3, 360]]
  };
  const poses = [];
  Object.entries(window.POSES).forEach(([tipo, p]) => {
    Object.entries(ROTEIROS).reverse().forEach(([rotulo, roteiro]) => {
      const caixa = document.createElement('figure');
      caixa.innerHTML = '<svg viewBox="0 0 ' + p.l + ' ' + p.a + '" role="img" aria-label="' + NOMES_POSES[tipo] + ': ' + rotulo + '">' +
        '<image href="imagens/' + tipo + '-poses.webp" width="' + p.l * p.n + '" height="' + p.a + '"/></svg><figcaption>' + NOMES_POSES[tipo] + ': ' + rotulo + '</figcaption>';
      palco.prepend(caixa);
      poses.push({ p, roteiro, total: roteiro.reduce((s, q) => s + q[1], 0), imagem: caixa.querySelector('image') });
    });
  });

  (function quadro(agora = 0) {
    poses.forEach(({ p, roteiro, total, imagem }) => {
      let t = agora % total;
      const atual = roteiro.find((q) => (t -= q[1]) < 0) || roteiro[0];
      imagem.setAttribute('x', -atual[0] * p.l);
    });
    itens.forEach(({ a, golpe, imagem }) => {
      /* O golpe dura 460 ms; as ações da fazenda, o tempo do vídeo. Ambos se repetem após uma pausa. */
      const dura = a.golpe > 12 && !a.fluido ? a.duracao : 460, t = agora % (dura + 900);
      const n = golpe ? (t < dura ? a.andar + Math.floor(t / dura * a.golpe) : a.andar) : Math.floor(agora % a.ciclo / a.ciclo * a.andar);
      imagem.setAttribute('x', -n * a.l);
    });
    requestAnimationFrame(quadro);
  })();
})();
