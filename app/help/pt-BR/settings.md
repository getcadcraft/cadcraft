---
title: Configurações do CadCraft
summary: As configurações do aplicativo de desenho: tamanho do cursor, de onde pende uma cópia colada, o que um clique faz à seleção, quantas linhas a barra de ferramentas usa, onde fica a linha de comando e sua altura, uma área superior compacta, e o indicador de canto.
keywords: linha de comando, linha de comando flutuante, flutuar, encaixar, uma linha, f2, histórico de comandos, commandline, cmdline, toparea, área superior, compacta, cursorsize, mira de tela cheia, cursor de tela cheia, de borda a borda, linhas da barra de ferramentas, exibição da barra de ferramentas, ctrl f1, configurações, preferências, opções, indicador de canto, cubo de vista, ícone de eixo, ícone do UCS, cursor, mira, caixa de escolha, ponto de colagem, ponto-base, clicar em objetos, seleção, pickadd, shift, redefinir, buscar configurações, encontrar uma configuração
from: 7e967740
---

Abra {{ui:Configurações}} pelo ícone de engrenagem na barra do aplicativo, ou com {{key:Mod+,}}. A primeira aba, {{ui:CadCraft}}, guarda as configurações que pertencem a este aplicativo; {{ui:Geral}} guarda as que todos os aplicativos da família compartilham (tema, tamanho e largura do texto dos painéis, a aparência e a ordem da barra de ferramentas). As configurações do CadCraft existem apenas no aplicativo: você as altera aqui, e este navegador as lembra. {{ui:Redefinir configurações do CadCraft}} devolve todas ao início.

## Cursor

**Pequeno**, **Médio** (o início), **Grande** ou **Tela cheia**: o tamanho da mira e da caixa de escolha no desenho. Uma caixa de escolha maior também pega objetos de um pouco mais longe, o que ajuda em uma tela sensível ao toque ou em um desenho muito detalhado.

**Tela cheia** faz as duas linhas da mira atravessarem o desenho de borda a borda, também quando nenhum comando está em execução, para que você possa conferir a olho se duas coisas se alinham em toda a vista. Com a vista dividida, as linhas permanecem no painel em que você trabalha. É o mesmo que o {{cmd:CURSORSIZE}} 100 do AutoCAD: digite {{cmd:CURSORSIZE}} e 100 para tela cheia; um número menor escolhe o tamanho mais próximo (abaixo de 5 Pequeno, de 5 a 9 Médio, de 10 a 99 Grande).

## Ponto de colagem

De onde uma cópia colada pende do cursor após {{key:Mod+V}} ({{cmd:PASTECLIP}}), até você clicar:

- **Canto inferior esquerdo** (o início): o canto inferior esquerdo da extensão dos objetos copiados, como no AutoCAD.
- **Centro**: o meio da extensão deles. Útil para posicionar um símbolo a olho.

Uma cópia feita com `COPYBASE` sempre pende do ponto-base que você escolheu. {{ui:Colar no mesmo lugar}} ({{key:Mod+Shift+V}}) ignora esta configuração: mantém as coordenadas originais. Veja [Copiar, colar e duplicar](topic:copy-paste).

## Clicar em objetos

O que um clique no desenho faz à seleção quando nenhum comando está em execução:

- **Acrescenta à seleção** (o início): cada clique ou janela acrescenta objetos; {{key:Shift}}+clique, ou uma janela com {{key:Shift}}, os tira.
- **Substitui a seleção**: um clique ou uma janela seleciona apenas o que pega. {{key:Shift}}+clique acrescenta um objeto, ou tira um que já está selecionado; uma janela com {{key:Shift}} acrescenta.

Em um prompt `Selecione objetos:` dentro de um comando, os cliques sempre acrescentam (e {{key:Shift}} remove), seja qual for esta configuração. Veja [Selecionar objetos](topic:select-objects).

## Clicar em um ponto vazio

O que um clique onde não há objeto faz quando nenhum comando está em execução. De qualquer forma, ele inicia uma janela de seleção (um segundo clique a termina).

- **Limpa a seleção** (o início): o que estava selecionado é solto. Mantenha {{key:Shift}} pressionado ao clicar para mantê-lo. Se o segundo clique então terminar uma janela, o que estava selecionado volta e a janela acrescenta a ele, então você pode selecionar com várias janelas uma após a outra.
- **Mantém a seleção**: a seleção permanece, como em outros programas de desenho; a janela acrescenta a ela. Pressione {{key:Esc}} para limpar a seleção.

## Arrastar para selecionar

O que pressionar e arrastar em um ponto vazio desenha:

- **Laço** (o início): um contorno à mão livre. Mover primeiro para a direita seleciona o que fica totalmente dentro dele, primeiro para a esquerda o que ele toca; {{key:Space}} enquanto arrasta alterna entre janela, cruzamento e cerca.
- **Retângulo**: a caixa, como um clique e um segundo clique a desenham.

{{cmd:LASSOMODE}} `1` ou `0` define o mesmo. Veja [Seleção por laço](topic:lasso-selection).

## Arrastar para aparar e estender

O que pressionar em um ponto vazio e arrastar faz em {{cmd:TRIM}} e {{cmd:EXTEND}}:

- **Um caminho** (o início): um caminho à mão livre; cada peça que ele cruza é aparada (ou estendida).
- **Uma janela**: uma caixa; cada peça que ela toca é aparada, como faz a opção `C`.

Veja [Aparar e estender](topic:trim-and-extend).

## Posição da barra de ferramentas

{{ui:CadCraft}} › {{ui:Posição da barra de ferramentas}}: **Topo** (o início, como sempre foi), **Embaixo**, **Esquerda** ou **Direita**. À esquerda ou à direita, os grupos de ferramentas se empilham em uma coluna que rola quando é mais alta que a janela, e os botões se quebram em duas ou três linhas. A escolha é salva com as suas configurações, e {{cmd:TOOLBARDOCK}} (`TBDOCK`) a define pela linha de comando. {{ui:Geral}} › {{ui:Restaurar o layout}} devolve a barra de ferramentas ao topo.

As barras dos estilos de menu ficam dentro da barra de ferramentas e se movem com ela, mas o estilo {{ui:Faixa}} foi feito para correr pelo topo ou pela parte de baixo: em um dos lados ele ganha uma coluna estreita que rola. Em um celular, a barra de ferramentas permanece onde o layout do celular a coloca.

## Linhas da barra de ferramentas

Quantas linhas as ferramentas usam acima do desenho, na barra de ferramentas do CadCraft e nos estilos {{ui:Desenho clássico}} e {{ui:Faixa}}:

- **Quebrar para caber** (o início): as ferramentas quebram conforme a largura da janela.
- **2 linhas**: no máximo duas linhas. Quando as ferramentas cabem em duas linhas ou menos nessa largura, elas simplesmente quebram; caso contrário, ficam em duas linhas que rolam para os lados.
- **1 linha**: uma linha que rola para os lados, o que deixa o desenho com mais espaço.

{{key:Shift+Ctrl+F1}} alterna entre as três, e {{cmd:TOOLBARROWS}} define uma. O que os botões mostram (ícones e texto, só ícones, ou só texto) é uma configuração de {{ui:Geral}} › {{ui:Barra de ferramentas}}; {{key:Ctrl+F1}} alterna entre elas, e {{cmd:TOOLBAR}} a define.

## Linha de comando

A linha de comando pode ficar encaixada sob o desenho, como sempre foi, ou flutuar sobre ele, e pode ser tão fina quanto uma linha.

- **Fazê-la flutuar.** Arraste a alça na sua extremidade esquerda para dentro do desenho, ou escolha {{ui:Flutuar sobre o desenho}} no seu menu {{ui:Opções da linha de comando}} (os três pontos na extremidade direita). Arraste a alça de novo para movê-la; o seu lugar é mantido quando a janela muda de tamanho. Arraste a sua borda direita para torná-la mais larga ou mais estreita. Solte-a sobre a barra de status, ou escolha {{ui:Encaixar embaixo}}, para encaixá-la de novo.
- **Torná-la mais fina ou mais alta.** Arraste a sua borda superior: cada passo é uma linha do histórico. Até zero linhas, ela é uma **linha de comando de uma linha**: apenas o prompt e o que você digita, e uma nova mensagem aparece acima dela por um momento. Um clique duplo na borda superior alterna entre uma linha e a altura que você tinha.
- **O histórico.** {{key:F2}}, ou o botão de relógio na linha de comando ({{ui:Histórico de comandos (F2)}}), abre o histórico inteiro acima da linha (abaixo dela quando a linha flutua perto do topo da janela). A digitação continua indo para a linha de comando; {{key:PageUp}} e {{key:PageDown}} rolam o histórico, e {{key:Esc}}, {{key:F2}} ou um clique em outro lugar o fecham. Uma tecla sua no F2 tem prioridade sobre isso.
- **Pelo teclado.** A alça é um botão: com ele em foco, as setas movem uma linha de comando flutuante (com {{key:Shift}}, em passos maiores); {{key:Up}} faz flutuar uma encaixada, e {{key:Down}} na borda inferior a encaixa. A borda superior é um separador: {{key:Up}} e {{key:Down}} acrescentam ou tiram uma linha, {{key:Home}} a torna de uma linha, {{key:End}} a mais alta. Leitores de tela ainda ouvem cada mensagem, também na linha de comando de uma linha.

{{ui:CadCraft}} › {{ui:Linha de comando}} tem as mesmas escolhas: {{ui:Encaixada embaixo}} ou {{ui:Flutuante}}, {{ui:Linhas do histórico exibidas}} (0 a 12) e {{ui:Altura padrão}}. {{cmd:COMMANDLINE}} (`CMDLINE`) as define pela linha de comando. O lugar e a altura são mantidos para o CadCraft neste navegador junto com o resto do layout, então um ambiente de trabalho salvo as carrega; {{ui:Geral}} › {{ui:Restaurar o layout}} encaixa a linha de comando de novo na sua altura padrão. Em um celular, a linha de comando permanece encaixada com uma linha de histórico; o botão do histórico também funciona ali.

{{ui:CadCraft}} › {{ui:Letras das opções}} mantém as letras que você escolheu para as opções de comando: {{ui:Editar…}} abre o arquivo, {{ui:Importar…}} o substitui por um arquivo que você escolhe, e {{ui:Exportar}} o salva. Veja [Dar às opções de comando suas próprias letras](topic:option-letters).

Quando a janela está baixa e a verificação de layout oferece um layout mais compacto, o seu {{ui:Sim}} também transforma a linha de comando em uma linha se o desenho ainda ficar baixo depois das barras de ferramentas.

## Camada por tipo

{{ui:Configurações}} › {{ui:Desenho}} › {{ui:Camada por tipo}}: a camada em que novas cotas, hachuras, tabelas, nuvens de revisão, viewports e outros tipos de objeto são colocados, seja qual for a camada atual. É mantida no desenho. Veja [Uma camada para cada tipo de objeto](topic:layers#a-layer-for-each-kind-of-object). {{cmd:KINDLAYER}} a define pela linha de comando.

## Área superior

{{ui:CadCraft}} › {{ui:Área superior}}: **Padrão** (o início) ou **Compacta**. Compacta mantém pequenas as barras acima do desenho em todos os estilos de menu: os nomes dos grupos e as palavras sob os ícones somem (as dicas de tela e os leitores de tela continuam tendo-os) e os botões ficam mais justos. Funciona com [Linhas da barra de ferramentas](topic:settings#toolbar-rows): Compacta e **1 linha** deixam o desenho com mais espaço. {{cmd:TOPAREA}} a define.

## Indicador de canto

O que fica no canto do desenho:

- **Automático** (o início): o ícone de eixo na guia {{ui:Modelo}} e o cubo de vista na guia {{ui:3D}}.
- **Ícone de eixo**: o marcador X e Y no canto inferior esquerdo da guia {{ui:Modelo}}, e um pequeno marcador X, Y e Z na guia {{ui:3D}}.
- **Cubo de vista**: um cubo no canto superior direito das duas guias. Na guia {{ui:Modelo}} ele mostra o desenho de cima, e clicar em outra face, aresta ou canto abre a guia {{ui:3D}} olhando dali. Na guia 3D ele gira com a vista: clique para olhar de um lado, arraste para orbitar, e a casinha volta à vista isométrica. Veja [Modelar em 3D](topic:3d-solids).
- **Nenhum**: nada no canto.

As folhas não mostram nenhum dos dois.

## Comprimento e área da seleção

- **Na barra de status** (o início): com objetos selecionados, a barra de status mostra o comprimento total deles e a área total dos fechados. Veja [Totais de uma seleção](topic:properties-panel#totals-of-a-selection).
- **Oculto**: a barra de status os deixa de fora. Propriedades ainda os mostra para vários objetos.

## Grade, Orto e encaixes

Estes não estão na caixa de diálogo: os botões {{ui:Grade}}, {{ui:Orto}} e {{ui:Encaixe}} na barra de status (ou {{key:F7}}, {{key:F8}}, {{key:F3}}) e a lista de encaixes a objetos ao lado deles são lembrados conforme você os deixa. Veja [Encaixar em pontos de objetos](topic:object-snaps).

## Buscar nas configurações

Digite na caixa **Buscar configurações** no topo de {{ui:Configurações}} (ou pressione {{key:Ctrl+F}} enquanto Configurações está aberto) para encontrar uma configuração sem saber em qual aba ou seção ela está. A busca olha o nome da configuração, o seu texto de ajuda e o nome da seção em que ela está, nas duas abas. Cada palavra que você digita restringe a lista; uma seção cujo próprio nome corresponde mostra tudo o que há nela. Enquanto você busca, a lista de seções sai de lado e cada resultado é mostrado um após o outro, com as partes dobradas que contêm um resultado abertas. Se nada corresponder, Configurações diz "Nenhuma configuração corresponde". Pressione {{key:Esc}} para limpar a caixa (pressione de novo para fechar Configurações), ou escolha uma aba para voltar à visão normal.
