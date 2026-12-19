/* Login com usuário e senha e sincronização do progresso (Supabase). */
(function () {
  'use strict';

  const BL = window.BL;
  /* Endereço e chave pública do projeto. A proteção dos dados é feita pelas regras (RLS) no banco. */
  const URL_BASE = 'https://rhuqxedltgpjpmpnsipq.supabase.co';
  const CHAVE_PUBLICA = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJodXF4ZWRsdGdwanBtcG5zaXBxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU3MzU4NzQsImV4cCI6MjExMTMxMTg3NH0.XwsCCyJPEhL1nBtNY4iiS94i7rVtJWz9b1Fb-bv1KyE';
  const DOMINIO = 'usuarios.feragacci.invalid';
  const CHAVE_SESSAO = 'feragacci.sessao';
  const CHAVE_VISITANTE = 'feragacci.visitante';

  const ler = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const gravar = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* sem armazenamento */ } };

  /* A chave pública também é usada pelas salas em tempo real (ver js/rede.js). */
  const conta = BL.conta = { situacao: '', servidor: { url: URL_BASE, chave: CHAVE_PUBLICA } };
  conta.sessao = function () {
    try {
      const s = JSON.parse(ler(CHAVE_SESSAO));
      return s && s.id && s.renovacao ? s : null;
    } catch (e) { return null; }
  };

  class Falha extends Error {
    constructor(mensagem, status) { super(mensagem); this.status = status; }
  }

  async function pedir(caminho, { metodo = 'GET', corpo, token, cabecalhos = {} } = {}) {
    const controle = new AbortController();
    const limite = setTimeout(() => controle.abort(), 12000);
    let resposta, dados = null;
    try {
      resposta = await fetch(URL_BASE + caminho, {
        method: metodo, signal: controle.signal,
        headers: Object.assign({
          apikey: CHAVE_PUBLICA, Authorization: 'Bearer ' + (token || CHAVE_PUBLICA), 'Content-Type': 'application/json'
        }, cabecalhos),
        body: corpo === undefined ? undefined : JSON.stringify(corpo)
      });
      const texto = await resposta.text();
      if (texto) dados = JSON.parse(texto);
    } catch (e) {
      throw new Falha('Sem conexão com o servidor. Verifique a internet e tente novamente.', 0);
    } finally {
      clearTimeout(limite);
    }
    if (!resposta.ok) {
      throw new Falha((dados && (dados.erro || dados.msg || dados.message || dados.error_description)) || 'Falha no servidor.', resposta.status);
    }
    return dados;
  }

  function guardarSessao(r) {
    const s = {
      id: r.user.id,
      usuario: (r.user.user_metadata && r.user.user_metadata.usuario) || r.user.email.split('@')[0],
      token: r.access_token, renovacao: r.refresh_token,
      expira: Date.now() + r.expires_in * 1000
    };
    gravar(CHAVE_SESSAO, JSON.stringify(s));
    return s;
  }

  /* Devolve um token válido, renovando quando necessário. */
  async function token() {
    let s = conta.sessao();
    if (!s) throw new Falha('Sessão encerrada.', 401);
    if (s.expira - Date.now() > 60000) return s.token;
    try {
      s = guardarSessao(await pedir('/auth/v1/token?grant_type=refresh_token', { metodo: 'POST', corpo: { refresh_token: s.renovacao } }));
    } catch (e) {
      if (e.status === 400 || e.status === 401 || e.status === 403) throw new Falha('Sua sessão expirou. Entre novamente.', 401);
      throw e;
    }
    return s.token;
  }

  /* Chamada ao banco com a sessão atual, usada pelas batalhas. */
  conta.consultar = async (caminho, opcoes = {}) => pedir(caminho, Object.assign({}, opcoes, { token: await token() }));

  conta.entrar = async function (usuario, senha) {
    try {
      return guardarSessao(await pedir('/auth/v1/token?grant_type=password', {
        metodo: 'POST', corpo: { email: usuario + '@' + DOMINIO, password: senha }
      }));
    } catch (e) {
      if (e.status === 400) throw new Falha('Usuário ou senha incorretos.', 400);
      throw e;
    }
  };

  conta.cadastrar = async function (usuario, senha) {
    await pedir('/functions/v1/cadastrar', { metodo: 'POST', corpo: { usuario, senha } });
    return conta.entrar(usuario, senha);
  };

  /* ---------- Sincronização ---------- */
  const emSessao = () => document.body.classList.contains('em-sessao');
  let andamento = null, agendado = null;

  function situacao(texto) {
    conta.situacao = texto;
    const el = document.querySelector('[data-situacao]');
    if (el) el.textContent = texto;
  }

  /* Compara a versão do servidor com a última conhecida neste aparelho. */
  async function trocarDados() {
    const s = conta.sessao();
    if (!s || BL.perfilAtual() !== s.id) return false;
    let mudouTela = false;
    for (let tentativa = 0; tentativa < 3; tentativa++) {
      const acesso = await token();
      const linhas = await pedir('/rest/v1/progresso?select=dados,versao&user_id=eq.' + s.id, { token: acesso });
      if (BL.perfilAtual() !== s.id || emSessao()) return mudouTela;
      const remoto = linhas[0], meta = BL.meta();

      if (!remoto) {
        const enviado = JSON.stringify(BL.estado);
        try {
          await pedir('/rest/v1/progresso', { metodo: 'POST', token: acesso, corpo: { user_id: s.id, dados: JSON.parse(enviado), versao: 1 } });
        } catch (e) {
          if (e.status === 409) continue;
          throw e;
        }
        BL.definirMeta({ versao: 1, pendente: JSON.stringify(BL.estado) !== enviado });
        return mudouTela;
      }

      if (remoto.versao !== meta.versao) {
        BL.receber(remoto.dados, meta.pendente);
        BL.definirMeta({ versao: remoto.versao, pendente: meta.pendente });
        mudouTela = true;
      }
      if (!BL.meta().pendente) return mudouTela;

      const base = BL.meta().versao;
      const enviado = JSON.stringify(BL.estado);
      const gravadas = await pedir('/rest/v1/progresso?user_id=eq.' + s.id + '&versao=eq.' + base, {
        metodo: 'PATCH', token: acesso, cabecalhos: { Prefer: 'return=representation' },
        corpo: { dados: JSON.parse(enviado), versao: base + 1 }
      });
      if (BL.perfilAtual() !== s.id) return mudouTela;
      if (gravadas.length) {
        BL.definirMeta({ versao: base + 1, pendente: JSON.stringify(BL.estado) !== enviado });
        return mudouTela;
      }
      /* Outro aparelho gravou antes: repete a comparação. */
    }
    return mudouTela;
  }

  conta.sincronizar = function () {
    if (!conta.sessao()) return Promise.resolve(false);
    if (BL.mestre.ativo()) {
      situacao('Modo game master: este progresso fica somente neste aparelho.');
      return Promise.resolve(false);
    }
    if (andamento) return andamento;
    clearTimeout(agendado);
    situacao('Sincronizando...');
    andamento = trocarDados().then((mudou) => {
      situacao(BL.meta().pendente ? 'Há alterações a enviar.' : 'Progresso salvo na sua conta.');
      if (BL.meta().pendente && !emSessao()) conta.agendar(8000);
      return mudou;
    }).catch((e) => {
      if (e.status === 401) { encerrarLocal(); telaLogin(e.message); return false; }
      situacao('Sem sincronização: o progresso está salvo neste aparelho.');
      return false;
    }).finally(() => { andamento = null; });
    return andamento;
  };

  conta.agendar = function (espera = 2500) {
    if (!conta.sessao()) return;
    clearTimeout(agendado);
    agendado = setTimeout(async () => {
      if (emSessao()) return;
      if (await conta.sincronizar()) redesenhar();
    }, espera);
  };
  BL.aoSalvar = () => conta.agendar();

  function redesenhar() {
    if (!emSessao() && !document.querySelector('.veu')) BL.desenhar();
  }

  /* ---------- Entrada e saída ---------- */
  function encerrarLocal() {
    clearTimeout(agendado);
    gravar(CHAVE_SESSAO, null);
  }

  conta.sair = async function () {
    if (!conta.sessao()) { telaLogin(); return; }
    /* Antes de sair, o progresso normal volta a ser o perfil aberto, para ser enviado. */
    BL.mestre.fechar();
    await conta.sincronizar();
    if (!conta.sessao()) return;
    if (BL.meta().pendente) {
      const ok = await BL.dialogo({
        titulo: 'Sair sem sincronizar?', texto: 'Há progresso que ainda não foi enviado. Ele ficará guardado neste aparelho até o próximo acesso.',
        botoes: [{ rotulo: 'Cancelar', valor: false, classe: 'azul' }, { rotulo: 'Sair', valor: true, classe: 'texto vermelho' }]
      });
      if (!ok) { await BL.mestre.iniciar(); BL.desenhar(); return; }
    }
    const s = conta.sessao();
    if (s) pedir('/auth/v1/logout?scope=local', { metodo: 'POST', token: s.token }).catch(() => {});
    encerrarLocal();
    telaLogin();
  };

  function abrirPerfil(id) {
    BL.carregar(id);
    gravar(CHAVE_VISITANTE, id ? null : '1');
  }

  async function mostrarSite() {
    document.querySelector('.entrada')?.remove();
    document.body.classList.remove('na-entrada');
    BL.desenhar(true);
    BL.vila.boasVindas();
    BL.batalha.verificar();
    BL.arena.entrarPorConvite();
  }

  async function abrirConta(contaNova) {
    const s = conta.sessao();
    const temSalvo = BL.existePerfil(s.id);
    /* Oferece levar o progresso feito sem conta para a conta recém-criada. */
    const visitante = BL.espiar(null);
    abrirPerfil(s.id);
    if (contaNova && !temSalvo && BL.temProgresso(visitante)) {
      const levar = await BL.dialogo({
        titulo: 'Usar o progresso deste aparelho?',
        texto: 'Há uma fazenda salva neste aparelho sem conta. Deseja transferi-la para a conta nova?',
        botoes: [{ rotulo: 'Transferir', valor: true }, { rotulo: 'Começar do zero', valor: false, classe: 'texto' }]
      });
      if (levar) BL.receber(visitante, false, true);
    }
    if (!BL.estado.nome) BL.estado.nome = s.usuario;
    await conta.sincronizar();
    await BL.mestre.iniciar();
    BL.atualizarDia();
    mostrarSite();
  }

  function telaLogin(mensagem) {
    document.querySelectorAll('.entrada, .veu, .sessao').forEach((e) => e.remove());
    document.body.classList.remove('em-sessao');
    document.body.classList.add('na-entrada');
    let criando = false;
    /* A entrada abre nas boas-vindas, que explicam o jogo e deixam jogar sem conta; o formulário
       de conta fica recolhido atrás do botão secundário. Com mensagem (sessão expirada), abre
       direto no formulário. */
    const convidado = BL.arena.convitePendente();
    const tela = BL.el(
      '<div class="entrada"><div class="entrada-caixa">' + BL.mascote('acenando', 130) +
      '<h1 class="marca">feragacci</h1>' +
      '<div class="boas-vindas">' +
      (convidado
        ? '<p class="apresentacao"><b>Você foi desafiado!</b> Um amigo te espera na sala ' + convidado + ' para um duelo. Direto no navegador, sem baixar nada e sem criar conta.</p>' +
          '<button type="button" class="botao verde grande visitante">Entrar na sala e duelar</button>'
        : '<p class="apresentacao">Plante, colha, capture Feramons e suba na Arena. Direto no navegador, sem baixar nada.</p>' +
          '<div class="chips entrada-chips"><span class="chip">🌽 Plante e colha</span><span class="chip">🐾 Capture Feramons</span><span class="chip">⚔️ Vença na Arena</span></div>' +
          '<button type="button" class="botao verde grande visitante">▶ Jogar agora</button>') +
      '<button type="button" class="botao contorno abrir-conta">Já tenho conta · Criar conta</button>' +
      '<p class="miudo">Jogando sem conta, o progresso fica salvo neste navegador. Você pode criar a conta depois, sem perder a fazenda.</p>' +
      '</div>' +
      '<div class="conta-formulario" hidden>' +
      '<div class="alternar" role="tablist"><button type="button" role="tab" data-modo="entrar">Entrar</button><button type="button" role="tab" data-modo="criar">Criar conta</button></div>' +
      '<form novalidate>' +
      '<label>Usuário<input name="usuario" autocomplete="username" autocapitalize="off" spellcheck="false" maxlength="20" required></label>' +
      '<label>Senha<input name="senha" type="password" maxlength="72" required></label>' +
      '<label class="confirmacao">Repita a senha<input name="confirmacao" type="password" autocomplete="new-password" maxlength="72"></label>' +
      '<p class="regra"></p><p class="erro" role="alert"></p>' +
      '<button type="submit" class="botao"></button></form>' +
      '<button type="button" class="botao texto voltar">← Voltar</button>' +
      '</div>' +
      '</div></div>');
    const form = tela.querySelector('form');
    const erro = tela.querySelector('.erro');
    erro.textContent = mensagem || '';
    function modo(novo) {
      criando = novo;
      tela.querySelectorAll('[data-modo]').forEach((b) => {
        const ativo = (b.dataset.modo === 'criar') === criando;
        b.classList.toggle('ativa', ativo);
        b.setAttribute('aria-selected', ativo);
      });
      tela.querySelector('.confirmacao').hidden = !criando;
      form.senha.autocomplete = criando ? 'new-password' : 'current-password';
      tela.querySelector('.regra').textContent = criando
        ? 'Usuário de 3 a 20 caracteres e senha de ao menos 8. Guarde a senha: não há recuperação por e-mail.' : '';
      form.querySelector('[type="submit"]').textContent = criando ? 'Criar conta' : 'Entrar';
    }
    tela.querySelectorAll('[data-modo]').forEach((b) => b.addEventListener('click', () => { erro.textContent = ''; modo(b.dataset.modo === 'criar'); }));
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const usuario = form.usuario.value.trim().toLowerCase();
      const senha = form.senha.value;
      erro.textContent = '';
      if (!/^[a-z0-9._]{3,20}$/.test(usuario)) { erro.textContent = 'O usuário deve ter de 3 a 20 caracteres: letras sem acento, números, ponto ou sublinhado.'; return; }
      if (!senha) { erro.textContent = 'Informe a senha.'; return; }
      if (criando && senha.length < 8) { erro.textContent = 'A senha deve ter ao menos 8 caracteres.'; return; }
      if (criando && senha !== form.confirmacao.value) { erro.textContent = 'As senhas não coincidem.'; return; }
      const botao = form.querySelector('[type="submit"]');
      botao.disabled = true;
      botao.textContent = 'Aguarde...';
      try {
        if (criando) await conta.cadastrar(usuario, senha); else await conta.entrar(usuario, senha);
        await abrirConta(criando);
      } catch (e) {
        erro.textContent = e.message;
        botao.disabled = false;
        modo(criando);
      }
    });
    tela.querySelector('.visitante').addEventListener('click', () => {
      abrirPerfil(null);
      BL.atualizarDia();
      mostrarSite();
    });
    /* Alterna entre as boas-vindas e o formulário de conta. */
    function mostrarFormulario(mostrar) {
      tela.classList.toggle('com-formulario', mostrar);
      tela.querySelector('.boas-vindas').hidden = mostrar;
      tela.querySelector('.conta-formulario').hidden = !mostrar;
      if (mostrar) form.usuario.focus();
    }
    tela.querySelector('.abrir-conta').addEventListener('click', () => mostrarFormulario(true));
    tela.querySelector('.voltar').addEventListener('click', () => mostrarFormulario(false));
    modo(false);
    if (mensagem) mostrarFormulario(true);
    document.body.appendChild(tela);
  }
  conta.telaLogin = telaLogin;

  conta.iniciar = async function () {
    const s = conta.sessao();
    if (s) {
      BL.carregar(s.id);
      document.body.classList.add('na-entrada');
      const espera = BL.el('<div class="entrada"><div class="entrada-caixa">' + BL.mascote('pensando', 130) + '<p class="sub">Carregando o seu progresso...</p></div></div>');
      document.body.appendChild(espera);
      await Promise.race([conta.sincronizar(), new Promise((r) => setTimeout(r, 5000))]);
      if (!conta.sessao()) return;
      await BL.mestre.iniciar();
      BL.atualizarDia();
      mostrarSite();
    } else if (ler(CHAVE_VISITANTE)) {
      abrirPerfil(null);
      BL.atualizarDia();
      mostrarSite();
    } else {
      /* Mantém o progresso anterior disponível em "Continuar sem conta". */
      BL.carregar(null);
      telaLogin();
    }
  };

  document.addEventListener('visibilitychange', async () => {
    if (!conta.sessao() || emSessao()) return;
    if (await conta.sincronizar()) redesenhar();
  });
  window.addEventListener('online', () => conta.agendar(500));

  conta.iniciar();
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
    /* Retira o funcionamento sem internet instalado no endereço anterior do jogo. */
    navigator.serviceWorker.getRegistrations()
      .then((todos) => todos.filter((r) => new URL(r.scope).pathname === '/brunnolingo/').forEach((r) => r.unregister()))
      .catch(() => {});
  }
})();
