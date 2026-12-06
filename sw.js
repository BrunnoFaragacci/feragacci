/* Funcionamento sem internet: busca na rede e, se falhar, usa a cópia salva. */
const CACHE = 'feragacci-v45';
const FIGURAS = ['planta-cenoura', 'planta-trigo', 'planta-milho', 'planta-batata', 'planta-tomate', 'planta-morango', 'planta-girassol', 'planta-abobora', 'muda', 'broto-cenoura', 'broto-trigo', 'broto-milho', 'broto-batata', 'broto-tomate', 'broto-morango', 'broto-girassol', 'broto-abobora', 'brotinhos', 'flor', 'arvore', 'pinheiro', 'lanterna', 'barraca', 'fonte', 'estatua', 'casa', 'cerca', 'torre', 'canhao', 'abelhinha', 'colmeia', 'horta', 'quiosque', 'livraria', 'escola', 'museu', 'foguete', 'item-cenoura', 'item-trigo', 'item-milho', 'item-batata', 'item-tomate', 'item-morango', 'item-girassol', 'item-abobora', 'item-ovo', 'item-leite', 'item-la', 'item-mel', 'item-adubo', 'item-agua', 'item-folha', 'item-brilho', 'galinha', 'vaca', 'ovelha', 'cao'];
const TRAJES = ['teias', 'noite', 'ferro', 'encanador', 'reino', 'magia', 'ninja', 'guerreiro', 'pirata', 'estelar', 'sombrio', 'gelo', 'lunar', 'gala', 'sombria', 'desafio', 'rosa', 'explorador', 'plantao'];
const ITENS = ['garra', 'esporao', 'lamina', 'martelo', 'espada', 'colete', 'escudo', 'peitoral', 'cristal', 'dragao', 'sino', 'trevo', 'anel', 'orbe', 'coroa', 'bau'];
const SIMBOLOS = ['agua', 'amigos', 'anzol', 'barril', 'batalha', 'bronze', 'canhao', 'castelo', 'certo', 'cesta', 'clones', 'corrente', 'corrida', 'corvo', 'couraca', 'delicia', 'descarga', 'diamante', 'disparada', 'dragao', 'drenar', 'escavar', 'esfera', 'espirito', 'feixe', 'festa', 'flechas', 'fogo', 'fusao', 'gelo', 'grito', 'guindaste', 'investida', 'lancachamas', 'lixeira', 'lobo', 'machado', 'manto', 'mapa', 'martelo', 'meteoros', 'mochila', 'moita', 'mover', 'neutro', 'nevasca', 'orbes', 'ouro', 'pata', 'pedras', 'platina', 'porquinho', 'prata', 'presente', 'psiquico', 'raio', 'raposa', 'redemoinho', 'reflexo', 'robo', 'rolamento', 'salto', 'sino', 'sombra', 'sopro', 'telecinese', 'tempestade', 'terra', 'tornado', 'treino', 'tronco', 'trovoada', 'turbilhao', 'veneno', 'ver', 'vila'];
const SONS = ['musica-fazenda', 'musica-batalha', 'vitoria', 'derrota', 'toque', 'certo', 'errado', 'agua', 'impacto', 'desvio', 'explosao', 'raio', 'fogo', 'gelo', 'pedras', 'carga', 'queda'];
const ARQUIVOS = [
  './', 'index.html', 'css/estilo.css', 'css/tema.css', 'manifest.webmanifest',
  'imagens/tema/abertura.webp', 'imagens/tema/cenario.webp', 'imagens/tema/madeira.webp',
  'js/base.js', 'js/simbolos.js', 'js/audio.js', 'js/avatar.js', 'js/colecoes.js', 
  'js/fazenda-regras.js', 'js/batalha-regras.js', 'js/duelo-regras.js', 'js/ensaio.js', 'js/treino-regras.js', 'js/itens-regras.js', 'js/arena-regras.js', 'js/mestre-regras.js', 'js/mestre.js', 'js/rede.js', 'js/arena.js', 'js/itens.js', 'js/glossario.js', 'js/fazenda.js', 'js/animacoes.js', 'js/poses.js', 'js/figuras.js', 'js/sprites.js', 'js/fazenda-vida.js', 'js/bichos.js', 'js/batalha.js', 'js/duelo-efeitos.js', 'js/duelo.js', 'js/treino.js', 'js/vila.js', 'js/telas.js', 'js/conta.js',
  'imagens/galo.webp', 'imagens/cabra.webp', 'imagens/falcao.webp', 'imagens/touro.webp', 'imagens/galo-anim.webp', 'imagens/cabra-anim.webp', 'imagens/falcao-anim.webp', 'imagens/touro-anim.webp', 'imagens/harpia-anim.webp', 'imagens/boitata-anim.webp', 'imagens/onca-anim.webp', 'imagens/jacare-anim.webp', 'imagens/mico-anim.webp', 'imagens/guara-anim.webp', 'imagens/kraken-anim.webp', 'imagens/lobo-anim.webp', 'imagens/tigre-anim.webp', 'imagens/chacal-anim.webp', 'imagens/golem-anim.webp', 'imagens/komodo-anim.webp', 'imagens/galinha-anim.webp', 'imagens/vaca-anim.webp', 'imagens/ovelha-anim.webp', 'imagens/capi-anim.webp', 'imagens/astronauta-anim.webp', 'imagens/cavaleira-anim.webp', 'imagens/cao-poses.webp', 'imagens/galo-1-anim.webp', 'imagens/cabra-1-anim.webp', 'imagens/falcao-1-anim.webp', 'imagens/touro-1-anim.webp', 'imagens/galo-2-anim.webp', 'imagens/cabra-2-anim.webp', 'imagens/falcao-2-anim.webp', 'imagens/touro-2-anim.webp', 'imagens/galo-3-anim.webp', 'imagens/cabra-3-anim.webp', 'imagens/falcao-3-anim.webp', 'imagens/touro-3-anim.webp', 'imagens/galcao-anim.webp', 'imagens/cao-1-poses.webp', 'imagens/cao-2-poses.webp', 'imagens/cao-3-poses.webp',
  'imagens/capi/acenando.webp', 'imagens/capi/comemorando.webp', 'imagens/capi/falando.webp', 'imagens/capi/feliz.webp', 'imagens/capi/lendo.webp', 'imagens/capi/normal.webp', 'imagens/capi/pensando.webp', 'imagens/capi/piscando.webp', 'imagens/capi/triste.webp', 'imagens/icones/alvo.webp', 'imagens/icones/bau-aberto.webp', 'imagens/icones/bau.webp', 'imagens/icones/cadeado.webp', 'imagens/icones/carrinho.webp', 'imagens/icones/casa.webp', 'imagens/icones/celeiro.webp', 'imagens/icones/chama.webp', 'imagens/icones/coracao.webp', 'imagens/icones/coroa.webp', 'imagens/icones/estrela.webp', 'imagens/icones/haltere.webp', 'imagens/icones/livro.webp', 'imagens/icones/medalha.webp', 'imagens/icones/moeda.webp', 'imagens/icones/paleta.webp', 'imagens/icones/perfil.webp', 'imagens/icones/raio.webp', 'imagens/icones/trofeu.webp',
  'icones/favicon.png', 'icones/icone-maskable.png', 'icones/icone-192.png', 'icones/icone-512.png',
  ...FIGURAS.map((n) => 'imagens/fazenda/' + n + '.webp'),
  ...ITENS.map((n) => 'imagens/itens/' + n + '.webp'),
  ...SIMBOLOS.map((n) => 'imagens/simbolos/' + n + '.webp'),
  ...SONS.map((n) => 'sons/' + n + '.mp3'),
  ...TRAJES.flatMap((n) => ['imagens/trajes/capivara-' + n + '.webp', 'imagens/trajes/pessoa-' + n + '.webp'])
];

self.addEventListener('install', (ev) => {
  ev.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (ev) => {
  ev.waitUntil(caches.keys()
    .then((nomes) => Promise.all(nomes.filter((n) => /^(feragacci|brunnolingo)-/.test(n) && n !== CACHE).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (ev) => {
  const url = new URL(ev.request.url);
  if (ev.request.method !== 'GET' || url.origin !== location.origin) return;
  ev.respondWith(
    fetch(ev.request, { cache: 'no-cache' }).then((resposta) => {
      if (resposta.ok) {
        const copia = resposta.clone();
        ev.waitUntil(caches.open(CACHE).then((c) => c.put(ev.request, copia)));
      }
      return resposta;
    }).catch(() => caches.match(ev.request, { ignoreSearch: true }).then((r) => r || caches.match('index.html')))
  );
});
