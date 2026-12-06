/* Mostra ampliadas as animações dos personagens: caminhada e golpe, lado a lado. */
(function () {
  'use strict';
  const NOMES = { harpia: 'Harpia', boitata: 'Boitatá', onca: 'Onça Noturna', jacare: 'Jacaré-açu', mico: 'Mico-leão', guara: 'Lobo-guará', kraken: 'Kraken', lobo: 'Lobo do Trovão', tigre: 'Tigre Samurai', chacal: 'Chacal', golem: 'Golem de Cristal', komodo: 'Dragão-de-komodo', galinha: 'Galinha', vaca: 'Vaca', ovelha: 'Ovelha', capi: 'Capi fazendeira', astronauta: 'Capi astronauta', cavaleira: 'Cavaleira' };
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
  (function quadro(agora = 0) {
    itens.forEach(({ a, golpe, imagem }) => {
      /* O golpe dura 460 ms; as ações da fazenda, o tempo do vídeo. Ambos se repetem após uma pausa. */
      const dura = a.golpe > 12 && !a.fluido ? a.duracao : 460, t = agora % (dura + 900);
      const n = golpe ? (t < dura ? a.andar + Math.floor(t / dura * a.golpe) : a.andar) : Math.floor(agora % a.ciclo / a.ciclo * a.andar);
      imagem.setAttribute('x', -n * a.l);
    });
    requestAnimationFrame(quadro);
  })();
})();
