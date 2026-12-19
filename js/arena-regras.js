/* Arena: a escada de bots, do Bronze à Lenda, e os prêmios das vitórias. Ver testes/arena.js. */
(function (raiz) {
  'use strict';

  const node = typeof module !== 'undefined' && module.exports;
  const D = node ? require('./duelo-regras.js') : raiz.Duelo;
  const I = node ? require('./itens-regras.js') : raiz.Itens;

  const DIVISOES = [
    { nome: 'Bronze', icone: '🥉' }, { nome: 'Prata', icone: '🥈' }, { nome: 'Ouro', icone: '🥇' },
    { nome: 'Platina', icone: '💠' }, { nome: 'Diamante', icone: '💎' }, { nome: 'Lenda', icone: '👑' }
  ];
  const POR_DIVISAO = 5;
  /* Cinco por divisão; o último de cada uma é o campeão. */
  const NOMES = [
    'Bento, o Aprendiz', 'Dalva, a Curiosa', 'Raul, o Teimoso', 'Cecília, a Ligeira', 'Otávio, Campeão de Bronze',
    'Helena, a Paciente', 'Joaquim, o Cascudo', 'Marta, a Astuta', 'Vicente, o Veloz', 'Iara, Campeã de Prata',
    'Teodoro, o Estrategista', 'Aurora, a Brilhante', 'Gaspar, o Feroz', 'Luzia, a Certeira', 'Baltazar, Campeão de Ouro',
    'Eulália, a Serena', 'Ramiro, o Incansável', 'Celeste, a Imprevisível', 'Heitor, o Bravo', 'Valquíria, Campeã de Platina',
    'Anselmo, o Mestre', 'Dandara, a Implacável', 'Severino, o Trovão', 'Isadora, a Sombra', 'Leônidas, Campeão de Diamante',
    'Morgana, a Encantada', 'Ulisses, o Errante', 'Íris, a Invencível', 'Orfeu, o Guardião', 'Capi, a Lenda Suprema'
  ];
  const ANIMAIS = ['onca', 'jacare', 'harpia', 'chacal', 'golem'];
  /* Golpes de outros animais que os bots mais avançados aprenderam. */
  const EXTRAS = {
    onca: ['lancachamas', 'turbilhao'], jacare: ['redemoinho', 'tempestade'], harpia: ['descarga', 'psiquico'],
    chacal: ['telecinese', 'psiquico'], golem: ['tempestade', 'lancachamas']
  };
  const arredondar = (v) => Math.round(v * 100) / 100;

  function bot(n) {
    const divisao = Math.floor(n / POR_DIVISAO), t = n / (NOMES.length - 1);
    /* Os animais se alternam, para que cada campeão use um diferente; a última adversária usa a Fênix. */
    const id = n === NOMES.length - 1 ? 'onca' : ANIMAIS[(n + divisao) % ANIMAIS.length];
    const campeao = n % POR_DIVISAO === POR_DIVISAO - 1, naturais = D.NATURAIS[id], extras = EXTRAS[id];
    /* O Ataque rápido é de todos. Bronze e Prata levam mais uma habilidade própria; Ouro e Platina, duas; Diamante e Lenda trocam a própria por outras. */
    const golpes = divisao < 2 ? naturais.slice(0, 2) : divisao < 4 ? [naturais[0], naturais[1], extras[0]] : [naturais[0], extras[0], extras[1]];
    const b = {
      n, id, nome: NOMES[n], divisao, campeao, golpes,
      nivel: 1 + Math.round(t * 14),
      vantagem: { vida: arredondar(0.8 + 0.7 * t + (campeao ? 0.08 : 0)), golpe: arredondar(0.65 + 0.65 * t), especial: arredondar(0.6 + 0.55 * t) },
      ia: {
        esquiva: arredondar(0.05 + 0.45 * t), confronto: arredondar(0.7 * t), demora: arredondar(1.3 - t), varia: arredondar(1.4 - t),
        /* A partir da Prata, os bots também se transformam. */
        transforma: divisao >= 1
      }
    };
    /* O Bento é o duelo de estreia: bem mais fraco e lento, para a primeira luta ensinar
       os botões em vez de punir quem ainda não os conhece. Os demais seguem a curva. */
    if (n === 0) {
      b.vantagem = { vida: 0.55, golpe: 0.45, especial: 0.4 };
      b.ia = { esquiva: 0, confronto: 0, demora: 2.2, varia: 1.6, transforma: false };
    }
    return b;
  }
  const BOTS = NOMES.map((_, n) => bot(n));

  /* Prêmio da primeira vitória sobre o bot; nas repetições, um prêmio menor. */
  const premio = (n, primeira) => (primeira ? { folhas: 60 + 40 * n, moedas: 10 + 3 * n } : { folhas: 10 + 5 * n, moedas: 0 });

  const vencidos = (estado) => Math.max(0, Math.min(BOTS.length, Math.floor(estado.arena.degrau) || 0));
  /* Podem ser enfrentados os já vencidos e o próximo da escada. */
  const liberado = (estado, n) => Number.isInteger(n) && n >= 0 && n < BOTS.length && n <= vencidos(estado);

  /* Cansaço do Bento: cada derrota do jogador antes da primeira vitória tira 10% da vida
     dele na próxima tentativa, até 30%. Depois de vencido, não vale mais. */
  const cansaco = (estado) => (vencidos(estado) > 0 ? 0 : Math.min(3, Math.max(0, Math.floor(estado.arena.derrotasEstreia) || 0)) * 10);
  /* O bot como ele entra na luta: o Bento cansado vem com menos vida. */
  function botPara(estado, n) {
    const b = BOTS[n], c = n === 0 ? cansaco(estado) : 0;
    if (!c) return b;
    return Object.assign({}, b, { vantagem: Object.assign({}, b.vantagem, { vida: arredondar(b.vantagem.vida * (1 - c / 100)) }) });
  }

  /* Encerra a luta contra o bot n. Somente a vitória conta; não há rebaixamento. */
  function concluir(estado, n, venceu, agora, sorteio = Math.random) {
    if (!liberado(estado, n)) return { venceu: false };
    if (!venceu) {
      if (n === 0 && vencidos(estado) === 0) {
        estado.arena.derrotasEstreia = (Math.floor(estado.arena.derrotasEstreia) || 0) + 1;
        estado.vila.mexido = agora;
        return { venceu: false, cansaco: cansaco(estado) };
      }
      return { venceu: false };
    }
    const primeira = n === vencidos(estado), p = premio(n, primeira);
    estado.vila.folhas += p.folhas;
    estado.moedas += p.moedas;
    estado.arena.vitorias++;
    if (primeira) estado.arena.degrau = n + 1;
    estado.vila.mexido = agora;
    const b = BOTS[n], divisao = primeira && b.campeao ? DIVISOES[b.divisao].nome : '';
    const itens = I.premiarBot(estado, n, b.divisao, b.campeao, primeira, sorteio);
    return Object.assign({ venceu: true, primeira, divisao }, p, itens);
  }

  /* Resultado contra um amigo: 1 vitória, 0 derrota, −1 empate (não conta). */
  function registrarAmistoso(estado, resultado, agora) {
    if (resultado === 1) estado.arena.amigos.v++;
    else if (resultado === 0) estado.arena.amigos.d++;
    else return;
    estado.vila.mexido = agora;
  }

  /* Código de sala: cinco caracteres, sem os que se confundem (0 e O, 1 e I). */
  const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const novoCodigo = (sorteio = Math.random) => Array.from({ length: 5 }, () => LETRAS[Math.floor(sorteio() * LETRAS.length)]).join('');
  const lerCodigo = (texto) => {
    const c = String(texto || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    return c.length === 5 && Array.from(c).every((l) => LETRAS.includes(l)) ? c : '';
  };

  const Arena = { DIVISOES, POR_DIVISAO, BOTS, premio, vencidos, liberado, cansaco, botPara, concluir, registrarAmistoso, novoCodigo, lerCodigo };
  if (node) module.exports = Arena;
  else raiz.Arena = Arena;
})(typeof window !== 'undefined' ? window : globalThis);
