# Feragacci

Jogo de fazenda, captura de animais e duelos, em português.

**Acesse:** https://brunnofaragacci.github.io/feragacci/

## Recursos

- Sons: música de fundo na fazenda e nas batalhas, vinhetas de vitória e derrota e efeitos gravados, gerados no Gemini (`sons/`, preparados por `ferramentas/sons.py`; ligação em `js/audio.js`). Música e efeitos são desligados separadamente nas Configurações do Perfil.
- Quatro destinos no menu: Fazenda (campo, Celeiro, Vila e Defesa), Animais (coleção, captura, a ficha de cada animal com nível, golpes e itens, mochila, baús e guia), Batalhar (Arena, ataques a fazendas e duelo contra um amigo) e Loja (roupas, aparência do avatar e personagem da fazenda). O Perfil fica no topo.
- Fazenda da Capi: campo interativo, sem barra de ferramentas. Tocar (ou arrastar) em um item pronto faz a colheita; tocar em qualquer outro item ou lote abre um quadro com as opções dele, como plantar, regar, adubar, alimentar, evoluir (com o custo e o tempo), mover, remover, construir e decorar. Há os botões "Regar tudo", "Colher tudo" e de ampliar o terreno. Em telas largas, o menu fica estreito e o campo ocupa a altura disponível. Os produtos do celeiro podem ser vendidos ou usados para alimentar os animais.
- Vila da Capi, dentro da fazenda: as construções, liberadas pelo nível da fazenda, produzem folhas mesmo com o site fechado. Inclui prêmios por níveis construídos; o presente diário aparece abaixo do campo quando está disponível; cada bot vencido na Arena aumenta a produção.
- Arena contra os bots: 30 adversários em seis divisões, do Bronze à Lenda, enfrentados em ordem. Cada primeira vitória rende folhas, moedas, adubo, fôlego e produção em dobro na vila, além de adiantar obras e treinos.
- Duelo em tempo real contra um amigo: uma pessoa cria a sala e envia o código à outra. Não há prêmios; o placar de vitórias e derrotas fica no perfil.
- Captura sem limite diário: procurar um animal sorteado, pagar as folhas da tentativa, vencê-lo em um duelo e capturá-lo. Capturar um repetido sobe um nível. Os animais de batalha vão do nível 1 ao 15, ficam mais fortes a cada nível e mudam de aparência nos níveis 5, 10 e 15; a partir do nível 5, é possível voltar a qualquer aparência já liberada.
- Duelos: os animais se movem e golpeiam sozinhos; todo animal tem uma passiva sempre ativa e leva o Ataque rápido mais uma habilidade escolhida entre as que conhece (a segunda só abre no nível máximo); o jogador decide quando usar cada uma e desvia dos golpes do adversário. Com a barra de fúria cheia, o animal se transforma, causa 25% a mais de dano e libera um especial, uma vez por luta. As habilidades se combinam (por exemplo, os clones repetem o ataque seguinte, e um alvo molhado, congelado ou preso fica vulnerável a certos golpes), e dois feixes disparados um contra o outro entram em choque. Há ainda efeitos temporários, como cura, reflexo, couraça elétrica, invisibilidade, lentidão e ajudantes.
- Batalha automática: antes ou durante os duelos de captura e da Arena, o jogador pode deixar o jogo comandar o animal (habilidades, transformação e desvio), com as mesmas recompensas. Não existe nos duelos entre amigos nem no combate livre.
- Elementos: cada Feramon tem um elemento (harpia, neutro; boitatá, fogo; onça, sombra; jacaré, água; mico-leão, raio; lobo-guará, neutro; kraken, água; lobo do trovão, raio; tigre samurai, neutro; chacal, sombra; golem de cristal, terra; dragão-de-komodo, fogo) e cada golpe também. Água vence fogo, que vence sombra, que vence terra, que vence raio, que vence água; a vantagem soma 25% ao dano e a desvantagem retira 20%. Os golpes neutros não mudam.
- Demonstração de golpes: o botão "Ver golpe" (na escolha das habilidades, na ficha do animal e no Guia dos animais) abre uma luta de ensaio que mostra o golpe, a transformação ou o especial e o elemento dele, sem gastar nada. Havendo vaga ou treino disponível, a própria demonstração permite colocar o golpe no Feramon.
- Harpia: Feramon de batalha obtido por captura. Voa, é de elemento neutro, conhece tornado, investida e chuva de flechas e, transformada, libera o Vendaval. Nas batalhas entre fazendas, voa sobre as cercas. Arte feita no Google Flow (`ferramentas/quadros.py`).
- Boitatá: sétimo Feramon de batalha, obtido por captura. Flutua, é de fogo, conhece lança-chamas, giro de fogo e feixe crescente e, transformado, libera o Mar de chamas. Como a Harpia, luta somente nos duelos. Arte feita no Google Flow.
- Onça Noturna, Jacaré-açu, Mico-leão e Lobo-guará: Feramons de captura que lutam somente nos duelos. Transformados, liberam o Bote das sombras, a Tromba-d’água, a Pancada elétrica e a Lâmina giratória. Arte feita no Google Flow.
- Kraken, Lobo do Trovão, Tigre Samurai, Chacal, Golem de Cristal e Dragão-de-komodo: seis Feramons de origens variadas, de captura (280 folhas) e somente de duelo. Transformados, liberam a Maré de tentáculos, o Uivo da tempestade, o Corte dos mil golpes, o Julgamento das almas, a Chuva de cristais e a Erupção. Cada um tem uma passiva própria. Arte feita no Google Flow.
- Treino, na ficha de cada animal (o pátio aparece em Animais enquanto houver alguém treinando): até três animais treinam ao mesmo tempo, para ganhar experiência e subir de nível (15 minutos, 1 hora ou 4 horas) ou aprender uma habilidade (de 5 minutos a 1 hora).
- 36 habilidades (entre elas tronco rolante, tornado, reflexo, manto invisível e a maldição do porquinho), das quais cada animal conhece três desde o início e aprende as demais no treino, além de uma transformação e um especial próprios de cada animal.
- Combate livre: todas as habilidades liberadas e energia sem fim, contra um boneco ou um animal que reage, sem gastar nada.
- Batalhas entre fazendas: a Onça Noturna (ataque veloz), o Jacaré-açu (derruba cercas), a Harpia (voa) e o Golem de Cristal (investe contra as defesas) atacam, e o Chacal guardião defende; repetições gravadas com os nomes antigos continuam válidas. Animais capturados, defesas, quatro rivais controlados pelo jogo, ataques entre contas com saque de folhas, troféus, escudo de proteção e repetição dos ataques.
- Reforma dos animais (06/12/2026): o Galo, a Cabra, o Falcão, o Touro, o Cão de guarda e a fusão Galcão deixaram o jogo. Ao abrir o jogo, cada conta recebe uma só vez a compensação em folhas (280 pela captura mais o gasto nas evoluções), os itens equipados voltam à Mochila e uma cópia dos dados anteriores fica no aparelho (`feragacci.v1.copia-reforma`). Quem ficar sem animais recebe a Onça Noturna (`Fazenda.reformular`, em `js/fazenda-regras.js`).
- Itens dos animais: 15 itens em quatro raridades (comum, raro, épico e lendário), obtidos em baús, nas vitórias da Arena e em capturas. Cada animal usa uma arma, uma armadura e um amuleto; os itens evoluem até o nível 10 com essência e folhas, e os efeitos valem nos duelos (não nas batalhas entre fazendas). Cada item também tem um tier de forja, de I a V: o item repetido vira essência e uma cópia, e as cópias com essência forjam o tier seguinte, que soma 15% aos efeitos.
- Glossário com todos os animais, as evoluções, os atributos, as habilidades e como consegui-los.
- Personagem personalizável e loja de itens comprados com as moedas do jogo, com 19 conjuntos inspirados em personagens da cultura pop.
- Login com usuário e senha, com o progresso sincronizado entre aparelhos.
- Tema claro e escuro, instalação no celular e funcionamento sem internet.
- Interface ajustada para celular (em pé e deitado), tablet e computador, com atalhos de teclado.

- Papéis: o usuário master concede e retira o papel de game master na tela Perfil. Master e game master têm o modo "tudo liberado", que usa uma cópia do progresso, guardada somente no aparelho; o progresso normal não é alterado. Os papéis são decididos no banco (`supabase/migrations/0003_papeis.sql`); a troca do master é feita somente no painel do Supabase.

## Observações

- Não há recuperação de senha: as contas não usam e-mail.
- Sem conta, o progresso fica somente no navegador.
- O duelo contra um amigo precisa de internet e das duas pessoas com o site aberto. A luta é calculada no aparelho de quem criou a sala; as mensagens passam pelo serviço de tempo real do Supabase e não são gravadas.

## Manutenção

Não há etapa de compilação. Após alterar, execute:

```
node testes/fazenda.js
node testes/batalha.js
node testes/duelo.js
node testes/treino.js
node testes/arena.js
node testes/itens.js
node testes/mestre.js
node testes/ensaio.js
node testes/simbolos.js
```

Os sprites dos animais de ataque ficam em `imagens/` e foram gerados com o Gemini. Para criar outros, salve a imagem com fundo magenta em `imagens/originais/`, execute `python ferramentas/recortar.py` e inclua o arquivo em `sw.js`.

Os animais de ataque, os animais da fazenda e a Capi fazendeira têm animação quadro a quadro, feita a partir de vídeos do Gemini com fundo magenta: coloque os vídeos em `imagens/originais/`, ajuste os trechos em `ferramentas/quadros.py` e execute-o. Ele grava `imagens/<nome>-anim.webp` e `js/animacoes.js`. A página `animacoes.html` mostra os movimentos ampliados. Se o fundo do vídeo sair avermelhado e deixar um véu no recorte, reduza `limite_chave` (como em `onca-3`, se vier a existir).

As plantações, os enfeites, as defesas, as construções da vila e os ícones dos produtos vêm de folhas em grade sobre fundo magenta: salve as imagens em `imagens/originais/` e execute `python ferramentas/figuras.py`, que grava `imagens/fazenda/` e `js/figuras.js`. Inclua as figuras novas na lista de `sw.js`. Os desenhos são montados em `js/sprites.js`, e os movimentos dos animais e da Capi ficam em `js/fazenda-vida.js`.

As aparências dos níveis 5, 10 e 15 usam o nome do animal seguido de 1, 2 ou 3 (por exemplo, `onca-1` em `ferramentas/quadros.py`). O site passa a usá-las assim que constam em `js/animacoes.js`; enquanto não existem, o animal ganha um brilho na cor da faixa de nível.

O chacal guardião, que defende a fazenda, usa o primeiro quadro da animação do chacal (`ferramentas/figuras.py` grava o retrato em `imagens/fazenda/chacal.webp`). O antigo sistema de folhas de poses (`ferramentas/poses.py`, `js/poses.js`) ficou sem uso, mas continua disponível.

O visual de fazenda (cores, madeira, pergaminho e arte de abertura) fica em `css/tema.css`, carregado depois de `css/estilo.css`. A organização das telas Fazenda (HUD sobre o campo), Animais (cartas) e Batalhar (palco da Arena e botão Duelar) fica em `css/layout.css`, carregado por último. O cenário da fazenda (`imagens/tema/cenario-retrato.webp` e `cenario-paisagem.webp`; a Arena usa `cenario-arena-2.webp`) e os ícones da interface (`imagens/interface/`, gerados por `python ferramentas/interface.py` a partir de `imagens/originais/folha-interface.png`) vieram do Gemini. As três imagens de `imagens/tema/` foram geradas no Gemini; os originais ficam em `imagens/originais/` (`tema-cenario.png`, `tema-madeira.png` e `tema-abertura.png`).

Os personagens da fazenda vendidos na loja (`BL.FAZENDEIROS`, em `js/avatar.js`) usam folhas de animação geradas por `ferramentas/quadros.py` a partir de vídeos do Gemini em fundo magenta: caminhada e cavar a terra. Um personagem novo pede o vídeo em `imagens/originais/`, a entrada em `quadros.py`, o item em `BL.FAZENDEIROS` e a folha em `sw.js`.

A mascote Capi (9 poses, grade 3 x 3) e os ícones da interface (duas grades 4 x 4) também vêm de folhas do Gemini com fundo magenta: salve `folha-capi.png`, `folha-menu.png` e `folha-temas.png` em `imagens/originais/` e execute `python ferramentas/icones.py`, que grava `imagens/capi/` e `imagens/icones/`. No código, use `BL.mascote(pose)` e `BL.icone(nome)`. O aplicativo Gemini do computador cancela o download; a imagem é obtida pelo botão de copiar.

Cada conjunto da loja tem uma ilustração pronta para a capivara e outra para a pessoa, usada quando o personagem veste o conjunto inteiro (`BL.colecao.vestida`); o cenário continua o escolhido. As ilustrações vêm de folhas 2 x 2 do Gemini com fundo magenta: salve `trajes-capivara-1.png` a `trajes-capivara-5.png` e `trajes-pessoa-1.png` a `trajes-pessoa-5.png` em `imagens/originais/` e execute `python ferramentas/trajes.py` (a ordem das figuras está no próprio arquivo, que também retira dois emblemas desenhados pelo gerador). Fora dos conjuntos completos, o personagem é desenhado em SVG por `js/avatar.js`; uma roupa nova precisa das cores de manga e calça em `CORPO`.

Os emojis escritos no código aparecem nas telas como figuras do jogo: `js/simbolos.js` associa cada um a um arquivo, e um emoji novo precisa de uma entrada ali (`testes/simbolos.js` confere). As figuras próprias vêm de cinco folhas 4 x 4 do Gemini (`imagens/originais/folha-simbolos-1.png` a `-5.png`); execute `python ferramentas/simbolos.py`, que grava `imagens/simbolos/`. Em desenhos SVG, use `BL.simboloSVG`. O que cada demonstração de golpe encena fica em `js/ensaio.js`.

Um script novo deve ser incluído em `index.html` e em `sw.js`.

O resultado de cada batalha é calculado no aparelho de quem ataca; o servidor confere o escudo e o limite por hora e calcula o saque.

O banco e a função de cadastro estão em `supabase/`. A chave presente em `js/conta.js` é pública; o acesso aos dados é restringido pelas regras (RLS) do banco.

Projeto pessoal, sem vínculo com o Duolingo, a Nintendo, a The Pokémon Company ou os detentores das obras que inspiraram os conjuntos.
