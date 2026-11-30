---
title: Referência de comandos
summary: Todo comando do aplicativo de desenho CadCraft, com seus aliases, as perguntas que faz, suas opções e padrões.
keywords: comandos, aliases, lista de comandos, área, perímetro, measuregeom, linha, pline, círculo, arco, aparar, deslocar, dimlinear, bloco, inserir, layout, plotar, zoom, ajuda, copyclip, cutclip, pasteclip, pasteorig, copybase, duplicar, selectall
from: 2113e2dc
---

Digite o nome de um comando ou um alias e pressione {{key:Enter}} ou {{key:Space}}. Não importa se é maiúsculo ou minúsculo, e um `_`, `-`, `.` ou `'` iniciais são ignorados. Digite `HELP` (ou `?`) para imprimir uma lista curta de todos os comandos no histórico da linha de comando; pressione {{key:F1}} para esta ajuda.

Como ler os prompts: as opções ficam entre colchetes, e você escolhe uma digitando suas letras maiúsculas (`D` para Diâmetro). Um padrão fica entre sinais de menor e maior; pressione {{key:Enter}} para aceitá-lo. Onde um ponto é pedido, você pode clicar ou digitar qualquer um dos formatos em [Entrada de coordenadas e distâncias](topic:coordinate-entry). Onde uma distância é pedida, você pode digitar um número ou clicar em dois pontos.

Pressionar {{key:Enter}} onde um ponto ou um objeto é obrigatório, e não há padrão, encerra o comando. {{key:Esc}} o cancela. O que um comando faz é um único passo de desfazer.

## Desenhar

### LINE

Aliases: `L`. Segmentos retos, cada um um objeto próprio.

- `Especifique o primeiro ponto` (Enter: começa do último ponto que você deu)
- `Especifique o próximo ponto [Desfazer (U)]`, repetido. Depois de dois segmentos: `[Desfazer (U)/Fechar (C)]`.
- `U` desfaz o último segmento, `C` fecha até o primeiro ponto e termina. Enter termina.

### PLINE

Aliases: `PL`. Uma polilinha de segmentos de linha e de arco.

- `Especifique o ponto inicial`
- `Especifique o próximo ponto [Arco (A)/Fechar (C)/Desfazer (U)/Preencher (F)]` (Fechar quando houver dois segmentos)
- `F` (Preencher): Nenhum, Sólido, Hachura, Tijolo ou Madeira, como a opção de preenchimento de WALL. Uma polilinha que você fecha recebe esse preenchimento como próprio: veja {{cmd:SHAPEFILL}}. O preenchimento continua definido para as próximas formas.
- `A` passa para arcos: `Especifique o ponto final do arco [Linha (L)/Fechar (C)/Desfazer (U)]`. Cada arco continua tangente ao segmento anterior. `L` volta para linhas, `CL` fecha com um arco.
- Enter termina; a polilinha permanece aberta.

### CIRCLE

Aliases: `C`.

- `Especifique o ponto central do círculo [3P/2P/Ttr (tan tan raio)]`
- `Especifique o raio do círculo [Diâmetro] <último raio>`; `D` pede `Especifique o diâmetro do círculo`.
- `2P`: as duas extremidades de um diâmetro. `3P`: três pontos no círculo.
- `T` (também o comando `TTR`, e {{ui:Desenhar}} › {{ui:Mais}} › {{ui:Círculo: Tan, Tan, Raio}}): `Especifique o ponto sobre o objeto para a primeira tangente do círculo`, a segunda, depois o raio (Enter: o último). O círculo toca os dois objetos (linhas, arcos, círculos, segmentos de polilinha, também dentro de blocos); entre os círculos que tocam, o que toca mais perto dos seus pontos. "O círculo não existe" quando nenhum serve.
- `TTT` (ou {{ui:Desenhar}} › {{ui:Mais}} › {{ui:Círculo: Tan, Tan, Tan}}): três objetos; o círculo que toca os três, o mais próximo dos seus pontos (três linhas dão o círculo interno ou um externo, conforme onde você escolhe).

### ARC

Aliases: `A`.

- `Especifique o ponto inicial do arco [Centro]`, `Especifique o segundo ponto do arco`, `Especifique o ponto final do arco`: um arco por três pontos.
- `C`: `Especifique o ponto central do arco`, `Especifique o ponto inicial do arco`, `Especifique o ponto final do arco`. O arco vai no sentido anti-horário, do início ao fim.

### RECTANG

Aliases: `REC`, `RECTANGLE`. Uma polilinha fechada.

- `Especifique o primeiro canto [Preencher (F)/3 Pontos (3P)]`, `Especifique o outro canto`. Digite `@largura,altura` para o segundo canto.
- `F` (Preencher): Nenhum, Sólido, Hachura, Tijolo ou Madeira. O retângulo vem com esse preenchimento como próprio ({{cmd:SHAPEFILL}}), em um passo de desfazer.
- `3P` (3 Pontos): o primeiro canto, um segundo ponto que dá o comprimento e o ângulo do primeiro lado, depois um ponto do outro lado que dá a largura. O retângulo pode estar em qualquer ângulo. Para paredes, a mesma escolha está em {{cmd:WALLRECT}} (que executa {{cmd:WALLROT}}).

### POLYGON

Aliases: `POL`. Um polígono regular como polilinha fechada.

- `Digite o número de lados <4>` (3 a 1024)
- `Especifique o centro do polígono`
- `Digite uma opção [Inscrito no círculo/Circunscrito ao círculo] <I>`
- `Especifique o raio do círculo`: clique ou digite um ponto; a distância define o tamanho e a direção gira o polígono.

### ELLIPSE

Aliases: `EL`.

- `Especifique a extremidade do eixo da elipse [Centro]`, `Especifique a outra extremidade do eixo`, `Especifique a distância até o outro eixo`
- `C`: `Especifique o centro da elipse`, `Especifique a extremidade do eixo`, depois a distância até o outro eixo.
- `I` (`Círculo isométrico`, somente enquanto {{cmd:ISODRAFT}} estiver ligado): centro, depois raio ou `Diâmetro`: a elipse que um círculo mostra no plano isométrico atual.

### HATCH

Aliases: `H`, `BH`, `BHATCH`; ou {{ui:Hachura}} na barra de ferramentas. Imprime primeiro o padrão, a escala e o ângulo atuais.

- `Especifique um ponto interno [Selecionar objetos (S)/Padrão (P)/Escala (SC)/Ângulo (A)]`, repetido (`Desfazer (U)` quando já houver uma área): cada clique acrescenta a área fechada em volta dele, com as formas fechadas dentro dela como ilhas. Enter faz uma única hachura com todas elas.
- `S`: `Selecione objetos fechados` (polilinhas fechadas, círculos, elipses fechadas).
- `P`: `Digite o nome de um padrão, SOLID, ou ? para a lista <atual>`. `SC`: `Especifique a escala do padrão`. `A`: `Especifique o ângulo do padrão`.
- `G` (Gradiente): o preenchimento é um gradiente em vez de um padrão. Veja {{cmd:GRADIENT}} para as suas perguntas.
- `RS` (Tamanho real): tijolo ou madeira em tamanho real. Tijolo pede o amarramento (Stretcher, English, Flemish, Stack), o comprimento do tijolo e a altura da fiada com uma junta, e a largura da junta; madeira pede os tamanhos de vão, tábua, vão, tábua (por exemplo `20, 50, 20, 100`). Os tamanhos estão nas unidades do desenho, não em uma escala. Os tamanhos iniciais (225 x 75 com junta de 10, e 20, 50, 20, 100) não são um padrão verificado: digite os seus. `Off` volta aos padrões.

Veja [Hachura e preenchimento de áreas](topic:hatch). {{cmd:HATCHLIB}} mostra todos os padrões.

### GRADIENT

Aliases: `GD`. Preenche uma área com um gradiente de uma ou duas cores. Ele pergunta o gradiente primeiro, depois continua como {{cmd:HATCH}} (`Especifique um ponto interno`, `S` para objetos fechados, {{key:Enter}} para terminar).

- `Digite uma opção de gradiente [Tipo/Uma cor/Duas cores/Ângulo/Centralizado/Sair] <S>`, repetido; a cada vez imprime o gradiente como está agora.
- `T`: `LINEAR`, `CYLINDER`, `SPHERICAL`, `HEMISPHERICAL`, `CURVED`, ou um deles invertido (`INVCYLINDER`, `INVSPHERICAL`, `INVHEMISPHERICAL`, `INVCURVED`). As primeiras letras bastam.
- `O`: uma cor, depois o tom dela de 0 a 1 (0 escurece até o preto, 0,5 é a própria cor, 1 clareia até o branco). `TW`: a primeira e a segunda cor. Uma cor é um número de 1 a 255, três números como `255,128,0`, ou `#rrggbb`.
- `A`: o ângulo em que o gradiente corre. `C`: centralizado Sim ou Não (Não move o centro do gradiente para um dos lados).
- Ele recusa uma cor ou um tipo que não conhece, e um tom fora de 0 a 1.

{{cmd:HATCHEDIT}} `G` e Propriedades (Gradiente) alteram um gradiente depois, ou transformam qualquer hachura em um. Um gradiente é desenhado na tela e plotado. DWG e DXF 2004 e posteriores o mantêm como uma hachura de gradiente real; DXF 2000 e DWG 2000 o mantêm para o CadCraft, e outros programas veem um preenchimento sólido na primeira cor.

### HATCHLIB

Aliases: `HPAL`, `HATCHPALETTE`; ou {{ui:Biblioteca de hachuras}} no menu Desenhar › Mais. Abre a biblioteca de hachuras: uma pequena imagem de cada padrão. A lista são os padrões embutidos, tijolo (amarramento, English, Flemish, stack) e madeira em tamanho real, padrões de arquivos `.pat`, os seus (guardados neste navegador) e os padrões que o desenho aberto traz. A lista pode ser filtrada.

- Escolha um padrão: {{ui:Usar em novas hachuras}} faz {{cmd:HATCH}} desenhá-lo; {{ui:Aplicar às selecionadas}} altera as hachuras selecionadas para ele.
- Tijolo e madeira mostram seus tamanhos como campos (comprimento, altura e junta; ou a lista de vãos e tábuas). São tamanhos iniciais, não um padrão verificado: altere-os.
- {{ui:Carregar arquivo .pat}} adiciona os padrões de um arquivo. {{ui:Exportar .pat}} salva o padrão escolhido como um arquivo `.pat`.
- {{ui:Editar uma cópia}} abre o editor de padrões: uma linha por família de linhas paralelas (ângulo, origem x e y, deslocamento ao longo, espaçamento transversal, traços) com uma imagem ao vivo. Linhas inválidas são marcadas em vermelho; o espaçamento transversal não pode ser 0. {{ui:Salvar em meus padrões}} o guarda neste navegador. {{ui:Adicionar a este desenho}} faz HATCH usá-lo e o dá às hachuras selecionadas. O arquivo do desenho guarda um padrão por meio das hachuras que o usam, então um padrão que nenhuma hachura usa não está no arquivo.

### SHAPEFILL

Aliases: `SFILL`; ou {{ui:Preencher uma forma}} no menu Desenhar › Mais. Dá às formas fechadas (polilinhas fechadas, retângulos, círculos, elipses) um preenchimento próprio. Use a seleção, ou escolha formas; depois `Preencher [Nenhum/Sólido/Hachura/Tijolo/Madeira]`.

- O preenchimento é uma hachura vinculada à forma. Clique na forma e o preenchimento é selecionado com ela. Mova, gire, escale ou estique a forma e o preenchimento vai junto; apague a forma e o preenchimento também vai. Apagar o preenchimento leva a forma junto.
- `Nenhum` tira o preenchimento e mantém a forma. {{ui:Propriedades}} tem uma seção Preenchimento para as mesmas escolhas e, para tijolo e madeira, seus tamanhos.
- Um arquivo salvo mantém uma polilinha e uma hachura vinculada; nada novo é necessário para abri-lo em outro lugar. Uma forma cortada por {{cmd:TRIM}} não pode mais guardar um preenchimento: o preenchimento fica como uma hachura comum e a linha de comando informa que o vínculo terminou.
- {{cmd:RECTANG}} e {{cmd:PLINE}} têm uma opção Preencher que faz isso enquanto você desenha.

### MODELBG

Aliases: `MBG`. Define a cor da área de desenho no espaço modelo: `Tema` (segue o tema da página, o padrão), `Branco`, `Cinza`, `Preto` ou `Personalizado` (digite `#rrggbb` ou um nome de cor). A mira, a seleção e as cores de cruzamento e as marcas de snap mudam de cor onde não apareceriam sobre a que você escolheu. As folhas mantêm o tema. A escolha fica guardada neste navegador, não no desenho; Configurações tem a mesma opção.

### ORIGINMARK

Aliases: `OMK`. `ON` ou `OFF`: um pequeno círculo com uma cruz na origem do desenho, o ponto 0,0 do sistema de coordenadas do mundo. Desligado por padrão. Fica guardado neste navegador; Configurações tem a mesma chave. O ícone de eixos no canto é separado e mostra a direção dos eixos, não a origem.

### FILL, FILLMODE

{{cmd:FILL}} pergunta `Digite o modo [ON/OFF]` (Enter mantém o que está agora); {{cmd:FILLMODE}} é o mesmo como número, 1 para ligado e 0 para desligado. Com os preenchimentos desligados, hachuras sólidas e de gradiente, sólidos e traços aparecem como seus contornos, e uma polilinha com largura aparece como suas arestas, então as linhas sob um preenchimento pesado podem ser vistas, e uma prova de plotagem usa menos tinta. Isso altera como o desenho é mostrado, escolhido e plotado, não os objetos: hachuras com padrão, fundos de texto e máscaras permanecem como estão. A escolha de objetos segue essa configuração: com os preenchimentos desligados, um clique dentro de uma hachura sólida não escolhe nada, e um clique no seu contorno a escolhe. Um passo de desfazer; o desenho é redesenhado de imediato. A configuração é salva com o desenho (o FILLMODE do arquivo) em DWG, DXF 2000 e DXF R12. Fica em Vista, Mais. {{cmd:REGEN}} não é necessário.

### HATCHGENERATEBOUNDARY

Aliases: `HGB`. Refaz o contorno de uma hachura que o perdeu. `Selecione as hachuras` (ou selecione-as antes), depois `Vincular cada hachura ao seu novo contorno, para que a hachura o acompanhe? [Sim/Não] <Sim>`.

- Cada laço da hachura vira uma polilinha fechada na camada da hachura; as novas polilinhas ficam selecionadas. Uma aresta curva volta como os pequenos segmentos retos que a hachura mantém.
- Com Sim, a hachura acompanha o novo contorno, como uma hachura feita com {{cmd:HATCH}} faz. Um passo de desfazer.
- Informa isso quando nenhuma hachura foi selecionada.

### POINT

Aliases: `PO`; ou {{ui:Desenhar}} › {{ui:Mais}} › {{ui:Ponto}}. Objetos de ponto, um por clique, até Enter.

- `Especifique um ponto`

### XLINE

Aliases: `XL`; ou {{ui:Desenhar}} › {{ui:Mais}} › {{ui:Linha de construção}}. Linhas de construção, sem fim nos dois sentidos. Veja [Linhas de construção e semirretas](topic:construction-lines).

- `Especifique um ponto [Hor/Ver/Âng/Bissetriz/Deslocamento]`, depois `Especifique o ponto de passagem` para cada linha, até Enter.
- `A`: `Digite o ângulo da linha de construção [Referência] <0>`; `R` pede `Selecione um objeto de linha` primeiro.
- `B`: `Especifique o vértice do ângulo`, `Especifique o ponto inicial do ângulo`, depois `Especifique o ponto final do ângulo` para cada linha.
- `O`: `Especifique a distância do deslocamento [Através] <Através>`, depois `Selecione um objeto de linha` e `Especifique o lado do deslocamento` (ou `Especifique o ponto de passagem`) para cada linha.

### RAY

Sem aliases; ou {{ui:Desenhar}} › {{ui:Mais}} › {{ui:Semirreta}}. `Especifique o ponto inicial`, depois `Especifique o ponto de passagem` para cada semirreta, até Enter.

### TEXT

Aliases: `DT`, `DTEXT`; ou {{ui:Texto}} na barra de ferramentas. Texto de linha única; cada linha é um objeto próprio.

- `Especifique o ponto inicial do texto [Justificar]`
- `J`: `Digite uma opção [Esquerda/Centro/Direita/Meio/TL/MC] <E>`, depois `Especifique o ponto de inserção do texto`
- `Especifique a altura <altura atual do texto>`
- `Especifique o ângulo de rotação do texto <0>`
- `Digite o texto`, repetido: cada Enter inicia a linha seguinte, abaixo. Enter em uma linha vazia termina. {{key:Space}} digita um espaço aqui.

### DIVIDE

Alias: `DIV`. {{cmd:DIVIDE}} coloca marcas em uma linha, arco, círculo, polilinha, spline ou elipse que a cortam em partes iguais. Escolha o objeto, depois informe o número de partes (2 a 32767). Um objeto aberto recebe uma marca a menos que o número de partes; um fechado recebe uma marca também no início. O objeto em si não é cortado. As marcas são pontos; `Bloco` pede um bloco deste desenho em vez disso, e se ele gira para acompanhar o objeto. Comprimentos ao longo de splines e elipses são medidos em cordas curtas. Recusa texto, hachuras e outros objetos que não têm comprimento.

### MEASURE

Alias: `ME`. {{cmd:MEASURE}} coloca uma marca a cada comprimento dado ao longo de uma linha, arco, círculo, polilinha, spline ou elipse, contando a partir da extremidade mais próxima de onde você escolheu (um objeto fechado: a partir do início). Informe o comprimento digitando-o ou por dois pontos. A extremidade distante de um objeto aberto não recebe marca. `Bloco` coloca um bloco em cada marca em vez de um ponto. Recusa um comprimento de 0, um maior que o objeto, e um que faria mais de 32767 marcas.

### BOUNDARY

Aliases: `BO`, `BPOLY`. {{cmd:BOUNDARY}} faz uma polilinha fechada em volta da área que contém o ponto que você escolhe, a partir de quaisquer linhas, arcos, círculos, polilinhas e curvas que a limitam na tela. Pedaços que estão sobre um arco ou círculo voltam como segmentos de arco; pedaços de elipses e splines voltam como pequenos segmentos retos. Com `Ilhas` ligado (a configuração inicial), cada área fechada dentro dela também recebe a sua própria polilinha. Continue escolhendo pontos; Enter termina. Os objetos que limitam a área ficam como estão. Informa isso quando nenhuma área fechada contém o ponto.

### BLEND

{{cmd:BLEND}} desenha uma spline entre as extremidades de duas curvas abertas. Escolha cada curva perto da extremidade a unir. `CONtinuidade` escolhe `Tangente` (a spline sai e chega ao longo das duas curvas) ou `Suave` (também segue como elas se curvam nas extremidades); a escolha fica guardada na sessão. As duas curvas não são alteradas. Recusa objetos fechados e duas extremidades que já se encontram.

### REGION

Alias: `REG`. {{cmd:REGION}} transforma objetos fechados em regiões: áreas planas que você pode unir, cortar e medir. Selecione círculos, polilinhas fechadas, elipses fechadas ou splines fechadas, ou linhas, arcos e polilinhas abertas que fecham um laço ponta a ponta; cada laço vira uma região e substitui os objetos de que veio. Arcos continuam arcos; elipses e splines viram pequenos segmentos retos. O que não está fechado e não fecha laço é deixado como está, e informa quantos são. No desenho, uma região é uma ou mais polilinhas fechadas mantidas juntas como um grupo sem nome, então um clique seleciona a região inteira, e uma cópia é uma região própria; outros programas que abrem o arquivo veem polilinhas fechadas.

Com regiões no desenho, {{cmd:UNION}}, {{cmd:SUBTRACT}} e {{cmd:INTERSECT}} na guia 2D trabalham com regiões: `UNION` une as regiões selecionadas em uma (regiões separadas viram uma região com vários contornos), `SUBTRACT` pede as regiões de onde subtrair e depois as que serão retiradas (um furo continua fazendo parte da região), `INTERSECT` mantém a área que todas têm em comum. Cada um informa a área do resultado e é um passo de desfazer. Eles recusam quando nada sobraria ou nada é comum. Na guia 3D, e em um desenho sem regiões, os mesmos comandos funcionam com sólidos, como antes.

## Modificar

Aliases: `MT`, `T`; ou {{ui:Parágrafo}} na barra de ferramentas. Texto de parágrafo que quebra em uma largura, digitado no lugar.

- `Especifique o primeiro canto`
- `Especifique o canto oposto [Altura/Justificar/Espaçamento entre linhas/Rotação/Largura]`: a largura entre os dois cantos é onde o texto quebra. `H` pede `Especifique a altura`, `J` `Digite a justificação [TL/TC/TR/ML/MC/MR/BL/BC/BR] <TL>`, `L` `Digite o fator de espaçamento entre linhas (0,25 a 4)`, `R` `Especifique o ângulo de rotação`, `W` `Especifique a largura (0 para não quebrar)` e pula o segundo canto.
- Depois abre uma caixa sobre o desenho: digite, {{key:Enter}} para um novo parágrafo, {{key:Mod+Enter}} ou um clique fora para terminar, {{key:Esc}} para cancelar. Sua barra define altura, espaçamento entre linhas, largura e justificação. Veja [Adicionar texto e rótulos](topic:text#write-a-note-that-wraps).

### TEXTEDIT

Aliases: `ED`, `DDEDIT`; ou clique duas vezes em um texto. `Selecione um texto para editar`, repetido até {{key:Enter}}: cada um se abre na mesma caixa. Iniciado sobre um texto selecionado ou clicado duas vezes, edita esse e termina.

### ERASE

Aliases: `E`, `DELETE`; ou pressione {{key:Delete}} com objetos selecionados.

- `Selecione objetos` (pulado quando objetos já estão selecionados)

### MOVE

Aliases: `M`.

- `Selecione objetos`
- `Especifique o ponto base [Deslocamento]`, `Especifique o segundo ponto`
- `D`: `Especifique o deslocamento`, digitado como `dx,dy`.
- Digite uma distância em `Especifique o segundo ponto` (por exemplo `500`) para mover essa distância na direção do ponteiro. Ao mover paredes, a prévia mostra a distância livre até a parede mais próxima que corre paralela à que você move.

### COPY

Aliases: `CO`, `CP`. Cópias quantas vezes você informar pontos.

`Matriz` no prompt do segundo ponto faz uma linha de uma vez: informe o número de itens (o original conta como um), depois o ponto onde vai a primeira cópia; as outras seguem com o mesmo espaçamento. `Ajustar` faz esse ponto ser o lugar da última cópia, com as outras distribuídas igualmente entre elas.

- `Selecione objetos`
- `Especifique o ponto base [Deslocamento]`
- `Especifique o segundo ponto [Desfazer (U)]`, repetido até Enter. `U` desfaz a última cópia.

### ROTATE

Aliases: `RO`.

- `Selecione objetos`, `Especifique o ponto base`
- `Especifique o ângulo de rotação <último ângulo>`: graus, positivos no anti-horário; ou clique em um ponto para girar em direção a ele.

### SCALE

Aliases: `SC`.

- `Selecione objetos`, `Especifique o ponto base`
- `Especifique o fator de escala`: digite um fator como `0.5` ou `2`. Um ponto clicado dá sua distância ao ponto base como fator.

### MIRROR

Aliases: `MI`.

- `Selecione objetos`
- `Especifique o primeiro ponto da linha de espelhamento`, `Especifique o segundo ponto da linha de espelhamento`
- `Apagar objetos de origem? [Sim/Não] <N>`

### ALIGN

Aliases: `AL`; ou {{ui:Modificar}} › {{ui:Mais}} › {{ui:Alinhar}}.

- `Selecione objetos`
- `Especifique o primeiro ponto de origem`, `Especifique o primeiro ponto de destino`
- `Especifique o segundo ponto de origem (Enter para continuar)`, `Especifique o segundo ponto de destino`
- `Especifique o terceiro ponto de origem (Enter para continuar)`, `Especifique o terceiro ponto de destino`
- Com dois pares: `Escalar objetos com base nos pontos de alinhamento? [Sim/Não] <N>`

Veja [Alinhar objetos](topic:modify-objects#align-objects).

### ALIGNTO

- `Selecione objetos` (ou a seleção), `Alinhar [Esquerda/Centro/Direita/Topo/Meio/Base] <Esquerda>`, `Em [Seleção/Primeiro/Último/Ponto] <Seleção>`; `P` pede o ponto. A seleção permanece.

### DISTRIBUTE

- `Selecione objetos` (pelo menos três), `Distribuir [Horizontalmente/Verticalmente] <Horizontalmente>`, `Espaçar igualmente [Centros/Folgas] <Folgas>`. As duas externas permanecem; a seleção permanece.

### ALIGNPANEL

Aliases: `ALP`; ou {{ui:Modificar}} › {{ui:Mais}} › {{ui:Alinhar e distribuir}}. Abre o painel que executa ALIGNTO e DISTRIBUTE por cliques.

### LASER

Aliases: `LASERCUT`; ou {{ui:Vista}} › {{ui:Mais}} › {{ui:Laser…}}. Abre o painel Laser sobre o desenho: o que cada camada faz (cortar, marcar, gravar, preencher, imagem), a prévia, o G-code GRBL para salvar, e o enquadramento e envio pelo Web Serial. Veja [Enviar um desenho para um laser](topic:laser-cutting).

### STRETCH

Aliases: `S`; ou {{ui:Esticar}}. `Selecione objetos para esticar`: arraste janelas de cruzamento (ou digite `C`, ou `CP` para um polígono de cruzamento) sobre as extremidades para mover. `Especifique o ponto base [Deslocamento]`, `Especifique o segundo ponto`. Os pontos dentro das janelas se movem: extremidades de linha, vértices de polilinha (segmentos de arco mantêm sua altura), pontos de cota; círculos, elipses, textos, pontos e blocos se movem inteiros quando o centro ou o ponto de inserção está dentro. Uma seleção feita antes do comando mantém as janelas de cruzamento (e os laços) que a fizeram, então elas esticam do mesmo jeito. Sem janela, os objetos se movem inteiros.

### ARRAY, ARRAYRECT, ARRAYPOLAR

Aliases: `AR`; ou {{ui:Matriz}}. `Selecione objetos`, depois `Digite o tipo de matriz [Retangular/Polar] <Retangular>` (somente ARRAY).

- Retangular começa com 4 colunas × 3 linhas, espaçadas 1,5 vez o tamanho dos objetos, mostrado em prévia. `Digite uma opção [Contagem (CO)/Espaçamento (S)/Colunas (COL)/Linhas (R)/Sair (X)] <X>`: `CO` pede colunas e linhas, `S` as distâncias entre colunas e entre linhas (negativo vai para a esquerda ou para baixo), `COL` e `R` uma direção cada.
- Polar pede `Especifique o ponto central da matriz`, começa com 6 itens em volta de toda a circunferência, girado. `Digite uma opção [Itens/Ângulo de preenchimento/Girar itens/Sair] <X>`: `I` itens, `F` o ângulo a preencher (+ anti-horário, − horário), `ROT` Sim ou Não.
- {{key:Enter}} (Sair) faz as cópias, como objetos simples. Um passo de desfazer.
- `AS` (Associativa) alterna entre cópias simples e uma matriz que continua editável: um objeto que você altera depois com {{cmd:ARRAYEDIT}}, por seus grips ou em Propriedades. A escolha fica lembrada ({{cmd:ARRAYASSOCIATIVITY}}); começa em cópias simples.

### ARRAYPATH

Cópias ao longo de uma curva. `Selecione objetos`, depois `Selecione a curva do caminho`: uma linha, arco, círculo, elipse, polilinha ou spline (não um dos objetos sendo copiados). O caminho começa na extremidade mais próxima dos objetos, e o primeiro item são os objetos onde estão.

- `Digite uma opção [Método/Itens/ESpaçamento/Alinhar/Associativa/Sair] <X>`, com uma prévia. `M`: `Dividir` espalha os itens igualmente por todo o caminho, `Medir` coloca um a cada tanto ao longo dele. `I`: o número de itens (com Medir, 0 significa tantos quantos couberem; um número além do fim do caminho é limitado ao que cabe). `ES`: a distância entre itens ao longo do caminho (muda para Medir). `AL`: Sim gira cada item para seguir o caminho, Não os mantém na vertical.
- `AS` como em {{cmd:ARRAY}}. Com ele ligado, a matriz guarda a própria cópia da forma do caminho: editar depois a curva do caminho não move os itens.
- Recusa um caminho que não é uma curva, e um item só.

### ARRAYEDIT

Altera uma matriz feita com Associativa. `Selecione a matriz` (ou selecione-a antes). Imprime o que a matriz é agora, depois pergunta até {{key:Enter}}:

- Retangular: `COL` colunas e seu espaçamento, `R` linhas e seu espaçamento, `A` o ângulo em que as colunas correm.
- Polar: `I` itens, `F` o ângulo de preenchimento, `ROT` girar itens Sim ou Não.
- Caminho: `M` Dividir ou Medir, `I` itens, `ES` espaçamento, `AL` alinhar com o caminho.
- `S` (Origem) abre os objetos que a matriz repete, sozinhos, como o editor de blocos. Desenhe e edite ali; {{cmd:ARRAYCLOSE}} salva ou descarta, e cada item acompanha.
- `REP` (SUBstitui): `Selecione os objetos de substituição`, `Especifique o ponto base dos objetos de substituição`, depois clique nos itens a substituir, {{key:Enter}}. Esses itens mostram a substituição em vez disso; os objetos de substituição saem do desenho e passam a viver na matriz. `RES` (REStaura) mostra de novo os objetos de origem em cada item.
- Cada alteração é um passo de desfazer. Recusa cópias simples, uma referência de bloco simples e uma matriz em camada bloqueada.

Os mesmos números estão em Propriedades, em Matriz, e a matriz tem grips: seu ponto base a move, o grip no segundo item define o espaçamento, o grip após o último item define a contagem (polar: o segundo item define quantos itens, o último item o ângulo de preenchimento). {{cmd:EXPLODE}} transforma uma matriz de volta em cópias simples.

### ARRAYCLOSE

Encerra {{cmd:ARRAYEDIT}} Origem: `Salvar as alterações nos objetos de origem da matriz? [Salvar/Descartar] <Salvar>`. Informa isso quando nenhum objeto de origem de matriz está aberto. {{cmd:BCLOSE}} faz o mesmo.

### ARRAYASSOCIATIVITY

`Digite novo valor para ARRAYASSOCIATIVITY (1 = matrizes continuam editáveis, 0 = cópias simples)`. Define em que começam {{cmd:ARRAY}}, ARRAYRECT, ARRAYPOLAR e {{cmd:ARRAYPATH}}; a opção deles `AS` altera a mesma configuração. Lembrada neste navegador.

### OFFSET

Aliases: `O`. Linhas, arcos, círculos e polilinhas.

Quando uma polilinha se afasta e seus segmentos retos se separam em um canto, {{cmd:OFFSETGAPTYPE}} decide como a folga é fechada.

- `Especifique a distância do deslocamento [Através] <última distância, ou Através>`
- `Selecione o objeto a deslocar`, depois `Especifique o ponto do lado do deslocamento` (ou, com Através, `Especifique o ponto de passagem`), repetido até Enter.

### OFFSETGAPTYPE

- `Folgas de canto do deslocamento: 0 estender, 1 concordar, 2 chanfrar`: como {{cmd:OFFSET}} fecha as folgas nos cantos externos de uma polilinha. `0` estende os segmentos até se encontrarem (a configuração inicial), `1` os une com um arco em volta do canto antigo, `2` com um corte reto. Cantos internos e segmentos de arco não são afetados. Mantido nesta sessão.

### EXTRIM

{{cmd:EXTRIM}} apara tudo de um lado de uma aresta. Escolha a aresta de corte (uma linha, arco, círculo, polilinha, elipse, spline ou linha de construção), depois escolha um ponto do lado a limpar: cada linha, arco, círculo, polilinha e linha de construção que cruza a aresta perde a parte desse lado, onde começa na aresta. Enquanto você escolhe o lado, os pedaços que seriam removidos seguem o ponteiro. Para uma aresta fechada, os lados são dentro e fora. Objetos que apenas tocam a aresta, e textos, hachuras, splines e elipses que a cruzam, são deixados como estão. Um passo de desfazer.

### TRIMEXTENDMODE

- `Digite novo valor para TRIMEXTENDMODE (1 Rápido, 0 Padrão)`: como {{cmd:TRIM}} e {{cmd:EXTEND}} começam. `1` Rápido: todo objeto é uma aresta de corte ou um limite. `0` Padrão: eles pedem as arestas primeiro. Também `(setvar "TRIMEXTENDMODE" 0)` em LISP.

### TRIM

Aliases: `TR`. Imprime primeiro `Configurações atuais: modo Rápido (TRIMEXTENDMODE 1), arestas: Sem estender, arrastar desenha um caminho`. No modo Rápido, todo objeto visível é uma aresta de corte, e um objeto que nada cruza é apagado; no modo Padrão, ele pede `Selecione as arestas de corte (Enter = todo objeto)` primeiro e corta apenas nelas.

- `Selecione o objeto a aparar ou Shift+selecione para estender [Arestas de corte (T)/Cerca (F)/Cruzamento (C)/Modo (O)/Aresta (E)/Apagar (R)/Desfazer (U)]`, repetido: clique no pedaço a remover (ele fica cinza e tracejado enquanto o ponteiro está sobre ele), arraste um caminho por vários pedaços (todos vão em um passo), ou clique em dois espaços vazios para uma cerca entre eles. {{key:Shift}} estende em vez disso. `T` escolhe as arestas de corte (modo Padrão), `F` pede pontos de cerca, `C` dois cantos de janela (os pedaços parcialmente dentro vão), `O` pede `Digite uma opção de modo de aparar [Rápido/Padrão]`, `E` pede `Digite um modo de extensão de aresta implícita [Estender/Sem estender]` (EDGEMODE), `R` apaga objetos que você seleciona, `U` desfaz o último clique ou arrasto. Enter termina. Veja [Aparar e estender](topic:trim-and-extend).

- Um clique em uma hachura corta a hachura: as arestas de corte dividem a área hachurada, e o pedaço em que você clicou é removido (não sobra contorno desenhado onde ele estava). A hachura mantém seu padrão ou gradiente; uma hachura vinculada ao seu contorno não fica vinculada depois, porque não o preenche mais. Informa isso quando nenhuma aresta de corte divide a hachura ali, quando o clique está fora da hachura, e quando nada sobraria (use {{cmd:ERASE}}). Um caminho ou uma cerca arrastados não cortam hachuras.

### EXTEND

Aliases: `EX`. O mesmo que TRIM ao contrário: `Selecione o objeto a estender ou Shift+selecione para aparar [Arestas limite (B)/Cerca (F)/Cruzamento (C)/Modo (O)/Aresta (E)/Desfazer (U)]`. Um clique alonga a extremidade mais próxima até o próximo limite; um caminho ou uma cerca arrastados alongam cada objeto que cruzam; {{key:Shift}} apara. `B` escolhe as arestas limite (modo Padrão). Modo e Aresta são compartilhados com TRIM.

### LINKVIEWS

Aliases: `SYNCVIEWS`; ou {{ui:Vista}} › {{ui:Mais}} › {{ui:Vincular as vistas dos painéis}}, ou o ícone de link nas abas do desenho. `Vincular as vistas dos painéis [ON/OFF]` (Enter alterna para o outro estado): enquanto está ligado, um deslocamento ou zoom no painel ativo move todos os painéis que mostram o mesmo tipo de espaço. Veja [Dividir a tela](topic:split-screen).

### OPENIN3D

Sem aliases; ou {{ui:Vista}} › {{ui:Mais}} › {{ui:Abrir no ModelCraft}} onde o aplicativo de modelagem 3D aceita um desenho entregue. Abre-o lá em uma nova aba, como DWG (nada é enviado). Se o navegador bloquear a aba, informa isso.

### LASSOMODE

`Digite novo valor para LASSOMODE (1 = laço, 0 = retângulo)`: o que pressionar e arrastar em um espaço vazio desenha. O mesmo que Configurações › CadCraft › Arrastar para selecionar. Veja [Seleção por laço](topic:lasso-selection).

### FILLET

Aliases: `F`. Linhas, arcos, círculos e polilinhas. Imprime `Configurações atuais: Modo = APARAR, Raio = 0` primeiro.

- `Selecione o primeiro objeto [Desfazer (U)/Polilinha (P)/Raio (R)/Aparar (T)/Múltiplo (M)]`
  - `R` pede `Especifique o raio da concordância <último>`. `T` pede `Digite uma opção de modo de aparar [Aparar/Sem aparar]`: com Sem aparar os objetos permanecem como estão e só o arco é adicionado.
  - `M` mantém o comando para mais cantos até {{key:Enter}}; `U` desfaz o último canto sem sair do comando.
  - `P` pede `Selecione a polilinha 2D [Raio]` e arredonda cada canto onde dois segmentos retos se encontram. Concordâncias que ela já tem são substituídas pelo novo raio; raio 0 as tira. Cantos cujos lados são curtos demais para o raio são deixados e contados.
- `Selecione o segundo objeto ou Shift+selecione para aplicar o canto [Raio]`. Mantenha {{key:Shift}} pressionado ao clicar para um canto vivo, qualquer que seja o raio.

Clique em cada objeto na parte que você quer manter. Duas linhas que não se encontram são estendidas. Duas linhas paralelas recebem um semicírculo através da folga, na extremidade da primeira linha mais próxima do seu clique. Um círculo nunca é cortado. Dois segmentos de uma mesma polilinha lado a lado recebem o arco dentro da polilinha; uma polilinha e outro objeto funcionam quando o corte cai no primeiro ou no último segmento da polilinha.

### CHAMFER

Aliases: `CHA`. Linhas e os segmentos retos de polilinhas. Imprime primeiro as distâncias atuais (ou comprimento e ângulo).

- `Selecione a primeira linha [Desfazer (U)/Polilinha (P)/Distância (D)/Ângulo (A)/Aparar (T)/mÉtodo (E)/Múltiplo (M)]`
  - `D` pede `Especifique a primeira distância do chanfro <último>` e `Especifique a segunda distância do chanfro <a primeira>`: a primeira é cortada da primeira linha que você escolhe, a segunda da outra.
  - `A` pede `Especifique o comprimento do chanfro na primeira linha` e `Especifique o ângulo do chanfro a partir da primeira linha`.
  - `E` (mÉtodo) escolhe qual das duas o próximo chanfro usa. `T`, `M`, `U` e `P` funcionam como em {{cmd:FILLET}}.
- `Selecione a segunda linha ou Shift+selecione para aplicar o canto [Distância/Ângulo/mÉtodo]`. {{key:Shift}}+clique faz um canto vivo.

Uma distância maior que a linha é recusada (`A distância é grande demais.`).

### BREAK e BREAKATPOINT

Aliases: `BR`. `Selecione o objeto` (onde você clica é o primeiro ponto), `Especifique o segundo ponto de quebra [Primeiro ponto (F)]`; `F` pede `Especifique o primeiro ponto de quebra` e `Especifique o segundo ponto de quebra`. A parte entre eles sai; em um círculo, no sentido anti-horário a partir do primeiro ponto. BREAKATPOINT pede `Especifique o ponto de quebra` e divide o objeto em dois ali (não um círculo).

### LENGTHEN

Aliases: `LEN`. `Selecione um objeto para medir [Delta (DE)/Porcentagem (P)/Total (T)/Dinâmico (DY)]`: um clique imprime `Comprimento atual` (e o ângulo central de um arco) e pergunta `Digite o novo comprimento total` com o comprimento atual como padrão: um número o define de imediato (a extremidade mais próxima do clique se move), {{key:Enter}} mantém. `DE` pede `Digite o comprimento delta (negativo encurta) [Ângulo]`, `P` `Digite o comprimento em porcentagem`, `T` `Especifique o comprimento total [Ângulo]`, `DY` arrasta. Depois `Selecione um objeto a alterar, <modo e quantidade> [Desfazer (U)/Delta (DE)/Porcentagem (P)/Total (T)/Dinâmico (DY)]`, repetido: a extremidade mais próxima do clique se move; uma letra de modo altera o modo. Na primeira vez, {{key:Enter}} no primeiro prompt pergunta o comprimento total em vez de usar um lembrado. Linhas, arcos e polilinhas abertas.

### JOIN

Aliases: `J`. `Selecione os objetos a unir`. Linhas, arcos e polilinhas abertas que se encontram ponta a ponta viram polilinhas (fechadas quando a cadeia se fecha); linhas em uma mesma reta viram uma linha; arcos de um mesmo círculo viram um arco ou o círculo. O histórico informa quantos objetos foram unidos e quantos não foram.

### MATCHPROP

Aliases: `MA`, `PAINTER`. `Selecione o objeto de origem`, depois `Selecione os objetos de destino [Configurações (S)]` e {{key:Enter}}. Copia camada e cor e, entre objetos do mesmo tipo, a altura e a largura do texto, os tamanhos de cota, ou o padrão de hachura. `S` pergunta `Ligar ou desligar uma propriedade [Cor/Camada/Texto/Cota/Hachura]`, repetido até {{key:Enter}}; a escolha fica lembrada na sessão.

### EXPLODE

Aliases: `X`. Polilinhas viram linhas e arcos, referências de bloco viram seus objetos, cotas viram linhas, setas e textos. Uma matriz que continua editável ({{cmd:ARRAYEDIT}}) vira cópias simples dos seus objetos.

- `Selecione objetos`

### GROUP

Alias: `G`. {{cmd:GROUP}} dá aos objetos selecionados um nome que eles compartilham. Selecione os objetos, depois digite um nome (sem espaços; `?` lista os grupos; Enter faz um grupo sem nome) e, para um grupo nomeado, uma descrição opcional. A partir daí, um clique em um deles, ou uma janela que pegue um, seleciona todos, então se movem, copiam e apagam juntos; cada objeto continua sendo um objeto próprio. Um objeto pode estar em vários grupos. Uma cópia de um grupo inteiro é um novo grupo sem nome; uma cópia de um membro sozinho se junta ao grupo. Grupos pertencem ao espaço em que foram feitos (o modelo ou uma folha). Eles são mantidos quando você salva como DWG ou DXF e abre o arquivo de novo no CadCraft; arquivos DXF 2000 também os levam como objetos de grupo para outros programas, e grupos feitos em outro programa são lidos quando um DXF ou DWG é aberto.

### UNGROUP

{{cmd:UNGROUP}} desfaz grupos: selecione objetos dos grupos (cada grupo em que eles estão é desfeito) ou digite `Nome` e o nome do grupo. Os objetos permanecem no desenho. Um passo de desfazer traz os grupos de volta.

### GROUPEDIT

{{cmd:GROUPEDIT}} altera um grupo. Escolha um dos seus objetos, ou `Nome` e o nome dele; um grupo já selecionado é aceito como está. Depois: `Adicionar` objetos (escolhidos um a um, não grupo por grupo), `Remover` objetos, `REnomear` o grupo, alterar a sua `Descrição`, ou definir `Selecionável` (se um clique em um objeto seleciona o grupo inteiro). `eXit` ou Enter termina. Um grupo sem objetos restantes desaparece.

### PICKSTYLE

- `Seleção de grupo: 0 um clique seleciona um objeto, 1 o grupo inteiro`: com `1` (a configuração inicial), um clique ou uma janela em um objeto agrupado seleciona o grupo inteiro; com `0`, objetos individuais, para que você possa editar um membro. Mantido nesta sessão.

## Área de transferência

A área de transferência própria do CadCraft: funciona dentro de um desenho, entre desenhos e entre abas do CadCraft neste navegador. Veja [Copiar, colar e duplicar](topic:copy-paste).

### COPYCLIP

{{key:Mod+C}}, ou {{ui:Copiar}} no grupo {{ui:Editar}}. Copia objetos para a área de transferência, com os blocos e camadas que eles usam. Os objetos permanecem selecionados.

- `Selecione os objetos a copiar` (pulado quando objetos já estão selecionados)

### CUTCLIP

{{key:Mod+X}}, ou {{ui:Recortar}} no menu {{ui:Mais}}. Copia objetos para a área de transferência, depois os apaga (um passo de desfazer).

- `Selecione os objetos a recortar` (pulado quando objetos já estão selecionados)

### COPYBASE

Copia objetos para a área de transferência com um ponto base que você escolhe; colar posiciona esse ponto.

- `Especifique o ponto base`
- `Selecione os objetos a copiar`

### PASTECLIP

{{key:Mod+V}}, ou {{ui:Colar}} no grupo {{ui:Editar}}. A cópia acompanha o cursor, pendurada pelo canto inferior esquerdo de sua extensão (ou pelo centro dela, ou pelo ponto de COPYBASE; veja [Configurações do CadCraft](topic:settings)).

- `Especifique o ponto de inserção`

Os objetos colados ficam selecionados. Um bloco que o desenho já tem com o mesmo nome mantém a definição deste desenho.

Quando uma área copiada no MarkupCraft é mais nova que o que o CadCraft copiou (e tem menos de 6 horas), {{key:Mod+V}} e `PASTECLIP` colam essa área: veja `PASTEAREA`.

### PASTEAREA

Aliases: `PAREA`. {{ui:Colar uma área copiada}} no menu {{ui:Mais}}. Cola uma área copiada com {{ui:Copiar área}} no MarkupCraft como imagem, no seu tamanho real. Veja [Imagens em um desenho](topic:pictures).

- `Especifique o canto inferior esquerdo da área copiada`
- `Escala o tamanho do papel por (100 para uma folha 1:100; Pontos: dois pontos nela e a distância real entre eles) [Pontos] <1>` (apenas quando a folha não tinha escala de desenho): um número, {{key:Enter}} para o tamanho do papel, ou `P`, depois `Primeiro ponto na área colada`, `Segundo ponto na área colada` e a distância real entre eles.

### PASTEORIG

{{key:Mod+Shift+V}}, ou {{ui:Colar no mesmo local}} no menu {{ui:Mais}}. Cola nas coordenadas de onde os objetos foram copiados. Não pergunta nada.

### DUPLICATE

Aliases: `DUP`. {{key:Mod+D}}, ou {{ui:Duplicar e mover}} no menu {{ui:Mais}}. Uma cópia dos objetos se move com o ponteiro a partir de onde está; {{key:Esc}} não deixa nada. Não usa a área de transferência.

- `Selecione os objetos a duplicar` (pulado quando objetos já estão selecionados)
- `Especifique onde a cópia vai (Esc não deixa nada)`: clique, digite um ponto, `@dx,dy` (a partir de onde estava o ponteiro), ou uma distância na direção do cursor.

### SELECT

Pergunta `Selecione objetos` (com todas as opções abaixo) e deixa o que você escolheu selecionado, para o próximo comando ou para `P` depois.

### QSELECT

Aliases: `QS`. No navegador, a caixa {{ui:Seleção rápida}} (veja [Selecionar objetos](topic:select-objects#select-by-a-rule-quick-select)). Sem ela, a linha de comando pergunta `Digite o tipo de objeto`, `Digite a propriedade`, `Digite o operador [=/<>/>/</*/Selecionar todos] <=>` e `Digite o valor`. As correspondências tornam-se a seleção.

### SELECTSIMILAR

Aliases: `SIM`. `Selecione objetos [Configurações (SE)]` (ou a seleção atual): seleciona todo objeto do mesmo tipo, com a mesma camada e cor (e o mesmo nome de bloco e padrão de hachura). `SE` pergunta `Ligar ou desligar uma propriedade [Camada (LA)/Cor (CO)/Nome (NA)/Padrão (PA)/Altura (HE)]`, repetido até {{key:Enter}}.

### SELLINE, SELCRV, SELARC, SELCIRCLE, SELPOLY, SELHATCH, SELBLOCK, SELPOINT, SELDIM, SELTEXT, SELCOLOR, SELLAYER, SELDUP, SELALL, SELNONE, SELINVERT, SELLAST, SELPREV

Uma palavra, sem caixa de diálogo: cada um adiciona à seleção atual todo objeto de um tipo que você pode editar, e informa quantos adicionou e quantos estão selecionados ("4 adicionados, 4 selecionados."). Objetos em camadas bloqueadas, congeladas ou desligadas ficam de fora. {{cmd:SELLINE}} linhas; {{cmd:SELCRV}} arcos, círculos, elipses, polilinhas e splines; {{cmd:SELARC}}, {{cmd:SELCIRCLE}}, {{cmd:SELPOLY}}, {{cmd:SELHATCH}}, {{cmd:SELBLOCK}}, {{cmd:SELPOINT}}, {{cmd:SELDIM}} e {{cmd:SELTEXT}} um tipo cada. {{cmd:SELCOLOR}} pede uma cor (um número, `#rrggbb` ou `BYLAYER`) ou um clique em um objeto, e pega todo objeto desenhado nessa cor, incluindo um objeto que pega sua cor da camada. {{cmd:SELLAYER}} pede um nome de camada ou um clique em um objeto nessa camada. {{cmd:SELDUP}} seleciona as cópias extras de objetos desenhados duas vezes ou mais (as que {{cmd:OVERKILL}} apagaria), não a primeira de cada um. {{cmd:SELALL}} adiciona tudo; {{cmd:SELNONE}} limpa a seleção; {{cmd:SELINVERT}} seleciona o que não está selecionado agora; {{cmd:SELLAST}} adiciona o último objeto desenhado; {{cmd:SELPREV}} adiciona os objetos da seleção anterior.

A seleção permanece depois do comando, então o próximo comando trabalha sobre ela: `SELLAYER`, `WALLS`, depois `ERASE`. Como cada um é uma palavra, eles podem ser digitados, colocados em um script ou em uma macro de barra de ferramentas, e aparecem em Editar. Execute a mesma palavra de novo e ela não adiciona nada novo.

### FIND

Sem aliases; ou {{ui:Editar}} › {{ui:Mais}} › {{ui:Localizar e substituir}}. No navegador, a caixa {{ui:Localizar e substituir}} (veja [Adicionar texto e rótulos](topic:text#find-and-replace-words)). Sem ela: `Digite o texto a localizar`, depois `Digite o texto de substituição (Enter: selecionar o que foi encontrado)`. Procura em textos, valores de atributos e textos de cotas, na guia aberta ou na seleção.

### SELECTALL e DESELECT

`SELECTALL` (alias `AI_SELALL`, {{key:Mod+A}}) seleciona todo objeto que você pode editar na guia aberta. `DESELECT` (aliases `AI_DESELECT`, `SELECTNONE`; ou {{key:Esc}}) limpa a seleção.

## Cotas

### DIMLINEAR

Aliases: `DLI`, `DIMLIN`. Distância horizontal ou vertical.

- `Especifique a origem da primeira linha de chamada [Selecionar objeto]` (Enter ou `S`: `Selecione o objeto a cotar`, depois clique em uma linha, arco, círculo ou segmento de polilinha)
- `Especifique a origem da segunda linha de chamada`
- `Especifique a posição da linha de cota [Texto/Horizontal/Vertical/Girada]`. `T` pede o texto (`<>` é o valor medido), `H` e `V` fixam a direção, `R` pede `Especifique o ângulo da linha de cota <0>`.

### DIMALIGNED

Aliases: `DAL`, `DIMALI`. A distância verdadeira entre dois pontos.

- Origens como em {{cmd:DIMLINEAR}}, depois `Especifique a posição da linha de cota [Texto]`.

### DIMANGULAR

Aliases: `DAN`, `DIMANG`.

- `Selecione arco, círculo ou linha, ou Enter para um vértice`
- Arco: o seu ângulo. Círculo: `Especifique a segunda extremidade do ângulo`. Linha: `Selecione a segunda linha`. Enter: `Especifique o vértice do ângulo`, `Especifique a primeira extremidade do ângulo`, `Especifique a segunda extremidade do ângulo`.
- `Especifique a posição da linha de cota [Texto]`: clique dentro do ângulo a medir.

### DIMRADIUS e DIMDIAMETER

Aliases: `DRA`, `DIMRAD`; `DDI`, `DIMDIA`.

- `Selecione arco ou círculo`, depois `Especifique a posição da linha de cota [Texto]`.

### DIMCONTINUE

Aliases: `DCO`, `DIMCONT`. Continua a partir da última cota linear ou alinhada feita (ou pergunta `Selecione uma cota linear ou alinhada`).

- `Especifique a origem da segunda linha de chamada [Desfazer (U)]`, repetido até Enter.

### DIMBASELINE

Aliases: `DBA`, `DIMBASE`. Como {{cmd:DIMCONTINUE}}, mas cada cota começa na primeira origem e é empilhada mais para fora.

### DIMORDINATE

Aliases: `DOR`, `DIMORD`. `Especifique a localização do elemento`, depois `Especifique a extremidade da linha de chamada [Datum X/Datum Y/Texto]`. Escreve a distância do elemento até a origem do SCP ao longo de X ou de Y, em uma linha de chamada: uma linha que sobe ou desce quase na vertical lê X, uma que vai quase na horizontal lê Y; `Datum X` e `Datum Y` fixam qual. Defina a origem antes com {{cmd:UCS}} (sem uma, é o 0,0 do desenho). Os grips movem o elemento, a origem e a extremidade da linha de chamada, e o valor acompanha. Salva como uma cota de ordenada real em DWG e DXF. Recusa uma extremidade de linha de chamada sobre o próprio elemento.

### DIMARC

Aliases: `DAR`. `Selecione arco ou segmento de arco de polilinha`, depois `Especifique a localização da cota de comprimento de arco [Texto]`. Mede ao longo do arco (não da corda) e escreve o símbolo de arco antes do valor. Recusa um círculo completo, uma linha ou um segmento reto de polilinha. Um DWG a mantém como uma cota de comprimento de arco; um DXF a mantém como uma cota angular com o comprimento como texto, e o CadCraft a abre de novo como cota de comprimento de arco.

### DIMJOGGED

Aliases: `DJO`, `JOG`. `Selecione arco ou círculo`, `Especifique a substituição da localização do centro`, `Especifique a localização da quebra`. Uma cota de raio para uma curva cujo centro está longe ou fora da folha: a linha de cota começa no ponto que você dá, em vez do centro, com uma quebra nela, e ainda escreve o raio verdadeiro. Um DWG a mantém como uma cota de raio com quebra; um DXF a mantém como uma cota de raio, e o CadCraft a abre quebrada de novo.

### DIMJOGLINE

Aliases: `DJL`. `Selecione a cota para adicionar quebra [Remover]`, depois `Especifique a localização da quebra (ou pressione Enter)`. Coloca um símbolo de quebra na linha de uma cota linear ou alinhada, para mostrar que a distância não está em escala; o valor não muda. `Remover` o tira. Recusa outros tipos de cota.

### QDIM

Sem aliases. `Selecione a geometria a cotar`, depois `Especifique a posição da linha de cota [Contínua/Escalonada/Linha de base/Ordenada/Raio/Diâmetro/pontoDatum]`. Cota vários objetos de uma vez, a partir das extremidades de linhas e segmentos de polilinha, centros de círculos e arcos, pontos e referências de bloco. Uma posição acima ou abaixo dos objetos mede através deles; uma ao lado mede para cima. `Contínua` encadeia os pontos, `Linha de base` mede todos a partir do primeiro, `Escalonada` aninha pares a partir do meio, `Ordenada` dá a cada ponto a sua distância do datum (`pontoDatum` escolhe um novo), `Raio` e `Diâmetro` cotam cada círculo e arco escolhido. O modo fica lembrado. Tudo o que ele faz é um passo de desfazer. Informa quando há menos de dois pontos, ou nenhum arco ou círculo para Raio e Diâmetro.

### DIMBREAK

Aliases: `DBREAK`. `Selecione as cotas para adicionar ou remover quebras`, depois `Quebrar onde outros objetos cruzam [Auto/Manual/Remover] <Auto>`. `Auto` deixa uma folga nas linhas de cota e de chamada onde outro objeto as cruza, e recalcula essas folgas quando esses objetos ou a cota se movem. `Manual` (uma cota) pede dois pontos e deixa uma folga entre eles. `Remover` tira todas as folgas. A folga é 1,5 vez a altura do texto da cota.

### DIMSPACE

Sem aliases. `Selecione a cota base`, `Selecione as cotas a espaçar`, `Digite o valor de espaçamento ou Auto <Auto>`. Move as linhas de cota de cotas lineares e alinhadas paralelas (ou angulares sobre o mesmo vértice) para que fiquem à mesma distância umas das outras, contada a partir da cota base, cada uma do lado em que está. `0` as alinha com a base; `Auto` é o dobro da altura do texto da cota base. Cotas que não são paralelas à base são deixadas como estão.

### DIMINSPECT

Sem aliases. `Selecione as cotas`, `Forma do quadro de inspeção [Redondo/Angular/Nenhum/remover] <Redondo>`, `Digite o rótulo`, `Digite a taxa de inspeção <100%>`. Desenha um quadro em volta do valor, com um rótulo antes dele e a taxa de inspeção depois. `remover` tira o quadro. O texto de tolerância fica com o valor.

### DIMOVERRIDE

Aliases: `DOV`, `DIMOVER`. `Digite o nome da variável de cota a substituir ou Limpar`, `Digite novo valor para …`, de novo até Enter, depois `Selecione as cotas`. Altera essas configurações apenas nas cotas selecionadas; o estilo de cota não muda. Aceita as variáveis que são um número ou um interruptor (`DIMTXT`, `DIMASZ`, `DIMSCALE`, `DIMDEC`, `DIMSE1` …). `Limpar` devolve as cotas selecionadas ao seu estilo. Recusa um nome que não é uma dessas variáveis, e um valor que ela não aceita.

### DIMREASSOCIATE

Aliases: `DRE`, `DIMREASSOC`. `Selecione as cotas`, depois, para cada uma, suas origens das linhas de chamada (`Especifique a primeira origem da linha de chamada em um objeto`: faça snap em uma extremidade ou no meio de uma linha, em um vértice de polilinha, em um centro; Enter mantém esse ponto livre), ou, para uma cota de raio, diâmetro, raio com quebra ou comprimento de arco, `Selecione arco ou círculo`. A cota fica então presa a esses objetos: quando eles se movem ou mudam de tamanho, ela acompanha no mesmo passo de desfazer e mede de novo. Mover um ponto preso à mão, ou apagar o objeto, termina essa ligação. A ligação é salva em DWG e DXF 2000 como dados próprios do CadCraft; outros programas veem uma cota comum.

### DIMDISASSOCIATE

Aliases: `DDA`, `DIMDISASSOC`. `Selecione as cotas`. Libera-as dos objetos a que estão presas; nada se move.

### CENTERMARK

Aliases: `CM`, `DIMCENTER`, `DCE`. `Selecione círculo ou arco para adicionar marca de centro`, de novo até Enter. Desenha uma cruz no centro e quatro linhas de centro até um pouco além da curva (tipo de linha CENTER), como linhas simples na camada atual; dimensionadas pelo tamanho da seta e pela escala geral das configurações de cota atuais, giradas com o SCP. Não acompanham o círculo se ele se mover.

### CENTERLINE

Aliases: `CL`. `Selecione a primeira linha`, `Selecione a segunda linha`. Desenha uma linha no meio de duas linhas (ao longo da bissetriz quando se encontram), um pouco mais longa que elas, no tipo de linha CENTER. Uma linha simples: não acompanha as duas linhas.

### DIMSCALE, DIMTXT, DIMASZ, DIMDEC, DIMGAP, DIMEXE, DIMEXO

Sem aliases. Cada um pergunta `Digite novo valor para … <atual>` e define esse tamanho para **novas** cotas: escala geral, altura do texto, tamanho da seta, casas decimais (até 8), folga em volta do texto, extensão além da linha de cota, deslocamento a partir da origem. Veja [Definir tamanhos de cota](topic:dimension-settings).

### DIMFXL, DIMFXLON

Sem aliases. Linhas de chamada de comprimento fixo para **novas** cotas. `DIMFXLON` pergunta `0` (desligado) ou `1` (ligado); `DIMFXL` pergunta o comprimento, contado a partir da linha de cota de volta em direção ao objeto. Veja [Configurações de cota](topic:dimension-settings).

### DIMLUNIT

Configuração de cota: o formato das novas cotas apenas (1 científico, 2 decimal, 3 engenharia, 4 arquitetônico, 5 fracionário).

### DIMSTYLE e -DIMSTYLE

Aliases: `DST`, `DDIM`, `D`. O gerenciador de estilos de cota: {{ui:Definir como atual}}, {{ui:Novo…}}, {{ui:Modificar…}}, {{ui:Renomear…}}, {{ui:Excluir}}, {{ui:Comparar…}}, {{ui:Aplicar às selecionadas}}. `-DIMSTYLE` na linha de comando: `Estilo de cota [Restaurar/Salvar/Excluir/Aplicar/Comparar/reNomear/Listar]`. Veja [Definir tamanhos de cota](topic:dimension-settings#named-dimension-styles).

### DIMEDIT e DIMTEDIT

`DIMEDIT` (`DED`): `Editar cota [Início/Novo/Girar/Oblíqua] <Início>`, depois as cotas (ou as já selecionadas). Novo pede o texto (`<>` = a medida); Girar um ângulo (0 devolve o texto); Oblíqua o ângulo das linhas de chamada a partir do eixo X (Enter = nenhum; apenas cotas lineares e alinhadas). `DIMTEDIT` (`DIMTED`): `Texto da cota [Esquerda/Direita/Centro/Início/Ângulo] <Centro>`. Veja [Definir tamanhos de cota](topic:dimension-settings#change-dimension-text-and-extension-lines).

### DIMTEXTUNIT

Aliases: `DTU`. `Unidades no texto das novas cotas [Unidades do desenho/mm/cm/m/km]`, ou com cotas selecionadas `Unidades no texto das cotas selecionadas`. Escreve o comprimento medido naquela unidade com a unidade depois dele (DIMLFAC e um sufixo DIMPOST); `D` volta às unidades do desenho. Veja [Cotas em mm, cm, m ou km](topic:dimension-settings#dimensions-in-mm-cm-m-or-km).

### REVCLOUD

Aliases: `RC`. Imprime `Comprimento do arco: … Tipo: …`, depois `Especifique o primeiro ponto [Comprimento do arco (A)/Objeto (O)/Retangular (R)/Poligonal (P)/Livre (F)]`. Retangular pede `Especifique o canto oposto`; Poligonal `Especifique o próximo ponto (Enter fecha a nuvem) [Desfazer (U)]`; Livre segue o ponteiro até um clique ou {{key:Enter}}; `O` pede `Selecione o objeto` e `Inverter o sentido? [Sim/Não] <N>` e transforma o objeto na nuvem. `A` pede `Especifique o comprimento de cada arco`. `R`, `P` e `F` escolhem o tipo da próxima nuvem. O resultado é uma polilinha fechada de arcos.

### MLEADER

Aliases: `MLD`; ou {{ui:Chamada}}. `Especifique a localização da seta da linha de chamada [Tamanho da seta/Distância de pouso/Bloco]`, `Especifique a localização do pouso da linha de chamada`, depois o texto na caixa no lugar (ou, sem ela, `Digite o texto (uma linha vazia termina)`). `Bloco` pede primeiro o nome de um bloco, e a multichamada mostra esse bloco em vez do texto. Mais linhas de chamada: {{cmd:MLEADEREDIT}}. Salva como uma multichamada real em DWG; DXF mantém as linhas, a seta e o texto que desenha.

### MLEADEREDIT

Aliases: `MLE`. `Selecione uma multichamada`, depois `Especifique a localização da seta da linha de chamada [Remover linhas/Conteúdo do bloco/Conteúdo do texto]`: cada ponto acrescenta uma linha de chamada de uma nova seta até o mesmo pouso, até Enter. `Remover linhas` tira a linha de chamada que você clicar (uma multichamada mantém pelo menos uma). `Conteúdo do bloco` pede um nome de bloco e mostra esse bloco em vez do texto (seus atributos são pedidos); `Conteúdo do texto` devolve o texto. Cada linha de chamada tem seu próprio grip. Um DWG mantém cada linha de chamada e o bloco em uma única multichamada.

### MLEADERALIGN

Aliases: `MLA`. `Selecione as multichamadas`, depois `Selecione a multichamada para alinhar [Distribuir/Espaçamento/Usar o espaçamento atual]` e `Especifique a direção`. Move os pousos das outras multichamadas (e seus textos ou blocos) para a linha que passa pelo pouso da escolhida, nessa direção; as setas permanecem onde apontam. `Espaçamento` também as deixa à mesma distância umas das outras; `Distribuir` pede dois pontos e as espalha igualmente entre eles. Precisa de pelo menos duas multichamadas.

### MLEADERCOLLECT

Aliases: `MLC`. `Selecione as multichamadas`, depois `Especifique a localização da multichamada reunida [Vertical/Horizontal]` (Enter mantém o lugar da primeira). Faz uma multichamada a partir de várias: o conteúdo de bloco vai para um novo bloco que contém todos os blocos lado a lado ou um sob o outro; o conteúdo de texto vira uma única nota com uma linha para cada. A primeira multichamada mantém suas linhas de chamada; as outras são removidas. Recusa uma mistura de conteúdo de texto e de bloco.

### TABLE

Aliases: `TB`; ou {{ui:Anotar}} › {{ui:Mais}} › {{ui:Tabela}}. Cria uma tabela: um objeto que você move, copia, gira, escala e planota como qualquer outro, com suas células mantidas como dados.

- `Número de linhas de dados ou [Colar/Arquivo/Estilo] <3>`, depois `Número de colunas <3>`, `Altura do texto` e `Canto superior esquerdo da tabela`. A tabela ganha uma linha de título (uma célula mesclada) e uma linha de cabeçalho acima das linhas de dados.
- `P`: uma tabela a partir de células de planilha na área de transferência (texto com uma tabulação entre as células). Pressionar {{key:Ctrl+V}} com essas células na área de transferência faz o mesmo, a menos que a cópia do próprio CadCraft seja a mais nova (ou o CadCraft não consiga dizer: então ele cola a própria cópia e informa isso). `F`: uma tabela a partir de um arquivo `.csv` ou separado por tabulações. A primeira linha se torna a linha de cabeçalho; as larguras das colunas se ajustam ao texto.
- `S`: escolhe o estilo de tabela para esta tabela (veja {{cmd:TABLESTYLE}}).
- Recusa uma contagem de linhas ou colunas que não seja um número inteiro, e mais células do que uma tabela comporta (2.000 linhas, 200 colunas, 40.000 células).
- {{cmd:EXPLODE}} transforma uma tabela em linhas e texto. Salva como DWG, uma tabela é um objeto de tabela real que outros programas podem editar; salva como DXF, é um bloco que a desenha, e o CadCraft a abre de novo como tabela.

### TABLEDIT

Aliases: `TABLEEDIT`, `TABEDIT`; ou clique duas vezes em uma célula. Edita uma tabela.

- `Escolha uma célula para digitar (Enter para terminar) ou [Linha/Coluna/Tamanho/Mesclar/Desmesclar/Alinhar/Altura/Tipo/Limpar]`. Clique em uma célula, ou, com uma tabela selecionada, digite seu nome (`B3`: coluna B, linha 3; a linha de título é a linha 1). No navegador, uma caixa se abre sobre a célula: {{key:Enter}} mantém o texto, {{key:Tab}} vai para a próxima célula, {{key:Alt+Enter}} inicia uma nova linha, {{key:Esc}} deixa a célula como estava.
- Um texto que começa com `=` é uma fórmula: `=A3+B3`, `=B3*C3`, `=Sum(B3:B9)`, `=Average(B3:B9)`, `=Count(B3:B9)`, `=Min(…)`, `=Max(…)`, com `+ - * / ^`, parênteses e funções como `sqrt` e `round`. A célula mostra o valor; uma fórmula que nomeia a própria célula, uma célula fora da tabela ou uma célula sem número mostra `####`, e a linha de comando diz por quê.
- `R` / `C`: `Inserir` ou `Excluir` linhas ou colunas em uma célula escolhida (quantas, e acima ou abaixo, à esquerda ou à direita). Fórmulas acompanham as células que citam.
- `S`: a largura da coluna e a altura da linha. Uma linha nunca fica menor que o seu texto. Uma tabela selecionada também tem um grip em cada borda de coluna e de linha.
- `M`: mescla de uma célula escolhida até outra; `U`: desmescla. `A`: alinhamento (`TL` superior esquerdo … `MC` meio centro … `BR` inferior direito). `H`: a altura do texto da própria célula (0 = a do estilo). `K`: torna a linha um título, cabeçalho ou linha de dados. `CL`: esvazia a célula.
- Recusa uma tabela em camada bloqueada, a exclusão de todas as linhas ou colunas, e uma mesclagem que cortaria outra célula mesclada ao meio.

### TABLESTYLE

Aliases: `TS`. Lista os estilos de tabela com quantas tabelas usam cada um, depois `Estilo de tabela: [Novo/Definir/Editar/Excluir/Aplicar]`.

- Um estilo guarda a altura do texto e o alinhamento dos títulos, cabeçalhos e linhas de dados, a margem da célula, e quais bordas são desenhadas (externas, entre linhas, entre colunas).
- `N` cria um estilo a partir do atual e o torna atual; `S` define o estilo atual (as novas tabelas o recebem); `E` edita um: as tabelas que o usam são redesenhadas; `A` dá às tabelas selecionadas o estilo atual; `D` exclui um (não Padrão, não o atual; as tabelas que o usavam mantêm a aparência).
- Os estilos são salvos com o desenho (DWG e DXF).

### TABLEEXPORT

Salva o que uma tabela mostra como um arquivo CSV (uma fórmula como o seu valor). `Selecione uma tabela`, ou selecione uma antes. Células de texto que começam com `=`, `+`, `-` ou `@` recebem um `'` inicial para que uma planilha não as execute.

### TABLEPASTE

Aliases: `PASTETABLE`. Cria uma tabela a partir de células de planilha na área de transferência, depois pergunta o canto superior esquerdo dela. O mesmo que {{cmd:TABLE}} › `Colar`.

### DATALINK

Aliases: `DL`. `Vínculo de dados: [Novo/Listar/Remover] <Novo>`. `N` pede um arquivo CSV, coloca uma tabela dele e lembra o nome do arquivo; `L` lista os vínculos com seu arquivo, tamanho, quando foi lido e quantas tabelas o usam; `R` remove um vínculo (suas tabelas permanecem como tabelas comuns).

### DATALINKUPDATE

Aliases: `DLU`. Lê de novo o arquivo de um vínculo de dados e preenche de novo as tabelas ligadas a ele (linhas e colunas são adicionadas ou removidas para corresponder). Um navegador não consegue abrir um arquivo sozinho, então ele pede que você escolha o arquivo de novo. Com vários vínculos, pergunta qual.

### FIELD

Coloca um campo no desenho: um texto que se calcula sozinho. `Campo: [Data/Nome do arquivo/Folha/Propriedade/Objeto/Expressão/Código] <Data>`:

- `D`: agora, ou a data salva, criada ou plotada, e um formato (`aaaa-MM-dd`, `d MMMM aaaa`, `HH:mm`). `F`: o nome do arquivo, com ou sem a extensão. `S`: o número da folha, seu título, ou quantas folhas há. `P`: uma propriedade do desenho pelo nome (veja {{cmd:DWGPROPS}}). `O`: escolha um objeto, depois o que ler (área, comprimento, perímetro, raio, diâmetro, camada, nome, x, y, texto, rotação, cor) e as casas decimais. `E`: uma fórmula. `C`: um texto com códigos digitados como estão, como `Folha %<sheetnumber>% de %<sheetcount>%`.
- Depois `Selecione um texto, uma célula de tabela ou um bloco com atributos para colocá-lo (Enter: um novo texto)`: um texto escolhido recebe o campo acrescentado ao que já tem; uma célula de tabela, da mesma forma; uma referência de bloco pergunta qual atributo; {{key:Enter}} pede uma altura e um ponto para um novo texto.
- Na tela, um campo tem um fundo cinza-claro; uma plotagem e um PDF nunca o têm. Digitar por cima do texto de um campo à mão termina o campo. Um campo que não pode ser calculado mostra `####`.
- Um campo de objeto encontra o seu objeto pela chave que o CadCraft guarda nos objetos (Configurações › CadCraft › Arquivos compatíveis com a mesclagem); com as chaves desligadas, ele recusa.

### UPDATEFIELD

Aliases: `UPDATEFIELDS`. `Selecione os objetos cujos campos atualizar (Enter: todos os campos) ou [Configurações]`. `S` define quando os campos se atualizam sozinhos: digite as letras de `O` abrir, `S` salvar, `P` plotar, `R` regenerar (todas as quatro para começar), ou `NONE`.

### DWGPROPS

Aliases: `DRAWINGPROPS`. Lista as propriedades do desenho, depois `Alterar: [Título/Assunto/Autor/Empresa/Palavras-chave/Comentários/Personalizado/Remover/Sair]`. As seis primeiras são as que o painel {{ui:Detalhes do desenho}} mostra; `U` acrescenta um nome e um valor seus, `R` remove um. Os campos as leem (`%<prop:title>%`, `%<prop:Client>%`) e as seguem de imediato. Recusa um nome personalizado que seja um dos embutidos ou que contenha `%`, `<`, `>`, aspas ou barra invertida.

## Paramétrico

Veja [Restringir um desenho](topic:constraints) e [Usar parâmetros e equações](topic:parameters). As restrições funcionam na guia {{ui:Modelo}}.

### GEOMCONSTRAINT e os comandos GC

Alias `GCON`: `Digite o tipo de restrição [Horizontal/Vertical/Perpendicular/Paralela/Tangente/Coincidente/CONcêntrica/COLinear/Simétrica/Igual/Fixa] <Horizontal>`, depois os prompts desse comando.

- {{cmd:GCHORIZONTAL}}, {{cmd:GCVERTICAL}}: `Selecione um objeto [2 Pontos] <2 Pontos>`.
- {{cmd:GCPARALLEL}}, {{cmd:GCPERPENDICULAR}}, {{cmd:GCCOLLINEAR}}, {{cmd:GCCONCENTRIC}}, {{cmd:GCEQUAL}}, {{cmd:GCTANGENT}}: `Selecione o primeiro objeto`, `Selecione o segundo objeto` (o segundo é o que se move).
- {{cmd:GCCOINCIDENT}}: `Selecione o primeiro ponto [Objeto/Restringir automaticamente] <Objeto>`, `Selecione o segundo ponto [Objeto] <Objeto>`.
- {{cmd:GCFIX}}: `Selecione o ponto [Objeto] <Objeto>`.
- {{cmd:GCSYMMETRIC}}: `Selecione o primeiro objeto [2 Pontos] <2 Pontos>`, `Selecione o segundo objeto`, `Selecione a linha de simetria`.

### DIMCONSTRAINT e os comandos DC

Alias `DCON`: `Selecione a cota associativa a converter [Linear/Horizontal/Vertical/Alinhada/Angular/Radial/Diâmetro/Converter] <Alinhada>`.

- {{cmd:DCLINEAR}}, {{cmd:DCHORIZONTAL}}, {{cmd:DCVERTICAL}}: `Especifique o primeiro ponto de restrição [Objeto] <Objeto>`, `Especifique o segundo ponto de restrição`, `Especifique a localização da linha de cota`, `Texto da cota <d1=40>` (um número, uma expressão ou `nome=expressão`).
- {{cmd:DCALIGNED}}: como acima, com `[Objeto/Ponto e linha/2 Linhas]`.
- {{cmd:DCRADIUS}}, {{cmd:DCDIAMETER}}: `Selecione arco ou círculo`. {{cmd:DCANGULAR}}: `Selecione a primeira linha ou arco`, `Selecione a segunda linha`.
- {{cmd:DCCONVERT}}: `Selecione as cotas a converter`.

### AUTOCONSTRAIN, DELCONSTRAINT, CONSTRAINTBAR, DCDISPLAY

- {{cmd:AUTOCONSTRAIN}}: `Selecione objetos [Configurações]`. `S` pede as tolerâncias de distância e ângulo.
- {{cmd:DELCONSTRAINT}} (alias `DELCON`): `Selecione objetos`; as restrições deles são removidas.
- {{cmd:CONSTRAINTBAR}} (alias `CBAR`): `Selecione objetos [Mostrar tudo/Ocultar tudo]`, depois `[Mostrar/Ocultar]`.
- {{cmd:DCDISPLAY}}: `Digite uma opção [Mostrar/Ocultar]`.

### PARAMETERS e -PARAMETERS

{{cmd:PARAMETERS}} (aliases `PAR`, `PARAM`) abre o painel {{ui:Parâmetros}}. `-PARAMETERS`: `Digite uma opção [Novo/Editar/Renomear/Excluir/?] <?>`.

### SWBOUT

Alias `SWMACRO`. Baixa uma macro (.swb) que refaz o modelo como um único esboço restringido no SolidWorks. Veja [Mover esboços para outros modeladores de peças e de volta](topic:solidworks-sketches).

## Blocos

### ANNOSCALE

Aliases: `CANNOSCALE`. Diz a escala de anotação do desenho e quantos objetos anotativos ele tem, depois pergunta `Nova escala de anotação`: digite `1:50`, `1:100`, `2:1`, um número simples (`50` é 1:50) ou o nome de uma das escalas próprias do desenho. Cada texto e cota anotativa é redimensionado para sair impresso com o mesmo tamanho na nova escala, em um passo de desfazer; objetos que não são anotativos são deixados em paz, e também um objeto que mantém uma lista de escalas sem a nova ({{cmd:OBJECTSCALE}}). Veja [Unidades, papéis e escalas](topic:units-papers-scales#annotate-by-scale).

### OBJECTSCALE

Aliases: `OBJSCALE`. `Selecione objetos anotativos`, depois `Escalas de anotação dos objetos selecionados [Adicionar/Excluir/Escala atual/Listar/eXit] <Adicionar>`. Um texto ou cota anotativa guarda uma lista de escalas de anotação. `Adicionar` e `Excluir` pedem uma escala (`1:50`, `2:1`, um número simples, ou o nome de uma das escalas próprias do desenho); `Escala atual` acrescenta a escala de anotação do desenho; `Listar` imprime as escalas de cada objeto. Uma viewport cuja escala está na lista de um objeto mostra o objeto no tamanho que imprime a altura do papel dele nessa escala, na tela e nas plotagens. A última escala não pode ser excluída. Objetos que não são anotativos ficam de fora: ligue Anotativo em Propriedades antes. As listas são salvas em DWG e DXF como dados próprios do CadCraft. Veja [Unidades, papéis e escalas](topic:units-papers-scales#annotate-by-scale).

### ANNOALLVISIBLE

Aliases: `ANNOALL`. `Mostrar objetos anotativos em todas as escalas [ON/OFF]`. Ligado (como um desenho começa): um objeto anotativo também aparece em uma viewport, ou no modelo, cuja escala não está na lista dele, no tamanho que tem. Desligado: ele não aparece ali, e não pode ser escolhido no modelo. A chave é um passo de desfazer; não é guardada no arquivo.

### SCALELISTEDIT

Aliases: `SCALELIST`. `Lista de escalas [Adicionar/Editar/Excluir/Listar/Redefinir]` até {{key:Enter}}. Adicionar: `Nome da escala`, `Unidades do papel`, `Unidades do desenho`. Editar e Excluir pedem o nome da escala. As escalas próprias do desenho entram nas listas de escalas de viewport e de plotagem e são salvas com o desenho. Veja [Unidades, papéis e escalas](topic:units-papers-scales#scales).

### SPLINE, SPLINEDIT e PEDIT

`SPLINE` (`SPL`): `Primeiro ponto da spline [Método/Objeto] (Pontos de ajuste)`. Ajuste: pontos pelos quais a curva passa; `Fechar`, `Desfazer`, depois `Tangente inicial` e `Tangente final` (um ponto, ou {{key:Enter}}). Método › Vértices de controle pede um grau (1 a 5) e desenha a partir de um polígono de controle. Objeto transforma polilinhas em splines por seus vértices. `SPLINEDIT` (`SPE`): `[Dados de ajuste/Editar vértice/converter para Polilinha/Abrir ou Fechar/Inverter/Desfazer/eXit]`; Dados de ajuste `[Adicionar/Excluir/Mover/Purgar/Tangentes/eXit]`; Editar vértice `[Adicionar ponto de controle/Mover/Peso/eXit]`. `PEDIT` (`PE`): `[Fechar/Abrir/Unir/Largura/Ajustar/Spline/Descurvar/Gerar tipo de linha/Inverter/Desfazer/eXit]`, `M` para vários objetos; linhas, arcos e splines são oferecidos como polilinhas primeiro. Veja [Splines e polilinhas](topic:splines).

### BLOCK

Aliases: `B`, `BMAKE`.

- `Digite o nome do bloco`. Se existir: `O bloco "…" já existe. Redefini-lo? [Sim/Não] <N>`.
- `Especifique o ponto base de inserção`
- `Selecione objetos`. Eles são substituídos por uma única referência ao novo bloco.

### WBLOCK

Aliases: `W`, `-WBLOCK`. Grava um bloco, alguns objetos ou o desenho inteiro em um novo arquivo DWG ou DXF. `Origem do WBLOCK [Bloco/Desenho inteiro/Objetos] <Objetos>`:

- **Objetos**: `Especifique o ponto base de inserção` (ele vira a origem do novo desenho), `Selecione objetos`, depois `Formato do arquivo [DWG/DXF/DXF R12]` e `Nome do arquivo para o novo desenho`, depois `O que fazer com os objetos [Manter/Converter em bloco/Excluir]`. Converter os substitui por uma única referência a um bloco com o nome do arquivo; Excluir os remove.
- **Bloco**: `Bloco a gravar`. Os objetos do próprio bloco, com o seu ponto base como origem, blocos aninhados incluídos.
- **Desenho inteiro**: todo objeto no espaço modelo. As folhas não são gravadas; use {{cmd:SAVEAS}} para uma cópia que as mantém.

O novo arquivo contém apenas as camadas, tipos de linha, estilos de texto e de cota e blocos que os objetos dele usam, e as unidades do desenho. A versão de um DWG é a que {{cmd:SAVEAS}} usou por último. No navegador o arquivo é baixado; no Studio, abre-se a caixa de salvar.

### ATTDEF

Aliases: `ATT`, `DDATTDEF`, `-ATTDEF`; ou {{ui:Blocos}} › {{ui:Mais}} › {{ui:Definir atributo}}. Imprime os modos, depois `Digite uma opção para alterar (Enter ao terminar) [Invisível/Constante/Predefinido]`, `Digite o nome da etiqueta do atributo`, `Digite o prompt do atributo`, `Digite o valor padrão do atributo` (`Digite o valor do atributo` quando constante), `Especifique o ponto inicial do texto`, `Especifique a altura do texto`, `Especifique o ângulo de rotação do texto`. {{cmd:BLOCK}} leva as definições de atributo para dentro do bloco.

### EATTEDIT e ATTEDIT

`EATTEDIT` (`DDATTE`, ou clique duas vezes em uma referência com atributos; {{ui:Blocos}} › {{ui:Mais}} › {{ui:Editar atributos}}): `Selecione uma referência de bloco com atributos`, depois a caixa {{ui:Editar atributos}}. `ATTEDIT` (`ATE`, `-ATTEDIT`): a mesma referência, depois `<prompt> (<ETIQUETA>) <valor>` para cada atributo; {{key:Enter}} mantém um valor. Veja [Atributos](topic:attributes#see-and-change-the-values).

### ATTSYNC

`Atualizar os atributos das referências de qual bloco [Nome/Selecionar/Todos] <Selecionar>`. Valores mantidos; novos atributos recebem seu padrão, os removidos somem, e as posições são redefinidas.

### BATTMAN

{{ui:Blocos}} › {{ui:Mais}} › {{ui:Gerenciador de atributos}}. A caixa de diálogo: bloco, atributos (etiqueta, prompt, padrão, modos, ordem), {{ui:Atualizar as referências (valores mantidos)}}, {{ui:Aplicar}}.

### REFEDIT e REFCLOSE

{{ui:Blocos}} › {{ui:Mais}} › {{ui:Editar no local}}. `REFEDIT`: `Selecione a referência de bloco a editar no local` (ou a seleção). `REFCLOSE`: `Salvar as alterações em "…" [Salvar/Descartar] <Salvar>`; {{ui:Salvar o bloco}} e {{ui:Descartar}} na faixa fazem o mesmo. A edição inteira é um passo de desfazer. Veja [Atributos](topic:attributes#edit-a-title-block-where-it-is-refedit).

### PENPRESSURE

`[ON/OFF]`: se a pressão de um traço de caneta define a espessura de linha do que {{cmd:SKETCHFIX}} e {{cmd:SKETCHLIVE}} criam (ligado no início). Veja [Esboçar com caneta](topic:sketch-with-a-pen#pressure-sets-the-lineweight).

### OFFICESTANDARD

Alias: `OFFSTD`. Diz qual padrão de escritório está em vigor neste desenho e de onde vem: o registro próprio do desenho, o padrão compartilhado da sua equipe, ou as suas Políticas Padrão (alturas de texto `all.anno.*`); sem nenhum, os tamanhos próprios do programa. `[Importar/Camadas/Campos da legenda/Limpar/eXit]`: `Importar` lê um `cc-office-standard` .json (o registro que o SuperCad e o BimCraft gravam) para este desenho, salvo com ele em DWG e DXF; `Camadas` adiciona as camadas do escritório que o desenho não tem, em um passo de desfazer, e nunca remove uma; `Campos da legenda` lista os campos do escritório com os valores deste desenho; `Limpar` remove o registro próprio do desenho. As alturas de texto e cota anotativas seguem o padrão em vigor. Veja [Unidades, papéis e escalas](topic:units-papers-scales).

### BPARAMS

Aliases: `BPM`, `BLOCKPARAMS`. Abre o gerenciador de parâmetros para o bloco no editor de blocos, o bloco da referência selecionada, ou o bloco que você nomeia (`Nome do bloco`): parâmetros com fórmulas, vários parâmetros de visibilidade com seus estados, e os valores e estados próprios da referência selecionada. Veja [Seus próprios parâmetros e estados de visibilidade](topic:dynamic-blocks#your-own-parameters-and-visibility-states). `-BPARAMS` faz o mesmo na linha de comando: `[Parâmetro/Visibilidade/Estado/Atribuir/Referência/Concluir]`.

### PBLOCK

Aliases: `PARAMBLOCK`, `PBK`. Diz o que os parâmetros de um bloco fazem, para o bloco no editor de blocos, o bloco da referência selecionada, ou o bloco que você nomeia. `O que adicionar [Esticar/Mover/Girar/Escalar/Espelhar/Matriz/Polar/Grip/Tabela/Valores/remover/Concluir]`: cada ação pede seus objetos (no editor de blocos; {{key:Enter}} pega todos os objetos), seus pontos e fórmulas sobre os parâmetros. Crie os parâmetros antes com {{cmd:BPARAMS}}. Veja [Blocos paramétricos](topic:parametric-blocks#make-your-own).

### PBEXPORT

Alias: `PBX`. Grava um bloco e seus parâmetros como um arquivo de item da Biblioteca (`nome.item.json`): pede um nome, um tipo, uma categoria da Biblioteca e uma frase sobre ele. O desenho precisa estar em milímetros. Veja [Blocos paramétricos](topic:parametric-blocks#share-one).

### BEDIT e BCLOSE

`BE`; ou {{ui:Blocos}} › {{ui:Mais}} › {{ui:Editar bloco}}. `Digite o nome do bloco a editar <o bloco da referência selecionada>` abre o editor de blocos. `BCLOSE` pergunta `Fechar o editor de blocos em "…" [Salvar/Descartar] <Salvar>`; {{ui:Salvar bloco}} e {{ui:Descartar alterações}} na faixa fazem o mesmo. Tudo o que se faz no editor é um passo de desfazer.

### BCONSTRUCTION

Alias: `BCONS`; ou {{ui:Blocos}} › {{ui:Mais}} › {{ui:Geometria de construção}}. Funciona dentro do editor de blocos ({{cmd:BEDIT}}). Selecione objetos (uma seleção que você já fez é usada), depois `Torná-los [Construção/Normal] <Construção>`. Objetos de construção são auxiliares de desenho para o bloco: o editor os mostra em cinza e tracejados, e o bloco colocado não os desenha, não os escolhe, não os usa para snap, não os plota nem os conta. {{cmd:BCLOSE}} os mantém com o bloco, e o próximo {{cmd:BEDIT}} os traz de volta. `Normal` torna-os objetos comuns de novo. Salvos em DWG como objetos ocultos marcados com os dados estendidos próprios do CadCraft (outros programas não os desenham, e o CadCraft os devolve como geometria de construção); em DXF só a marca é mantida, então outros programas os mostram como objetos comuns. Veja [Blocos dinâmicos](topic:dynamic-blocks).

### VIEWBASE

Alias: `FLATSHOT`. Uma vista 2D plana dos sólidos na guia 3D: `Vista [Frontal/Superior/Direita/Esquerda/Traseira/Inferior/Iso]`, `Linhas ocultas [Mostrar/Ocultar]`, uma escala (`1:20`, `2:1`; {{key:Enter}} escolhe a que cabe na folha), depois o centro da vista. Uma referência de bloco, com as arestas visíveis em VIEW-VISIBLE e as ocultas tracejadas em VIEW-HIDDEN. Veja [Vistas planas em uma folha](topic:3d-solids#flat-views-on-a-sheet).

### PUBLISH

Aliases: `-PUBLISH`; ou {{ui:Todas as folhas em um PDF}} na caixa {{ui:Plotar em PDF}}. `Folhas a plotar [Todas/Algumas]`: {{key:Enter}} plota cada folha, `S` pede os nomes separados por vírgulas. Um PDF, uma página e um marcador por folha, com uma camada de PDF por camada do desenho. Veja [Todas as folhas em um PDF](topic:plot-pdf#every-sheet-in-one-pdf).

### SHEETSET

Aliases: `SSM`, `SHEETSETMANAGER`. Leva você à seção {{ui:Conjunto de folhas}} do painel da esquerda: folhas de vários desenhos, numeradas e tituladas, com suas legendas preenchidas a partir do conjunto, publicadas em um único PDF. Veja [Conjuntos de folhas](topic:sheet-sets).

### XATTACH, XREF

{{cmd:XATTACH}} (`XA`): escolha um DWG ou DXF, depois o seu ponto de inserção. {{cmd:XREF}} (`XR`, `-XREF`): `Desenhos vinculados [?/Anexar/Recarregar/Vincular/Desanexar] (Enter: ?)`; com mais de um vínculo, escolha uma das suas referências, ou digite `N` e o nome dele. Veja [Desenhos vinculados](topic:files#linked-drawings-external-references).

### COUNT

Aliases: `BCOUNT`; ou {{ui:Blocos}} › {{ui:Mais}} › {{ui:Contar blocos}}. `Selecione uma referência de bloco a contar, ou [Todos/Exportar] (Enter: Todos)`: uma escolha seleciona e conta cada referência daquele bloco neste espaço; {{key:Enter}} ou `A` lista todas; `E` depois `C` (contagens) ou `A` (atributos) baixa um CSV. Veja [Contar blocos e exportar uma tabela](topic:blocks#count-blocks-and-export-a-schedule).

### INSERT

Aliases: `I`, `DDINSERT`.

- `Digite o nome do bloco ou [Arquivo/Biblioteca] <último bloco>` (não importam maiúsculas). `F` pede um DWG ou DXF, depois o desenho inteiro ou um dos seus blocos; um nome já usado pede {{ui:Manter os existentes}} ou {{ui:Renomear}}. `L` abre o painel da biblioteca.
- `Especifique o ponto de inserção [Escala/Girar]`. `S` pede `Especifique o fator de escala`, `R` pede `Especifique o ângulo de rotação`; ambos ficam lembrados.
- Quando o bloco já está ao lado de objetos que se repetem em outro lugar sem ele, uma linha diz quantos lugares são sugeridos, e o prompt ganha `suGgerir`: `G` os mostra; clique perto de um para pôr o bloco ali, `A` para todos, {{key:Enter}} para voltar. Eles assumem a rotação de seus vizinhos e os valores de atributo padrão. Desenhos com mais de 20.000 objetos no espaço aberto não são pesquisados.
- Depois `Digite <prompt> (<ETIQUETA>) <padrão>` para cada atributo que o bloco pede. Veja [Atributos de bloco](topic:attributes).

### LIBRARY

Aliases: `LIB`. Abre o painel da biblioteca: coloca itens, verifica atualizações, créditos da biblioteca. Sem perguntas. Veja [Inserir de um arquivo ou da biblioteca](topic:insert-from-file-and-library).

### STEELMEMBER

Aliases: `SMEMBER`; ou {{ui:Barra 3D}} na guia {{ui:Padrão}} da biblioteca. `Tamanho da seção <W12x26>` (como a guia o lista), depois `Ponto inicial [Pilar]` e `Ponto final`: uma barra sólida na guia 3D entre os dois pontos, apoiada no chão. `C` pede o ponto base do pilar e a sua altura. Um passo de desfazer. Veja [Colocar perfis de aço e peças padrão](topic:steel-and-standard-parts).

### PARTSLIST

Aliases: `PLIST`. `Canto superior esquerdo da lista de peças`, depois `Altura do texto <2.5>`: desenha uma tabela de cada peça padrão e perfil de aço colocado a partir da biblioteca (números de item, quantidade, peça, norma, tamanho, comprimento, material, massa). Um passo de desfazer. Veja [Colocar perfis de aço e peças padrão](topic:steel-and-standard-parts#make-a-parts-list).

### PURGE

Aliases: `PU`. Remove definições de bloco que nada usa. Sem perguntas.

### DELBLOCKS

Ou {{ui:Blocos}} › {{ui:Mais}} › {{ui:Excluir blocos}}. `Selecione o bloco a excluir [Nome/Sair]`: escolha uma referência de bloco, ou `N` para a lista de blocos com um filtro (escolha vários), ou `X` / {{key:Enter}} para terminar. Cada referência vai embora — no modelo, em cada folha e dentro de outros blocos — e depois a definição, e a linha de comando informa o que foi excluído e o que não pôde ser. Blocos sem nome e desenhos vinculados não são oferecidos. O prompt volta para o próximo bloco; o comando inteiro é um passo de desfazer.

### PASTEBLOCK

{{cmd:PASTEBLOCK}} cola o que você copiou ({{cmd:COPYCLIP}}, {{cmd:COPYBASE}}) como um único bloco: escolha o ponto de inserção e uma referência a um novo bloco vai para lá, selecionada. O bloco recebe um nome próprio (`A$C` e um número); {{cmd:RENAME}} lhe dá o seu. Um passo de desfazer remove a referência e o bloco.

### BLOCKREPLACE

{{cmd:BLOCKREPLACE}} pergunta o bloco a substituir e o bloco que ficará no lugar dele (`?` lista os blocos), depois altera toda referência no modelo, em cada folha e dentro de outros blocos. Cada referência mantém seu lugar, escala, rotação, camada e os valores dos atributos que ambos os blocos têm; atributos que só o novo bloco tem começam com seus padrões, e ele informa quais valores foram descartados. Quando nada mais usa o bloco antigo, ele oferece removê-lo. Recusa vínculos de desenhos e uma substituição que colocaria um bloco dentro dele mesmo. Um passo de desfazer.

### MINSERT

{{cmd:MINSERT}} coloca um bloco em linhas e colunas: nome do bloco, ponto de inserção, escala, rotação, número de linhas e colunas, e as distâncias entre elas. O conjunto inteiro gira com a rotação. Cada um é uma referência própria (10.000 no máximo), então qualquer um pode ser movido ou apagado depois.

### BLOCKSPALETTE

Aliases: `BLOCKSPAL`; ou {{ui:Blocos}} › {{ui:Mais}} › {{ui:Painel de blocos}}. Mostra o painel {{ui:Blocos}} com o cursor no seu filtro. Cada bloco tem uma pequena imagem; os colocados mais recentemente vêm primeiro. Os dois botões ao lado do filtro alternam entre uma lista e uma grade de imagens. Clique em uma imagem (ou em {{ui:Inserir}}) para colocar o bloco com {{cmd:INSERT}}, ou arraste-o para o desenho para colocá-lo onde soltar.

{{ui:Bibliotecas}}, sob a lista: {{ui:Adicionar um desenho}} recebe um arquivo DWG ou DXF seu e lista os blocos dele com imagens, e o desenho inteiro como um bloco. Colocar um deles copia a definição dele (e os blocos aninhados, e as camadas deles) para este desenho, como faz a opção `Arquivo` de {{cmd:INSERT}}; um bloco que já está aqui com a mesma definição é usado sem perguntas, e um de mesmo nome que difere pede {{ui:Manter os existentes}} ou {{ui:Renomear}}. Em um navegador, o arquivo permanece até a página ser fechada. No CadCraft Studio, {{ui:Adicionar uma pasta}} lista os desenhos de uma pasta, cada um aberto quando você clica nele, e arquivos e pastas ficam lembrados. O pequeno x remove uma biblioteca da lista; o arquivo não é tocado. A {{ui:Biblioteca}} compartilhada é outra coisa: veja [Inserir de um arquivo ou da biblioteca](topic:insert-from-file-and-library).

### BCONVERT

Ou {{ui:Blocos}} › {{ui:Mais}} › {{ui:Converter repetições em blocos}}. Encontra geometria que se repete e transforma cada cópia em uma referência a um único bloco.

- `Selecione os objetos que se repetem, ou [Bloco]`: os objetos de uma cópia. `B` nomeia um bloco existente, para encontrar cópias soltas dos seus objetos.
- `Uma cópia pode ser: espelhada = Não, escalada = Não; camada, cor, tipo de linha e espessura = Corresponder … [Espelhada/Escalada/Propriedades]`: `M`, `S` e `P` alternam o que conta como cópia; {{key:Enter}} pesquisa. As configurações ficam lembradas.
- `Nome do novo bloco <Bloco1>`, depois `Especifique o ponto base do bloco` ({{key:Enter}} pega o canto inferior esquerdo da seleção).
- Informa quantos outros conjuntos de objetos são a mesma geometria, destaca tudo o que substituiria, e pergunta `Sim/Não`.

Uma cópia são os mesmos objetos movidos e girados em qualquer ângulo (e espelhados ou escalados por um fator quando isso estiver ligado): cada objeto precisa ter seu correspondente, dentro de uma milionésima parte do tamanho da seleção. Cada referência recebe a própria rotação e escala (uma espelhada, uma escala Y negativa), e a camada que os objetos compartilhavam. Objetos em camadas bloqueadas são deixados de lado e contados. Pesquisa o espaço aberto (o modelo ou a folha aberta). Uma pesquisa muito grande para em um limite de trabalho e informa isso. Um passo de desfazer.

### BSEARCH

Ou {{ui:Blocos}} › {{ui:Mais}} › {{ui:Encontrar blocos}}. `Encontrar blocos por [Nome/Atributo/Geometria] <Nome>`:

- `N`: parte de um nome de bloco, ou um padrão com `*` e `?`. Lista cada bloco com suas referências aqui e em todo o desenho.
- `A`: um valor de atributo, ou `ETIQUETA=valor`. Lista os blocos cujas referências o contêm, com os valores encontrados. Atributos constantes contam.
- `G`: selecione objetos, ou uma referência de bloco, e os blocos cuja forma é pelo menos 85% parecida são listados, o melhor primeiro. Tamanho, rotação e espelhamento não contam. A medida compara as distâncias entre pontos espalhados pelos contornos, então encontra parecidos; use {{cmd:BCONVERT}} para encontrar cópias exatas.

As referências encontradas no espaço aberto são selecionadas, prontas para o próximo comando.

### BREPLACE

Ou {{ui:Blocos}} › {{ui:Mais}} › {{ui:Substituir blocos}}. `Substituir [Selecionados/Todos]`: `S` substitui as referências de bloco que você seleciona pelo bloco que você nomeia; `A` pede um bloco e seu substituto e altera cada referência, como faz {{cmd:BLOCKREPLACE}} (o mesmo código). Uma referência mantém seu lugar, escala, rotação, camada e os valores dos atributos que ambos os blocos têm; valores para os quais o novo bloco não tem lugar são descartados e informados. `?` lista os blocos. Um passo de desfazer.

### DATAEXTRACTION

Aliases: `EATTEXT`, `DX`; ou {{ui:Blocos}} › {{ui:Mais}} › {{ui:Extração de dados}}. Lista blocos, seus atributos e propriedades dos objetos como uma tabela ou um arquivo CSV.

- Trabalha na seleção, ou pergunta `Selecione objetos (Enter: tudo neste espaço)`.
- `Listar: [Blocos/Objetos/Todos]` quando a seleção tem os dois. Blocos sem nome, tabelas e listas de materiais nunca são listados.
- Imprime as colunas a escolher (nome, tipo, camada, X, Y, rotação, escala, comprimento, área, cor, tipo de linha, espaço, e uma para cada etiqueta de atributo), depois `Colunas, por nome ou número, separadas por vírgulas`. {{key:Enter}} pega as marcadas com asterisco: o nome e cada atributo para blocos; tipo, camada e comprimento para objetos.
- `Colocar linhas idênticas juntas com uma contagem? [Sim/Não] <Sim>`, depois `Colocar a lista em um: [Tabela/Csv] <Tabela>`. Uma tabela é uma tabela comum ({{cmd:TABLEDIT}} a edita) e não é viva: execute o comando de novo quando o desenho mudar.
- Recusa uma coluna que não está na lista. Uma tabela comporta 1.999 linhas de dados; um arquivo CSV comporta todas.

### COUNTTABLE

Conta as referências de bloco da seleção (ou do espaço aberto) e coloca as contagens em uma tabela (`Bloco`, `Contagem`) ou um arquivo CSV. Para uma contagem que acompanha o desenho sozinha, veja {{cmd:BOMTABLE}}.

## Folhas e plotagem

### LAYOUT

Aliases: `LO`, `NEWLAYOUT`; ou o botão {{ui:+}} abaixo do desenho. Uma nova folha com uma borda, uma legenda e uma viewport, em ISO A3 (ou Tabloid para desenhos em polegadas ou pés). Sem perguntas.

### MVIEW

Aliases: `MV`. Apenas em uma folha ({{cmd:VPORTS}} em uma folha faz o mesmo).

- `Especifique o canto da viewport [Poligonal/Objeto]`, `Especifique o canto oposto`. A viewport mostra o modelo inteiro em uma escala padrão.
- `P` (Poligonal): clique nos cantos do contorno (`Desfazer (U)`, `Fechar (C)`), {{key:Enter}} quando terminar. Recusa menos de três cantos.
- `O` (Objeto): `Selecione um objeto fechado para o contorno da viewport`: uma polilinha fechada, um círculo ou uma elipse na folha. A viewport assume a forma dele (curvas como pequenos pedaços retos); o objeto permanece como estava. Recusa um objeto que não é fechado.

### VPCLIP

Recorta uma viewport que já está na folha. `Selecione a viewport a recortar` (ou selecione-a antes), depois `Selecione o objeto para recortar [Poligonal/Excluir]`:

- Clique em uma polilinha fechada, um círculo ou uma elipse, ou {{key:Enter}} (ou `P`) para clicar nos cantos de um polígono.
- `D` (Excluir, oferecido quando a viewport está recortada) a torna um retângulo de novo: a caixa em volta do contorno que ela tinha.
- O que a viewport mostra não se move no papel, e sua escala permanece. O modelo é desenhado e plotado apenas dentro do contorno, e a borda o acompanha. Um passo de desfazer.
- Uma viewport recortada tem um grip em cada canto do seu contorno, além do centro e dos quatro cantos da sua caixa (arrastar um canto da caixa estica o contorno junto). Propriedades mostra Contorno: Retângulo, ou Recortado com o número de cantos.
- Arquivos DWG e DXF 2000 mantêm o contorno para o CadCraft. Outros programas abrem a viewport como o retângulo em volta dela; DXF R12 mantém apenas o retângulo.
- Na guia do modelo, informa que as viewports ficam nas folhas.

### VPORTS

Aliases: `VIEWPORTS`. {{cmd:SPLIT}} é o mesmo a partir de uma folha também, e {{ui:Vista}} › {{ui:Mais}} › {{ui:Dividir lado a lado}}, {{ui:Dividir empilhado}}, {{ui:Quatro painéis}}, {{ui:Um painel}} executam isso. No modelo: `Digite o número de painéis [Único (SI)/2/3/4] <3>`; `2` pergunta `[Horizontal/Vertical] <Vertical>` (Vertical = lado a lado), `3` pergunta `[Esquerda/Direita] <Direita>` (onde fica o painel grande). Cada painel mantém sua própria vista e espaço; um clique torna um painel ativo. Em uma folha é {{cmd:MVIEW}}. Veja [Dividir a tela](topic:split-screen).

### OPENING

Sem aliases. `Escolha uma porta ou janela em uma parede`: a parede e essa abertura são selecionadas (clicar em uma abertura faz o mesmo), e Propriedades mostra a abertura em sua própria página: tipo, largura, posição, batente, folha, dobradiça, abertura, ângulo, montantes, bandeira, peitoril. Clique na parede sólida para voltar à parede. Veja [Desenhar paredes, portas e janelas inteligentes em 2D](topic:walls-2d).

### OPENINGMODE

Sem aliases. `Acompanhar` (o padrão) ou `Permanecer`: o que as portas e janelas de uma parede fazem quando você a estica. Acompanhar mantém a distância delas ao início da parede; Permanecer mantém o lugar delas no desenho, a menos que tenham sido escolhidas com a parede. A escolha fica lembrada neste navegador.

### VPVIEW

Sem aliases. Apenas em uma folha.

- `Selecione a viewport` (pulado se uma já estiver selecionada), depois no modelo: `Especifique o primeiro canto da janela a mostrar`, `Especifique o canto oposto`.

### MAKEVIEWPORT

Aliases: `MKVP`; ou clique com o botão direito em um retângulo no modelo e escolha {{ui:Criar viewport}}. Cria uma viewport em uma folha a partir de uma janela do modelo.

- A janela: o retângulo (ou um único objeto) já selecionado, senão `Clique em um canto da janela a mostrar (ou Objeto)` e `Clique no canto oposto`.
- `Em qual folha? Digite o nome ou o número, ou New`: uma nova folha tem uma borda e uma legenda e apenas esta viewport.
- `Escala`: `1:50`, um nome padrão ou um número; {{key:Enter}} escolhe a maior escala padrão em que a janela cabe na folha.
- Em uma folha existente: `Clique onde fica o centro da viewport na folha, ou pressione Enter para centralizá-la`.
- A viewport tem o tamanho da janela vezes a escala, e olha para o centro da janela. Se for maior que a área de desenho da folha, ela é criada e o histórico informa isso. Um passo de desfazer. Veja [Configurar uma folha](topic:sheets-and-viewports).

### UCS

Sem aliases. Um sistema de coordenadas próprio; não é uma edição. `Especifique a origem do SCP [Nomeado/Objeto/Anterior/Mundo/Z/3 pontos] <Mundo>`: um ponto é uma nova origem, depois `Especifique um ponto no eixo X (Enter mantém o ângulo)`. `Z`: `Especifique o ângulo de rotação em torno do eixo Z <90>`. `3`: origem, um ponto no eixo X positivo, um ponto do lado Y positivo. `OB`: `Selecione o objeto para alinhar o SCP`. `NA`: `[Restaurar/Salvar/Excluir/?]` e um nome. A vista gira para que o novo eixo X fique nivelado. Veja [Girar a vista e usar suas próprias coordenadas](topic:ucs-and-turned-view).

### PLAN

Sem aliases. `Digite uma opção [SCP atual/Ucs/Mundo] <SCP atual>`: gira a vista do painel ativo para que o eixo X desse SCP (ou do mundo) fique nivelado. Nada no desenho se move.

### TURNLEFT, TURNRIGHT, TURNWORLD

Sem aliases; ou {{ui:Vista}} › {{ui:Mais}} › {{ui:Girar a vista 90° para a esquerda}}, {{ui:Girar a vista 90° para a direita}}, {{ui:Voltar ao global}}. O mesmo que `UCS Z -90`, `UCS Z 90` e `UCS W`, com a vista acompanhando.

### VPLAYER

Sem aliases. Em uma folha, ou dentro de uma viewport. `Digite uma opção [?/Congelar/Descongelar/Redefinir/Vpvisdflt]`: `F`, `T`, `R` pedem nomes de camadas (vírgulas, curingas `*` e `?`), depois viewports `[Todas/Selecionar/Atual] <Atual>`; Redefinir devolve cada camada ao padrão "congelada em novas viewports"; `V` define esse padrão (`[Congelada/Descongelada]`), que {{cmd:MVIEW}} usa. `?` lista as camadas congeladas na viewport atual. O painel de Camadas, na coluna de viewport, faz o mesmo para uma viewport. Veja [Congelar uma camada em uma viewport](topic:sheets-and-viewports#freeze-a-layer-in-one-viewport).

### MSPACE

Aliases: `MS`; ou clique duas vezes dentro de uma viewport. Apenas em uma folha. Trabalha no modelo através de uma viewport: a selecionada, a única da folha, ou `Clique dentro da viewport para trabalhar nela`. Deslocar e ampliar lá dentro alteram a vista da viewport (uma com exibição bloqueada a mantém, e a folha se move no lugar); a nova vista é um passo de desfazer. Veja [Trabalhar no modelo através de uma viewport](topic:sheets-and-viewports#work-on-the-model-through-a-viewport).

### PSPACE

Aliases: `PS`; ou clique duas vezes fora da viewport, ou clique em uma guia abaixo do desenho. Volta à folha.

### PLOT

Aliases: `PRINT`, `PUBLISH`, `EXPORTPDF`; ou {{key:Mod+P}}. Abre a caixa {{ui:Plotar em PDF}}. Veja [Plotar em PDF](topic:plot-pdf).

### PLOTSTYLES

Aliases: `STYLESMANAGER`, `PSTABLES`; ou {{ui:Editar tabelas…}} na caixa {{ui:Plotar em PDF}}. Abre {{ui:Tabelas de estilos de plotagem}}: como cada cor é impressa (cor, cinza, tinta, espessura de linha), guardadas com o desenho. {{ui:Nova tabela nomeada}} cria uma tabela de estilos com nomes em vez disso (uma camada ou um objeto escolhe um estilo); {{ui:Importar…}} lê um arquivo `.json`, `.ctb` ou `.stb`; {{ui:Exportar arquivo de plotter}} grava um `.ctb` ou `.stb`; {{ui:Somente cores usadas neste desenho}} oculta as cores que nada no desenho plota. Veja [Tabelas de estilos de plotagem](topic:plot-pdf#plot-style-tables) e [Estilos nomeados](topic:plot-pdf#named-plot-styles).

### PAGESETUP

Aliases: `PSETUP`; também {{ui:Folhas}} › {{ui:Mais}} › {{ui:Configuração de página}} e {{ui:Gerenciar…}} na caixa {{ui:Plotar em PDF}}. Abre o gerenciador de configurações de página: conjuntos nomeados de escolhas de plotagem (papel, orientação, o que plotar, escala, deslocamento, tabela de estilos de plotagem, espessura de linha) guardados no desenho.

- {{ui:Novo…}} cria uma, {{ui:Modificar…}} altera (ou clique duas vezes na linha), {{ui:Excluir}} remove, {{ui:Definir como atual}} faz dela a que a folha aberta (ou o modelo, na guia Modelo) planota. Cada folha mantém sua própria configuração atual.
- {{ui:Copiar de um desenho…}} lê um arquivo DXF ou DWG e acrescenta as configurações de página que ele tem (um nome já existente aqui recebe "(2)"; um tamanho de papel próprio vem com ela).
- {{ui:Tamanhos de papel que você adicionou}} lista tamanhos de papel seus: um nome, largura e altura em milímetros e as margens que a impressora não consegue imprimir. Eles aparecem em todas as listas de papel. Um papel usado por uma configuração não pode ser removido.
- DWG e DXF 2000 mantêm a configuração de cada folha como as próprias configurações de plotagem da folha, e as nomeadas como objetos de configuração de página, para que outros programas as leiam. DXF R12 não tem onde guardá-las: o CadCraft mantém uma cópia própria ali.
- Um passo de desfazer cada. Veja [Plotar em PDF](topic:plot-pdf#page-setups).

### CHSPACE

{{cmd:CHSPACE}} move objetos entre uma folha e o modelo por uma viewport, escalados e girados para ficarem iguais vistos do outro lado. Em uma folha, selecione objetos e eles vão para o modelo (escolha a viewport quando a folha tem mais de uma). Enquanto você trabalha no modelo através de uma viewport ({{cmd:MSPACE}}), os objetos selecionados vão para a folha. Informa quantas vezes maiores ou menores eles ficaram. As viewports permanecem na sua folha. Um passo de desfazer.

### ISODRAFT

{{cmd:ISODRAFT}} liga ou desliga o desenho isométrico `ON` ou `OFF`, ou vai direto para o plano `Esquerdo`, `Superior` ou `Direito`. Enquanto está ligado: Orto ({{key:F8}}) mantém as linhas nos dois eixos do plano (esquerdo: 90° e 150°; superior: 30° e 150°; direito: 30° e 90°), o rastreamento polar ({{key:F10}}) segue os mesmos eixos, o snap na grade ({{key:F9}}) usa a grade isométrica, e a grade ({{key:F7}}) é desenhada com linhas a 30°, 90° e 150°. {{cmd:ELLIPSE}} ganha `Círculo isométrico`: dê um centro e um raio (ou `Diâmetro`) e ela desenha a elipse que um círculo mostra no plano atual. O desenho continua plano: são auxílios para desenhar uma vista pictórica, não um modelo 3D. A configuração vale para esta sessão e não é salva no arquivo.

### ISOPLANE

{{cmd:ISOPLANE}} escolhe o plano em que o desenho isométrico trabalha: `Esquerdo`, `Superior` ou `Direito`. Enter vai para o próximo plano. Enquanto o desenho isométrico está ligado, {{key:F5}} faz o mesmo no meio de um comando; enquanto está desligado, {{key:F5}} fica com o navegador.

## Consulta

### CAL

Imprime o valor de um cálculo, como seria lido em qualquer lugar onde um comprimento é digitado.

- `Expressão`: digite-a, por exemplo `12'6"+3/4"` ou `(24'-0")/3`, e pressione {{key:Enter}}. O CadCraft imprime `= 12'-6 3/4"   (150.75 unidades do desenho)`. Veja [Aritmética em um valor digitado](topic:coordinate-entry#arithmetic-in-a-typed-value).

### DIST

Aliases: `DI`; ou {{ui:Vista}} › {{ui:Mais}} › {{ui:Medir distância}}.

- `Especifique o primeiro ponto`, `Especifique o segundo ponto`. Imprime distância, ângulo, Delta X e Delta Y.

### AREA

Aliases: `AA`; ou {{ui:Vista}} › {{ui:Mais}} › {{ui:Área}}. Imprime a área e o perímetro.

- `Especifique o primeiro canto [Objeto/Adicionar área/Subtrair área] <Objeto>`
  - Clique ou digite cantos; em `Especifique o próximo ponto (Enter fecha) [Desfazer (U)]` pressione {{key:Enter}} para fechar o contorno. `U` desfaz o último canto.
  - {{key:Enter}} ou `O`, depois `Selecione o objeto`: um círculo (imprime a circunferência), uma elipse, uma polilinha (uma aberta é fechada por uma linha reta para a área, e o comprimento dela é impresso), ou uma hachura (os furos são descontados).
  - `A` (Adicionar área) e `S` (Subtrair área) mantêm um total acumulado: o prompt começa com `(modo ADICIONAR)` ou `(modo SUBTRAIR)`, cada área é somada ou descontada, e `Área total = …` é impresso depois de cada uma. Nesses modos, `O` escolhe objetos até {{key:Enter}}, e {{key:Enter}} no primeiro prompt termina o comando.

### MEASUREGEOM

Aliases: `MEA`. `Digite uma opção [Distância/Raio/Ângulo/Área] <Distância>`; depois de cada medição pergunta de novo, com `eXit` como padrão.

`Rápida` mede ao redor do ponteiro enquanto você o move: a distância até o objeto mais próximo à direita, acima, à esquerda e abaixo (ao longo dos eixos do SCP atual), desenhada à medida que você avança, e o ângulo onde dois desses vizinhos são retos e se encontram. Um clique escreve as quatro distâncias, a largura e a altura livres e os ângulos no histórico; Enter volta às opções. Ela lê o que está na tela.

- `D`: dois pontos, como {{cmd:DIST}}.
- `R`: `Selecione arco ou círculo`; imprime o raio e o diâmetro.
- `A`: um arco (seu ângulo central), uma linha e depois uma segunda linha (o ângulo entre elas, em direção às extremidades distantes), ou {{key:Enter}} e três pontos (vértice, depois as duas extremidades).
- `AR`: como {{cmd:AREA}}, uma área.

### ID

Sem aliases. `Especifique o ponto`; imprime seu X e Y.

### LIST

Aliases: `LI`, `LS`. `Selecione objetos`; imprime o tipo, a camada e as principais medidas de cada objeto.

### MASSPROP

{{cmd:MASSPROP}} dá as propriedades de seção das regiões e objetos fechados que você seleciona, tomados em conjunto: área, perímetro, caixa delimitadora, centroide, momentos de inércia em torno dos eixos X e Y que passam pela origem, o produto de inércia, raios de giração, os mesmos momentos em torno do centroide, e os momentos principais com as direções de seus eixos. Furos em uma região contam como furos. As figuras estão em unidades do desenho e são exatas para contornos feitos de linhas e arcos; elipses e splines são medidas como pequenos segmentos retos, e isso é informado. Depois do relatório pergunta se deve gravá-lo em um arquivo de texto. Objetos que não são fechados ficam de fora, e informa quantos.

## Vista, arquivo e outros

### ZOOM

Aliases: `Z`.

- `Especifique o canto da janela, digite um fator de escala (nX) [Extensão/Tudo/Janela/Anterior/Escala/Centro]`. Clique em dois cantos para uma janela. `E`, `A` ou Enter: o desenho inteiro.
- `P` (Anterior, ou {{ui:Anterior}} na barra de ferramentas) volta à vista anterior, até 10 vistas por aba; uma sequência de passos da roda ou um deslocamento conta como uma vista.
- Um número como `2`, `2x` ou `0.5x` (ou `S` e depois o número) amplia ou reduz por esse fator em volta do meio da tela.
- `C` pergunta `Especifique o ponto central` e `Digite a altura ou a ampliação (nX)`.

### PDFATTACH, PDFIMPORT e os comandos PDF

Aliases: `PDFATT` para {{cmd:PDFATTACH}}, `PDFIM` para {{cmd:PDFIMPORT}}. {{cmd:PDFATTACH}} coloca uma página de PDF sob o desenho (arquivo, página, ponto de inserção, escala, rotação); {{cmd:PDFIMPORT}} transforma as linhas, curvas, preenchimentos e textos de uma página em objetos do desenho em camadas com o nome do PDF, em tamanho real, em uma escala digitada, ou escalados a partir de dois pontos e uma distância real. {{cmd:PDFCLIP}} recorta uma sobreposição, {{cmd:PDFADJUST}} define esmaecimento, contraste, monocromático ou a desliga, {{cmd:PDFLAYERS}} alterna as camadas do próprio PDF, e {{cmd:PDF}} informa ao CadCraft de novo os arquivos que as sobreposições de um desenho usam. Veja [Sobreposições de PDF](topic:pdf-underlay).

### AUTOCOMPLETE

Alias: `AUTOC`. Autocompletar de desenho: sem nenhum comando em execução, um fantasma cinza mostra o que os padrões do seu desenho dizem que vem em seguida. {{cmd:AUTOCOMPLETE}} o liga com `On` ou `Off` (também Configurações › CadCraft) ou `Show` mostra o que sugeriria agora. **Tab** desenha o fantasma como um passo de desfazer, **Esc** o dispensa até o desenho mudar. Ele encontra três coisas nos objetos mais recentes: a próxima cópia de algo desenhado duas vezes ou mais em um passo igual (montantes, colunas, o espelho e o piso de uma escada), os próximos degraus de uma escada em polilinha, e o lado que falta de um cômodo ou de uma cadeia de paredes. No meio de {{cmd:LINE}} ou {{cmd:PLINE}}, o fantasma é o **próximo ponto**: o próximo degrau de uma escada (espelho, piso, espelho…), o quarto canto de um retângulo, o ponto que o fecha, ou mais um passo igual. Aproxime a mira dele e pressione **Tab**, como se tivesse clicado ali; continue ou pressione Enter. Calculado neste computador por regras, sem modelo.

### AUTOSHEET

Alias: `ASH`. Folhas que se organizam sozinhas. {{cmd:AUTOSHEET}} pega as partes do desenho (suas vistas nomeadas, ou as partes separadas do modelo, ou o modelo inteiro), escolhe um tamanho de papel (ou o que você der), dá a cada parte uma escala padrão (uma escala para todas, ou a maior que cada uma aceita) e posiciona as vistas em linhas em novas folhas, com uma legenda e uma legenda de título (nome e escala) abaixo de cada uma. O que não cabe em uma folha ganha uma folha própria. Um passo de desfazer. Calculado neste computador por regras, sem modelo.

### PHOTOSKETCH

Alias: `PSK`. Foto de esboço para desenho. Escolha uma foto (JPEG, PNG ou TIFF) de um esboço à mão sobre uma folha de papel. {{cmd:PHOTOSKETCH}} encontra os quatro cantos da folha, endireita a perspectiva, pega o tamanho de papel que você nomeia (`Papel`, ou o padrão mais próximo) e a `Escala` do esboço (1 : n), depois traça as linhas da caneta em linhas, arcos e círculos, com uma camada para cada cor de caneta (preto, vermelho, azul, verde). Se não encontrar a borda do papel, usa a foto inteira como folha e informa isso. Textos ficam de fora. Um passo de desfazer. Feito neste computador com processamento clássico de imagem, sem modelo, sem enviar nada a lugar nenhum. Veja também os comandos de desenho escaneado.

### AUTODIM

Alias: `ADIM`. Cotagem automática por regras. {{cmd:AUTODIM}} cota os objetos selecionados (ou o desenho inteiro) a partir do nível e das arestas de prumo deles: uma cadeia de cotas ao longo dos lados que você escolher (`Lados`), uma cota total por fora dela, a largura de cada abertura (um vão entre linhas de parede alinhadas), um diâmetro para cada tamanho de furo, e, com `Grade`, o espaçamento entre as linhas de grade. Uma cota que já existe não é feita de novo. Um passo de desfazer. Calculado neste computador por regras, sem modelo.

### GRIDMOVE

Alias: `GM`. Mover uma linha de grade leva o conjunto junto. {{cmd:GRIDMOVE}} move uma linha de grade (uma linha em uma camada cujo nome diz grade ou eixo) e o que está pendurado nela: paredes com uma extremidade sobre a linha são esticadas para segui-la, paredes ao longo dela se movem inteiras, colunas (referências de bloco e círculos sobre a linha), sua bolha e etiqueta se movem, e cotas cujos pontos estão sobre ela medem o novo espaçamento. Dê dois pontos (só a parte transversal à linha conta) ou `Distância`. Um passo de desfazer leva tudo de volta. Feito por regras neste computador.

**Criar uma linha de grade.** Não há um objeto de linha de grade separado: uma linha de grade é uma linha comum em uma camada de grade. Crie uma camada cujo nome diga grade ou eixo (por exemplo `A-GRID`) e torne-a atual, desenhe uma {{cmd:LINE}}, e coloque a etiqueta dela (A, B, 1, 2 …) como {{cmd:TEXT}} em uma das extremidades, dentro de um círculo se quiser uma bolha. {{cmd:WALLGRID}} (Paredes › Travar em linha de grade) então trava uma parede a ela, e {{cmd:GRIDMOVE}} a move com tudo o que está nela. {{cmd:GRID}} é outra coisa: a grade pontilhada de desenho atrás do desenho.

### DETAILS

Alias: `DET`. Detalhes que encontram você. {{cmd:DETAILS}} guarda os detalhes próprios da sua empresa: `Adicionar` coloca um bloco deste desenho na lista, `Listar` e `Remover` a administram, e `Buscar` as classifica para o que está selecionado (ou para o que você desenhou por último) pelas palavras nas camadas, nomes de blocos, padrões de hachura e notas, comparadas com o nome e as notas de cada detalhe, então um detalhe de verga de janela encontra o seu detalhe de pingadeira de peitoril. Escolha um número e um ponto para colocá-lo. Com `Dica` ligada (também Configurações › CadCraft), selecionar algo que um detalhe corresponde coloca uma linha na barra de status. A lista fica guardada neste navegador, neste computador, e essa lista é a que é pesquisada. `Compartilhar` a põe também na sua pasta de Documentos (`.cadcraft/firm-details.json`, com o desenho de cada bloco): `Puxar` adiciona o que a sua equipe tem e você não tem, `Enviar` adiciona o que você tem e eles não têm, `Ambos` faz as duas coisas, e nada é removido de nenhum dos lados. Abra antes a pasta de Documentos ({{cmd:DOCUMENTS}}); quando essa pasta é uma pasta do Plano de Nuvem da Equipe, a equipe inteira compartilha uma lista. Um item de detalhe no painel da Biblioteca tem um botão **Adicionar aos detalhes da minha empresa** que o põe na mesma lista. Calculado neste computador por palavras, sem modelo.

### SKETCHFIX

Alias: `SKF`. Esboços de caneta viram geometria precisa. Pressione e arraste um traço à mão livre de cada vez (caneta, mouse ou dedo), depois Enter. Cada traço é lido como uma linha, círculo, arco, retângulo ou polilinha: linhas quase horizontais e quase verticais são deixadas exatamente horizontais e verticais, um traço fechado e redondo vira um círculo, um traço fechado com quatro cantos em ângulo reto vira um retângulo, e as extremidades dos traços são puxadas umas para as outras e para as extremidades que já estão no desenho. Um passo de desfazer. Calculado neste computador por regras, sem modelo.

### SCANATTACH e os comandos de desenho escaneado

Aliases: `SCA` {{cmd:SCANATTACH}}, `SCS` {{cmd:SCANSCALE}}, `SCL` {{cmd:SCANALIGN}}, `SCD` {{cmd:SCANDESKEW}}, `SCC` {{cmd:SCANCLEAN}}, `SCR` {{cmd:SCANCROP}}, `SCE` {{cmd:SCANERASE}}, `SCT` {{cmd:SCANTRACE}}, `SCI` {{cmd:SCANINFO}}; {{cmd:RASTERSNAP}} não tem nenhum. Trabalham em uma imagem, um passo de desfazer cada. {{cmd:SCANATTACH}} insere um PNG, JPEG, TIFF (uma página ou todas) ou uma página PDF que é uma imagem. {{cmd:SCANSCALE}} escala a folha a partir de dois pontos escolhidos e da distância real. {{cmd:SCANALIGN}} a move e gira sobre dois pontos (`Escalar a folha para caber` Sim/Não). {{cmd:SCANDESKEW}} mostra o ângulo das linhas longas da folha e a gira quando você `Aceita` ou dá um `Valor`. {{cmd:SCANCLEAN}} a deixa em preto e branco (`Limiar` Auto/Adaptativo/Nível, `Manchas`) e `Executa`. {{cmd:SCANCROP}} mantém uma janela. {{cmd:SCANERASE}} apaga um `Retângulo`, `Polígono` ou `Laço`. {{cmd:SCANTRACE}} traça linhas e arcos em uma nova camada (`Tolerância`, `Janela`, `Arcos`, `Sobras`, `Executa`) e informa o que encontrou e o que deixou como raster. {{cmd:SCANINFO}} lista o arquivo original e os passos. {{cmd:RASTERSNAP}} liga ou desliga o snap nas linhas das folhas escaneadas. Veja o tópico Desenhos escaneados e o traçado.

### REGEN e REGENALL

Aliases: `RE` para {{cmd:REGEN}}, `REA` para {{cmd:REGENALL}}. Reconstrói na tela o que está desenhado a partir do desenho: {{cmd:REGEN}} a aba que você está vendo (em uma folha, o modelo que as viewports dela mostram também), {{cmd:REGENALL}} cada aba, cada painel de tela dividida e cada desenho aberto. Use quando a imagem parecer desatualizada depois de uma alteração feita por script ou muito grande, ou quando um assistente alterou o desenho; o desenho em si não é tocado, então não há nada para desfazer.

### NAMEDVIEW

Aliases: `NV`, `VIEWS`. `Digite uma opção [?/Restaurar/Salvar/Janela/Excluir] <Restaurar>`, depois o nome da vista. `S` salva a vista na tela, `W` uma janela que você escolhe, `R` mostra uma vista salva, `D` exclui uma, `?` lista as vistas desta aba. Salvar sob um nome existente o substitui; cada alteração é um passo de desfazer. As vistas pertencem à aba em que foram salvas. DWG e DXF as mantêm (a tabela VIEW); as vistas de uma folha voltam na primeira folha, já que o arquivo não diz qual é.

### UNDO e REDO

Aliases: `U` para {{cmd:UNDO}}; {{cmd:REDO}} não tem nenhum. Também {{key:Mod+Z}} e {{key:Mod+Y}}.

### LAYER

Aliases: `LA`. Leva ao painel {{ui:Camadas}}.

### LINETYPE, LWEIGHT, LTSCALE

{{cmd:LINETYPE}} (`LT`): `Digite o tipo de linha para novos objetos` — `ByLayer` (`PorCamada`), `ByBlock` (`PorBloco`) ou um nome (`?` lista: Continuous, os do próprio desenho, e DASHED, HIDDEN, CENTER, PHANTOM, DOT, DASHDOT, BORDER, DIVIDE, com seus tamanhos `2` (metade) e `X2` (dobro)). {{cmd:LWEIGHT}} (`LW`): a espessura de linha para novos objetos em mm, ou `ByLayer`, `ByBlock`, `Default`. {{cmd:LTSCALE}} (`LTS`): a escala de tipo de linha do desenho (com desfazer). {{cmd:LWDISPLAY}} (`LWT`): `Mostrar espessuras de linha [ON/OFF]` — igual ao botão {{ui:LWT}} da barra de status. Veja [Espessuras e tipos de linha](topic:units-papers-scales#line-weights-and-linetypes).

### RENAME, LAYMRG, LAYDEL

{{cmd:RENAME}} (`-RENAME`, `REN`): `Digite o tipo de objeto a renomear [Camada (LA)/Bloco]`, `Digite o nome antigo`, depois o novo nome; objetos ou referências acompanham. {{cmd:LAYMRG}}: `Selecione o objeto na camada a mesclar ou [Nome]` até {{key:Enter}}, depois `Selecione o objeto na camada de destino ou [Nome]` e `Y`. {{cmd:LAYDEL}}: `Selecione o objeto na camada a excluir ou [Nome]`, depois `Y`: a camada e cada objeto nela vão (não a camada 0, DEFPOINTS ou a camada atual). Um passo de desfazer cada. Veja [Organizar um desenho com camadas](topic:layers#rename-merge-and-delete-layers).

### LAYISO, LAYUNISO, LAYOFF, LAYFRZ, LAYMCUR, LAYON, LAYTHW

Camadas por escolha de objetos; também no menu {{ui:Ferramentas}} do painel {{ui:Camadas}}. {{cmd:LAYISO}}: `Selecione os objetos na(s) camada(s) a isolar`, depois {{key:Enter}}: todas as outras camadas se desligam. {{cmd:LAYUNISO}} as liga de novo. {{cmd:LAYOFF}} e {{cmd:LAYFRZ}}: `Selecione um objeto na camada a desligar` (ou congelar), repetidamente; `U` desfaz o último, {{key:Enter}} termina. {{cmd:LAYMCUR}}: `Selecione o objeto cuja camada se tornará atual`. {{cmd:LAYON}} liga todas as camadas, {{cmd:LAYTHW}} descongela todas. Cada comando é um passo de desfazer. Veja [Organizar um desenho com camadas](topic:layers#work-on-layers-by-picking-objects).

### LAYERSTATE, LAS, -LAYERSTATE

{{cmd:LAYERSTATE}} (`LAS`) abre a caixa {{ui:Estados de camada}}: a lista de estados salvos, um nome e uma nota, {{ui:Salvar camadas atuais}}, {{ui:Renomear}}, {{ui:Excluir}}, e {{ui:Restaurar}} com uma caixa de seleção para cada propriedade (ligada ou desligada, congelada, bloqueada, plotagem, cor, tipo de linha, espessura de linha, congelada em novas viewports, estilo de plotagem, transparência, descrição da camada, camada atual) e {{ui:Desligar camadas que não estão no estado}}. A caixa diz quantas camadas uma restauração alteraria. Um estado guarda as configurações de cada camada sob um nome; uma restauração é um passo de desfazer, e a camada atual nunca é desligada ou congelada por ela. `-LAYERSTATE` pergunta na linha de comando, para scripts: `Opção de estado de camada [? / Salvar / Restaurar / REnomear / Excluir / DEscrever]`. Salvar pergunta o nome (`?` lista), `Substituir?` quando o nome já existe, depois uma nota (Enter para nenhuma). Restaurar pergunta o nome, `Propriedades a restaurar [Todas / Escolher]` (Escolher aceita uma lista como `on, frozen, color`), e `Desligar camadas que não estão no estado? [Sim / Não]`. A mesma lista está no painel {{ui:Camadas}} e no {{ui:Gerenciador de camadas}} como o menu suspenso {{ui:Estados de camada}} (escolha um estado para restaurá-lo; Salvar camadas atuais como e Gerenciar estados ficam no fim dele). Os estados são salvos com o desenho em DXF e DWG como registro próprio do CadCraft. Veja [Estados de camada](topic:layers#layer-states).

### NEW, OPEN, SAVE, SAVEAS, DXFOUT

{{cmd:NEW}} inicia um desenho vazio e {{cmd:OPEN}} abre um DWG ou DXF, cada um em sua própria aba sobre a área de desenho (um novo desenho intocado é usado no lugar de uma nova aba). Fechar uma aba com alterações não salvas pergunta antes. Veja [Dividir a tela](topic:split-screen).

{{cmd:SAVE}} (alias `QSAVE`, também {{key:Mod+S}}) baixa uma cópia no formato do desenho: DWG se foi aberto de um DWG, DXF se de um DXF. Um desenho novo usa o formato escolhido por último em Salvar como neste navegador, senão DWG.

{{cmd:SAVEAS}} (também {{key:Mod+Shift+S}}) abre a caixa {{ui:Salvar uma cópia como}}: escolha {{ui:DWG}} (e sua {{ui:Versão}}), {{ui:DXF R12}} ou {{ui:DXF 2000}} na versão que você escolher (2000, 2004, 2007, 2010, 2013 ou 2018) como texto ou binário, depois {{ui:Salvar}}. A escolha fica para este desenho e para os novos desenhos neste navegador. Um desenho salvo aqui abre na vista em que você o deixou (Configurações, {{ui:Quando um desenho salvo abrir}}); um DXF mantém os objetos que o CadCraft não desenha: veja [Arquivos: o que abre, o que salva](topic:files#saving).

{{cmd:DXFOUT}} sempre baixa uma cópia DXF R12, sem alterar o formato que {{cmd:SAVE}} usa.

Veja [Arquivos: o que abre, o que salva](topic:files#saving).

### TOUR

Aliases: `TUTORIAL`. Inicia de novo o tour de seis passos do primeiro desenho. Veja [Primeiros passos](topic:getting-started#prefer-to-be-guided).

### TOOLBARDOCK

Aliases: `TBDOCK`. `Posição da barra de ferramentas [Topo/Base/Esquerda/Direita]`. Veja [Configurações](topic:settings#toolbar-position).

### COMMANDLINE

Aliases: `CMDLINE`. `Linha de comando [Encaixada na base/Flutuante/Uma linha/Linhas de histórico exibidas/Histórico de comandos (F2)]`: encaixa ou solta a linha de comando, a deixa em uma linha, pergunta quantas linhas de histórico mostrar (0 a 12), ou abre o histórico. Veja [Configurações](topic:settings#command-line).

### TOPAREA

`Área do topo [Padrão/Compacta]`: as barras acima do desenho como estavam, ou compactas. Veja [Configurações](topic:settings#top-area).

### POLARANG

`Digite o passo do ângulo polar em graus <90>`: o passo em que o rastreamento {{ui:Polar}} se alinha (mais que 0, até 180). Fica guardado neste navegador.

### UNITS

Aliases: `UN`. Como os comprimentos são escritos e digitados.

- `Digite o formato de comprimento [Científico/Decimal/Engenharia/Arquitetônico/Fracionário] <atual>`
- Arquitetônico e Fracionário: `Digite o denominador da menor fração a mostrar (1, 2, 4, 8, 16, 32, 64, 128 ou 256)`. Os outros: `Digite o número de casas decimais (0 a 8)`.

Novas cotas o seguem. Um passo de desfazer. O mesmo que {{ui:Formato de comprimento}} e {{ui:Precisão}} em {{ui:Configurações atuais}}; veja [Pés e polegadas](topic:units-papers-scales#feet-and-inches-and-fractions).

### GDSIN

Aliases: `GDS`. Vê um layout de CI (um arquivo de fluxo GDSII): protótipo de laboratório, apenas para ver e medir.

- Um seletor de arquivos aceita um arquivo `.gds`; com várias células de topo, `Digite a célula de topo a desenhar`.
- Cada camada e tipo de dado vira uma camada do desenho (`GDS 1`, `GDS 2/5`), referências e matrizes são colocadas planas, na unidade do usuário do arquivo (geralmente micrômetros). Um passo de desfazer. Nada é simulado ou verificado, e o arquivo não é regravado.

### DIAGRAM

Aliases: `TEXTDIAGRAM`, `T2D`. Um diagrama a partir de texto.

- Uma caixa recebe o texto (ou uma linha com `;` entre as instruções na linha de comando): um fluxograma Mermaid, um diagrama de componentes PlantUML, D2 ou uma lista de-para.
- `Especifique o canto superior esquerdo do diagrama`, depois `Especifique a altura do texto`.

Blocos e conectores são objetos comuns na camada `Diagram`, selecionados quando termina. Um passo de desfazer. Veja [Desenhar um diagrama a partir de texto](topic:text-to-diagram).

### OLELIST

Aliases: `OLES`. Os objetos OLE que um DWG carrega e que o CadCraft não consegue colocar por conta própria.

- Lista cada um: número, tipo, tamanho, se guardou uma imagem.
- `Digite uma opção [Colocar/eXit] <eXit>`: Colocar pede o número, o canto inferior esquerdo e a largura, e desenha um quadro com a imagem. Um passo de desfazer; o objeto mantido não é alterado. Veja [Imagens](topic:pictures#objects-from-other-programs-ole).

### SHXFONTS

Aliases: `SHX`. Suas próprias fontes SHX.

- `Digite uma opção de fonte SHX [Pasta/Arquivos/Listar/Remover/Inverter/Limpar] <Listar>`

{{ui:Pasta}} lê cada `.shx` de uma pasta (CadCraft Studio; de novo a cada início), {{ui:Arquivos}} pega arquivos escolhidos (o navegador), {{ui:Inverter}} dispõe as letras de uma fonte da última para a primeira. Estilos de texto que nomeiam uma fonte carregada são desenhados nela. Veja [Desenhar texto com suas próprias fontes SHX](topic:shx-fonts).

### LIMITS

Quão grande o desenho deve ser.

- `Especifique o canto inferior esquerdo ou [ON/OFF] <atual>`: um ponto, `ON` ou `OFF`.
- `Especifique o canto superior direito <atual>`.

A grade preenche os limites, {{cmd:ZOOM}} Tudo os mostra, e com os limites ON um ponto fora deles é recusado (`**Fora dos limites`). Um passo de desfazer; salvo em DWG e DXF. Veja [Definir os limites do desenho](topic:drawing-limits).

### AUNITS

Aliases: `ANGUNITS`. Como os ângulos são mostrados e digitados.

- `Digite o formato de ângulo [Graus decimais/Graus-minutos-segundos/Rumos de agrimensor] <atual>`
- `Digite o número de casas decimais (0 a 8)`, ou para os outros dois `Digite a precisão` (0 graus, 2 minutos, 4 segundos, 5 a 8 decimais de segundo).

Um passo de desfazer; salvo em DWG e DXF. O mesmo que {{ui:Formato de ângulo}} em {{ui:Configurações atuais}}. Veja [Digitar e mostrar rumos e ângulos](topic:bearings-and-angles).

### APPLOAD

Aliases: `AP`; ou {{ui:Vista}} › {{ui:Mais}} › {{ui:Carregar aplicativo…}}. A caixa {{ui:Carregar aplicativos}}: carrega rotinas `.lsp` e arquivos de diálogo `.dcl`, descarrega-os, carrega-os de novo pelo histórico, e a Suíte de Inicialização. Os comandos `(defun c:NOME …)` de uma rotina então funcionam como quaisquer outros. Veja [Carregar aplicativos](topic:load-applications) e [Executar rotinas LISP](topic:run-lisp).

### ALIASEDIT, REINIT

{{cmd:ALIASEDIT}} (ou {{ui:Vista}} › {{ui:Mais}} › {{ui:Editar aliases…}}) abre seu arquivo de aliases (linhas `ALIAS, *COMMAND`); {{ui:Salvar}} o aplica. {{cmd:REINIT}} o aplica de novo. Veja [Editar aliases de comandos](topic:command-aliases).

### OPTIONKEYS

Aliases: `OPTKEYS`; ou {{ui:Configurações}} › {{ui:CadCraft}} › {{ui:Letras das opções}} › {{ui:Editar…}}. Abre seu arquivo de letras de opções (linhas `COMANDO.OPÇÃO, LETRAS`, como `ARRAY.PO, P`); {{ui:Salvar}} o aplica, e {{cmd:REINIT}} o aplica de novo. Veja [Dar às opções de comando letras próprias](topic:option-letters).

### LISPEDIT

Aliases: `VLIDE`; ou {{ui:Vista}} › {{ui:Mais}} › {{ui:Editor LISP}}. Abre o editor LISP, uma janela que fica aberta ao lado do desenho.

- O texto: números de linha, o parêntese correspondente ao cursor marcado (em vermelho quando não tem um), {{key:Enter}} indenta a nova linha sob o parêntese aberto, {{key:Tab}} digita dois espaços, {{key:Esc}} sai do texto.
- {{ui:Carregar no desenho}} ({{key:Ctrl+Shift+Enter}}): lê cada forma, como {{cmd:APPLOAD}} faz com o arquivo, e cria seus comandos `c:`. O arquivo aparece na lista de {{cmd:APPLOAD}}.
- {{ui:Executar seleção}} ({{key:Ctrl+Enter}}): avalia as formas selecionadas, ou a forma em que está o cursor.
- {{ui:Parar}}: encerra uma rotina em execução.
- {{ui:Console}}: o que a rotina imprimiu, e cada erro com sua linha; clique em um erro para ir até ele. O texto é executado uma forma de primeiro nível por vez, então a linha é a da forma, ou, dentro dela, a linha que chama a função que o erro nomeia.
- {{ui:Novo}}, {{ui:Abrir}}, {{ui:Salvar}} ({{key:Ctrl+S}}): um arquivo `.lsp`. O texto também fica guardado neste navegador, então fechar a janela não perde nada.
- Ao lado do texto: as funções que a rotina define, as que ela chama e que este LISP ainda não tem, as que ela chama e que não são definidas nela nem embutidas, e as listas completas do que existe e do que não existe.

Um texto com um parêntese que nunca fecha, ou uma string que nunca termina, não é executado: a linha é nomeada. Não há depurador passo a passo, pontos de parada nem janela de observação. Veja [Executar rotinas LISP](topic:run-lisp).

### HELP

Aliases: `?`. Imprime todos os comandos, seus aliases e uma descrição de uma linha no histórico da linha de comando. Não abre esta ajuda: pressione {{key:F1}} ou clique em {{ui:Ajuda}} para isso.

## Prompt de seleção de objetos

Em qualquer prompt `Selecione objetos`: clique em objetos, desenhe janelas (da esquerda para a direita) e cruzamentos (da direita para a esquerda) com dois cliques, ou pressione e arraste um laço ({{key:Space}} enquanto arrasta: janela, cruzamento, cerca), {{key:Shift}}+clique para remover, e pressione {{key:Enter}} para terminar. Você também pode digitar `ALL` (tudo), `L` (o último objeto), `P` (Anterior: o que o último comando usou), `F` (Cerca: objetos que uma linha de pontos cruza; `U` desfaz um ponto), `W` (Janela), `C` (Cruzamento), `R` (modo Remover: os escolhidos saem da seleção; o prompt diz `Remover objetos`) e `A` (Adicionar de novo). `?` as lista. Elas não aparecem no prompt. {{key:Tab}} sobre objetos sobrepostos destaca o próximo; clique para escolhê-lo. Veja [Selecionar objetos](topic:select-objects).

### ACCESS

Alias: `AX`. Desenhar sem visão. {{cmd:ACCESS}} liga ou desliga o Acesso (`On`, `Off`), e alterna os sons de snap (`Sound`) e os comandos por voz (`Voice`); diz o estado primeiro. Com o Acesso ligado, cada comando e cada resultado é falado pelo leitor de tela, e a área de desenho tem um cursor de teclado. O tópico de ajuda "Desenhar sem visão" tem as teclas.

### DESCRIBE

Alias: `DESC`. Diz o que o desenho contém: quantos objetos, de que tipo, de que tamanho, quantas camadas, o que está selecionado. Só lê; não altera nada.

### WHEREAMI

Alias: `WHERE`. Diz onde está o cursor, nas unidades do desenho.

### NEARBY

Diz o que fica perto do cursor, o mais próximo primeiro, cada um com sua distância e o lado em que está.

### SAYSEL

Diz o que está selecionado, uma frase por objeto (comprimento da linha, extremidades e ângulo; raio e centro do círculo; texto como escrito).

### VOICE

Liga ou desliga os comandos falados. São reconhecidos neste computador; onde o navegador não consegue fazer isso, a voz fica desligada, a menos que você escolha o serviço online do navegador em Configurações.

### TOUCHCROSSHAIR

Alias: `TCX`. A mira deslocada para desenhar com o dedo, para que a ponta do dedo não cubra o ponto que você escolhe. Enquanto está ligada, um dedo na área de desenho não escolhe: move uma mira que fica acima do dedo e para um lado. Os snaps de objeto e o rastreamento seguem a mira. Soltar o dedo não escolhe nada e deixa a mira onde está. Para escolher, pressione o botão {{ui:Clique}} no canto do desenho, ou toque em qualquer lugar do desenho com um segundo dedo. Mantenha {{ui:Clique}} pressionado enquanto move o outro dedo para arrastar (uma janela de seleção, um laço, um grip). Um dedo mantido parado, ou o botão {{ui:Enter}}, é Enter. Dois dedos deslocam e ampliam como antes. Perto da borda inferior e da borda do lado distante, a mira se aproxima do dedo, para que toda parte do desenho possa ser alcançada. Uma caneta e um mouse sempre escolhem diretamente.

{{cmd:TOUCHCROSSHAIR}} diz o estado e pergunta `ON`, `OFF`, `Auto` (ligado apenas onde um dedo é o único ponteiro, então fica desligado em um computador com mouse), `Distance` (a que distância a mira fica do dedo, de 24 a 240 pixels) ou `Side` (`Left`: para cima e para a esquerda, para a mão direita; `Right` para a mão esquerda; os botões vão para o outro canto). As mesmas escolhas estão em Configurações › CadCraft, e em um dispositivo com tela sensível ao toque a barra de status tem uma chave {{ui:Mira deslocada}}. As escolhas ficam guardadas neste navegador.

### WHOHAS

Diz quem tem um desenho aberto. No CadCraft Studio, em um computador, abrir um DWG ou DXF grava um pequeno arquivo de bloqueio ao lado dele (`Plano.dwg.cclock`: quem, desde quando, qual versão), atualiza-o a cada minuto enquanto o desenho está aberto, e o remove quando o desenho é fechado. Abrir um desenho que outra pessoa tem aberto diz quem e desde quando, e oferece {{ui:Abrir somente leitura}} (Salvar então pede um novo nome), {{ui:Abrir mesmo assim}} (a outra pessoa é avisada na próxima atualização dela) ou {{ui:Cancelar}}. Salvar sobre um arquivo que outra pessoa tem aberto pergunta antes. Um bloqueio que não foi atualizado por cinco minutos é considerado obsoleto: a outra cópia foi fechada sem salvar, ou o computador está em suspensão.

Para um DWG, o Studio também grava os dois arquivos de bloqueio que outros programas DWG usam (`Plano.dwl` e `Plano.dwl2`: quem, qual computador, quando) e os remove quando o desenho é fechado. Quando um par de outro programa está ao lado de um desenho, abri-lo diz quem o tem e oferece as mesmas três opções, e salvar sobre ele pergunta antes. Esses arquivos nunca são alterados ou removidos. Configurações, Arquivos, "Arquivos de bloqueio que outros programas leem" desliga isso.

{{cmd:WHOHAS}} pergunta `Atual` (o desenho aberto), `Arquivo` (escolha um), `Pasta` (escolha uma pasta: cada desenho nela que está aberto em algum lugar é listado), `Caminho` (digite um caminho completo) ou `Nome` (o nome que os outros veem; o nome da sua conta quando você está conectado). O Studio só pode acessar pastas que você escolheu: para um desenho aberto de uma pasta que nunca foi escolhida, ele diz uma vez que não consegue anotar o desenho como aberto; `Pasta` escolhe a pasta, e os bloqueios passam a funcionar ali daí em diante. O bloqueio é uma nota para as pessoas, não uma barreira: outro programa ainda consegue gravar o arquivo. Em um navegador não há pastas para olhar, e o comando diz isso.

### OVERKILL

Apaga objetos duplicados e arruma linhas e arcos sobrepostos, para desenhos que chegam cheios de traços duplicados. `Selecione objetos para limpar`, {{key:Enter}}, depois {{key:Enter}} de novo para limpar com as configurações mostradas, ou altere uma primeiro:

- `Tolerância`: quão próximas duas coordenadas precisam estar para contar como a mesma (0,000001 no início; 0 significa exatamente igual).
- `Ignorar`: propriedades que podem diferir entre dois objetos que de outra forma são iguais. Digite um nome para ligá-la: `Cor`, `LAyer` (Camada), `LType` (Tipo de linha), `ltScale` (Escala de tipo), `LWeight` (Espessura), `THickness` (Espessura do objeto), `TRansparency` (Transparência), ou `None` / `All`. {{key:Enter}} quando terminar.
- `Sobreposição`: ligado ou desligado. Ligado, linhas sobre uma mesma reta que se sobrepõem viram uma linha (uma linha dentro de outra é simplesmente apagada), e arcos sobre um mesmo círculo que se sobrepõem viram um arco; arcos que fecham uma volta completa viram um círculo, e um arco sobre um círculo é apagado.
- `Extremidades`: ligado ou desligado. Ligado, linhas sobre uma mesma reta e arcos sobre um mesmo círculo que apenas se tocam ponta a ponta viram um único pedaço.

Cada tipo de objeto é verificado quanto a duplicatas: dois objetos são duplicados quando a geometria é a mesma dentro da tolerância e a camada, cor, tipo de linha, escala de tipo, espessura de linha, espessura do objeto, transparência e altura coincidem (menos as que você ignora). Linhas e polilinhas abertas também coincidem quando desenhadas no sentido contrário. O primeiro objeto na ordem de desenho fica e mantém as próprias propriedades. O comando informa quantos objetos verificou e apagou: duplicatas, pedaços sobrepostos mesclados, pedaços unidos ponta a ponta. Um {{cmd:UNDO}} desfaz tudo. As configurações valem até você fechar a janela do desenho.

Ele deixa de lado: objetos em camadas bloqueadas e objetos ocultos. Não mescla linhas com altura (Z) (duplicatas exatas delas ainda são apagadas), e não mexe em segmentos dentro de uma polilinha (eles não são afinados), em uma linha sobre um segmento de polilinha, e em uma polilinha fechada desenhada no sentido contrário.

### XDLIST

Aliases: `XDL`. `Selecione objetos`, depois, para cada objeto que carrega dados estendidos: seu tipo e handle, quantos bytes ainda pode receber, e, por nome de aplicativo, cada item (um número, seu código, seu tipo e o valor). Os nomes de aplicativo próprios do CadCraft (que começam com CADCRAFT) também são listados, marcados como somente leitura. Objetos sem nenhum são pulados. A seleção permanece, então {{cmd:XDATA}} pode usá-la.

### XDATA

`Selecione objetos`, `Nome do aplicativo`, depois `Adicionar`, `Substituir`, `Editar`, `Remover` ou `Listar`.

- `Adicionar` e `Substituir` pedem itens até `Concluir`: `Texto` (texto, até 255 caracteres), `Real`, `Inteiro` (-32768 a 32767), `Longo` (inteiro de 32 bits), `Ponto`, `Camada` (um nome de camada que exista), `Handle` (o handle de um objeto deste desenho, em hexadecimal), `Início` e `Fim` (chaves de controle, que precisam ser balanceadas). Adicionar põe os itens depois dos que já estão lá; Substituir os troca pelos dados do aplicativo.
- `Editar` lista os itens do primeiro objeto e pergunta qual número alterar, depois o novo valor do mesmo tipo.
- `Remover` pede um número de item, ou 0 para todos os dados do aplicativo.

Um novo nome de aplicativo é registrado primeiro (veja {{cmd:REGAPP}}); o histórico informa isso. Um objeto guarda até 16.384 bytes de dados estendidos (XDLIST mostra o que resta); uma alteração que passe disso é recusada e nada muda. Os nomes de aplicativo próprios do CadCraft e o nome do outro programa não podem ser gravados. Um {{cmd:UNDO}} desfaz os dados e o registro. Dados estendidos são mantidos em arquivos DWG e DXF. Um handle é mantido enquanto o desenho está aberto; os handles são renumerados quando um arquivo é salvo, então uma rotina que precise encontrar um objeto de novo deve guardar um nome ou uma chave. O LISP lê e grava os mesmos dados: veja [Executar rotinas LISP](topic:run-lisp).

### REGAPP

`Nome do aplicativo a registrar`. Registra um nome para que dados estendidos possam ser anexados sob ele; salvo com o desenho (em um DWG ou DXF é a tabela de aplicativos). Enter sozinho lista os nomes registrados. O `regapp` do LISP faz o mesmo.

### DRAWORDER

Altera quais objetos são desenhados na frente. `Selecione objetos para reordenar`, {{key:Enter}}, depois `Acima dos objetos`, `Abaixo dos objetos`, `Frente` ou `Trás` ({{key:Enter}} = `Trás`). `Acima dos objetos` e `Abaixo dos objetos` pedem os objetos de referência: a seleção vai logo na frente do mais da frente entre eles, ou logo atrás do mais de trás. Os objetos selecionados mantêm sua própria ordem entre si. Um passo de desfazer. A ordem é salva com o desenho em DWG e DXF, onde é a ordem em que os objetos são gravados.

Na tela, todo objeto é desenhado na ordem do desenho, como outros programas que abrem o arquivo o desenham: uma hachura sólida, uma polilinha larga ou uma máscara de texto cobre as linhas e textos atrás dela, e o que está na frente dela a cobre. Onde uma linha cruza um texto, ambos aparecem. Imagens e páginas de PDF anexadas ficam sob as linhas. Em um desenho muito grande cujos preenchimentos e traços se sobrepõem e se alternam mais de 256 vezes, as primeiras 256 mantêm sua ordem, e o restante desenha seus preenchimentos sob as linhas, para que o redesenho continue rápido.

Um desenho aberto de outro programa mantém a ordem de desenho que esse programa salvou (a tabela de ordenação de entidades, em DWG e DXF 2000 e posteriores), para o espaço modelo, cada folha e cada bloco; o relatório de abertura informa isso. Um desenho salvo pelo CadCraft leva sua ordem como a ordem de seus objetos. Um apagamento que é desfeito devolve o objeto para onde ele estava na ordem, e não para a frente de tudo. <!-- ORS.4 -->

### TEXTTOFRONT

Traz textos, cotas e linhas de chamada para a frente de tudo o mais no espaço aberto: `Texto`, `Cotas`, `Linhas de chamada` ou `Todos` ({{key:Enter}} = `Todos`). Um passo de desfazer. Informa quando não há nenhum, ou quando já estão na frente.

### HATCHTOBACK

Envia toda hachura do espaço aberto para trás de tudo, para que os preenchimentos parem de cobrir linhas e textos no arquivo salvo. Sem perguntas. Um passo de desfazer.

### ISOLATEOBJECTS

Alias: `ISOLATE`. Mostra apenas os objetos selecionados: todo o resto no espaço aberto sai de vista até {{cmd:UNISOLATEOBJECTS}}. Diferente de {{cmd:LAYISO}}, trabalha nos objetos que você escolhe, qualquer que seja a camada deles, e não altera camada nenhuma. Objetos ocultos não são desenhados, escolhidos, usados para snap, ampliados nem plotados, e comandos que aceitam `ALL` os deixam de fora. O que você desenha enquanto objetos estão isolados aparece normalmente.

Isto vale apenas para a sessão: nada disso é salvo com o desenho, não é um passo de desfazer, e ao abrir o desenho de novo tudo aparece. Enquanto há objetos ocultos, a barra de status mostra um botão com a quantidade deles; clique nele para mostrá-los de novo.

### HIDEOBJECTS

Oculta os objetos selecionados até {{cmd:UNISOLATEOBJECTS}}. As mesmas regras de {{cmd:ISOLATEOBJECTS}}: só para a sessão, não salvo, não é um passo de desfazer.

### UNISOLATEOBJECTS

Aliases: `UNISOLATE`, `UNHIDE`. Mostra de novo cada objeto oculto por {{cmd:ISOLATEOBJECTS}} ou {{cmd:HIDEOBJECTS}}, e informa quantos voltaram.

### LAYLOCKFADE

Define como os objetos em camadas bloqueadas aparecem e se um clique os alcança. Diz o estado atual, depois aceita:

- um número de 0 a 90: a quantidade de esmaecimento em porcentagem (50 no início). 0 desliga o esmaecimento.
- `ON` ou `OFF`: esmaecimento ligado ou desligado, mantendo a quantidade.
- `Pick` (Escolher), depois `Yes` (Sim) ou `No` (Não): um clique pode selecionar objetos em camadas bloqueadas enquanto nenhum comando está em execução? `No` (o padrão): não podem ser escolhidos de jeito nenhum. `Yes`: um clique ou uma janela os seleciona para que {{ui:Propriedades}} possa mostrá-los; ainda não podem ser alterados, e o `Selecione objetos` de um comando nunca os pega.

Os snaps de objeto os encontram de qualquer forma. As plotagens nunca são esmaecidas. As duas configurações são suas, não do desenho, e também estão em {{ui:Configurações}} em {{ui:Camadas bloqueadas}}.

### BURST

Explode referências de bloco e mantém o que os atributos delas dizem. `Selecione as referências de bloco a estourar`, {{key:Enter}}: cada referência é substituída pelos objetos do bloco, e o valor de cada atributo visível vira texto simples na camada desse atributo (um atributo na camada 0 cai na camada da referência, como os outros objetos do bloco na camada 0). Atributos invisíveis são descartados. Um bloco dentro do bloco continua sendo uma referência de bloco. Um passo de desfazer; informa quantas referências foram estouradas e quantos valores de atributo viraram texto.

Recusa um desenho vinculado pelo nome (vincule-o antes, ou copie dele com {{cmd:NCOPY}}), e deixa os outros objetos selecionados em paz. Para referências de bloco, {{cmd:EXPLODE}} dá os mesmos objetos; {{cmd:BURST}} pega apenas referências de bloco e conta o texto dos atributos.

### TXT2MTXT

Alias: `T2M`. Une textos de linha única em um texto de parágrafo. `Selecione os textos de linha única a unir`, {{key:Enter}}, depois `Parágrafo` (as linhas se juntam e quebram na largura da linha mais larga) ou `Linhas` (cada texto continua sendo uma linha própria); {{key:Enter}} pega o usado por último. As linhas são ordenadas de cima para baixo, depois da esquerda para a direita, ao longo da direção do texto de cima. O parágrafo fica pendurado pelo canto superior esquerdo do texto de cima e assume a altura, rotação, estilo, camada e cor dele. Um passo de desfazer.

Texto que já é de parágrafo, texto em branco e outros objetos na seleção são deixados de lado, e o comando informa quantos.

### NCOPY

Copia objetos de dentro de uma referência de bloco ou de um desenho vinculado para o desenho, sem explodir nada. `Escolha um objeto dentro de uma referência de bloco ou de um desenho vinculado`: o objeto mais próximo do clique é copiado onde aparece, qualquer que seja a profundidade dos blocos em que está; escolha mais, depois {{key:Enter}}. Em seguida `Ponto base para mover as cópias`: {{key:Enter}} as deixa no lugar, ou dê um ponto base e um segundo ponto. O comando inteiro é um passo de desfazer.

Uma cópia assume a camada em que aparece: um objeto na camada 0 dentro de um bloco vai para a camada da referência em que estava, e uma cor PorBloco vira a cor dessa referência. De um desenho vinculado, a camada `Plano|Paredes` vira `Plano$0$Paredes` (o nome que a vinculação dá), feita com a cor, o tipo de linha e a espessura da camada vinculada. Um valor de atributo é copiado como texto. Referências de bloco em camadas bloqueadas não podem ser escolhidas.

### FLATTEN

Define a altura (Z) e a espessura dos objetos selecionados como 0. `Selecione os objetos a achatar`, {{key:Enter}}. Também achata os objetos dentro das definições de bloco que a seleção usa (e os blocos dentro deles), então toda referência a esses blocos muda; desenhos vinculados são deixados como estão. Um passo de desfazer; informa quantos objetos mudaram, e diz quando nenhum tinha altura ou espessura.

O que o CadCraft guarda da terceira dimensão em um desenho 2D é: uma altura em círculos, arcos, elipses, pontos, textos, referências de bloco, hachuras, linhas de chamada e polilinhas (a elevação deles), uma altura em cada extremidade de uma linha, e uma espessura em linhas, círculos, arcos, polilinhas, pontos e textos, como o arquivo os tinha. {{cmd:FLATTEN}} limpa exatamente essas coisas. Não toca no modelo 3D da guia 3D, nas faces 3D nem nos sólidos, e um objeto desenhado em um plano inclinado já foi trazido para o plano do desenho quando o arquivo foi aberto.

### BREAKLINE

Desenha uma linha com um símbolo de quebra, para uma vista que é cortada. Informa o tamanho e a extensão atuais, depois `Primeiro ponto da linha de quebra` (ou `Tamanho` / `Extensão` para alterá-los antes), `Segundo ponto`, e `Onde fica o símbolo de quebra`: clique ao longo da linha, ou {{key:Enter}} para o meio. O resultado é uma polilinha na camada atual: a linha, passando de cada ponto pela extensão, com um traço em forma de Z tão alto quanto o tamanho e metade dele de largura.

`Tamanho` e `Extensão` ficam lembrados como suas configurações (o tamanho começa como o dobro da altura do texto da cota vezes a escala da cota; a extensão como metade do tamanho). {{key:Enter}} repete o comando.

### AUDIT

Verifica o desenho aberto em busca de danos e o repara. {{cmd:AUDIT}} examina cada objeto no modelo, nas folhas e dentro de blocos, e a tabela de camadas, e lista o que encontra por tipo:

- números que não são finitos ou são absurdamente grandes;
- objetos sem tamanho: uma linha sem comprimento, um círculo sem raio, uma polilinha com um só vértice, um texto sem letras ou altura, uma referência de bloco com escala zero;
- objetos em uma camada que o desenho não tem; referências a um bloco que não existe; nomes de estilo de texto e de cota e nomes de tipo de linha que não estão no desenho;
- blocos que contêm a si mesmos, direta ou indiretamente por outros blocos;
- objetos que compartilham um id, uma chave ou um handle de arquivo;
- cotas sem os pontos a partir dos quais são medidas, e hachuras cujo contorno não é fechado.

Depois pergunta `Corrigi-los? [Sim/Não]`. `Não` não altera nada. `Sim` repara tudo em um passo de desfazer: o que não pode ser desenhado é removido (números ruins, sem tamanho, bloco ausente, cota quebrada, hachura sem contorno utilizável, a referência que fecha um círculo de blocos); uma camada ausente é criada; nomes de estilo e de tipo de linha desconhecidos voltam aos padrões; uma chave compartilhada é substituída. Informa quantos objetos foram removidos e quantos foram reparados. Os mesmos achados aparecem no painel Problemas, cada um com seu próprio {{ui:Reparar}}.

Não recusa nada, mas só verifica o que o próprio CadCraft desenha: dados guardados para outros programas (sólidos 3D, objetos OLE) não são abertos.

### RECOVER

Abre um DXF ou DWG danificado. {{cmd:RECOVER}} pede o arquivo, lê o que pode ser lido em vez de recusar o arquivo, lista o que pulou ou presumiu, depois verifica e repara o desenho como {{cmd:AUDIT}} faz com `Sim`.

- DXF: linhas que não fazem parte de um par código e valor são puladas até os pares voltarem a se alinhar; uma seção sem fim é fechada; um arquivo cortado é lido até o corte; um DXF binário cortado é lido até o seu último valor completo. Quando uma seção, um bloco ou um objeto ainda não pode ser lido, ele é deixado de fora e nomeado, e a leitura continua depois dele.
- DWG: objetos que falham nas verificações ou não podem ser decodificados são deixados de fora, e uma lista de objetos perdida é reconstruída percorrendo os dados dos objetos.

O arquivo em disco não é alterado. O desenho recuperado abre sem salvar: salve-o com um novo nome. Um arquivo do qual nada pode ser lido é recusado, com o motivo.

### LEGACYTEXT

Converte textos digitados com fontes vietnamitas antigas de 8 bits para Unicode. Nomes curtos `TEXTTOUNICODE` e `VNTEXT`.

Desenhos vietnamitas mais antigos guardam o texto como caracteres ocidentais que só a fonte transforma em vietnamita: TCVN3 nas fontes ABC (`.VnTime`, `.VnArial`, e as fontes em maiúsculas cujos nomes terminam em `H`), e VNI nas fontes VNI (`VNI-Times`). O CadCraft mostra esses textos como se leem assim que o desenho abre, pela fonte do estilo de texto, do objeto ou de um trecho dentro de um texto de parágrafo; o arquivo ainda guarda os caracteres antigos.

{{cmd:LEGACYTEXT}} informa quantos textos encontrou em cada codificação e pergunta `Converter … para Unicode?`. `Sim` reescreve cada um (modelo, folhas, blocos, valores e definições de atributos) e dá aos estilos de texto uma fonte Unicode (Times New Roman, Arial ou Courier New, conforme o tipo da fonte antiga), em um passo de desfazer. A formatação dentro de um texto de parágrafo é mantida.

Quando nenhum texto usa uma fonte conhecida (um estilo que perdeu o nome da fonte), pergunta `Ler os textos selecionados como [Tcvn3/Vni/Nenhum]`: escolha a codificação e selecione os textos. Texto que já é Unicode é deixado em paz. Textos de substituição de cota e textos de multichamada não são convertidos.

### CONIC

Aliases: `CON`. Desenha um arco cônico exato (um pedaço de elipse, parábola ou hipérbole) como um único objeto. `Ponto inicial`, `Ponto final`, depois o `Vértice`: o ponto onde as tangentes nas duas extremidades se encontram. Por último, `Ponto por onde a curva passa, ou [Rho]`: clique em um ponto e a curva passa por ele, ou digite `R` e um número de 0,001 a 0,999, ou pressione {{key:Enter}} para manter o último rho (0,5 na primeira vez). Rho é quanto o meio da curva fica do meio da linha entre início e fim, como uma parte da distância até o vértice: abaixo de 0,5 um pedaço de elipse (0,4142 com o vértice no canto de um quadrado é um quarto de círculo), 0,5 uma parábola, acima de 0,5 um pedaço de hipérbole.

A cônica é uma spline: grau 2, três pontos de controle e pesos 1, w, 1 com w = rho / (1 − rho). DXF 2000 e DWG a mantêm como uma SPLINE racional real, então outros programas a abrem como spline. {{ui:Propriedades}} mostra seu tipo e rho; seus grips movem o início, o vértice, o fim e rho (o grip sobre a curva). Como toda spline, deslocar, aparar, estender, concordar, quebrar e unir não funcionam nela: {{cmd:EXPLODE}} antes. Veja [Splines e polilinhas](topic:splines).

### TWEEN

Aliases: `TW`. Faz curvas intermediárias entre duas curvas. `Selecione a primeira curva`, `Selecione a segunda curva` (uma linha, arco, círculo, polilinha ou spline), depois `Número de curvas intermediárias [Combinar/Reajustar]` (1 a 500). Combinar escolhe como um ponto de uma curva se relaciona com um ponto da outra: por `Parâmetro` (o padrão: cada curva é feita para se ajustar à outra sem mudar sua forma, e as curvas intermediárias são misturadas exatamente; dois círculos dão círculos) ou por `Comprimento` (pontos na mesma fração do comprimento de cada curva são pareados; o resultado é ajustado dentro de uma tolerância). Reajustar ajusta cada nova curva de novo com menos pontos de controle dentro de uma tolerância que você dá. Se as duas curvas correm em sentidos opostos, a segunda é virada para não haver torção. As novas curvas são splines na camada da primeira curva; as duas curvas permanecem.

### TEXTPATH

Aliases: `ARCTEXT`, `TEXTONPATH`. Coloca texto ao longo de uma curva. `Selecione uma linha, arco, círculo, polilinha, spline ou elipse`, `Digite o texto`, a altura do texto (pulada quando o estilo de texto atual tem altura fixa), depois uma prévia e as opções: Lado (as letras ficam acima ou abaixo da curva), Deslocamento (a folga entre a curva e o texto), Justificação (Esquerda, Centro, Direita, ou Ajustar, que espalha as letras por toda a curva), EsPaçamento (espaço extra entre letras), Inverter (correr no outro sentido), e, em uma curva fechada, Ponto (onde na curva o texto é justificado; sem ele, o topo). Pressione {{key:Enter}} para colocá-lo. Em um círculo, o texto começa centralizado sobre o topo, lido de fora. Em uma curva aberta, lê-se da esquerda para a direita.

Cada letra é um texto de linha única comum na camada atual, no estilo de texto atual, e as letras formam um grupo, então um clique as escolhe todas enquanto a seleção por grupo estiver ligada. DWG e DXF as mantêm como texto simples, e elas são plotadas como aparecem. Não acompanham a curva se você a alterar: apague-as e execute o comando de novo. Para mudar a redação, faça o mesmo. Texto escrito da direita para a esquerda e em escrita árabe é recusado, porque as letras se unem. Em um canto vivo de polilinha, letras podem se tocar ou se sobrepor do lado interno.

### PLINECONVERTMODE

`Digite novo valor para PLINECONVERTMODE (0 Linhas, 1 Arcos)`. Como {{cmd:SPLINEDIT}} (converter para Polilinha) e {{cmd:PEDIT}} transformam uma spline em polilinha. 0 (o usual) dá segmentos de linha curtos, tantos por vão de nós quanto você digitar. 1 dá uma polilinha de arcos (segmentos de bulge): você digita uma tolerância, a maior distância permitida entre a curva e a polilinha, e os arcos se tocam em tangência, para que a curva continue suave. Arcos precisam de muito menos segmentos para a mesma tolerância, o que é o que programas de CNC, laser e fresadora querem. A configuração dura a sessão; no prompt de precisão você também pode digitar `A` (Arcos), e no prompt de tolerância `L` (Linhas).

### PLINECONVERTTOL

`Digite a tolerância para converter uma spline em arcos (0 = a partir do tamanho da spline)`. A maior distância entre uma spline e a polilinha de arcos que a substitui quando {{cmd:PLINECONVERTMODE}} é 1. 0 (o usual) significa 0,01 % do tamanho da spline.

### ETRANSMIT

Aliases: `ARCHIVE`, `ETR`. Empacota o desenho aberto e tudo o que ele usa em um único zip, para enviar um trabalho a um consultor ou a uma gráfica: os desenhos que ele vincula (e os que esses vinculam, até onde chegam), suas imagens, sobreposições de PDF, as fontes que os estilos de texto nomeiam, o arquivo da tabela de estilos de plotagem que as folhas nomeiam, e um texto de relatório que lista cada arquivo. Os caminhos dentro dos desenhos empacotados são tornados relativos, para que o zip abra em outro computador como está; um caminho que já serve é deixado como está. Seu desenho no disco não é alterado: o pacote é gerado a partir de uma cópia salva da forma como {{cmd:SAVE}} gravaria. Um vínculo carregado no CadCraft é salvo dentro do desenho empacotado.

No CadCraft Studio, os arquivos são lidos ao lado do desenho quando o programa tem permissão. Em um navegador, e para o que o Studio não tem permissão de ler, a caixa lista os arquivos em "Não encontrado: escolha-os", com {{ui:Escolher os arquivos}} e {{ui:Escolher uma pasta}}. Um arquivo com o mesmo nome é encontrado em qualquer lugar de uma pasta que você escolher. Fontes que não são encontradas aparecem apenas no relatório: elas são lidas do computador que abrir o desenho. Um DWG cujos caminhos precisaram mudar é gravado de novo pelo gravador de DWG do CadCraft; o relatório diz quais arquivos foram.

### GISIMPORT

Aliases: `GIS`, `SHPIN`. Traz dados de GIS. Escolha um shapefile (o `.shp` e seu `.dbf`, e o `.prj` e o `.shx` se você os tiver, ou um zip que os contenha) ou um arquivo GeoJSON. Uma caixa de diálogo pergunta: o sistema de coordenadas (usar os números do arquivo, ou converter para um sistema que você escolher: necessário para GeoJSON, que está em longitude e latitude), a escala (unidades do desenho para uma unidade das coordenadas; começa com as unidades do desenho), as camadas (uma camada para cada camada do arquivo, ou uma para cada valor de um campo, com um prefixo de nome), e os atributos (dados estendidos em cada objeto, atributos de bloco, ambos ou nenhum, e quais campos).

Pontos viram pontos, linhas viram polilinhas (uma para cada parte), e áreas viram polilinhas fechadas, anéis externos e furos, prontas para {{cmd:HATCH}}. Elevações não são mantidas: o desenho é 2D. Os dados estendidos são gravados sob o nome de aplicativo CCGIS como strings `campo=valor`. Os atributos de bloco usam um bloco chamado GIS_ e o nome da camada, com um atributo invisível para cada campo; pontos recebem o bloco como seu símbolo, linhas e áreas o recebem no primeiro ponto e no centro. A importação inteira é um passo de desfazer. O CivilCraft lê os mesmos arquivos com o mesmo leitor.

### PREVIEWFILE

Alias: `PVF`. Escolha arquivos DWG ou DXF e veja a imagem de prévia salva em cada um, depois abra o que quiser. Salvar coloca uma pequena imagem da vista na tela em arquivos DWG (todas as versões, exceto 2007) e em arquivos DXF 2000 e posteriores; desligue isso em Configurações, Arquivos, "Imagem de prévia nos arquivos salvos". O painel Histórico mostra a imagem de cada versão que ele guarda neste computador. Arquivos de outros programas mostram as deles também. Mostrar as imagens no gerenciador de arquivos (Explorador de Arquivos do Windows, Finder) ainda não está implementado.
