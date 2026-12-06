---
title: Referência de comandos
summary: Cada comando do aplicativo de desenho CadCraft, com seus aliases, as perguntas que faz, suas opções e padrões.
keywords: comandos, aliases, lista de comandos, área, perímetro, measuregeom, line, pline, círculo, arco, aparar, deslocar, dimlinear, bloco, inserir, folha, plotar, zoom, ajuda, copyclip, cutclip, pasteclip, pasteorig, copybase, duplicar, selectall
from: a3f8d63b
---

Digite o nome de um comando ou um alias e pressione {{key:Enter}} ou {{key:Space}}. Não importa se é maiúsculo ou minúsculo, e um `_`, `-`, `.` ou `'` iniciais são ignorados. Digite `HELP` (ou `?`) para imprimir uma lista curta de todos os comandos no histórico da linha de comando; pressione {{key:F1}} para esta ajuda.

Como ler os prompts: as opções ficam entre colchetes, e você escolhe uma digitando suas letras maiúsculas (`D` para Diâmetro). Um padrão fica entre colchetes angulares; pressione {{key:Enter}} para aceitá-lo. Quando um ponto ou objeto é pedido e não há padrão, pressionar {{key:Enter}} encerra o comando. {{key:Esc}} o cancela. Tudo o que um comando faz é um passo de desfazer.

## Desenhar

### LINE

Aliases: `L`. Segmentos retos, cada um um objeto próprio.

- `Specify first point` (Enter: começar a partir do último ponto dado)
- `Specify next point [Undo]`, repetido. Após dois segmentos: `[Undo/Close]`.
- `U` desfaz o último segmento, `C` fecha até o primeiro ponto e encerra. Enter encerra.

### PLINE

Aliases: `PL`. Uma polilinha de segmentos de linha e arco.

- `Specify start point`
- `Specify next point [Arc/Close/Undo/Fill]` (Fechar quando houver dois segmentos)
- `F` (Preencher): None, Solid, Hatch, Brick ou Timber, como a opção de preenchimento de WALL. Uma polilinha que você fecha recebe esse preenchimento como próprio: veja {{cmd:SHAPEFILL}}. O preenchimento continua definido para as próximas formas.
- `A` passa para arcos: `Specify endpoint of arc [Line/CLose/Undo]`. Cada arco continua tangente ao segmento anterior. `L` volta para linhas, `CL` fecha com um arco.
- Enter encerra; a polilinha permanece aberta.

### CIRCLE

Aliases: `C`.

- `Specify center point for circle [3P/2P/Ttr (tan tan radius)]`
- `Specify radius of circle [Diameter] <last radius>`; `D` pergunta `Specify diameter of circle`.
- `2P`: as duas extremidades de um diâmetro. `3P`: três pontos sobre o círculo.
- `T` (também o comando `TTR`, e {{ui:Desenhar}} › {{ui:Mais}} › {{ui:Círculo: Tan, Tan, Raio}}): `Specify point on object for first tangent of circle`, o segundo, depois o raio (Enter: o último). O círculo toca os dois objetos (linhas, arcos, círculos, segmentos de polilinha, também dentro de blocos); entre os que tocam, o que toca mais perto das suas escolhas. "Circle does not exist" quando nenhum serve.
- `TTT` (ou {{ui:Desenhar}} › {{ui:Mais}} › {{ui:Círculo: Tan, Tan, Tan}}): três objetos; o círculo que toca os três, o mais próximo das suas escolhas (três linhas dão o círculo interno ou um externo, conforme onde você escolhe).

### ARC

Aliases: `A`.

- `Specify start point of arc [Center]`, `Specify second point of arc`, `Specify end point of arc`: um arco por três pontos.
- `C`: `Specify center point of arc`, `Specify start point of arc`, `Specify end point of arc`. O arco vai no sentido anti-horário, do início ao fim.

### RECTANG

Aliases: `REC`, `RECTANGLE`. Uma polilinha fechada.

- `Specify first corner point [Fill/3Point]`, `Specify other corner point`. Digite `@width,height` para o segundo canto.
- `F` (Preencher): None, Solid, Hatch, Brick ou Timber. O retângulo sai com esse preenchimento como próprio ({{cmd:SHAPEFILL}}), em um passo de desfazer.
- `3P` (3 Pontos): o primeiro canto, um segundo ponto que dá o comprimento e o ângulo do primeiro lado, depois um ponto do outro lado que dá a largura. O retângulo pode estar em qualquer ângulo. Para paredes a mesma escolha está em {{cmd:WALLRECT}} (que executa {{cmd:WALLROT}}).

### POLYGON

Aliases: `POL`. Um polígono regular como polilinha fechada.

- `Enter number of sides <4>` (3 a 1024)
- `Specify center of polygon`
- `Enter an option [Inscribed in circle/Circumscribed about circle] <I>`
- `Specify radius of circle`: clique ou digite um ponto; sua distância define o tamanho e sua direção gira o polígono.

### ELLIPSE

Aliases: `EL`.

- `Specify axis endpoint of ellipse [Center]`, `Specify other endpoint of axis`, `Specify distance to other axis`
- `C`: `Specify center of ellipse`, `Specify endpoint of axis`, depois a distância ao outro eixo.
- `I` (`Isocircle`, somente enquanto {{cmd:ISODRAFT}} estiver ligado): centro, depois raio ou `Diameter`: a elipse que um círculo aparece no plano isométrico atual.

### HATCH

Aliases: `H`, `BH`, `BHATCH`; ou {{ui:Hachura}} na barra de ferramentas. Imprime primeiro o padrão, a escala e o ângulo atuais.

- `Pick internal point [Select objects/Pattern/SCale/Angle]`, repetido (`Undo` quando já houver uma área): cada clique acrescenta a área fechada ao redor dele, com as formas fechadas dentro dela como ilhas. Enter cria uma hachura com todas elas.
- `S`: `Select closed objects` (polilinhas fechadas, círculos, elipses fechadas).
- `P`: `Enter a pattern name, SOLID, or ? for the list <current>`. `SC`: `Specify pattern scale`. `A`: `Specify pattern angle`.
- `G` (Gradiente): o preenchimento é um gradiente em vez de um padrão. Veja {{cmd:GRADIENT}} para suas perguntas.
- `RS` (Tamanho real): tijolo ou madeira em tamanho real. Tijolo pergunta a amarração (Stretcher, English, Flemish, Stack), o comprimento do tijolo e a altura da fiada com uma junta, e a largura da junta; madeira pergunta os tamanhos de folga, tábua, folga, tábua (por exemplo `20, 50, 20, 100`). Os tamanhos estão nas unidades do desenho, não em uma escala. Os tamanhos iniciais (225 x 75 com junta de 10, e 20, 50, 20, 100) não são um padrão verificado: digite os seus. `Off` volta aos padrões.

Veja [Hachura e áreas de preenchimento](topic:hatch). {{cmd:HATCHLIB}} mostra todos os padrões.

### GRADIENT

Aliases: `GD`. Preenche uma área com um gradiente de uma ou duas cores. Primeiro pergunta o gradiente, depois segue como {{cmd:HATCH}} faz (`Pick internal point`, `S` para objetos fechados, {{key:Enter}} para concluir).

- `Enter a gradient option [Type/One color/TWo colors/Angle/Centered/eXit] <X>`, repetido; imprime o gradiente como está agora a cada vez.
- `T`: `LINEAR`, `CYLINDER`, `SPHERICAL`, `HEMISPHERICAL`, `CURVED`, ou um deles invertido (`INVCYLINDER`, `INVSPHERICAL`, `INVHEMISPHERICAL`, `INVCURVED`). As primeiras letras bastam.
- `O`: uma cor, depois o seu tom de 0 a 1 (0 a escurece até o preto, 0,5 é a própria cor, 1 a clareia até o branco). `TW`: a primeira e a segunda cor. Uma cor é um número de 1 a 255, três números como `255,128,0`, ou `#rrggbb`.
- `A`: o ângulo em que o gradiente corre. `C`: centralizado Sim ou Não (Não move o meio do gradiente para um lado).
- Recusa uma cor ou um tipo que não conhece, e um tom fora de 0 a 1.

{{cmd:HATCHEDIT}} `G` e Propriedades (Gradiente) alteram um gradiente depois, ou transformam qualquer hachura em um. Um gradiente é desenhado na tela e plotado. DWG e DXF 2004 e posteriores o mantêm como uma hachura de gradiente real; DXF 2000 e DWG 2000 o mantêm para o CadCraft, e outros programas veem um preenchimento sólido na primeira cor.

### HATCHLIB

Aliases: `HPAL`, `HATCHPALETTE`; ou {{ui:Biblioteca de hachuras}} no menu Mais de Desenhar. Abre a biblioteca de hachuras: uma pequena imagem de cada padrão. A lista é formada pelos padrões embutidos, tijolo (amarração inglesa, flamenga, stack) e madeira em tamanho real, padrões de arquivos `.pat`, seus próprios padrões (mantidos neste navegador) e os padrões que o desenho aberto traz. A lista pode ser filtrada.

- Escolha um padrão: {{ui:Usar em novas hachuras}} faz {{cmd:HATCH}} desenhá-lo; {{ui:Aplicar às selecionadas}} altera as hachuras selecionadas para ele.
- Tijolo e madeira mostram seus tamanhos como campos (comprimento, altura e junta; ou a folga e a lista de tábuas). São tamanhos iniciais, não um padrão verificado: altere-os.
- {{ui:Carregar arquivo .pat}} adiciona os padrões de um arquivo. {{ui:Exportar .pat}} salva o padrão escolhido como arquivo `.pat`.
- {{ui:Editar uma cópia}} abre o editor de padrões: uma linha por família de linhas paralelas (ângulo, origem x e y, deslocamento ao longo, espaçamento transversal, traços), com uma imagem ao vivo. Linhas inválidas são marcadas em vermelho; o espaçamento transversal não pode ser 0. {{ui:Salvar em meus padrões}} o guarda neste navegador. {{ui:Adicionar a este desenho}} faz HATCH usá-lo e o dá às hachuras selecionadas. O arquivo do desenho mantém um padrão por meio das hachuras que o usam, então um padrão que nenhuma hachura usa não está no arquivo.

### SHAPEFILL

Aliases: `SFILL`; ou {{ui:Preencher uma forma}} no menu Mais de Desenhar. Dá a formas fechadas (polilinhas fechadas, retângulos, círculos, elipses) um preenchimento próprio. Use a seleção, ou escolha formas; depois `Fill [None/Solid/Hatch/Brick/Timber]`.

- O preenchimento é uma hachura ligada à forma. Clique na forma e o preenchimento é selecionado com ela. Mova, gire, escale ou estique a forma e o preenchimento a acompanha; apague a forma e o preenchimento vai junto. Apagar o preenchimento leva a forma junto.
- `None` remove o preenchimento e mantém a forma. {{ui:Propriedades}} tem uma seção Preenchimento para as mesmas escolhas e, para tijolo e madeira, seus tamanhos.
- Um arquivo salvo mantém uma polilinha e uma hachura ligada; nada novo é necessário para abri-lo em outro lugar. Uma forma cortada por {{cmd:TRIM}} não pode mais conter um preenchimento: o preenchimento fica como uma hachura comum e a linha de comando informa que a ligação terminou.
- {{cmd:RECTANG}} e {{cmd:PLINE}} têm uma opção Preencher que faz isso enquanto você desenha.

### MODELBG

Aliases: `MBG`. Define a cor da área de desenho no espaço modelo: `Theme` (segue o tema da página, o padrão), `White`, `Grey`, `Black` ou `Custom` (digite `#rrggbb` ou uma palavra de cor). A mira, a seleção e as cores de janela e cruzamento e as marcas de snap mudam de cor onde não apareceriam sobre a cor escolhida. As folhas mantêm o tema. A escolha fica neste navegador, não no desenho; Configurações tem a mesma escolha.

### ORIGINMARK

Aliases: `OMK`. `ON` ou `OFF`: um pequeno círculo com uma cruz sobre a origem do desenho, o ponto 0,0 do sistema de coordenadas do mundo. Desligado por padrão. Fica guardado neste navegador; Configurações tem o mesmo interruptor. Os eixos no canto são separados e mostram a direção dos eixos, não a origem.

### FILL, FILLMODE

{{cmd:FILL}} pergunta `Enter mode [ON/OFF]` (Enter mantém o que está agora); {{cmd:FILLMODE}} é o mesmo, como número, 1 para ligado e 0 para desligado. Com os preenchimentos desligados, hachuras sólidas e de gradiente, sólidos e traços aparecem como seus contornos, e uma polilinha com largura aparece como suas arestas, de modo que o traçado sob um preenchimento pesado pode ser visto e uma prova de plotagem usa menos tinta. Isso altera como o desenho é mostrado, escolhido e plotado, não os objetos: hachuras de padrão, máscaras de texto e apagamentos continuam como estão. A seleção segue isso: com os preenchimentos desligados, um clique dentro de uma hachura sólida não escolhe nada, e um clique em seu contorno a escolhe. Um passo de desfazer; o desenho é redesenhado de imediato. A configuração é salva com o desenho (o FILLMODE do arquivo) em DWG, DXF 2000 e DXF R12. Fica em Vista, Mais. {{cmd:REGEN}} não é necessário.

### HATCHGENERATEBOUNDARY

Aliases: `HGB`. Refaz o limite a partir de uma hachura que o perdeu. `Select hatches` (ou selecione-as antes), depois `Link each hatch to its new boundary, so the hatch follows it? [Yes/No] <Yes>`.

- Cada laço da hachura se torna uma polilinha fechada na camada da hachura; as novas polilinhas ficam selecionadas. Uma borda curva volta como os pequenos segmentos retos que a hachura mantém.
- Com Sim, a hachura segue o novo limite, como uma hachura feita com {{cmd:HATCH}}. Um passo de desfazer.
- Informa quando nenhuma hachura foi selecionada.

### POINT

Aliases: `PO`; ou {{ui:Desenhar}} › {{ui:Mais}} › {{ui:Ponto}}. Objetos de ponto, um por clique, até Enter.

- `Specify a point`

### XLINE

Aliases: `XL`; ou {{ui:Desenhar}} › {{ui:Mais}} › {{ui:Linha de construção}}. Linhas de construção, sem fim nos dois sentidos. Veja [Linhas de construção e semirretas](topic:construction-lines).

- `Specify a point [Hor/Ver/Ang/Bisect/Offset]`, depois `Specify through point` para cada linha, até Enter.
- `A`: `Enter angle of construction line [Reference] <0>`; `R` pergunta primeiro `Select a line object`.
- `B`: `Specify angle vertex point`, `Specify angle start point`, depois `Specify angle end point` para cada linha.
- `O`: `Specify offset distance [Through] <Through>`, depois `Select a line object` e `Specify side to offset` (ou `Specify through point`) para cada linha.

### RAY

Sem aliases; ou {{ui:Desenhar}} › {{ui:Mais}} › {{ui:Semirreta}}. `Specify start point`, depois `Specify through point` para cada semirreta, até Enter.

### TEXT

Aliases: `DT`, `DTEXT`; ou {{ui:Texto}} na barra de ferramentas. Texto de linha única; cada linha é um objeto próprio.

- `Specify start point of text [Justify]`
- `J`: `Enter an option [Left/Center/Right/Middle/TL/MC] <L>`, depois `Specify insertion point of text`
- `Specify height <current text height>`
- `Specify rotation angle of text <0>`
- `Enter text`, repetido: cada Enter inicia a próxima linha abaixo. Enter em uma linha vazia encerra. {{key:Space}} digita um espaço aqui.

### DIVIDE

Alias: `DIV`. {{cmd:DIVIDE}} coloca marcas em uma linha, arco, círculo, polilinha, spline ou elipse que o dividem em partes iguais. Escolha o objeto e depois informe o número de partes (2 a 32767). Um objeto aberto recebe uma marca a menos que o número de partes; um fechado recebe uma marca também em seu início. O próprio objeto não é cortado. As marcas são pontos; `Block` pede um bloco deste desenho, e se ele gira para seguir o objeto. Comprimentos ao longo de splines e elipses são medidos por cordas curtas. Recusa texto, hachuras e outros objetos sem comprimento.

### MEASURE

Alias: `ME`. {{cmd:MEASURE}} coloca uma marca a cada comprimento dado ao longo de uma linha, arco, círculo, polilinha, spline ou elipse, contando a partir da extremidade mais próxima de onde você escolheu (um objeto fechado: a partir do início). Informe o comprimento digitando-o ou por dois pontos. A extremidade distante de um objeto aberto não recebe marca. `Block` coloca um bloco em cada marca, em vez de um ponto. Recusa um comprimento de 0, um maior que o objeto e um que geraria mais de 32767 marcas.

### BOUNDARY

Aliases: `BO`, `BPOLY`. {{cmd:BOUNDARY}} cria uma polilinha fechada ao redor da área que contém o ponto que você escolhe, a partir de quaisquer linhas, arcos, círculos, polilinhas e curvas que a delimitam na tela. Trechos que estão sobre um arco ou círculo voltam como segmentos de arco; trechos de elipses e splines voltam como pequenos segmentos retos. Com `Islands` ligado (a configuração inicial), cada área fechada dentro dela também ganha sua própria polilinha. Continue escolhendo pontos; Enter encerra. Os objetos que delimitam a área são deixados como estão. Informa quando nenhuma área fechada contém o ponto.

### BLEND

{{cmd:BLEND}} desenha uma spline entre as extremidades de duas curvas abertas. Escolha cada curva perto da extremidade a unir. `CONtinuity` escolhe `Tangent` (a spline sai e chega ao longo de ambas as curvas) ou `Smooth` (também curva como elas se curvam nas extremidades); a escolha fica guardada para a sessão. As duas curvas não são alteradas. Recusa objetos fechados e duas extremidades que já se encontram.

### REGION

Alias: `REG`. {{cmd:REGION}} transforma objetos fechados em regiões: áreas planas que você pode unir, cortar e medir. Selecione círculos, polilinhas fechadas, elipses fechadas ou splines fechadas, ou linhas, arcos e polilinhas abertas que fecham um laço ponta a ponta; cada laço se torna uma região e substitui os objetos de que veio. Arcos continuam arcos; elipses e splines viram pequenos segmentos retos. O que não está fechado e não fecha nenhum laço é deixado como está, e o comando informa quantos foram. No desenho, uma região é uma ou mais polilinhas fechadas mantidas juntas como um grupo sem nome, então um clique seleciona a região inteira e uma cópia é uma região própria; outros programas que abrem o arquivo veem polilinhas fechadas.

Com regiões no desenho, {{cmd:UNION}}, {{cmd:SUBTRACT}} e {{cmd:INTERSECT}} na guia 2D trabalham com regiões: `UNION` une as regiões selecionadas em uma (regiões separadas tornam-se uma região de vários contornos), `SUBTRACT` pede as regiões das quais subtrair e depois as que devem ser retiradas (um furo continua fazendo parte da região), `INTERSECT` mantém a área que todas compartilham. Cada um informa a área do resultado e é um passo de desfazer. Eles recusam quando nada sobraria ou nada é compartilhado. Na guia 3D, e em um desenho sem regiões, os mesmos comandos funcionam em sólidos como antes.

## Modificar

Aliases: `MT`, `T`; ou {{ui:Parágrafo}} na barra de ferramentas. Texto de parágrafo que se ajusta a uma largura, digitado no local.

- `Specify first corner`
- `Specify opposite corner [Height/Justify/Line spacing/Rotation/Width]`: a largura entre os dois cantos é onde o texto quebra. `H` pede `Specify height`, `J` pede `Enter justification [TL/TC/TR/ML/MC/MR/BL/BC/BR] <TL>`, `L` pede `Enter line spacing factor (0.25 to 4)`, `R` pede `Specify rotation angle`, `W` pede `Specify width (0 for no wrapping)` e pula o segundo canto.
- Depois uma caixa se abre no desenho: digite, {{key:Enter}} para um novo parágrafo, {{key:Mod+Enter}} ou um clique fora para concluir, {{key:Esc}} para cancelar. Sua barra define altura, espaçamento de linhas, largura e justificação. Veja [Adicionar texto e rótulos](topic:text#write-a-note-that-wraps).

### TEXTEDIT

Aliases: `ED`, `DDEDIT`; ou clique duas vezes em um texto. `Select a text to edit`, repetido até {{key:Enter}}: cada um se abre na mesma caixa. Iniciado em um texto selecionado ou clicado duas vezes, edita apenas esse e termina.

### ERASE

Aliases: `E`, `DELETE`; ou pressione {{key:Delete}} com objetos selecionados.

- `Select objects` (pulado quando objetos já estão selecionados)

### MOVE

Aliases: `M`.

- `Select objects`
- `Specify base point [Displacement]`, `Specify second point`
- `D`: `Specify displacement`, digitado como `dx,dy`.
- Digite uma distância em `Specify second point` (por exemplo `500`) para mover essa distância na direção em que o ponteiro está. Ao mover paredes, a prévia mostra a distância livre até a parede mais próxima paralela à que você move.

### COPY

Aliases: `CO`, `CP`. Copias quantas vezes você informar pontos.

`Array` no prompt do segundo ponto faz uma fileira de uma só vez: informe o número de itens (o original conta como um), depois o ponto onde vai a primeira cópia; as demais seguem no mesmo espaçamento. `Fit` faz desse ponto o lugar da última cópia, com as outras espalhadas igualmente entre elas.

- `Select objects`
- `Specify base point [Displacement]`
- `Specify second point [Undo]`, repetido até Enter. `U` desfaz a última cópia.

### ROTATE

Aliases: `RO`.

- `Select objects`, `Specify base point`
- `Specify rotation angle <last angle>`: em graus, positivo no sentido anti-horário; ou clique em um ponto para girar em sua direção.

### SCALE

Aliases: `SC`.

- `Select objects`, `Specify base point`
- `Specify scale factor`: digite um fator como `0.5` ou `2`. Um ponto clicado dá como fator sua distância ao ponto-base.

### MIRROR

Aliases: `MI`.

- `Select objects`
- `Specify first point of mirror line`, `Specify second point of mirror line`
- `Erase source objects? [Yes/No] <N>`

### ALIGN

Aliases: `AL`; ou {{ui:Modificar}} › {{ui:Mais}} › {{ui:Alinhar}}.

- `Select objects`
- `Specify first source point`, `Specify first destination point`
- `Specify second source point (Enter to continue)`, `Specify second destination point`
- `Specify third source point (Enter to continue)`, `Specify third destination point`
- Com dois pares: `Scale objects based on alignment points? [Yes/No] <N>`

Veja [Alinhar objetos](topic:modify-objects#align-objects).

### ALIGNTO

- `Select objects` (ou a seleção), `Align [Left/Center/Right/Top/Middle/Bottom] <Left>`, `To [Selection/First/Last/Point] <Selection>`; `P` pede o ponto. A seleção permanece.

### DISTRIBUTE

- `Select objects` (pelo menos três), `Distribute [Horizontally/Vertically] <Horizontally>`, `Space evenly [Centers/Gaps] <Gaps>`. Os dois externos permanecem; a seleção permanece.

### ALIGNPANEL

Aliases: `ALP`; ou {{ui:Modificar}} › {{ui:Mais}} › {{ui:Alinhar e distribuir}}. Abre o painel que executa ALIGNTO e DISTRIBUTE por cliques.

### LASER

Aliases: `LASERCUT`; ou {{ui:Vista}} › {{ui:Mais}} › {{ui:Laser…}}. Abre o painel Laser sobre o desenho: o que cada camada faz (cortar, marcar, gravar, preencher, imagem), a prévia, o G-code GRBL para salvar, e o enquadramento e envio por Web Serial. Veja [Enviar um desenho para um laser](topic:laser-cutting).

### STRETCH

Aliases: `S`; ou {{ui:Esticar}}. `Select objects to stretch`: arraste janelas de cruzamento sobre as extremidades (ou digite `C`, ou `CP` para um polígono de cruzamento) para mover. `Specify base point [Displacement]`, `Specify second point`. Os pontos dentro das janelas se movem: extremidades de linhas, vértices de polilinhas (segmentos de arco mantêm sua altura), pontos de cota; círculos, elipses, textos, pontos e blocos se movem por inteiro quando o centro ou o ponto de inserção está dentro. Uma seleção feita antes do comando mantém as janelas de cruzamento (e laços) que a fizeram, para que as esticem do mesmo modo. Sem janela, os objetos se movem por inteiro.

### ARRAY, ARRAYRECT, ARRAYPOLAR

Aliases: `AR`; ou {{ui:Matriz}}. `Select objects`, depois `Enter array type [Rectangular/POlar] <Rectangular>` (apenas ARRAY).

- Rectangular começa com 4 colunas × 3 linhas, espaçadas 1,5 vez o tamanho dos objetos, mostrado como prévia. `Enter an option [COUnt/Spacing/COLumns/Rows/eXit] <X>`: `COU` pede colunas e linhas, `S` as distâncias entre colunas e entre linhas (negativo vai para a esquerda ou para baixo), `COL` e `R` uma direção cada.
- Polar pede `Specify center point of array`, começa com 6 itens em volta toda, girados. `Enter an option [Items/Fill angle/ROTate items/eXit] <X>`: `I` itens, `F` o ângulo a preencher (+ anti-horário, − horário), `ROT` Sim ou Não.
- {{key:Enter}} (eXit) faz as cópias, como objetos simples. Um passo de desfazer.
- `AS` (ASsociativo) alterna entre cópias simples e uma matriz que continua editável: um objeto que você altera depois com {{cmd:ARRAYEDIT}}, por seus grips ou em Propriedades. A escolha é lembrada ({{cmd:ARRAYASSOCIATIVITY}}); começa em cópias simples.

### ARRAYPATH

Cópias ao longo de uma curva. `Select objects`, depois `Select path curve`: uma linha, arco, círculo, elipse, polilinha ou spline (não um dos objetos sendo replicados). O caminho começa na extremidade mais próxima dos objetos, e o primeiro item são os objetos onde estão.

- `Enter an option [Method/Items/SPacing/ALign/ASsociative/eXit] <X>`, com prévia. `M`: `Divide` espalha os itens igualmente por todo o caminho, `Measure` coloca um a cada tanto ao longo dele. `I`: o número de itens (com Measure, 0 significa quantos couberem; um número além do fim do caminho é limitado ao que cabe). `SP`: a distância entre itens ao longo do caminho (muda para Measure). `AL`: Sim gira cada item para seguir o caminho, Não os mantém em pé.
- `AS` como em {{cmd:ARRAY}}. Com ele ligado, a matriz guarda sua própria cópia da forma do caminho: editar a curva do caminho depois não move os itens.
- Recusa um caminho que não seja uma curva, e um único item.

### ARRAYEDIT

Altera uma matriz criada com ASsociativo. `Select array` (ou selecione-a antes). Ela informa o que a matriz é agora, depois pergunta até {{key:Enter}}:

- Retangular: `COL` colunas e seu espaçamento, `R` linhas e seu espaçamento, `A` o ângulo em que as colunas correm.
- Polar: `I` itens, `F` o ângulo de preenchimento, `ROT` girar itens Sim ou Não.
- Caminho: `M` Divide ou Measure, `I` itens, `SP` espaçamento, `AL` alinhar com o caminho.
- `S` (Origem) abre os objetos que a matriz repete, isoladamente, como o editor de blocos. Desenhe e edite ali; {{cmd:ARRAYCLOSE}} salva ou descarta, e cada item segue.
- `REP` (REPlace): `Select replacement objects`, `Specify base point of the replacement objects`, depois clique nos itens a substituir, e {{key:Enter}}. Esses itens mostram o substituto no lugar; os objetos substitutos saem do desenho e passam a viver na matriz. `RES` (RESet) mostra de novo os objetos de origem em cada item.
- Cada alteração é um passo de desfazer. Recusa cópias simples, uma referência de bloco simples e uma matriz em camada bloqueada.

Os mesmos números estão em Propriedades, em Matriz, e a matriz tem grips: seu ponto-base a move, o grip no segundo item define o espaçamento, o grip após o último item define a quantidade (polar: o segundo item define quantos itens, o último item o ângulo de preenchimento). {{cmd:EXPLODE}} transforma uma matriz de volta em cópias simples.

### ARRAYCLOSE

Encerra {{cmd:ARRAYEDIT}} Origem: `Save the changes to the array's source objects? [Save/Discard] <Save>`. Informa quando nenhum objeto de origem de matriz está aberto. {{cmd:BCLOSE}} faz o mesmo.

### ARRAYASSOCIATIVITY

`Enter new value for ARRAYASSOCIATIVITY (1 = arrays stay editable, 0 = plain copies)`. Define com o que {{cmd:ARRAY}}, ARRAYRECT, ARRAYPOLAR e {{cmd:ARRAYPATH}} começam; a opção deles `AS` altera a mesma configuração. Lembrado neste navegador.

### OFFSET

Aliases: `O`. Linhas, arcos, círculos e polilinhas.

Quando uma polilinha se afasta para fora e seus segmentos retos se separam em um canto, {{cmd:OFFSETGAPTYPE}} decide como a folga é fechada.

- `Specify offset distance [Through] <last distance, or Through>`
- `Select object to offset [Both sides: Off, Cap: None] [Both/Cap]` (não oferecido com Through): `B` liga ou desliga Ambos os lados, `C` escolhe as tampas das pontas `N` Nenhuma, `F` Reta ou `R` Redonda. Com Ambos os lados ligado não há pergunta de lado: um clique faz a cópia de cada lado de uma vez, mostrada sob o ponteiro primeiro. Uma linha, arco ou polilinha aberta com tampas Reta ou Redonda se torna UMA polilinha fechada (um rasgo ou o contorno de uma parede; as pontas redondas são semicírculos). Com Nenhuma você obtém as duas cópias. Uma polilinha fechada ou um círculo gera sua cópia interna e externa, sem tampas. Se um dos lados não puder ser feito (a distância é maior que um raio ou um canto interno), aparece `Cannot offset that far` e nada é adicionado. Um passo de desfazer por clique; as duas configurações são mantidas na sessão. Ambos os lados não é usado com Through, porque um ponto já dá a distância e o lado. Ainda não testados: splines e elipses (OFFSET não as aceita), polilinhas com largura, curvas apertadas cujo resultado se cruza.
- Sem Ambos os lados: `Select object to offset`, depois `Specify point on side to offset` (ou, com Through, `Specify through point`), repetido até Enter.

### OFFSETGAPTYPE

- `Offset corner gaps: 0 extend, 1 fillet, 2 chamfer`: como {{cmd:OFFSET}} fecha as folgas nos cantos externos de uma polilinha. `0` estende os segmentos até se encontrarem (a configuração inicial), `1` os une com um arco ao redor do canto antigo, `2` com um corte reto. Cantos internos e segmentos de arco não são afetados. Mantido nesta sessão.

### EXTRIM

{{cmd:EXTRIM}} apara tudo de um lado de uma aresta. Escolha a aresta de corte (uma linha, arco, círculo, polilinha, elipse, spline ou linha de construção), depois escolha um ponto do lado a limpar: cada linha, arco, círculo, polilinha e linha de construção que cruza a aresta perde a parte daquele lado, onde começa na aresta. Enquanto você escolhe o lado, as peças que seriam removidas seguem o ponteiro. Para uma aresta fechada, os lados são interno e externo. Objetos que apenas tocam a aresta, e textos, hachuras, splines e elipses que a cruzam, são deixados como estão. Um passo de desfazer.

### TRIMEXTENDMODE

- `Enter new value for TRIMEXTENDMODE (1 Quick, 0 Standard)`: como {{cmd:TRIM}} e {{cmd:EXTEND}} começam. `1` Rápido: cada objeto é uma aresta de corte ou limite. `0` Padrão: pedem primeiro as arestas. Também `(setvar "TRIMEXTENDMODE" 0)` em LISP.

### TRIM

Aliases: `TR`. Imprime primeiro `Current settings: Quick mode (TRIMEXTENDMODE 1), edges: No extend, dragging draws a path`. No modo Rápido cada objeto visível é uma aresta de corte, e um objeto que nada cruza é apagado; no modo Padrão pede primeiro `Select cutting edges (Enter = every object)` e corta apenas nelas.

- `Select object to trim or shift-select to extend [cuTting edges/Fence/Crossing/mOde/Edge/eRase/Undo]`, repetido: clique na peça a remover (ela aparece cinza e tracejada enquanto o ponteiro repousa sobre ela), arraste um caminho por várias peças (todas em um passo), ou clique em dois pontos vazios para uma cerca entre eles. {{key:Shift}} estende em vez disso. `T` escolhe as arestas de corte (modo Padrão), `F` pede pontos de cerca, `C` dois cantos de janela (peças parcialmente dentro também vão), `O` pede `Enter a trim mode option [Quick/Standard]`, `E` pede `Enter an implied edge extension mode [Extend/No extend]` (EDGEMODE), `R` apaga objetos que você seleciona, `U` desfaz a última escolha ou arrasto. Enter encerra. Veja [Aparar e estender](topic:trim-and-extend).

- Um clique em uma hachura a corta: as arestas de corte dividem a área hachurada, e a peça que você clicou é retirada (nenhum contorno desenhado fica no lugar). A hachura mantém seu padrão ou gradiente; uma hachura que estava ligada ao seu limite deixa de estar ligada depois, porque não o preenche mais. Informa quando nenhuma aresta de corte divide a hachura ali, quando o clique está fora da hachura, e quando nada sobraria (use {{cmd:ERASE}}). Um caminho ou cerca arrastado não corta hachuras.

### EXTEND

Aliases: `EX`. O mesmo que TRIM ao contrário: `Select object to extend or shift-select to trim [Boundary edges/Fence/Crossing/mOde/Edge/Undo]`. Um clique alonga a extremidade mais próxima até o próximo limite; um caminho ou cerca arrastado alonga cada objeto que ele cruza; {{key:Shift}} apara. `B` escolhe as arestas-limite (modo Padrão). Modo e Aresta são compartilhados com TRIM.

### LINKVIEWS

Aliases: `SYNCVIEWS`; ou {{ui:Vista}} › {{ui:Mais}} › {{ui:Vincular as vistas dos painéis}}, ou o ícone de link nas guias do desenho. `Link the panes' views [ON/OFF]` (Enter alterna para o outro estado): enquanto estiver ligado, um deslocamento ou zoom no painel ativo move todos os painéis que mostram o mesmo tipo de espaço. Veja [Dividir a tela](topic:split-screen).

### OPENIN3D

Sem aliases; ou {{ui:Vista}} › {{ui:Mais}} › {{ui:Abrir no ModelCraft}}, onde o aplicativo de modelagem 3D recebe um desenho entregue. Abre-o lá em uma nova guia, como DWG (nada é enviado). Se o navegador bloquear a guia, informa isso.

### LASSOMODE

`Enter new value for LASSOMODE (1 = lasso, 0 = rectangle)`: o que pressionar e arrastar em um espaço vazio desenha. O mesmo que Configurações › CadCraft › Arrastar para selecionar. Veja [Seleção por laço](topic:lasso-selection).

### FILLET

Aliases: `F`. Linhas, arcos, círculos e polilinhas. Imprime primeiro `Current settings: Mode = TRIM, Radius = 0`.

- `Select first object [Undo/Polyline/Radius/Trim/Multiple]`
  - `R` pergunta `Specify fillet radius <last>`. `T` pergunta `Enter Trim mode option [Trim/No trim]`: com No trim os objetos permanecem como estão e apenas o arco é adicionado.
  - `M` mantém o comando ativo para mais cantos até {{key:Enter}}; `U` desfaz o último canto sem sair do comando.
  - `P` pergunta `Select 2D polyline [Radius]` e arredonda cada canto em que dois segmentos retos se encontram. Concordâncias que ela já tem são substituídas pelo novo raio; raio 0 as retira. Cantos cujos lados são curtos demais para o raio são deixados e contados.
- `Select second object or shift-select to apply corner [Radius]`. Mantenha {{key:Shift}} pressionado ao clicar para um canto vivo, qualquer que seja o raio.

Clique em cada objeto na parte que deseja manter. Duas linhas que não se encontram são estendidas. Duas linhas paralelas recebem um semicírculo através da folga, na extremidade da primeira linha mais próxima do seu clique. Um círculo nunca é cortado. Dois segmentos de uma mesma polilinha lado a lado recebem o arco dentro da polilinha; uma polilinha e outro objeto funcionam quando o corte cai no primeiro ou último segmento da polilinha.

### CHAMFER

Aliases: `CHA`. Linhas e os segmentos retos de polilinhas. Imprime primeiro as distâncias atuais (ou comprimento e ângulo).

- `Select first line [Undo/Polyline/Distance/Angle/Trim/mEthod/Multiple]`
  - `D` pergunta `Specify first chamfer distance <last>` e `Specify second chamfer distance <the first>`: a primeira é cortada da primeira linha que você escolhe, a segunda da outra.
  - `A` pergunta `Specify chamfer length on the first line` e `Specify chamfer angle from the first line`.
  - `E` (mEthod) escolhe qual das duas o próximo chanfro usa. `T`, `M`, `U` e `P` funcionam como em {{cmd:FILLET}}.
- `Select second line or shift-select to apply corner [Distance/Angle/mEthod]`. Um {{key:Shift}}+clique faz um canto vivo.

Uma distância maior que a linha é recusada (`Distance is too large.`).

### BREAK e BREAKATPOINT

Aliases: `BR`. `Select object` (onde você clica é o primeiro ponto), `Specify second break point [First point]`; `F` pergunta `Specify first break point` e `Specify second break point`. A parte entre eles desaparece; em um círculo, no sentido anti-horário a partir do primeiro ponto. BREAKATPOINT pergunta `Specify break point` e divide o objeto em duas partes ali (não um círculo).

### LENGTHEN

Aliases: `LEN`. `Select an object to measure [DElta/Percent/Total/DYnamic]`: um clique imprime `Current length` (e o ângulo incluído de um arco) e pergunta `Enter new total length` com o comprimento atual como padrão: um número o define de imediato (a extremidade mais próxima do clique se move), {{key:Enter}} mantém. `DE` pergunta `Enter delta length (negative shortens) [Angle]`, `P` `Enter percentage length`, `T` `Specify total length [Angle]`, `DY` arrasta. Depois `Select an object to change, <mode and amount> [Undo/DElta/Percent/Total/DYnamic]`, repetido: a extremidade mais próxima do clique se move; uma letra de modo muda o modo. Na primeira vez, {{key:Enter}} no primeiro prompt pergunta o comprimento total em vez de usar um lembrado. Linhas, arcos e polilinhas abertas.

### JOIN

Aliases: `J`. `Select objects to join`. Linhas, arcos e polilinhas abertas que se encontram ponta a ponta tornam-se polilinhas (fechadas quando a cadeia se fecha); linhas sobre uma mesma reta tornam-se uma linha; arcos de um mesmo círculo tornam-se um arco ou o círculo. O histórico informa quantos objetos se uniram e quantos não.

### MATCHPROP

Aliases: `MA`, `PAINTER`. `Select source object`, depois `Select destination objects [Settings]` e {{key:Enter}}. Copia camada e cor, e entre objetos do mesmo tipo a altura e largura do texto, os tamanhos de cota ou o padrão de hachura. `S` pergunta `Turn a property on or off [Color/LAyer/Text/Dimension/Hatch]`, repetido até {{key:Enter}}; a escolha é lembrada na sessão.

### EXPLODE

Aliases: `X`. Polilinhas viram linhas e arcos, referências de bloco viram seus objetos, cotas viram linhas, setas e texto. Uma matriz que continua editável ({{cmd:ARRAYEDIT}}) vira cópias simples de seus objetos.

- `Select objects`

### GROUP

Alias: `G`. {{cmd:GROUP}} dá aos objetos selecionados um nome que eles compartilham. Selecione os objetos, depois digite um nome (sem espaços; `?` lista os grupos; Enter cria um grupo sem nome) e, para um grupo nomeado, uma descrição opcional. Daí em diante um clique em um deles, ou uma janela que pegue um, seleciona todos, de modo que se movem, copiam e apagam juntos; cada objeto continua sendo um objeto próprio. Um objeto pode estar em vários grupos. Uma cópia de um grupo inteiro é um novo grupo sem nome; uma cópia de um membro sozinho entra no grupo. Os grupos pertencem ao espaço em que foram criados (o modelo ou uma folha). São mantidos quando você salva como DWG ou DXF e reabre o arquivo no CadCraft; arquivos DXF 2000 também os levam como objetos de grupo para outros programas, e grupos criados em outro programa são lidos quando um DXF ou DWG é aberto.

### UNGROUP

{{cmd:UNGROUP}} desfaz grupos: selecione objetos dos grupos (cada grupo a que pertencem é desfeito) ou digite `Name` e o nome do grupo. Os objetos permanecem no desenho. Um passo de desfazer restaura os grupos.

### GROUPEDIT

{{cmd:GROUPEDIT}} altera um grupo. Escolha um dos seus objetos, ou `Name` e seu nome; um grupo que já está selecionado é aceito como está. Depois: `Add` objetos (escolhidos um a um, não grupo por grupo), `Remove` objetos, `REName` o grupo, alterar sua `Description`, ou definir `Selectable` (se um clique em um objeto seleciona o grupo inteiro). `eXit` ou Enter encerra. Um grupo sem objetos restantes desaparece.

### PICKSTYLE

- `Group selection: 0 a click selects one object, 1 its whole group`: com `1` (a configuração inicial) um clique ou janela em um objeto agrupado seleciona o grupo inteiro; com `0` objetos isolados, para que você possa editar um membro. Mantido nesta sessão.

## Área de transferência

A área de transferência própria do CadCraft: funciona dentro de um desenho, entre desenhos e entre guias do CadCraft neste navegador. Veja [Copiar, colar e duplicar](topic:copy-paste).

### COPYCLIP

{{key:Mod+C}}, ou {{ui:Copiar}} no grupo {{ui:Editar}}. Copia objetos para a área de transferência, com os blocos e camadas que usam. Os objetos continuam selecionados.

- `Select objects to copy` (pulado quando objetos já estão selecionados)

### CUTCLIP

{{key:Mod+X}}, ou {{ui:Recortar}} no menu {{ui:Mais}}. Copia objetos para a área de transferência e depois os apaga (um passo de desfazer).

- `Select objects to cut` (pulado quando objetos já estão selecionados)

### COPYBASE

Copia objetos para a área de transferência com um ponto-base que você escolhe; colar posiciona esse ponto.

- `Specify base point`
- `Select objects to copy`

### PASTECLIP

{{key:Mod+V}}, ou {{ui:Colar}} no grupo {{ui:Editar}}. A cópia segue o cursor, pendurada pelo canto inferior esquerdo de sua extensão (ou pelo centro, ou pelo ponto de `COPYBASE`; veja [Configurações do CadCraft](topic:settings)).

- `Specify insertion point`

Os objetos colados ficam selecionados. Um bloco que o desenho já tem com o mesmo nome mantém a definição deste desenho.

Quando uma área copiada no MarkupCraft é mais recente que o que o CadCraft copiou (e tem menos de 6 horas), {{key:Mod+V}} e `PASTECLIP` colam essa área: veja `PASTEAREA`.

### PASTEAREA

Aliases: `PAREA`. {{ui:Colar uma área copiada}} no menu {{ui:Mais}}. Cola uma área copiada com {{ui:Copiar área}} no MarkupCraft como imagem em seu tamanho verdadeiro. Veja [Imagens em um desenho](topic:pictures).

- `Specify the lower-left corner of the copied area`
- `Scale its paper size by (100 for a 1:100 sheet; Points: two points on it and their true distance) [Points] <1>` (somente quando a folha não tinha escala de desenho): um número, {{key:Enter}} para o tamanho do papel, ou `P`, depois `First point on the pasted area`, `Second point on the pasted area` e a distância verdadeira entre eles.

### PASTEORIG

{{key:Mod+Shift+V}}, ou {{ui:Colar no mesmo local}} no menu {{ui:Mais}}. Cola nas coordenadas de onde os objetos foram copiados. Não pergunta nada.

### DUPLICATE

Aliases: `DUP`. {{key:Mod+D}}, ou {{ui:Duplicar e mover}} no menu {{ui:Mais}}. Uma cópia dos objetos se move com o ponteiro desde onde está; {{key:Esc}} não deixa nada. Não usa a área de transferência.

- `Select objects to duplicate` (pulado quando objetos já estão selecionados)
- `Specify where the copy goes (Esc leaves nothing)`: clique, digite um ponto, `@dx,dy` (a partir de onde estava o ponteiro), ou uma distância em direção ao cursor.

### SELECT

Pergunta `Select objects` (com todas as opções abaixo) e deixa o que você escolheu selecionado, para o próximo comando ou para `P` depois.

### QSELECT

Aliases: `QS`. No navegador, a caixa de diálogo {{ui:Seleção rápida}} (veja [Selecionar objetos](topic:select-objects#select-by-a-rule-quick-select)). Sem ela, a linha de comando pergunta `Enter object type`, `Enter property`, `Enter operator [=/<>/>/</*/Select all] <=>` e `Enter value`. Os resultados tornam-se a seleção.

### SELECTSIMILAR

Aliases: `SIM`. `Select objects [SEttings]` (ou a seleção atual): seleciona todo objeto do mesmo tipo, com a mesma camada e cor (e o mesmo nome de bloco, padrão de hachura). `SE` pergunta `Turn a property on or off [LAyer/COlor/NAme/PAttern/HEight]`, repetido até {{key:Enter}}.

### SELLINE, SELCRV, SELARC, SELCIRCLE, SELPOLY, SELHATCH, SELBLOCK, SELPOINT, SELDIM, SELTEXT, SELCOLOR, SELLAYER, SELDUP, SELALL, SELNONE, SELINVERT, SELLAST, SELPREV

Uma palavra, sem caixa de diálogo: cada um adiciona à seleção atual todo objeto desse tipo que você pode editar, e imprime quantos adicionou e quantos estão selecionados ("4 added, 4 selected."). Objetos em camadas bloqueadas, congeladas ou desligadas ficam de fora. {{cmd:SELLINE}} linhas; {{cmd:SELCRV}} arcos, círculos, elipses, polilinhas e splines; {{cmd:SELARC}}, {{cmd:SELCIRCLE}}, {{cmd:SELPOLY}}, {{cmd:SELHATCH}}, {{cmd:SELBLOCK}}, {{cmd:SELPOINT}}, {{cmd:SELDIM}} e {{cmd:SELTEXT}}, cada um um tipo. {{cmd:SELCOLOR}} pede uma cor (um número, `#rrggbb` ou `BYLAYER`) ou um clique em um objeto, e pega todo objeto desenhado nessa cor, inclusive um objeto que pega sua cor da camada. {{cmd:SELLAYER}} pede o nome de uma camada ou um clique em um objeto nessa camada. {{cmd:SELDUP}} seleciona as cópias extras de objetos desenhados duas ou mais vezes (as que {{cmd:OVERKILL}} apagaria), não a primeira de cada um. {{cmd:SELALL}} adiciona tudo; {{cmd:SELNONE}} limpa a seleção; {{cmd:SELINVERT}} seleciona o que não está selecionado agora; {{cmd:SELLAST}} adiciona o último objeto desenhado; {{cmd:SELPREV}} adiciona os objetos da seleção anterior.

A seleção permanece após o comando, então o próximo comando trabalha sobre ela: `SELLAYER`, `WALLS`, depois `ERASE`. Como cada um é uma só palavra, podem ser digitados, colocados em um script ou em uma macro da barra de ferramentas, e aparecem em Editar. Execute a mesma palavra de novo e ela não adiciona nada novo.

### FIND

Sem aliases; ou {{ui:Editar}} › {{ui:Mais}} › {{ui:Localizar e substituir}}. No navegador, a caixa de diálogo {{ui:Localizar e substituir}} (veja [Adicionar texto e rótulos](topic:text#find-and-replace-words)). Sem ela: `Enter text to find`, depois `Enter replacement text (Enter: select what is found)`. Procura em textos, valores de atributos e textos de cota, na guia aberta ou na seleção.

### SELECTALL e DESELECT

`SELECTALL` (alias `AI_SELALL`, {{key:Mod+A}}) seleciona todo objeto que você pode editar na guia aberta. `DESELECT` (aliases `AI_DESELECT`, `SELECTNONE`; ou {{key:Esc}}) limpa a seleção.

## Cotas

### DIMLINEAR

Aliases: `DLI`, `DIMLIN`. Distância horizontal ou vertical.

- `Specify first extension line origin [Select object]` (Enter ou `S`: `Select object to dimension`, depois clique em uma linha, arco, círculo ou segmento de polilinha)
- `Specify second extension line origin`
- `Specify dimension line location [Text/Horizontal/Vertical/Rotated]`. `T` pede o texto (`<>` é o valor medido), `H` e `V` fixam a direção, `R` pede `Specify angle of dimension line <0>`.

### DIMALIGNED

Aliases: `DAL`, `DIMALI`. A distância verdadeira entre dois pontos.

- Origens como em {{cmd:DIMLINEAR}}, depois `Specify dimension line location [Text]`.

### DIMANGULAR

Aliases: `DAN`, `DIMANG`.

- `Select arc, circle or line, or Enter for a vertex`
- Arco: seu ângulo. Círculo: `Specify second angle endpoint`. Linha: `Select second line`. Enter: `Specify angle vertex`, `Specify first angle endpoint`, `Specify second angle endpoint`.
- `Specify dimension line location [Text]`: clique dentro do ângulo a medir.

### DIMRADIUS e DIMDIAMETER

Aliases: `DRA`, `DIMRAD`; `DDI`, `DIMDIA`.

- `Select arc or circle`, depois `Specify dimension line location [Text]`.

### DIMCONTINUE

Aliases: `DCO`, `DIMCONT`. Continua a partir da última cota linear ou alinhada feita (ou pergunta `Select linear or aligned dimension`).

- `Specify second extension line origin [Undo]`, repetido até Enter.

### DIMBASELINE

Aliases: `DBA`, `DIMBASE`. Como {{cmd:DIMCONTINUE}}, mas cada cota começa na primeira origem e é empilhada mais para fora.

### DIMORDINATE

Aliases: `DOR`, `DIMORD`. `Specify feature location`, depois `Specify leader endpoint [Xdatum/Ydatum/Text]`. Escreve a distância do elemento até a origem do UCS ao longo de X ou de Y, em uma linha de chamada: uma linha que sobe ou desce na maior parte lê X, uma que segue para os lados lê Y; `Xdatum` e `Ydatum` fixam qual. Defina a origem antes com {{cmd:UCS}} (sem uma, é o 0,0 do desenho). Os grips movem o elemento, a origem e a extremidade da linha, e o valor acompanha. Salvo como uma cota ordenada real em DWG e DXF. Recusa uma extremidade de linha sobre o próprio elemento.

### DIMARC

Aliases: `DAR`. `Select arc or polyline arc segment`, depois `Specify arc length dimension location [Text]`. Mede ao longo do arco (não da corda) e escreve o símbolo de arco antes do valor. Recusa um círculo completo, uma linha ou um segmento reto de polilinha. Um DWG a mantém como cota de comprimento de arco; um DXF a mantém como cota angular com o comprimento como texto, e o CadCraft a abre de novo como cota de comprimento de arco.

### DIMJOGGED

Aliases: `DJO`, `JOG`. `Select arc or circle`, `Specify center location override`, `Specify jog location`. Uma cota de raio para uma curva cujo centro está longe ou fora da folha: a linha de cota começa no ponto que você informa em vez do centro, com uma quebra nela, e ainda escreve o raio verdadeiro. Um DWG a mantém como cota de raio com quebra; um DXF a mantém como cota de raio, e o CadCraft a abre com quebra de novo.

### DIMJOGLINE

Aliases: `DJL`. `Select dimension to add jog [Remove]`, depois `Specify jog location (or press Enter)`. Coloca um símbolo de quebra na linha de uma cota linear ou alinhada, para mostrar que a distância não está em escala; o valor não muda. `Remove` o tira. Recusa outros tipos de cota.

### QDIM

Sem aliases. `Select geometry to dimension`, depois `Specify dimension line position [Continuous/Staggered/Baseline/Ordinate/Radius/Diameter/datumPoint]`. Cota vários objetos de uma vez, a partir das extremidades de linhas e segmentos de polilinha, centros de círculos e arcos, pontos e referências de bloco. Uma posição acima ou abaixo dos objetos mede na travessia; uma ao lado deles mede para cima. `Continuous` encadeia os pontos, `Baseline` mede todos a partir do primeiro, `Staggered` aninha pares a partir do meio, `Ordinate` dá a cada ponto sua distância até o datum (`datumPoint` escolhe um novo), `Radius` e `Diameter` cotam cada círculo e arco escolhido. O modo é lembrado. Tudo o que ele cria é um único passo de desfazer. Informa quando há menos de dois pontos, ou nenhum arco ou círculo para Radius e Diameter.

### DIMBREAK

Aliases: `DBREAK`. `Select dimensions to add or remove breaks`, depois `Break where other objects cross [Auto/Manual/Remove] <Auto>`. `Auto` deixa uma folga na linha de cota e nas linhas de extensão onde outro objeto as cruza, e recalcula essas folgas quando esses objetos ou a cota se movem. `Manual` (uma cota) pede dois pontos e deixa uma folga entre eles. `Remove` tira todas as folgas. A folga é 1,5 vez a altura do texto da cota.

### DIMSPACE

Sem aliases. `Select base dimension`, `Select dimensions to space`, `Enter spacing value or Auto <Auto>`. Move as linhas de cota de cotas lineares e alinhadas paralelas (ou angulares sobre o mesmo vértice) para que fiquem à mesma distância umas das outras, contada a partir da cota de base, cada uma do lado em que está. `0` as alinha com a base; `Auto` é o dobro da altura do texto da cota de base. Cotas que não são paralelas à base são deixadas em paz.

### DIMINSPECT

Sem aliases. `Select dimensions`, `Inspection frame shape [Round/Angular/None/remove] <Round>`, `Enter label`, `Enter inspection rate <100%>`. Desenha uma moldura ao redor do valor, com um rótulo antes dele e a taxa de inspeção depois. `remove` a tira. O texto de tolerância fica com o valor.

### DIMOVERRIDE

Aliases: `DOV`, `DIMOVER`. `Enter dimension variable name to override or Clear`, `Enter new value for …`, de novo até Enter, depois `Select dimensions`. Altera essas configurações apenas nas cotas selecionadas; o estilo da cota não muda. Aceita as variáveis que são um número ou uma chave (`DIMTXT`, `DIMASZ`, `DIMSCALE`, `DIMDEC`, `DIMSE1` …). `Clear` devolve as cotas selecionadas ao seu estilo. Recusa um nome que não é tal variável e um valor que ela não aceita.

### DIMREASSOCIATE

Aliases: `DRE`, `DIMREASSOC`. `Select dimensions`, depois para cada uma suas origens de linha de extensão (`Specify first extension line origin on an object`: prenda a uma extremidade ou ao meio de uma linha, a um canto de polilinha, a um centro; Enter mantém esse ponto livre), ou, para uma cota de raio, diâmetro, raio com quebra ou comprimento de arco, `Select arc or circle`. A cota fica então presa a esses objetos: quando eles se movem ou mudam de tamanho, ela os segue no mesmo passo de desfazer e volta a medir. Mover um ponto preso à mão, ou apagar o objeto, desfaz essa ligação. A ligação é salva em DWG e DXF 2000 como dados próprios do CadCraft; outros programas veem uma cota comum.

### DIMDISASSOCIATE

Aliases: `DDA`, `DIMDISASSOC`. `Select dimensions`. Libera-as dos objetos a que estão presas; nada se move.

### CENTERMARK

Aliases: `CM`, `DIMCENTER`, `DCE`. `Select circle or arc to add center mark`, de novo até Enter. Desenha uma cruz no centro e quatro linhas de centro até um pouco além da curva (tipo de linha CENTER), como linhas comuns na camada atual; dimensionadas pelo tamanho da seta e pela escala geral das configurações de cota atuais, giradas com o UCS. Elas não seguem o círculo se ele se mover.

### CENTERLINE

Aliases: `CL`. `Select first line`, `Select second line`. Desenha uma linha a meio caminho entre duas linhas (ao longo da bissetriz quando se encontram), um pouco mais longa que elas, no tipo de linha CENTER. É uma linha comum: não segue as duas linhas.

### DIMSCALE, DIMTXT, DIMASZ, DIMDEC, DIMGAP, DIMEXE, DIMEXO

Sem aliases. Cada um pergunta `Enter new value for … <current>` e define esse tamanho para as **novas** cotas: escala geral, altura do texto, tamanho da seta, casas decimais (até 8), folga ao redor do texto, extensão além da linha de cota, deslocamento a partir da origem. Veja [Definir tamanhos de cota](topic:dimension-settings).

### DIMFXL, DIMFXLON

Sem aliases. Linhas de extensão de comprimento fixo para as **novas** cotas. `DIMFXLON` pergunta `0` (desligado) ou `1` (ligado); `DIMFXL` pergunta o comprimento, contado da linha de cota de volta até o objeto. Veja [Configurações de cota](topic:dimension-settings).

### DIMLUNIT

Configuração de cota: o formato apenas das novas cotas (1 científico, 2 decimal, 3 engenharia, 4 arquitetônico, 5 fracionário).

### DIMSTYLE e -DIMSTYLE

Aliases: `DST`, `DDIM`, `D`. O gerenciador de estilos de cota: {{ui:Definir como atual}}, {{ui:Novo…}}, {{ui:Modificar…}}, {{ui:Renomear…}}, {{ui:Excluir}}, {{ui:Comparar…}}, {{ui:Aplicar às selecionadas}}. `-DIMSTYLE` na linha de comando: `Dimension style [Restore/Save/Delete/Apply/Compare/reName/List]`. Veja [Definir tamanhos de cota](topic:dimension-settings#named-dimension-styles).

### DIMEDIT e DIMTEDIT

`DIMEDIT` (`DED`): `Dimension edit [Home/New/Rotate/Oblique] <Home>`, depois as cotas (ou as já selecionadas). New pede o texto (`<>` = a medição); Rotate pede um ângulo (0 devolve o texto); Oblique pede o ângulo das linhas de extensão a partir do eixo X (Enter = nenhum; apenas cotas lineares e alinhadas). `DIMTEDIT` (`DIMTED`): `Dimension text [Left/Right/Center/Home/Angle] <Center>`. Veja [Definir tamanhos de cota](topic:dimension-settings#change-dimension-text-and-extension-lines).

### DIMTEXTUNIT

Aliases: `DTU`. `Units in the text of new dimensions [Drawing units/mm/cm/m/km]`, ou com cotas selecionadas `Units in the text of the selected dimensions`. Escreve o comprimento medido nessa unidade com a unidade depois dele (DIMLFAC e um sufixo DIMPOST); `D` volta às unidades do desenho. Veja [Cotas em mm, cm, m ou km](topic:dimension-settings#dimensions-in-mm-cm-m-or-km).

### REVCLOUD

Aliases: `RC`. Imprime `Arc length: … Type: …`, depois `Specify first point [Arc length/Object/Rectangular/Polygonal/Freehand]`. Rectangular pede `Specify opposite corner`; Polygonal `Specify next point (Enter closes the cloud) [Undo]`; Freehand segue o ponteiro até um clique ou {{key:Enter}}; `O` pede `Select object` e `Reverse direction? [Yes/No] <N>` e transforma o objeto na nuvem. `A` pede `Specify the length of each arc`. `R`, `P` e `F` escolhem o tipo da próxima nuvem. O resultado é uma polilinha fechada de arcos.

### MLEADER

Aliases: `MLD`; ou {{ui:Chamada}}. `Specify leader arrowhead location [Arrowhead size/Landing distance/Block]`, `Specify leader landing location`, depois o texto na caixa no local (ou, sem ela, `Enter text (an empty line ends)`). `Block` pede primeiro um nome de bloco, e a multichamada mostra esse bloco em vez de texto. Mais linhas de chamada: {{cmd:MLEADEREDIT}}. Salvo como multichamada real em DWG; DXF mantém as linhas, a seta e o texto que desenha.

### MLEADEREDIT

Aliases: `MLE`. `Select a multileader`, depois `Specify leader arrowhead location [Remove leaders/Block content/Text content]`: cada ponto adiciona uma linha de chamada de uma nova seta até o mesmo ponto de pouso, até Enter. `Remove leaders` então tira a linha de chamada em que você clica (uma multichamada mantém pelo menos uma). `Block content` pede um nome de bloco e mostra esse bloco em vez do texto (seus atributos são pedidos); `Text content` devolve o texto. Cada linha de chamada tem seu próprio grip. Um DWG mantém cada linha de chamada e o bloco em uma única multichamada.

### MLEADERALIGN

Aliases: `MLA`. `Select multileaders`, depois `Select multileader to align to [Distribute/Spacing/Use current spacing]` e `Specify direction`. Move os pontos de pouso das outras multichamadas (e seu texto ou bloco) para a linha que passa pelo pouso da escolhida, naquela direção; as setas permanecem onde apontam. `Spacing` também as deixa a uma distância igual; `Distribute` pede dois pontos e as espalha igualmente entre eles. São necessárias pelo menos duas multichamadas.

### MLEADERCOLLECT

Aliases: `MLC`. `Select multileaders`, depois `Specify collected multileader location [Vertical/Horizontal]` (Enter mantém o lugar da primeira). Faz uma única multichamada a partir de várias: conteúdos de bloco vão para um novo bloco que contém todos os blocos lado a lado ou um sob o outro; conteúdos de texto viram uma única nota com uma linha para cada. A primeira multichamada mantém suas linhas de chamada; as outras são removidas. Recusa uma mistura de conteúdo de texto e de bloco.

### TABLE

Aliases: `TB`; ou {{ui:Anotar}} › {{ui:Mais}} › {{ui:Tabela}}. Cria uma tabela: um objeto que você move, copia, gira, escala e plota como qualquer outro, com suas células mantidas como dados.

- `Number of data rows or [Paste/File/Style] <3>`, depois `Number of columns <3>`, `Text height` e `Top left corner of the table`. A tabela ganha uma linha de título (uma célula mesclada) e uma linha de cabeçalho acima das linhas de dados.
- `P`: uma tabela a partir de células de planilha da área de transferência (texto com uma tabulação entre as células). Pressionar {{key:Ctrl+V}} com essas células na área de transferência faz o mesmo, a menos que a cópia do CadCraft seja a mais recente (ou que o CadCraft não consiga distinguir: então cola a própria cópia e informa isso). `F`: uma tabela a partir de um arquivo `.csv` ou separado por tabulação. A primeira linha se torna a linha de cabeçalho; as larguras das colunas se ajustam ao texto.
- `S`: escolhe o estilo de tabela para esta tabela (veja {{cmd:TABLESTYLE}}).
- Recusa uma quantidade de linhas ou colunas que não seja um número inteiro, e mais células do que uma tabela comporta (2.000 linhas, 200 colunas, 40.000 células).
- {{cmd:EXPLODE}} transforma uma tabela em linhas e texto. Salva como DWG, uma tabela é um objeto de tabela real que outros programas podem editar; salva como DXF, é um bloco que a desenha, e o CadCraft a abre de novo como tabela.

### TABLEDIT

Aliases: `TABLEEDIT`, `TABEDIT`; ou clique duas vezes em uma célula. Edita uma tabela.

- `Pick a cell to type in (Enter to finish) or [Row/Column/Size/Merge/Unmerge/Align/Height/Kind/CLear]`. Clique em uma célula, ou, com uma tabela selecionada, digite seu nome (`B3`: coluna B, linha 3; a linha de título é a linha 1). No navegador, uma caixa se abre sobre a célula: {{key:Enter}} mantém o texto, {{key:Tab}} vai para a próxima célula, {{key:Alt+Enter}} inicia uma nova linha, {{key:Esc}} deixa a célula como estava.
- Um texto que começa com `=` é uma fórmula: `=A3+B3`, `=B3*C3`, `=Sum(B3:B9)`, `=Average(B3:B9)`, `=Count(B3:B9)`, `=Min(…)`, `=Max(…)`, com `+ - * / ^`, colchetes e funções como `sqrt` e `round`. A célula mostra o valor; uma fórmula que cita a própria célula, uma célula fora da tabela ou uma célula sem número mostra `####` e a linha de comando diz por quê.
- `R` / `C`: `Insert` ou `Delete` linhas ou colunas em uma célula escolhida (quantas, e acima ou abaixo, à esquerda ou à direita). As fórmulas seguem as células que citam.
- `S`: a largura da coluna e a altura da linha. Uma linha nunca fica mais baixa que seu texto precisa. Uma tabela selecionada também tem um grip na borda de cada coluna e de cada linha.
- `M`: mescla de uma célula escolhida até outra; `U`: desfaz a mesclagem. `A`: alinhamento (`TL` superior esquerdo … `MC` centro médio … `BR` inferior direito). `H`: a altura do texto desta célula (0 = a do estilo). `K`: torna a linha um título, cabeçalho ou linha de dados. `CL`: esvazia a célula.
- Recusa uma tabela em camada bloqueada, apagar todas as linhas ou colunas, e uma mesclagem que cortaria outra célula mesclada ao meio.

### TABLESTYLE

Aliases: `TS`. Lista os estilos de tabela com quantas tabelas usa cada um, depois `Table style: [New/Set/Edit/Delete/Apply]`.

- Um estilo guarda a altura e o alinhamento do texto das linhas de título, cabeçalho e dados, a margem da célula, e quais bordas são desenhadas (externas, entre linhas, entre colunas).
- `N` cria um estilo a partir do atual e o torna atual; `S` define o estilo atual (novas tabelas o recebem); `E` edita um: as tabelas que o usam são redesenhadas; `A` dá às tabelas selecionadas o estilo atual; `D` apaga um (não Standard, não o atual; as tabelas que o usavam mantêm sua aparência).
- Os estilos são salvos com o desenho (DWG e DXF).

### TABLEEXPORT

Salva o que uma tabela mostra como arquivo CSV (uma fórmula como seu valor). `Select a table`, ou selecione uma antes. Células de texto que começam com `=`, `+`, `-` ou `@` recebem um `'` inicial para que uma planilha não as execute.

### TABLEPASTE

Aliases: `PASTETABLE`. Cria uma tabela a partir de células de planilha da área de transferência, depois pergunta o canto superior esquerdo. O mesmo que {{cmd:TABLE}} › `Paste`.

### DATALINK

Aliases: `DL`. `Data link: [New/List/Remove] <New>`. `N` pede um arquivo CSV, coloca uma tabela dele e lembra o nome do arquivo; `L` lista os links com seu arquivo, tamanho, quando foi lido e quantas tabelas o usam; `R` remove um link (suas tabelas continuam como tabelas comuns).

### DATALINKUPDATE

Aliases: `DLU`. Lê de novo o arquivo de um link de dados e preenche de novo as tabelas ligadas a ele (linhas e colunas são adicionadas ou removidas para corresponder). Um navegador não consegue abrir um arquivo sozinho, então ele pede que você escolha o arquivo de novo. Com vários links, pergunta qual.

### FIELD

Coloca um campo no desenho: um texto que se calcula sozinho. `Field: [Date/Filename/Sheet/Property/Object/Expression/Code] <Date>`:

- `D`: agora, ou a data salva, criada ou plotada, e um formato (`yyyy-MM-dd`, `d MMMM yyyy`, `HH:mm`). `F`: o nome do arquivo, com ou sem extensão. `S`: o número da folha, seu título, ou quantas folhas há. `P`: uma propriedade do desenho pelo nome (veja {{cmd:DWGPROPS}}). `O`: escolha um objeto, depois o que ler (área, comprimento, perímetro, raio, diâmetro, camada, nome, x, y, texto, rotação, cor) e as casas decimais. `E`: uma fórmula. `C`: um texto com códigos digitados como estão, como `Sheet %<sheetnumber>% of %<sheetcount>%`.
- Depois `Select a text, a table cell or a block with attributes to put it in (Enter: a new text)`: um texto escolhido recebe o campo acrescentado após o que contém; uma célula de tabela igualmente; uma referência de bloco pergunta qual atributo; {{key:Enter}} pede uma altura e um ponto para um novo texto.
- Na tela um campo tem um fundo cinza claro; uma plotagem e um PDF nunca o mostram. Digitar por cima do texto de um campo à mão encerra o campo. Um campo que não pode ser calculado mostra `####`.
- O campo de um objeto encontra seu objeto pela chave que o CadCraft guarda nos objetos (Configurações › CadCraft › Arquivos compatíveis com mesclagem); com as chaves desligadas, recusa.

### UPDATEFIELD

Aliases: `UPDATEFIELDS`. `Select the objects whose fields to update (Enter: every field) or [Settings]`. `S` define quando os campos se atualizam sozinhos: digite as letras de `O` abrir, `S` salvar, `P` plotar, `R` regenerar (todas as quatro para começar), ou `NONE`.

### DWGPROPS

Aliases: `DRAWINGPROPS`. Lista as propriedades do desenho, depois `Change: [Title/Subject/Author/Company/Keywords/coMments/cUstom/Remove/eXit]`. As seis primeiras são as que o painel {{ui:Detalhes do desenho}} mostra; `U` adiciona seu próprio nome e valor, `R` remove um. Os campos as leem (`%<prop:title>%`, `%<prop:Client>%`) e as acompanham de imediato. Recusa um nome personalizado que seja um dos embutidos ou que contenha `%`, `<`, `>`, aspas ou uma barra invertida.

## Paramétrico

Veja [Restringir um desenho](topic:constraints) e [Usar parâmetros e equações](topic:parameters). As restrições funcionam na guia {{ui:Modelo}}.

### GEOMCONSTRAINT e os comandos GC

Alias `GCON`: `Enter constraint type [Horizontal/Vertical/Perpendicular/PArallel/Tangent/Coincident/CONcentric/COLlinear/Symmetric/Equal/Fix] <Horizontal>`, depois os prompts desse comando.

- {{cmd:GCHORIZONTAL}}, {{cmd:GCVERTICAL}}: `Select an object [2Points] <2Points>`.
- {{cmd:GCPARALLEL}}, {{cmd:GCPERPENDICULAR}}, {{cmd:GCCOLLINEAR}}, {{cmd:GCCONCENTRIC}}, {{cmd:GCEQUAL}}, {{cmd:GCTANGENT}}: `Select first object`, `Select second object` (o segundo se move).
- {{cmd:GCCOINCIDENT}}: `Select first point [Object/Autoconstrain] <Object>`, `Select second point [Object] <Object>`.
- {{cmd:GCFIX}}: `Select point [Object] <Object>`.
- {{cmd:GCSYMMETRIC}}: `Select first object [2Points] <2Points>`, `Select second object`, `Select symmetry line`.

### DIMCONSTRAINT e os comandos DC

Alias `DCON`: `Select associative dimension to convert [LInear/Horizontal/Vertical/ALigned/ANgular/Radial/Diameter/Convert] <ALigned>`.

- {{cmd:DCLINEAR}}, {{cmd:DCHORIZONTAL}}, {{cmd:DCVERTICAL}}: `Specify first constraint point [Object] <Object>`, `Specify second constraint point`, `Specify dimension line location`, `Dimension text <d1=40>` (um número, uma expressão, ou `name=expression`).
- {{cmd:DCALIGNED}}: como acima, com `[Object/Point & line/2Lines]`.
- {{cmd:DCRADIUS}}, {{cmd:DCDIAMETER}}: `Select arc or circle`. {{cmd:DCANGULAR}}: `Select first line or arc`, `Select second line`.
- {{cmd:DCCONVERT}}: `Select dimensions to convert`.

### AUTOCONSTRAIN, DELCONSTRAINT, CONSTRAINTBAR, DCDISPLAY

- {{cmd:AUTOCONSTRAIN}}: `Select objects [Settings]`. `S` pergunta as tolerâncias de distância e de ângulo.
- {{cmd:DELCONSTRAINT}} (alias `DELCON`): `Select objects`; suas restrições são removidas.
- {{cmd:CONSTRAINTBAR}} (alias `CBAR`): `Select objects [Showall/Hideall]`, depois `[Show/Hide]`.
- {{cmd:DCDISPLAY}}: `Enter an option [Show/Hide]`.

### PARAMETERS e -PARAMETERS

{{cmd:PARAMETERS}} (aliases `PAR`, `PARAM`) abre o painel {{ui:Parâmetros}}. `-PARAMETERS`: `Enter an option [New/Edit/Rename/Delete/?] <?>`.

### SWBOUT

Alias `SWMACRO`. Baixa uma macro (.swb) que reconstrói o modelo como um único esboço restringido no SolidWorks. Veja [Mover esboços para outros modeladores de peças e de volta](topic:solidworks-sketches).

## Blocos

### ANNOSCALE

Aliases: `CANNOSCALE`. Informa a escala de anotação do desenho e quantos objetos anotativos ele contém, depois pergunta `New annotation scale`: digite `1:50`, `1:100`, `2:1`, um número sozinho (`50` é 1:50) ou o nome de uma das escalas próprias do desenho. Cada texto e cota anotativo é redimensionado para imprimir no mesmo tamanho na nova escala, em um único passo de desfazer; objetos que não são anotativos são deixados em paz, e também um objeto que mantém uma lista de escalas sem a nova (veja {{cmd:OBJECTSCALE}}). Veja [Unidades, papéis e escalas](topic:units-papers-scales#annotate-by-scale).

### OBJECTSCALE

Aliases: `OBJSCALE`. `Select annotative objects`, depois `Annotation scales of the selected objects [Add/Delete/Current scale/List/eXit] <Add>`. Um texto ou cota anotativo mantém uma lista de escalas de anotação. `Add` e `Delete` pedem uma escala (`1:50`, `2:1`, um número sozinho, ou o nome de uma escala própria do desenho); `Current scale` adiciona a escala de anotação do desenho; `List` imprime as escalas de cada objeto. Uma viewport cuja escala está na lista de um objeto mostra o objeto no tamanho que imprime a altura do papel dele nessa escala, na tela e nas plotagens. A última escala não pode ser apagada. Objetos que não são anotativos ficam de fora: ligue Anotativo em Propriedades antes. As listas são salvas em DWG e DXF como dados próprios do CadCraft. Veja [Unidades, papéis e escalas](topic:units-papers-scales#annotate-by-scale).

### ANNOALLVISIBLE

Aliases: `ANNOALL`. `Show annotative objects at all scales [ON/OFF]`. Ligado (como um desenho começa): um objeto anotativo também aparece em uma viewport, ou no modelo, cuja escala não está na lista dele, no tamanho que tem. Desligado: ele não aparece ali, e não pode ser escolhido no modelo. A troca é um passo de desfazer; não é guardada no arquivo.

### SCALELISTEDIT

Aliases: `SCALELIST`. `Scale list [Add/Edit/Delete/List/Reset]` até {{key:Enter}}. Add: `Scale name`, `Paper units`, `Drawing units`. Edit e Delete pedem o nome da escala. As escalas próprias do desenho entram nas listas de escalas de viewport e de plotagem e são salvas com o desenho. Veja [Unidades, papéis e escalas](topic:units-papers-scales#scales).

### SPLINE, SPLINEDIT e PEDIT

`SPLINE` (`SPL`): `First point of the spline [Method/Object] (Fit points)`. Fit: pontos pelos quais a curva passa; `Close`, `Undo`, depois `Start tangent` e `End tangent` (um ponto, ou {{key:Enter}}). Method › Control vertices pede um grau (1 a 5) e desenha a partir de um polígono de controle. Object transforma polilinhas em splines pelos seus vértices. `SPLINEDIT` (`SPE`): `[Fit data/Edit vertex/convert to Polyline/Open or Close/Reverse/Undo/eXit]`; Fit data `[Add/Delete/Move/Purge/Tangents/eXit]`; Edit vertex `[Add control point/Move/Weight/eXit]`. `PEDIT` (`PE`): `[Close/Open/Join/Width/Fit/Spline/Decurve/Ltype gen/Reverse/Undo/eXit]`, `M` para vários objetos; linhas, arcos e splines são oferecidos como polilinhas antes. Veja [Splines e polilinhas](topic:splines).

### BLOCK

Aliases: `B`, `BMAKE`.

- `Enter block name`. Se já existe: `Block "…" already exists. Redefine it? [Yes/No] <N>`.
- `Specify insertion base point`
- `Select objects`. Eles são substituídos por uma única referência ao novo bloco.

### WBLOCK

Aliases: `W`, `-WBLOCK`. Grava um bloco, alguns objetos ou o desenho inteiro como um novo arquivo DWG ou DXF. `WBLOCK source [Block/Entire drawing/Objects] <Objects>`:

- **Objects**: `Specify insertion base point` (ele se torna a origem do novo desenho), `Select objects`, depois `File format [DWG/DXF/R12 DXF]` e `File name for the new drawing`, depois `What to do with the objects [Retain/Convert to block/Delete]`. Convert os substitui por uma referência a um bloco com o nome do arquivo; Delete os remove.
- **Block**: `Block to write out`. Os próprios objetos do bloco, com seu ponto-base como origem, incluindo blocos aninhados.
- **Entire drawing**: cada objeto no espaço modelo. As folhas não são gravadas; use {{cmd:SAVEAS}} para uma cópia que as mantenha.

O novo arquivo contém apenas as camadas, tipos de linha, estilos de texto e de cota e blocos que seus objetos usam, e as unidades do desenho. A versão de um DWG é a que {{cmd:SAVEAS}} usou por último. No navegador o arquivo é baixado; no Studio abre-se a caixa de salvar.

### ATTDEF

Aliases: `ATT`, `DDATTDEF`, `-ATTDEF`; ou {{ui:Blocos}} › {{ui:Mais}} › {{ui:Definir atributo}}. Imprime os modos, depois `Enter an option to change (Enter when done) [Invisible/Constant/Preset]`, `Enter attribute tag name`, `Enter attribute prompt`, `Enter default attribute value` (`Enter attribute value` quando constante), `Specify start point of text`, `Specify text height`, `Specify rotation angle of text`. {{cmd:BLOCK}} leva as definições de atributo para o bloco.

### EATTEDIT e ATTEDIT

`EATTEDIT` (`DDATTE`, ou clique duas vezes em uma referência com atributos; {{ui:Blocos}} › {{ui:Mais}} › {{ui:Editar atributos}}): `Select a block reference with attributes`, depois a caixa {{ui:Editar atributos}}. `ATTEDIT` (`ATE`, `-ATTEDIT`): a mesma referência, depois `<prompt> (<TAG>) <value>` para cada atributo; {{key:Enter}} mantém um valor. Veja [Atributos](topic:attributes#see-and-change-the-values).

### ATTSYNC

`Update the attributes of which block's references [Name/Select/All] <Select>`. Valores mantidos; novos atributos recebem seu padrão, os removidos saem, as posições são redefinidas.

### BATTMAN

{{ui:Blocos}} › {{ui:Mais}} › {{ui:Gerenciador de atributos}}. A caixa de diálogo: bloco, atributos (etiqueta, solicitação, padrão, modos, ordem), {{ui:Atualizar as referências (valores mantidos)}}, {{ui:Aplicar}}.

### REFEDIT e REFCLOSE

{{ui:Blocos}} › {{ui:Mais}} › {{ui:Editar no local}}. `REFEDIT`: `Select the block reference to edit in place` (ou a seleção). `REFCLOSE`: `Save the changes to "…" [Save/Discard] <Save>`; {{ui:Salvar o bloco}} e {{ui:Descartar}} na barra fazem o mesmo. A edição inteira é um passo de desfazer. Veja [Atributos](topic:attributes#edit-a-title-block-where-it-is-refedit).

### PENPRESSURE

`[ON/OFF]`: se a pressão de um traço de caneta define a espessura de linha do que {{cmd:SKETCHFIX}} e {{cmd:SKETCHLIVE}} criam (ligada no início). Veja [Esboçar com caneta](topic:sketch-with-a-pen#pressure-sets-the-lineweight).

### OFFICESTANDARD

Alias: `OFFSTD`. Informa qual padrão de escritório está em vigor neste desenho e de onde vem: o registro próprio do desenho, o padrão compartilhado da sua equipe, ou suas Políticas Padrão (alturas de texto `all.anno.*`); sem nenhum, os tamanhos próprios do programa. `[Import/Layers/Title block/Clear/eXit]`: `Import` lê um `cc-office-standard` .json (o registro que o SuperCad e o BimCraft gravam) para este desenho, salvo com ele em DWG e DXF; `Layers` adiciona as camadas do escritório que o desenho não tem, em um passo de desfazer, e nunca remove uma; `Title block` lista os campos do escritório com os valores próprios deste desenho; `Clear` remove o registro próprio do desenho. As alturas de texto e cota anotativas seguem o padrão em vigor. Veja [Unidades, papéis e escalas](topic:units-papers-scales).

### BPARAMS

Aliases: `BPM`, `BLOCKPARAMS`. Abre o gerenciador de Parâmetros para o bloco no editor de blocos, o bloco da referência selecionada, ou o bloco que você nomear (`Block name`): parâmetros com fórmulas, vários parâmetros de visibilidade com seus estados, e os valores e estados próprios da referência selecionada. Veja [Seus próprios parâmetros e estados de visibilidade](topic:dynamic-blocks#your-own-parameters-and-visibility-states). `-BPARAMS` faz o mesmo na linha de comando: `[Parameter/Visibility/State/Assign/Reference/Done]`.

### PBLOCK

Aliases: `PARAMBLOCK`, `PBK`. Diz o que os parâmetros de um bloco fazem, para o bloco no editor de blocos, o bloco da referência selecionada, ou o bloco que você nomear. `What to add [Stretch/Move/Rotate/sCale/mIrror/Array/Polar/Grip/Table/Values/remove/Done]`: cada ação pede seus objetos (no editor de blocos; {{key:Enter}} pega todos os objetos), seus pontos, e fórmulas sobre os parâmetros. Crie os parâmetros antes com {{cmd:BPARAMS}}. Veja [Blocos paramétricos](topic:parametric-blocks#make-your-own).

### PBEXPORT

Alias: `PBX`. Grava um bloco e seus parâmetros como arquivo de item da Biblioteca (`name.item.json`): pede um nome, um tipo, uma categoria da Biblioteca e uma frase sobre ele. O desenho deve estar em milímetros. Veja [Blocos paramétricos](topic:parametric-blocks#share-one).

### BEDIT e BCLOSE

`BE`; ou {{ui:Blocos}} › {{ui:Mais}} › {{ui:Editar bloco}}. `Enter block name to edit <the selected reference's block>` abre o editor de blocos. `BCLOSE` pergunta `Close the block editor on "…" [Save/Discard] <Save>`; a faixa {{ui:Salvar bloco}} e {{ui:Descartar alterações}} fazem o mesmo. Tudo feito no editor é um passo de desfazer.

### BCONSTRUCTION

Alias: `BCONS`; ou {{ui:Blocos}} › {{ui:Mais}} › {{ui:Geometria de construção}}. Funciona dentro do editor de blocos ({{cmd:BEDIT}}). Selecione objetos (uma seleção que você já fez é usada), depois `Make them [Construction/Normal] <Construction>`. Objetos de construção são auxílios de desenho para o bloco: o editor os mostra cinza e tracejados, e o bloco colocado não os desenha, escolhe, encaixa, plota nem conta. {{cmd:BCLOSE}} os mantém com o bloco, e o próximo {{cmd:BEDIT}} os traz de volta. `Normal` os torna objetos comuns de novo. Salvos em DWG como objetos ocultos marcados com os dados estendidos próprios do CadCraft (outros programas não os desenham, e o CadCraft os devolve como geometria de construção); em DXF apenas a marca é mantida, então outros programas os mostram como objetos comuns. Veja [Blocos dinâmicos](topic:dynamic-blocks).

### VIEWBASE

Alias: `FLATSHOT`. Uma vista 2D plana dos sólidos da guia 3D: `View [Front/Top/Right/Left/BAck/BOttom/Iso]`, `Hidden lines [Show/Hide]`, uma escala (`1:20`, `2:1`; {{key:Enter}} escolhe a que cabe na folha), depois o centro da vista. Uma única referência de bloco, arestas visíveis em VIEW-VISIBLE, ocultas tracejadas em VIEW-HIDDEN. Veja [Vistas planas em uma folha](topic:3d-solids#flat-views-on-a-sheet).

### PUBLISH

Aliases: `-PUBLISH`; ou {{ui:Todas as folhas em um PDF}} na caixa {{ui:Plotar em PDF}}. `Sheets to plot [All/Some]`: {{key:Enter}} plota cada folha, `S` pede nomes separados por vírgulas. Um único PDF, uma página e um marcador por folha, com uma camada PDF por camada do desenho. Veja [Cada folha em um único PDF](topic:plot-pdf#every-sheet-in-one-pdf).

### SHEETSET

Aliases: `SSM`, `SHEETSETMANAGER`. Leva você à seção {{ui:Conjunto de folhas}} do painel esquerdo: folhas de vários desenhos, numeradas e tituladas, com suas legendas preenchidas a partir do conjunto, publicadas como um único PDF. Veja [Conjuntos de folhas](topic:sheet-sets).

### XATTACH, XREF

{{cmd:XATTACH}} (`XA`): escolha um DWG ou DXF, depois seu ponto de inserção. {{cmd:XREF}} (`XR`, `-XREF`): `Linked drawings [?/Attach/Reload/Bind/Detach] (Enter: ?)`; com mais de um link, escolha uma de suas referências ou digite `N` e seu nome. Veja [Desenhos vinculados](topic:files#linked-drawings-external-references).

### COUNT

Aliases: `BCOUNT`; ou {{ui:Blocos}} › {{ui:Mais}} › {{ui:Contar blocos}}. `Select a block reference to count, or [All/Export] (Enter: All)`: um clique seleciona e conta cada referência desse bloco neste espaço; {{key:Enter}} ou `A` lista todas; `E` depois `C` (contagens) ou `A` (atributos) baixa um CSV. Veja [Contar blocos e exportar uma tabela](topic:blocks#count-blocks-and-export-a-schedule).

### INSERT

Aliases: `I`, `DDINSERT`.

- `Enter block name or [File/Library] <last block>` (maiúsculas e minúsculas não importam). `F` pede um DWG ou DXF, depois o desenho inteiro ou um de seus blocos; um nome já usado pergunta {{ui:Manter os existentes}} ou {{ui:Renomear}}. `L` abre o painel da biblioteca.
- `Specify insertion point [Scale/Rotate]`. `S` pede `Specify scale factor`, `R` pede `Specify rotation angle`; ambos são lembrados.
- Quando o bloco já está ao lado de objetos que se repetem em outro lugar sem ele, uma linha diz quantos lugares são sugeridos e o prompt ganha `suGgested`: `G` os mostra; clique perto de um para colocar o bloco ali, `A` para todos, {{key:Enter}} para voltar. Eles pegam a rotação de seus vizinhos e os valores padrão dos atributos. Desenhos com mais de 20.000 objetos no espaço aberto não são pesquisados.
- Depois `Enter <prompt> (<TAG>) <default>` para cada atributo que o bloco pede. Veja [Atributos de bloco](topic:attributes).

### LIBRARY

Aliases: `LIB`. Abre o painel da biblioteca: colocar itens, verificar atualizações, créditos da biblioteca. Sem perguntas. Veja [Inserir de um arquivo ou da biblioteca](topic:insert-from-file-and-library).

### STEELMEMBER

Aliases: `SMEMBER`; ou {{ui:Barra 3D}} na guia {{ui:Padrão}} da biblioteca. `Section size <W12x26>` (como a guia a lista), depois `Start point [Column]` e `End point`: uma peça sólida na guia 3D entre os dois pontos, apoiada no chão. `C` pede o ponto-base do pilar e sua altura. Um passo de desfazer. Veja [Colocar perfis de aço e peças padrão](topic:steel-and-standard-parts).

### PARTSLIST

Aliases: `PLIST`. `Top left corner of the parts list`, depois `Text height <2.5>`: desenha uma tabela de cada peça padrão e perfil de aço colocado a partir da biblioteca (números de item, quantidade, peça, norma, tamanho, comprimento, material, massa). Um passo de desfazer. Veja [Colocar perfis de aço e peças padrão](topic:steel-and-standard-parts#make-a-parts-list).

### PURGE

Aliases: `PU`. Remove definições de bloco que nada usa. Sem perguntas.

### DELBLOCKS

Ou {{ui:Blocos}} › {{ui:Mais}} › {{ui:Excluir blocos}}. `Select block to delete [Name/eXit]`: escolha uma referência de bloco, ou `N` para a lista de blocos com um filtro (escolha vários), ou `X` / {{key:Enter}} para encerrar. Cada referência vai embora — no modelo, em cada folha e dentro de outros blocos — e depois a definição, e a linha de comando informa o que foi apagado e o que não pôde ser. Blocos sem nome e desenhos vinculados não são oferecidos. O prompt volta para o próximo bloco; o comando inteiro é um passo de desfazer.

### PASTEBLOCK

{{cmd:PASTEBLOCK}} cola o que você copiou ({{cmd:COPYCLIP}}, {{cmd:COPYBASE}}) como um bloco: escolha o ponto de inserção e uma referência a um novo bloco vai para ali, selecionada. O bloco recebe um nome próprio (`A$C` e um número); {{cmd:RENAME}} lhe dá o seu. Um passo de desfazer remove a referência e o bloco.

### BLOCKREPLACE

{{cmd:BLOCKREPLACE}} pede o bloco a substituir e o bloco que o substituirá (`?` lista os blocos), depois altera cada referência no modelo, em cada folha e dentro de outros blocos. Cada referência mantém seu lugar, escala, rotação, camada e os valores dos atributos que os dois blocos têm; atributos que só o novo bloco tem começam com os padrões, e informa quais valores foram descartados. Quando nada mais usa o bloco antigo, oferece removê-lo. Recusa desenhos vinculados e um substituto que colocaria um bloco dentro de si mesmo. Um passo de desfazer.

### MINSERT

{{cmd:MINSERT}} coloca um bloco em linhas e colunas de uma só vez: nome do bloco, ponto de inserção, escala, rotação, número de linhas e colunas, e as distâncias entre elas. O conjunto inteiro gira com a rotação. Cada um é uma referência própria (no máximo 10.000), então qualquer um pode ser movido ou apagado depois.

### BLOCKSPALETTE

Aliases: `BLOCKSPAL`; ou {{ui:Blocos}} › {{ui:Mais}} › {{ui:Painel de blocos}}. Mostra o painel {{ui:Blocos}} com o cursor no filtro. Cada bloco tem uma pequena imagem; os colocados mais recentemente vêm primeiro. Os dois botões ao lado do filtro alternam entre uma lista e uma grade de imagens. Clique em uma imagem (ou em {{ui:Inserir}}) para colocar o bloco com {{cmd:INSERT}}, ou arraste-a sobre o desenho para colocá-lo onde soltar.

{{ui:Bibliotecas}}, sob a lista: {{ui:Adicionar um desenho}} pega um arquivo DWG ou DXF seu e lista seus blocos com imagens, e o desenho inteiro como um bloco. Colocar um deles copia sua definição (e os blocos que ele aninha, e suas camadas) para este desenho, como faz a opção `File` de {{cmd:INSERT}}; um bloco que já está aqui com a mesma definição é usado sem perguntas, e um de mesmo nome que difere pergunta {{ui:Manter os existentes}} ou {{ui:Renomear}}. Em um navegador o arquivo permanece até a página ser fechada. No CadCraft Studio, {{ui:Adicionar uma pasta}} lista os desenhos de uma pasta, cada um aberto ao ser clicado, e arquivos e pastas são lembrados. O pequeno x remove uma biblioteca da lista; o arquivo não é alterado. A {{ui:Biblioteca}} compartilhada é outra coisa: veja [Inserir de um arquivo ou da biblioteca](topic:insert-from-file-and-library).

### BCONVERT

Ou {{ui:Blocos}} › {{ui:Mais}} › {{ui:Converter repetições em blocos}}. Encontra geometria que se repete e transforma cada cópia em uma referência a um único bloco.

- `Select the objects that repeat, or [Block]`: os objetos de uma cópia. `B` nomeia um bloco existente, para encontrar cópias soltas de seus objetos.
- `A copy may be: mirrored = No, scaled = No; layer, color, linetype and lineweight = Match … [Mirrored/Scaled/Properties]`: `M`, `S` e `P` alternam o que conta como cópia; {{key:Enter}} pesquisa. As configurações são lembradas.
- `Name for the new block <Block1>`, depois `Specify the block's base point` ({{key:Enter}} usa o canto inferior esquerdo da seleção).
- Informa quantos outros conjuntos de objetos têm a mesma geometria, destaca tudo o que substituiria, e pergunta `Yes/No`.

Uma cópia são os mesmos objetos movidos e girados em qualquer ângulo (e espelhados ou escalados por um fator quando isso estiver ligado): cada objeto deve ter seu correspondente, com a precisão de uma milionésima parte do tamanho da seleção. Cada referência recebe sua própria rotação e escala (uma espelhada, uma escala Y negativa), e a camada que os objetos compartilhavam. Objetos em camadas bloqueadas são deixados em paz e contados. Pesquisa o espaço aberto (o modelo ou a folha aberta). Uma pesquisa muito grande para em um limite de trabalho e informa isso. Um passo de desfazer.

### BSEARCH

Ou {{ui:Blocos}} › {{ui:Mais}} › {{ui:Encontrar blocos}}. `Find blocks by [Name/Attribute/Geometry] <Name>`:

- `N`: parte de um nome de bloco, ou um padrão com `*` e `?`. Lista cada bloco com suas referências aqui e no desenho inteiro.
- `A`: um valor de atributo, ou `TAG=value`. Lista os blocos cujas referências o contêm, com os valores encontrados. Atributos constantes contam.
- `G`: selecione objetos, ou uma referência de bloco, e os blocos cuja forma é pelo menos 85% semelhante são listados, o melhor primeiro. Tamanho, rotação e espelhamento não contam. A medida compara as distâncias entre pontos espalhados ao longo dos contornos, então encontra semelhantes; use {{cmd:BCONVERT}} para encontrar cópias exatas.

As referências encontradas no espaço aberto são selecionadas, prontas para o próximo comando.

### BREPLACE

Ou {{ui:Blocos}} › {{ui:Mais}} › {{ui:Substituir blocos}}. `Replace [Selected/All]`: `S` substitui as referências de bloco que você seleciona pelo bloco que você nomeia; `A` pede um bloco e seu substituto e altera cada referência, como {{cmd:BLOCKREPLACE}} faz (o mesmo código). Uma referência mantém seu lugar, escala, rotação, camada e os valores de atributos que os dois blocos têm; valores para os quais o novo bloco não tem lugar são descartados e informados. `?` lista os blocos. Um passo de desfazer.

### DATAEXTRACTION

Aliases: `EATTEXT`, `DX`; ou {{ui:Blocos}} › {{ui:Mais}} › {{ui:Extração de dados}}. Lista blocos, seus atributos e propriedades de objetos como uma tabela ou um arquivo CSV.

- Trabalha sobre a seleção, ou pergunta `Select objects (Enter: everything in this space)`.
- `List: [Blocks/Objects/All]` quando a seleção tem os dois. Blocos sem nome, tabelas e listas de materiais nunca são listados.
- Imprime as colunas para escolher (nome, tipo, camada, X, Y, rotação, escala, comprimento, área, cor, tipo de linha, espaço, e uma por etiqueta de atributo), depois `Columns, by name or number with commas between`. {{key:Enter}} escolhe as marcadas com estrela: o nome e cada atributo para blocos; tipo, camada e comprimento para objetos.
- `Put identical rows together with a count? [Yes/No] <Yes>`, depois `Put the list in a: [Table/Csv] <Table>`. Uma tabela é uma tabela comum ({{cmd:TABLEDIT}} a edita) e não é ao vivo: execute o comando de novo quando o desenho mudar.
- Recusa uma coluna que não está na lista. Uma tabela comporta 1.999 linhas de dados; um arquivo CSV comporta todas.

### COUNTTABLE

Conta as referências de bloco da seleção (ou do espaço aberto) e coloca as contagens em uma tabela (`Block`, `Count`) ou em um arquivo CSV. Para uma contagem que segue o desenho sozinha, veja {{cmd:BOMTABLE}}.

## Folhas e plotagem

### LAYOUT

Aliases: `LO`, `NEWLAYOUT`; ou o botão {{ui:+}} sob o desenho. Uma nova folha com moldura, legenda e uma viewport, em ISO A3 (ou Tabloide para desenhos em polegadas ou pés). Sem perguntas.

### MVIEW

Aliases: `MV`. Somente em uma folha ({{cmd:VPORTS}} em uma folha faz o mesmo).

- `Specify corner of viewport [Polygonal/Object]`, `Specify opposite corner`. A viewport mostra o modelo inteiro em uma escala padrão.
- `P` (Poligonal): clique nos cantos do contorno (`Undo`, `Close`), {{key:Enter}} ao terminar. Recusa menos de três cantos.
- `O` (Objeto): `Select a closed object for the viewport's outline`: uma polilinha fechada, um círculo ou uma elipse na folha. A viewport assume a forma dele (curvas como pequenos trechos retos); o objeto permanece como estava. Recusa um objeto que não esteja fechado.

### VPCLIP

Recorta uma viewport que já está na folha. `Select viewport to clip` (ou selecione-a antes), depois `Select the object to clip to [Polygonal/Delete]`:

- Clique em uma polilinha fechada, círculo ou elipse, ou {{key:Enter}} (ou `P`) para clicar nos cantos de um polígono.
- `D` (Delete, oferecido quando a viewport está recortada) a torna um retângulo de novo: a caixa ao redor do contorno que tinha.
- O que a viewport mostra não se move no papel, e sua escala permanece. O modelo é desenhado e plotado somente dentro do contorno, e a moldura o segue. Um passo de desfazer.
- Uma viewport recortada tem um grip em cada canto do contorno, além do centro e dos quatro cantos da sua caixa (arrastar um canto da caixa estica o contorno junto). Propriedades mostra Contorno: Retângulo, ou Recortado com o número de cantos.
- Arquivos DWG e DXF 2000 mantêm o contorno para o CadCraft. Outros programas abrem a viewport como o retângulo ao redor dela; DXF R12 mantém apenas o retângulo.
- Na guia do modelo, informa que as viewports ficam em folhas.

### VPORTS

Aliases: `VIEWPORTS`. {{cmd:SPLIT}} é o mesmo também a partir de uma folha, e {{ui:Vista}} › {{ui:Mais}} › {{ui:Dividir lado a lado}}, {{ui:Dividir empilhado}}, {{ui:Quatro painéis}}, {{ui:Um painel}} executam isso. No modelo: `Enter number of panes [SIngle/2/3/4] <3>`; `2` pergunta `[Horizontal/Vertical] <Vertical>` (Vertical = lado a lado), `3` pergunta `[Left/Right] <Right>` (onde fica o painel grande). Cada painel mantém sua própria vista e espaço; um clique torna um painel ativo. Em uma folha é {{cmd:MVIEW}}. Veja [Dividir a tela](topic:split-screen).

### OPENING

Sem aliases. `Pick a door or window in a wall`: a parede e essa abertura são selecionadas (clicar em uma abertura faz o mesmo), e Propriedades mostra a abertura em sua própria página: tipo, largura, posição, batente, folha, sentido, abertura, ângulo, montantes, travessa, peitoril. Clique na parede sólida para voltar à parede. Veja [Desenhar paredes, portas e janelas inteligentes em 2D](topic:walls-2d).

### OPENINGMODE

Sem aliases. `Follow` (o padrão) ou `Stay`: o que as portas e janelas de uma parede fazem quando você a estica. Follow mantém sua distância do início da parede; Stay mantém seu lugar no desenho, a menos que tenham sido escolhidas junto com a parede. A escolha fica neste navegador.

### VPVIEW

Sem aliases. Somente em uma folha.

- `Select viewport` (pulado se uma já estiver selecionada), depois no modelo: `Specify first corner of the window to show`, `Specify opposite corner`.

### MAKEVIEWPORT

Aliases: `MKVP`; ou clique com o botão direito em um retângulo no modelo e escolha {{ui:Criar viewport}}. Cria uma viewport em uma folha a partir de uma janela do modelo.

- A janela: o retângulo (ou um objeto qualquer) já selecionado, senão `Click one corner of the window to show (or Object)` e `Click the opposite corner`.
- `Which sheet? Type its name or number, or New`: uma nova folha tem moldura e legenda e apenas esta viewport.
- `Scale`: `1:50`, um nome padrão ou um número; {{key:Enter}} escolhe a maior escala padrão na qual a janela cabe na folha.
- Em uma folha existente: `Click where the viewport's center goes on the sheet, or press Enter to center it`.
- A viewport tem o tamanho da janela vezes a escala e olha para o centro da janela. Se for maior que a área de desenho da folha, é criada e o histórico informa isso. Um passo de desfazer. Veja [Configurar uma folha](topic:sheets-and-viewports).

### UCS

Sem aliases. Um sistema de coordenadas próprio; não é uma edição. `Specify origin of UCS [NAmed/OBject/Previous/World/Z/3point] <World>`: um ponto é uma nova origem, depois `Specify point on X-axis (Enter keeps the angle)`. `Z`: `Specify rotation angle about Z axis <90>`. `3`: origem, um ponto no eixo X positivo, um ponto no lado Y positivo. `OB`: `Select object to align UCS`. `NA`: `[Restore/Save/Delete/?]` e um nome. A vista gira para que o novo eixo X fique nivelado. Veja [Girar a vista e usar suas próprias coordenadas](topic:ucs-and-turned-view).

### PLAN

Sem aliases. `Enter an option [Current ucs/Ucs/World] <Current ucs>`: gira a vista do painel ativo para que o eixo X desse UCS (ou do mundo) fique nivelado. Nada no desenho se move.

### TURNLEFT, TURNRIGHT, TURNWORLD

Sem aliases; ou {{ui:Vista}} › {{ui:Mais}} › {{ui:Girar a vista 90° para a esquerda}}, {{ui:Girar a vista 90° para a direita}}, {{ui:Voltar ao global}}. O mesmo que `UCS Z -90`, `UCS Z 90` e `UCS W`, com a vista acompanhando.

### VPLAYER

Sem aliases. Em uma folha, ou dentro de uma viewport. `Enter an option [?/Freeze/Thaw/Reset/Vpvisdflt]`: `F`, `T`, `R` pedem nomes de camadas (vírgulas, curingas `*` e `?`), depois as viewports `[All/Select/Current] <Current>`; Reset devolve cada camada ao padrão "congelada em novas viewports"; `V` define esse padrão (`[Frozen/Thawed]`), que {{cmd:MVIEW}} usa. `?` lista as camadas congeladas na viewport atual. A coluna de viewport do painel Camadas faz o mesmo para uma viewport. Veja [Congelar uma camada em uma viewport](topic:sheets-and-viewports#freeze-a-layer-in-one-viewport).

### MSPACE

Aliases: `MS`; ou clique duas vezes dentro de uma viewport. Somente em uma folha. Trabalha no modelo por meio de uma viewport: a selecionada, a única na folha, ou `Click inside the viewport to work in`. Deslocar e dar zoom lá dentro muda a vista da viewport (uma com exibição bloqueada mantém a vista e a folha se move no lugar); a nova vista é gravada como um passo de desfazer. Veja [Trabalhar no modelo por meio de uma viewport](topic:sheets-and-viewports#work-on-the-model-through-a-viewport).

### PSPACE

Aliases: `PS`; ou clique duas vezes fora da viewport, ou clique em uma guia sob o desenho. Volta à folha.

### PLOT

Aliases: `PRINT`, `PUBLISH`, `EXPORTPDF`; ou {{key:Mod+P}}. Abre a caixa de diálogo {{ui:Plotar em PDF}}. Veja [Plotar em PDF](topic:plot-pdf).

### HTMLOUT

Alias: `WEBPAGE`. Abre a caixa de diálogo {{ui:Plotar em PDF}}, em que {{ui:Baixar página da web}} salva a folha ou o modelo plotado como um único arquivo `.html` que abre offline em qualquer navegador. Veja [Salvar como página da web](topic:plot-pdf#save-as-a-web-page).

### PLOTSTYLES

Aliases: `STYLESMANAGER`, `PSTABLES`; ou {{ui:Editar tabelas…}} na caixa {{ui:Plotar em PDF}}. Abre {{ui:Tabelas de estilos de plotagem}}: como cada cor imprime (cor, cinza, tinta, espessura de linha), mantido com o desenho. {{ui:Nova tabela nomeada}} cria uma tabela de estilos com nomes (uma camada ou um objeto escolhe um estilo); {{ui:Importar…}} lê um arquivo `.json`, `.ctb` ou `.stb`; {{ui:Exportar arquivo de plotter}} grava um `.ctb` ou `.stb`; {{ui:Somente cores usadas neste desenho}} oculta as cores que nada no desenho plota. Veja [Tabelas de estilos de plotagem](topic:plot-pdf#plot-style-tables) e [Estilos de plotagem nomeados](topic:plot-pdf#named-plot-styles).

### PAGESETUP

Aliases: `PSETUP`; também {{ui:Conjuntos}} › {{ui:Mais}} › {{ui:Configuração de página}} e {{ui:Gerenciar…}} na caixa {{ui:Plotar em PDF}}. Abre o gerenciador de configurações de página: conjuntos nomeados de opções de plotagem (papel, o que plotar, escala, deslocamento, tabela de estilos de plotagem, espessura de linha) mantidos no desenho.

- {{ui:Novo…}} cria um, {{ui:Modificar…}} o altera (ou clique duas vezes na linha), {{ui:Excluir}} o remove, {{ui:Definir como atual}} faz dele o que a folha aberta (ou o modelo, na guia Modelo) plota. Cada folha mantém a sua configuração atual.
- {{ui:Copiar de um desenho…}} lê um arquivo DXF ou DWG e adiciona as configurações de página que ele contém (um nome já existente recebe "(2)"; um tamanho de papel próprio vem junto).
- {{ui:Tamanhos de papel que você adicionou}} lista tamanhos de papel próprios: um nome, uma largura e altura em milímetros e as margens que a impressora não consegue imprimir. Eles aparecem em todas as listas de papel. Um papel que uma configuração usa não pode ser removido.
- Arquivos DWG e DXF 2000 mantêm a configuração de cada folha como as próprias configurações de plotagem da folha, e as nomeadas como objetos de configuração de página, para que outros programas as leiam. DXF R12 não tem lugar para elas: o CadCraft mantém uma cópia própria ali.
- Um passo de desfazer cada. Veja [Plotar em PDF](topic:plot-pdf#page-setups).

### CHSPACE

{{cmd:CHSPACE}} move objetos entre uma folha e o modelo por meio de uma viewport, escalados e girados para parecerem iguais do outro lado. Em uma folha, selecione objetos e eles vão para o modelo (escolha a viewport quando a folha tiver mais de uma). Enquanto você trabalha no modelo por meio de uma viewport ({{cmd:MSPACE}}), os objetos selecionados vão para a folha. Informa quantas vezes maiores ou menores eles ficaram. As viewports permanecem na sua folha. Um passo de desfazer.

### ISODRAFT

{{cmd:ISODRAFT}} liga ou desliga o desenho isométrico `ON` ou `OFF`, ou vai direto para os planos `Left`, `Top` ou `Right`. Enquanto estiver ligado: Orto ({{key:F8}}) mantém as linhas nos dois eixos do plano (esquerdo: 90° e 150°; superior: 30° e 150°; direito: 30° e 90°), o rastreamento polar ({{key:F10}}) segue os mesmos eixos, o snap na grade ({{key:F9}}) usa a grade isométrica, e a grade ({{key:F7}}) é desenhada com linhas a 30°, 90° e 150°. {{cmd:ELLIPSE}} ganha `Isocircle`: dê um centro e um raio (ou `Diameter`) e ele desenha a elipse que um círculo mostra no plano atual. O desenho continua plano: estes são auxílios para desenhar uma vista pictórica, não um modelo 3D. A configuração vale para esta sessão e não é salva no arquivo.

### ISOPLANE

{{cmd:ISOPLANE}} escolhe o plano em que o desenho isométrico trabalha: `Left`, `Top` ou `Right`. Enter vai para o próximo plano. Enquanto o desenho isométrico estiver ligado, {{key:F5}} faz o mesmo no meio de um comando; enquanto estiver desligado, {{key:F5}} fica com o navegador.

## Consulta

### CAL

Imprime o valor de um cálculo, como seria lido em qualquer lugar onde um comprimento é digitado.

- `Expression`: digite, por exemplo `12'6"+3/4"` ou `(24'-0")/3`, e pressione {{key:Enter}}. O CadCraft imprime `= 12'-6 3/4"   (150.75 drawing units)`. Veja [Aritmética em um valor digitado](topic:coordinate-entry#arithmetic-in-a-typed-value).

### DIST

Aliases: `DI`; ou {{ui:Vista}} › {{ui:Mais}} › {{ui:Medir distância}}.

- `Specify first point`, `Specify second point`. Imprime distância, ângulo, Delta X e Delta Y.

### AREA

Aliases: `AA`; ou {{ui:Vista}} › {{ui:Mais}} › {{ui:Área}}. Imprime a área e o perímetro.

- `Specify first corner point [Object/Add area/Subtract area] <Object>`
  - Clique ou digite cantos; em `Specify next point (Enter closes) [Undo]` pressione {{key:Enter}} para fechar o contorno. `U` desfaz o último canto.
  - {{key:Enter}} ou `O`, depois `Select object`: um círculo (imprime a circunferência), uma elipse, uma polilinha (uma aberta é fechada por uma linha reta para a área, e seu comprimento é impresso) ou uma hachura (furos são descontados).
  - `A` (Adicionar área) e `S` (Subtrair área) mantêm um total acumulado: o prompt começa com `(ADD mode)` ou `(SUBTRACT mode)`, cada área é somada ou descontada, e `Total area = …` é impresso após cada uma. Nesses modos `O` escolhe objetos até {{key:Enter}}, e {{key:Enter}} no primeiro prompt encerra o comando.

### MEASUREGEOM

Aliases: `MEA`. `Enter an option [Distance/Radius/Angle/ARea] <Distance>`; após cada medição pergunta de novo, com `eXit` como padrão.

`Quick` mede ao redor do ponteiro enquanto você o move: a distância até o objeto mais próximo à direita, acima, à esquerda e abaixo (ao longo dos eixos do UCS atual), desenhada enquanto você se move, e o ângulo onde dois desses vizinhos são retos e se encontram. Um clique escreve as quatro distâncias, a largura e altura livres e os ângulos no histórico; Enter volta às opções. Lê o que está na tela.

- `D`: dois pontos, como {{cmd:DIST}}.
- `R`: `Select arc or circle`; imprime o raio e o diâmetro.
- `A`: um arco (seu ângulo incluído), uma linha e depois uma segunda linha (o ângulo entre elas, para as extremidades distantes), ou {{key:Enter}} e três pontos (vértice, depois as duas extremidades).
- `AR`: como {{cmd:AREA}}, uma área.

### ID

Sem aliases. `Specify point`; imprime seu X e Y.

### LIST

Aliases: `LI`, `LS`. `Select objects`; imprime o tipo, a camada e as principais medidas de cada objeto.

### MASSPROP

{{cmd:MASSPROP}} dá as propriedades de seção das regiões e dos objetos fechados que você seleciona, tomados em conjunto: área, perímetro, caixa delimitadora, centroide, momentos de inércia em torno dos eixos X e Y que passam pela origem, o produto de inércia, raios de giração, os mesmos momentos em torno do centroide, e os momentos principais com as direções de seus eixos. Furos em uma região contam como furos. As cifras estão em unidades do desenho e são exatas para contornos feitos de linhas e arcos; elipses e splines são medidas como pequenos segmentos retos, e isso é informado. Depois do relatório, pergunta se deve gravá-lo em um arquivo de texto. Objetos que não estão fechados são deixados de fora, e o comando informa quantos.

## Vista, arquivo e outros

### ZOOM

Aliases: `Z`.

- `Specify corner of window, enter a scale factor (nX) [Extents/All/Window/Previous/Scale/Center]`. Clique em dois cantos para uma janela. `E`, `A` ou Enter: o desenho inteiro.
- `P` (Anterior, ou {{ui:Anterior}} na barra de ferramentas) volta à vista anterior, até 10 vistas por guia; uma sequência de passos da roda ou um deslocamento conta como uma vista.
- Um número como `2`, `2x` ou `0.5x` (ou `S` e depois o número) dá zoom de entrada ou de saída por esse fator em torno do meio da tela.
- `C` pede `Specify center point` e `Enter height or magnification (nX)`.

### PDFATTACH, PDFIMPORT e os comandos PDF

Aliases: `PDFATT` para {{cmd:PDFATTACH}}, `PDFIM` para {{cmd:PDFIMPORT}}. {{cmd:PDFATTACH}} coloca uma página PDF sob o desenho (arquivo, página, ponto de inserção, escala, rotação); {{cmd:PDFIMPORT}} transforma linhas, curvas, preenchimentos e textos de uma página em objetos do desenho, em camadas com o nome do PDF, em tamanho verdadeiro, em uma escala digitada, ou escalados a partir de dois pontos e uma distância real. {{cmd:PDFCLIP}} recorta um subjacente, {{cmd:PDFADJUST}} define esmaecimento, contraste, monocromático ou o desliga, {{cmd:PDFLAYERS}} liga e desliga as camadas do próprio PDF, e {{cmd:PDF}} informa ao CadCraft de novo os arquivos que os subjacentes de um desenho usam. Veja [Subjacentes PDF](topic:pdf-underlay).

### AUTOCOMPLETE

Alias: `AUTOC`. Completar automaticamente o desenho: sem comando em execução, um fantasma cinza mostra o que os padrões do próprio desenho indicam como próximo. {{cmd:AUTOCOMPLETE}} o liga com `On` ou `Off` (também em Configurações › CadCraft) ou `Show` o que ele sugeriria agora. **Tab** desenha o fantasma como um passo de desfazer; **Esc** o dispensa até o desenho mudar. Ele encontra três coisas nos objetos mais novos: a próxima cópia de algo desenhado duas ou mais vezes em um passo regular (montantes, pilares, espelho e piso de uma escada), os próximos degraus de uma escada em polilinha, e o lado que falta em uma sala ou cadeia de paredes. No meio de {{cmd:LINE}} ou {{cmd:PLINE}} o fantasma é o **próximo ponto**: o próximo degrau de uma escada (espelho, piso, espelho…), o quarto canto de um retângulo, o ponto que o fecha, ou mais um passo igual. Aproxime o cursor dele e pressione **Tab**, como se tivesse clicado ali; continue ou pressione Enter. Calculado neste computador por regras, sem modelo.

### AUTOSHEET

Alias: `ASH`. Folhas que se organizam sozinhas. {{cmd:AUTOSHEET}} pega as partes do desenho (suas vistas nomeadas, ou as partes separadas do modelo, ou o modelo inteiro), escolhe um tamanho de papel (ou o que você der), dá a cada parte uma escala padrão (uma escala para todas, ou a maior que cada uma comporta) e coloca as vistas em linhas em novas folhas, com uma legenda e uma legenda de texto (nome e escala) sob cada uma. O que não cabe em uma folha ganha uma folha própria. Um passo de desfazer. Calculado neste computador por regras, sem modelo.

### PHOTOSKETCH

Alias: `PSK`. Foto de esboço para desenho. Escolha uma foto (JPEG, PNG ou TIFF) de um esboço à mão em uma folha de papel. {{cmd:PHOTOSKETCH}} encontra os quatro cantos da folha, endireita a perspectiva, aceita o tamanho de papel que você informar (`Paper`, ou o padrão mais próximo) e a `Scale` do esboço (1 : n), depois traça as linhas da caneta em linhas, arcos e círculos, com uma camada para cada cor de caneta (preto, vermelho, azul, verde). Se não conseguir encontrar a borda do papel, usa a foto inteira como folha e informa isso. Os textos são deixados de fora. Um passo de desfazer. Feito neste computador com processamento de imagem clássico, sem modelo, nada enviado a lugar nenhum. Veja também os comandos de desenho digitalizado.

### AUTODIM

Alias: `ADIM`. Autocotagem por regras. {{cmd:AUTODIM}} cota os objetos selecionados (ou o desenho inteiro) a partir de suas bordas niveladas e aprumadas: uma cadeia de cotas ao longo dos lados que você escolher (`Sides`), uma cota geral para fora dela, a largura de cada abertura (uma folga entre linhas de parede colineares), um diâmetro para cada tamanho de furo, e com `Grid` o espaçamento entre linhas de grade. Uma cota que já existe não é feita de novo. Um passo de desfazer. Calculado neste computador por regras, sem modelo.

### GRIDMOVE

Alias: `GM`. Mover uma linha de grade leva o conjunto junto. {{cmd:GRIDMOVE}} move uma linha de grade (uma linha em uma camada cujo nome diz grade ou eixo) e o que está pendurado nela: paredes com uma extremidade na linha se esticam para segui-la, paredes ao longo dela se movem inteiras, pilares (referências de bloco e círculos sobre a linha), sua bolha e etiqueta se movem, e cotas cujos pontos estão sobre ela medem o novo espaçamento. Dê dois pontos (apenas a parte transversal à linha conta) ou `Distance`. Um passo de desfazer desfaz tudo. Feito por regras neste computador.

**Criar uma linha de grade.** Não há um objeto de linha de grade separado: uma linha de grade é uma linha comum em uma camada de grade. Crie uma camada cujo nome diga grade ou eixo (por exemplo `A-GRID`) e torne-a atual, desenhe uma {{cmd:LINE}}, e coloque sua etiqueta (A, B, 1, 2 …) como {{cmd:TEXT}} em uma extremidade, dentro de um círculo se quiser uma bolha. {{cmd:WALLGRID}} (Paredes › Travar na linha de grade) então trava uma parede a ela, e {{cmd:GRIDMOVE}} a move com tudo o que está nela. {{cmd:GRID}} é outra coisa: a grade pontilhada de desenho atrás do desenho.

### DETAILS

Alias: `DET`. Detalhes que encontram você. {{cmd:DETAILS}} guarda os detalhes próprios do seu escritório: `Add` coloca um bloco deste desenho na lista, `List` e `Remove` a gerenciam, `Find` ordena os detalhes para o que está selecionado (ou para o que você desenhou por último) pelas palavras de suas camadas, nomes de bloco, padrões de hachura e notas, comparadas com o nome e as notas de cada detalhe, de modo que uma cabeça de janela encontre seu pingadeira. Escolha um número e um ponto para colocá-lo. Com `Hint` ligado (também em Configurações › CadCraft), selecionar algo que um detalhe corresponde coloca uma linha na barra de status. A lista fica neste navegador, neste computador, e é essa lista que é pesquisada. `Share` a coloca também na sua pasta Documentos (`.cadcraft/firm-details.json`, com o desenho de cada bloco): `Pull` adiciona o que a sua equipe tem e você não, `Push` adiciona o que você tem e eles não, `Both` faz as duas coisas, e nada é removido de nenhum dos lados. Abra antes a pasta Documentos ({{cmd:DOCUMENTS}}); quando essa pasta é uma pasta Team Cloud Plan, a equipe inteira compartilha uma única lista. Um item de detalhe no painel Biblioteca tem um botão **Adicionar à lista de detalhes do meu escritório** que o coloca na mesma lista. Calculado neste computador por palavras, sem modelo.

### SKETCHFIX

Alias: `SKF`. Esboços de caneta viram geometria precisa. Pressione e arraste um traço à mão livre de cada vez (caneta, mouse ou dedo), depois Enter. Cada traço é lido como uma linha, círculo, arco, retângulo ou polilinha: linhas quase niveladas e aprumadas são tornadas exatamente niveladas e aprumadas, um traço fechado e redondo vira um círculo, um traço fechado com quatro cantos retos vira um retângulo, e as extremidades dos traços são puxadas umas para as outras e para as extremidades já presentes no desenho. Um passo de desfazer. Calculado neste computador por regras, sem modelo.

### SCANATTACH e os comandos de desenho digitalizado

Aliases: `SCA` {{cmd:SCANATTACH}}, `SCS` {{cmd:SCANSCALE}}, `SCL` {{cmd:SCANALIGN}}, `SCD` {{cmd:SCANDESKEW}}, `SCC` {{cmd:SCANCLEAN}}, `SCR` {{cmd:SCANCROP}}, `SCE` {{cmd:SCANERASE}}, `SCT` {{cmd:SCANTRACE}}, `SCI` {{cmd:SCANINFO}}; {{cmd:RASTERSNAP}} não tem nenhum. Atuam sobre uma imagem, um passo de desfazer cada. {{cmd:SCANATTACH}} insere um PNG, JPEG, TIFF (uma página ou todas) ou uma página PDF que seja uma imagem. {{cmd:SCANSCALE}} escala a folha a partir de dois pontos escolhidos e da distância real. {{cmd:SCANALIGN}} a move e gira sobre dois pontos (`Scale the sheet to fit` Sim/Não). {{cmd:SCANDESKEW}} mostra o ângulo das linhas longas da folha e a gira quando você `Accept` ou dá um `Value`. {{cmd:SCANCLEAN}} a torna preto e branco (`Threshold` Auto/Adaptive/Level, `Specks`) e `Run`. {{cmd:SCANCROP}} mantém uma janela. {{cmd:SCANERASE}} apaga um `Rectangle`, `Polygon` ou `Lasso`. {{cmd:SCANTRACE}} traça linhas e arcos em uma nova camada (`Tolerance`, `Window`, `Arcs`, `Leftovers`, `Run`) e informa o que encontrou e o que deixou como raster. {{cmd:SCANINFO}} lista o arquivo original e os passos. {{cmd:RASTERSNAP}} liga ou desliga o snap nas linhas das folhas digitalizadas. Veja o tópico Desenhos digitalizados e o traçado.

### REGEN e REGENALL

Aliases: `RE` para {{cmd:REGEN}}, `REA` para {{cmd:REGENALL}}. Reconstroem na tela o que está desenhado a partir do desenho: {{cmd:REGEN}} a guia que você está vendo (em uma folha, também o modelo que suas viewports mostram), {{cmd:REGENALL}} cada guia, cada painel de divisão de tela e cada desenho aberto. Use-os quando a imagem parecer desatualizada após uma alteração por script ou muito grande, ou quando um assistente editou o desenho; o desenho em si não é tocado, então não há nada a desfazer.

### NAMEDVIEW

Aliases: `NV`, `VIEWS`. `Enter an option [?/Restore/Save/Window/Delete] <Restore>`, depois o nome da vista. `S` salva a vista na tela, `W` uma janela que você escolhe, `R` mostra uma vista salva, `D` apaga uma, `?` lista as vistas desta guia. Salvar com um nome já existente o substitui; cada alteração é um passo de desfazer. As vistas pertencem à guia em que foram salvas. Arquivos DWG e DXF as mantêm (a tabela VIEW); as vistas de uma folha voltam na primeira folha, já que o arquivo não diz qual.

### UNDO e REDO

Aliases: `U` para {{cmd:UNDO}}; {{cmd:REDO}} não tem nenhum. Também {{key:Mod+Z}} e {{key:Mod+Y}}.

### LAYER

Aliases: `LA`. Leva ao painel {{ui:Camadas}}.

### LINETYPE, LWEIGHT, LTSCALE

{{cmd:LINETYPE}} (`LT`): `Enter linetype for new objects` — `ByLayer`, `ByBlock` ou um nome (`?` lista: Continuous, os próprios do desenho, e DASHED, HIDDEN, CENTER, PHANTOM, DOT, DASHDOT, BORDER, DIVIDE com seus tamanhos `2` (metade) e `X2` (dobro)). {{cmd:LWEIGHT}} (`LW`): a espessura de linha para novos objetos em mm, ou `ByLayer`, `ByBlock`, `Default`. {{cmd:LTSCALE}} (`LTS`): a escala de tipo de linha do desenho (desfazível). {{cmd:LWDISPLAY}} (`LWT`): `Show lineweights [ON/OFF]` — o mesmo que o botão {{ui:LWT}} na barra de status. Veja [Espessuras e tipos de linha](topic:units-papers-scales#line-weights-and-linetypes).

### RENAME, LAYMRG, LAYDEL

{{cmd:RENAME}} (`-RENAME`, `REN`): `Enter object type to rename [LAyer/Block]`, `Enter old name`, depois o novo nome; os objetos ou referências acompanham. {{cmd:LAYMRG}}: `Select object on layer to merge or [Name]` até {{key:Enter}}, depois `Select object on target layer or [Name]` e `Y`. {{cmd:LAYDEL}}: `Select object on layer to delete or [Name]`, depois `Y`: a camada e cada objeto nela vão embora (não a camada 0, DEFPOINTS ou a camada atual). Um passo de desfazer cada. Veja [Organizar um desenho com camadas](topic:layers#rename-merge-and-delete-layers).

### LAYISO, LAYUNISO, LAYOFF, LAYFRZ, LAYMCUR, LAYON, LAYTHW

Camadas escolhendo objetos; também no menu {{ui:Ferramentas}} do painel {{ui:Camadas}}. {{cmd:LAYISO}}: `Select objects on the layer(s) to be isolated`, depois {{key:Enter}}: cada outra camada é desligada. {{cmd:LAYUNISO}} as liga de novo. {{cmd:LAYOFF}} e {{cmd:LAYFRZ}}: `Select an object on the layer to be turned off` (ou congelada), repetidamente; `U` desfaz o último, {{key:Enter}} encerra. {{cmd:LAYMCUR}}: `Select object whose layer will become current`. {{cmd:LAYON}} liga todas as camadas, {{cmd:LAYTHW}} descongela todas. Cada comando é um passo de desfazer. Veja [Organizar um desenho com camadas](topic:layers#work-on-layers-by-picking-objects).

### LAYWALK

Abre a janela Percurso de camadas (também {{ui:Ferramentas}} › {{ui:Percurso de camadas}} no painel {{ui:Camadas}}): as camadas com suas contagens de objetos; {{key:Up}} e {{key:Down}} mostram uma camada de cada vez sem alterar o desenho. {{ui:Selecionar objetos}} marca as camadas dos objetos que você escolher; {{ui:Purgar marcadas}} apaga camadas vazias (um passo de desfazer); {{ui:Restaurar ao sair}} decide se as camadas ficam como mostradas ao fechar. Sem a janela, lista as contagens na linha de comando. Veja [Organizar um desenho com camadas](topic:layers#walk-through-the-layers).

### LAYERSTATE, LAS, -LAYERSTATE

{{cmd:LAYERSTATE}} (`LAS`) abre a caixa de diálogo {{ui:Estados de camada}}: a lista de estados salvos, um nome e nota, {{ui:Salvar camadas atuais}}, {{ui:Renomear}}, {{ui:Excluir}}, e {{ui:Restaurar}} com uma caixa de seleção para cada propriedade (ligada ou desligada, congelada, bloqueada, plotagem, cor, tipo de linha, espessura de linha, congelada em novas viewports, estilo de plotagem, transparência, descrição da camada, camada atual) e {{ui:Desligar camadas que não estão no estado}}. A caixa de diálogo informa quantas camadas uma restauração alteraria. Um estado guarda as configurações de cada camada sob um nome; uma restauração é um passo de desfazer, e a camada atual nunca é desligada ou congelada por ela. `-LAYERSTATE` pergunta na linha de comando, para scripts: `Layer state option [? / Save / Restore / REname / Delete / DEscribe]`. Save pede o nome (`?` lista), `Replace it?` quando o nome já existe, depois uma nota (Enter para nenhuma). Restore pede o nome, `Properties to restore [All / Choose]` (Choose aceita uma lista como `on, frozen, color`), e `Turn off layers that are not in the state? [Yes / No]`. A mesma lista está no painel {{ui:Camadas}} e no {{ui:Gerenciador de camadas}} como a caixa {{ui:Estados de camada}} (escolha um estado para restaurá-lo; Salvar camadas atuais como e Gerenciar estados ficam no fim dela). Os estados são salvos com o desenho em DXF e DWG como registro próprio do CadCraft. Veja [Estados de camada](topic:layers#layer-states).

### NEW, OPEN, SAVE, SAVEAS, DXFOUT

{{cmd:NEW}} inicia um desenho vazio e {{cmd:OPEN}} abre um DWG ou DXF, cada um em sua própria guia sobre a área de desenho (um novo desenho intacto é usado em vez de criar uma guia). Fechar uma guia com alterações não salvas pergunta primeiro. Veja [Dividir a tela](topic:split-screen).

{{cmd:SAVE}} (alias `QSAVE`, também {{key:Mod+S}}) baixa uma cópia no formato do desenho: DWG se foi aberto de um DWG, DXF se de um DXF. Um desenho novo usa o formato escolhido por último em Salvar como neste navegador; senão, DWG.

{{cmd:SAVEAS}} (também {{key:Mod+Shift+S}}) abre a caixa de diálogo {{ui:Salvar uma cópia como}}: escolha {{ui:DWG}} (e sua {{ui:Versão}}), {{ui:DXF R12}}, ou {{ui:DXF 2000}} na versão que você escolher (2000, 2004, 2007, 2010, 2013 ou 2018) como texto ou binário, depois {{ui:Salvar}}. A escolha fica para este desenho e para novos desenhos neste navegador. Um desenho salvo aqui abre na vista em que você o deixou (Configurações, {{ui:Ao abrir um desenho salvo}}); um DXF mantém os objetos que o CadCraft não desenha: veja [Arquivos: o que abre, o que salva](topic:files#saving).

{{cmd:DXFOUT}} sempre baixa uma cópia DXF R12, sem alterar o formato que {{cmd:SAVE}} usa.

Veja [Arquivos: o que abre, o que salva](topic:files#saving).

### TOUR

Aliases: `TUTORIAL`. Inicia de novo o tour de seis passos do primeiro desenho. Veja [Primeiros passos](topic:getting-started#prefer-to-be-guided).

### TOOLBARDOCK

Aliases: `TBDOCK`. `Toolbar position [Top/Bottom/Left/Right]`. Veja [Configurações](topic:settings#toolbar-position).

### COMMANDLINE

Aliases: `CMDLINE`. `Command line [Docked at the bottom/Floating/One line/History lines shown/Command history (F2)]`: encaixa ou flutua a linha de comando, a deixa em uma linha, pergunta quantas linhas de histórico mostrar (0 a 12), ou abre o histórico. Veja [Configurações](topic:settings#command-line).

### TOPAREA

`Top area [Standard/Compact]`: as barras acima do desenho como estavam, ou compactas. Veja [Configurações](topic:settings#top-area).

### POLARANG

`Enter polar angle step in degrees <90>`: o passo em que o rastreamento {{ui:Polar}} se alinha (mais de 0, até 180). Fica guardado neste navegador.

### UNITS

Aliases: `UN`. Como os comprimentos são escritos e digitados.

- `Enter length format [Scientific/Decimal/Engineering/Architectural/Fractional] <current>`
- Architectural e Fractional: `Enter denominator of smallest fraction to display (1, 2, 4, 8, 16, 32, 64, 128 ou 256)`. Os outros: `Enter number of decimal places (0 to 8)`.

As novas cotas seguem isso. Um passo de desfazer. Igual a {{ui:Formato de comprimento}} e {{ui:Precisão}} em {{ui:Configurações atuais}}; veja [Pés e polegadas](topic:units-papers-scales#feet-and-inches-and-fractions).

### GDSIN

Aliases: `GDS`. Ver um layout de CI (um arquivo de fluxo GDSII): protótipo de laboratório, somente para ver e medir.

- Um seletor de arquivos aceita um arquivo `.gds`; com várias células de topo, `Enter the top cell to draw`.
- Cada camada e tipo de dado se torna uma camada do desenho (`GDS 1`, `GDS 2/5`), referências e matrizes são colocadas planas, na unidade de usuário do arquivo (geralmente micrômetros). Um passo de desfazer. Nada é simulado ou verificado, e o arquivo não é gravado de volta.

### DIAGRAM

Aliases: `TEXTDIAGRAM`, `T2D`. Um diagrama a partir de texto.

- Uma caixa recebe o texto (ou uma linha com `;` entre as instruções na linha de comando): um fluxograma Mermaid, um diagrama de componentes PlantUML, D2 ou uma lista de-para.
- `Specify the top left corner of the diagram`, depois `Specify the text height`.

Blocos e conectores são objetos comuns na camada `Diagram`, selecionados quando termina. Um passo de desfazer. Veja [Desenhar um diagrama a partir de texto](topic:text-to-diagram).

### OLELIST

Aliases: `OLES`. Os objetos OLE que um DWG contém e que o CadCraft não consegue colocar sozinho.

- Lista cada um: número, tipo, tamanho, se salvou uma imagem.
- `Enter an option [Place/eXit] <eXit>`: Place pede o número, o canto inferior esquerdo e a largura, e desenha uma moldura com a imagem. Um passo de desfazer; o objeto mantido não é alterado. Veja [Imagens](topic:pictures#objects-from-other-programs-ole).

### SHXFONTS

Aliases: `SHX`. Suas próprias fontes SHX.

- `Enter an SHX font option [Folder/Files/List/Remove/Reverse/Clear] <List>`

{{ui:Pasta}} lê cada `.shx` de uma pasta (CadCraft Studio; de novo a cada início), {{ui:Arquivos}} recebe arquivos escolhidos (o navegador), {{ui:Inverter}} dispõe as letras de uma fonte do último para o primeiro. Estilos de texto que citam uma fonte carregada desenham nela. Veja [Desenhar texto em suas próprias fontes SHX](topic:shx-fonts).

### LIMITS

Qual o tamanho que o desenho deve ter.

- `Specify lower left corner or [ON/OFF] <current>`: um ponto, `ON` ou `OFF`.
- `Specify upper right corner <current>`.

A grade preenche os limites, {{cmd:ZOOM}} Todos os mostra, e com os limites LIGADOS um ponto fora é recusado (`**Outside limits`). Um passo de desfazer; salvo em DWG e DXF. Veja [Definir os limites do desenho](topic:drawing-limits).

### AUNITS

Aliases: `ANGUNITS`. Como os ângulos são mostrados e digitados.

- `Enter angle format [Decimal degrees/Degrees-minutes-seconds/Surveyor's bearings] <current>`
- `Enter number of decimal places (0 to 8)`, ou para as outras duas `Enter precision` (0 graus, 2 minutos, 4 segundos, 5 a 8 casas decimais de segundo).

Um passo de desfazer; salvo em DWG e DXF. Igual a {{ui:Formato de ângulo}} em {{ui:Configurações atuais}}. Veja [Digitar e mostrar rumos e ângulos](topic:bearings-and-angles).

### APPLOAD

Aliases: `AP`; ou {{ui:Vista}} › {{ui:Mais}} › {{ui:Carregar aplicativo…}}. A caixa {{ui:Carregar aplicativos}}: carregue rotinas `.lsp` e arquivos de diálogo `.dcl`, descarregue-os, carregue-os de novo a partir do histórico, e a Suíte de Inicialização. Os comandos `(defun c:NAME …)` de uma rotina então funcionam como quaisquer outros. Veja [Carregar aplicativos](topic:load-applications) e [Executar rotinas LISP](topic:run-lisp).

### ALIASEDIT, REINIT

{{cmd:ALIASEDIT}} (ou {{ui:Vista}} › {{ui:Mais}} › {{ui:Editar aliases…}}) abre seu arquivo de aliases (linhas `ALIAS, *COMMAND`); {{ui:Salvar}} o aplica. {{cmd:REINIT}} o aplica de novo. Veja [Editar aliases de comandos](topic:command-aliases).

### MARKMENU

Abre o menu de marcação, um anel de até oito comandos no ponteiro (a tecla é {{key:Alt+M}}). Fica desligado até você o ligar em {{ui:Configurações}} › {{ui:CadCraft}} › {{ui:Menu de marcação}}; digitado enquanto estiver desligado, o comando informa isso. Veja [Menu de marcação](topic:marking-menu).

### OPTIONKEYS

Aliases: `OPTKEYS`; ou {{ui:Configurações}} › {{ui:CadCraft}} › {{ui:Letras das opções}} › {{ui:Editar…}}. Abre seu arquivo de letras de opções (linhas `COMMAND.OPTION, LETTERS`, como `ARRAY.PO, P`); {{ui:Salvar}} o aplica e {{cmd:REINIT}} o aplica de novo. Veja [Dar às opções de comando suas próprias letras](topic:option-letters).

### LISPEDIT

Aliases: `VLIDE`; ou {{ui:Vista}} › {{ui:Mais}} › {{ui:Editor LISP}}. Abre o editor LISP, uma janela que permanece aberta ao lado do desenho.

- O texto: números de linha, o parceiro do parêntese no cursor marcado (em vermelho quando não tem um), {{key:Enter}} recua a nova linha sob o parêntese aberto, {{key:Tab}} digita dois espaços, {{key:Esc}} sai do texto.
- {{ui:Carregar no desenho}} ({{key:Ctrl+Shift+Enter}}): lê cada forma, como {{cmd:APPLOAD}} faz com o arquivo, e cria seus comandos `c:`. O arquivo aparece na lista de {{cmd:APPLOAD}}.
- {{ui:Executar seleção}} ({{key:Ctrl+Enter}}): avalia as formas selecionadas, ou a forma em que está o cursor.
- {{ui:Parar}}: encerra uma rotina em execução.
- {{ui:Console}}: o que a rotina imprimiu, e cada erro com sua linha; clique em um erro para ir até ele. O texto é executado uma forma de nível superior de cada vez, então a linha é a da forma, ou, dentro dela, a linha que chama a função que o erro nomeia.
- {{ui:Novo}}, {{ui:Abrir}}, {{ui:Salvar}} ({{key:Ctrl+S}}): um arquivo `.lsp`. O texto também fica guardado neste navegador, então fechar a janela não perde nada.
- Ao lado do texto: as funções que a rotina define, as que ela chama e que este LISP ainda não tem, as que ela chama e que não são definidas nela nem embutidas, e as listas completas do que é embutido e do que não é.

Um texto com um parêntese que nunca se fecha, ou uma string que nunca termina, não é executado: a linha é indicada. Não há depurador passo a passo, pontos de parada ou janela de observação. Veja [Executar rotinas LISP](topic:run-lisp).

### HELP

Aliases: `?`. Imprime todos os comandos, seus aliases e uma descrição de uma linha no histórico da linha de comando. Não abre esta ajuda: pressione {{key:F1}} ou clique em {{ui:Ajuda}} para isso.

## Prompt de seleção de objetos

Em qualquer prompt `Select objects`: clique em objetos, arraste janelas (da esquerda para a direita) e cruzamentos (da direita para a esquerda) com dois cliques, ou pressione e arraste um laço ({{key:Space}} enquanto arrasta: janela, cruzamento, cerca), {{key:Shift}}+clique para remover, e pressione {{key:Enter}} para concluir. Você também pode digitar `ALL` (tudo), `L` (o último objeto), `P` (Anterior: o que o último comando usou), `F` (Cerca: objetos que uma linha de pontos cruza; `U` desfaz um ponto), `W` (Janela), `C` (Cruzamento), `R` (modo Remover: os cliques tiram objetos; o prompt diz `Remove objects`) e `A` (Adicionar de novo). `?` lista-os. Eles não aparecem no prompt. {{key:Tab}} sobre objetos sobrepostos destaca o próximo; clique para escolhê-lo. Veja [Selecionar objetos](topic:select-objects).

### ACCESS

Alias: `AX`. Desenhar sem visão. {{cmd:ACCESS}} liga ou desliga o Acesso (`On`, `Off`), e alterna os sons de snap (`Sound`) e os comandos de voz (`Voice`); informa o estado primeiro. Com o Acesso ligado, cada comando e resultado é falado pelo seu leitor de tela, e a área de desenho tem um cursor de teclado. O tópico de ajuda "Desenhar sem visão" tem as teclas.

### DESCRIBE

Alias: `DESC`. Diz o que o desenho contém: quantos objetos, de que tipo, de que tamanho, quantas camadas, o que está selecionado. Apenas lê; não altera nada.

### WHEREAMI

Alias: `WHERE`. Diz onde está o cursor, nas unidades do desenho.

### NEARBY

Diz o que está perto do cursor, o mais próximo primeiro, cada um com sua distância e o lado em que está.

### SAYSEL

Diz o que está selecionado, uma frase por objeto (comprimento da linha, extremidades e ângulo; raio e centro do círculo; texto como escrito).

### VOICE

Liga ou desliga os comandos falados. São reconhecidos neste computador; quando o navegador não consegue fazer isso, a voz fica desligada a menos que você escolha o serviço online do navegador em Configurações.

### TOUCHCROSSHAIR

Alias: `TCX`. A mira deslocada para desenhar com o dedo, para que a ponta do dedo não cubra o ponto escolhido. Enquanto estiver ligada, um dedo sobre o desenho não escolhe: move uma mira que fica acima do dedo e para um lado. Os snaps de objeto e o rastreamento seguem a mira. Tirar o dedo não escolhe nada e deixa a mira onde está. Para escolher, pressione o botão {{ui:Clique}} no canto do desenho, ou toque em qualquer ponto do desenho com um segundo dedo. Mantenha {{ui:Clique}} pressionado enquanto move o outro dedo para arrastar (uma janela de seleção, um laço, um grip). Um dedo pressionado e parado, ou o botão {{ui:Enter}}, é Enter. Dois dedos deslocam e dão zoom como antes. Perto da borda inferior e da borda do lado distante, a mira se aproxima do dedo, para que toda parte do desenho possa ser alcançada. Uma caneta e um mouse sempre escolhem diretamente.

{{cmd:TOUCHCROSSHAIR}} informa o estado e pergunta `ON`, `OFF`, `Auto` (ligada somente onde um dedo é o único ponteiro, então fica desligada em um computador com mouse), `Distance` (a distância entre a mira e o dedo, de 24 a 240 pixels) ou `Side` (`Left`: para cima e para a esquerda, para a mão direita; `Right` para a mão esquerda; os botões passam para o outro canto). As mesmas escolhas estão em Configurações › CadCraft, e em um dispositivo com tela sensível ao toque a barra de status tem um interruptor {{ui:Mira deslocada}}. As escolhas ficam neste navegador.

### WHOHAS

Diz quem tem um desenho aberto. No CadCraft Studio, em um computador, abrir um DWG ou DXF grava um pequeno arquivo de bloqueio ao lado dele (`Plan.dwg.cclock`: quem, desde quando, qual versão), atualiza-o a cada minuto enquanto o desenho está aberto, e o remove quando o desenho é fechado. Abrir um desenho que outra pessoa tem aberto diz quem é e desde quando, e oferece {{ui:Abrir somente leitura}} (Salvar então pede um novo nome), {{ui:Abrir mesmo assim}} (a outra pessoa é avisada na próxima atualização dela) ou {{ui:Cancelar}}. Salvar sobre um arquivo que outra pessoa tem aberto pergunta primeiro. Um bloqueio que não é atualizado há cinco minutos é considerado obsoleto: a outra cópia foi fechada sem salvar, ou o computador está em suspensão.

Para um DWG, o Studio também grava os dois arquivos de bloqueio que outros programas DWG usam (`Plan.dwl` e `Plan.dwl2`: quem, qual computador, quando) e os remove quando o desenho é fechado. Quando um par de outro programa está ao lado de um desenho, abri-lo diz quem o tem e oferece as mesmas três escolhas, e salvar sobre ele pergunta primeiro. Esses arquivos nunca são alterados ou removidos. Configurações, Arquivos, "Arquivos de bloqueio que outros programas leem" desliga isso.

{{cmd:WHOHAS}} pergunta `Current` (o desenho aberto), `File` (escolher um), `FOlder` (escolher uma pasta: cada desenho nela que esteja aberto em algum lugar é listado), `Path` (digitar um caminho completo) ou `Name` (o nome que os outros veem; o nome da sua conta quando você está conectado). O Studio só alcança pastas que você escolheu: para um desenho aberto de uma pasta que nunca foi escolhida, diz uma vez que não pode registrar o desenho como aberto; `FOlder` escolhe a pasta, e os bloqueios passam a funcionar ali. O bloqueio é um aviso para as pessoas, não uma barreira: outro programa ainda pode gravar o arquivo. Em um navegador não há pastas a consultar, e o comando informa isso.

### OVERKILL

Apaga objetos duplicados e arruma linhas e arcos sobrepostos, para desenhos que chegam cheios de traçados duplicados. `Select objects to clean up`, {{key:Enter}}, depois {{key:Enter}} de novo para limpar com as configurações mostradas, ou altere uma antes:

- `Tolerance`: quão próximas duas coordenadas devem estar para contar como iguais (0,000001 no início; 0 significa exatamente iguais).
- `Ignore`: propriedades que podem diferir entre dois objetos que de resto são iguais. Digite um nome para alternar: `Color`, `LAyer`, `LType`, `ltScale`, `LWeight`, `THickness`, `TRansparency`, ou `None` / `All`. {{key:Enter}} ao terminar.
- `Overlap`: ligado ou desligado. Ligado, linhas sobre uma mesma reta que se sobrepõem tornam-se uma linha (uma linha dentro de outra é simplesmente apagada), e arcos sobre um mesmo círculo que se sobrepõem tornam-se um arco; arcos que fecham uma volta completa tornam-se um círculo, e um arco sobre um círculo é apagado.
- `Ends`: ligado ou desligado. Ligado, linhas sobre uma mesma reta e arcos sobre um mesmo círculo que apenas se tocam ponta a ponta tornam-se uma única peça.

Todo tipo de objeto é verificado quanto a duplicatas: dois objetos são duplicatas quando sua geometria é a mesma dentro da tolerância e sua camada, cor, tipo de linha, escala de tipo de linha, espessura de linha, espessura, transparência e altura coincidem (menos as que você ignora). Linhas e polilinhas abertas também coincidem quando desenhadas no sentido inverso. O primeiro objeto na ordem de desenho permanece e mantém suas próprias propriedades. O comando informa quantos objetos verificou e apagou: duplicatas, peças sobrepostas mescladas, peças unidas ponta a ponta. Um {{cmd:UNDO}} desfaz tudo. As configurações valem até você fechar a janela do desenho.

Deixa em paz: objetos em camadas bloqueadas e objetos ocultos. Não mescla linhas com altura (Z) (duplicatas exatas delas ainda são apagadas), e não mexe em segmentos dentro de uma polilinha (não são afinados), nem em uma linha sobre um segmento de polilinha, nem em uma polilinha fechada desenhada no sentido inverso.

### CLEANUP

Encontra extremidades que quase se encontram e linhas quase niveladas, aprumadas, paralelas ou em esquadro, e corrige as que você escolher. Aliases: nenhum. Com a janela (o caso normal) {{cmd:CLEANUP}} a abre: dois campos de tolerância, **Scan**, a lista de achados, e **Fix ticked**, **Fix all** e **Skip**. Sem janela (um script), lista as contagens por tipo na linha de comando, com as opções `Gap`, `Angle`, `Kinds`, depois {{key:Enter}} para listar ou `Fixall`.

- gap: duas extremidades livres mais próximas do que a folga, mas não iguais. Correções: ambas as extremidades até o canto onde as duas linhas se cruzariam, ambas até o meio, ou uma extremidade sobre a outra.
- stops short / runs past: uma extremidade dentro da folga do corpo de outro objeto. Correções: estendê-la até o objeto, ou aparé-la até ele.
- almost level / almost plumb: uma linha, ou um segmento reto de polilinha, dentro do ângulo da horizontal ou da vertical (no UCS atual). Correção: girá-la em torno do meio ou de uma das extremidades; extremidades unidas a outras linhas se movem com ela.
- almost parallel / almost square: uma linha dentro do ângulo de paralela ou de ângulo reto a uma linha com a qual compartilha uma extremidade. Correção: a linha mais curta gira em torno da extremidade compartilhada.

Diferenças exatas nunca são achados, uma folga ou ângulo maior que a tolerância nunca é tocado, e o ângulo é limitado a 10° no máximo. Camadas bloqueadas são informadas e deixadas em paz; conteúdos de blocos, desenhos vinculados, splines e elipses não são verificados. Vértices de polilinhas se movem mantendo os arredondamentos dos vizinhos. Fix all é um passo de desfazer. Veja também {{cmd:OVERKILL}} (duplicatas e sobreposições) e {{cmd:AUDIT}} (objetos danificados).

### QRCODE

Coloca um código QR para um texto ou um link como geometria comum. Aliases: nenhum. {{cmd:QRCODE}} pergunta `Text or link`, depois mostra as configurações e pede o ponto de inserção (o canto inferior esquerdo do quadrado inteiro), com uma prévia que segue o cursor, e o ângulo de rotação. Opções, digitadas ou escolhidas antes do ponto:

- `Ecc`: o nível de correção de erro, L, M, Q ou H (começa em M). Um nível mais alto sobrevive a mais danos e gera um código maior.
- `Size`: o lado do quadrado inteiro, **margem incluída**. Com a margem ligada, a parte escura fica menor: para um código 29 × 29 (versão 3) e um Size de 30, a parte escura tem 30 × 29/37 de largura.
- `Module`: o lado de um quadradinho em vez disso. Um código versão 3 em Module 1 sem margem tem 29 × 29.
- `Margin`: os 4 quadrados claros ao redor do código, ligado ou desligado (ligado no início).
- `Outline`: polilinhas fechadas em vez de quadrados preenchidos. Um laser grava preenchimentos, não contornos, então deixe isto desligado para gravação.
- `Invert`: troca o escuro e o claro em todo o quadrado, margem incluída.

O texto é mantido como texto UTF-8; as versões 1 a 10 são geradas, a menor que cabe (até 271 bytes no nível L, 119 no nível H). Um texto mais longo é recusado com o número de bytes que cabem. O código é uma referência de bloco na camada atual, com uma forma preenchida por linha de quadrados escuros, então plota, exporta e grava como qualquer desenho. As configurações valem para a sessão.

Para alterar um código, selecione-o e execute {{cmd:QRCODE}} de novo: o texto antigo é oferecido, o lugar, o tamanho e a rotação permanecem, e o novo padrão substitui o antigo em um passo de desfazer. {{cmd:EXPLODE}} o transforma em formas preenchidas simples (então não pode mais ser alterado). Em um DXF ou DWG, o código é geometria que qualquer programa abre; o CadCraft também guarda com ele o texto e as configurações, para que possa ser alterado de novo quando o arquivo voltar. Não cobertos: a leitura de um código plotado ou gravado com um celular em tamanhos pequenos (teste um antes de confiar), modo kanji, micro códigos, textos além da versão 10. "QR code" é uma marca registrada de seu proprietário.

Veja também {{cmd:TEXT}} e [Enviar um desenho para um laser](topic:laser-cutting).

### XDLIST

Aliases: `XDL`. `Select objects`, depois, para cada objeto que carrega dados estendidos: seu tipo e identificador, quantos bytes ainda pode receber, e, por nome de aplicativo, cada item (um número, o código, seu tipo e o valor). Os registros próprios do CadCraft (nomes de aplicativos que começam com CADCRAFT) também são listados, marcados como somente leitura. Objetos sem nenhum são pulados. A seleção permanece, então {{cmd:XDATA}} pode usá-la.

### XDATA

`Select objects`, `Application name`, depois `Add`, `Replace`, `Edit`, `Remove` ou `List`.

- `Add` e `Replace` pedem itens até `Done`: `String` (texto, até 255 caracteres), `Real`, `Integer` (-32768 a 32767), `Long` (inteiro de 32 bits), `Point`, `lAyer` (um nome de camada que existe), `Handle` (o identificador de um objeto deste desenho, em hexadecimal), `Begin` e `End` (chaves de controle, que devem coincidir). Add põe os itens depois dos que já existem; Replace os troca pelos dados do aplicativo.
- `Edit` lista os itens do primeiro objeto e pergunta qual número alterar, depois o novo valor do mesmo tipo.
- `Remove` pede um número de item, ou 0 para todos os dados do aplicativo.

Um novo nome de aplicativo é registrado primeiro (veja {{cmd:REGAPP}}); o histórico informa isso. Um objeto guarda até 16.384 bytes de dados estendidos (XDLIST mostra o que resta); uma alteração que ultrapasse isso é recusada e nada muda. Os nomes de aplicativos próprios do CadCraft e o nome próprio do outro programa não podem ser gravados. Um {{cmd:UNDO}} desfaz os dados e o registro. Dados estendidos são mantidos em arquivos DWG e DXF. Um identificador é mantido enquanto o desenho está aberto; os identificadores são renumerados quando um arquivo é salvo, então uma rotina que precisa encontrar um objeto de novo deve guardar um nome ou uma chave em vez disso. LISP lê e grava os mesmos dados: veja [Executar rotinas LISP](topic:run-lisp).

### REGAPP

`Application name to register`. Registra um nome para que dados estendidos possam ser anexados sob ele; salvo com o desenho (em um DWG ou DXF é a tabela de aplicativos). Enter sozinho lista os nomes registrados. O `regapp` do LISP faz o mesmo.

### DRAWORDER

Altera quais objetos são desenhados na frente. `Select objects to re-order`, {{key:Enter}}, depois `Above objects`, `Under objects`, `Front` ou `Back` ({{key:Enter}} = `Back`). `Above objects` e `Under objects` pedem os objetos de referência: a seleção fica logo na frente do mais à frente deles, ou logo atrás do mais ao fundo. Os objetos selecionados mantêm sua ordem entre si. Um passo de desfazer. A ordem é salva com o desenho em DWG e DXF, onde é a ordem em que os objetos são gravados.

Na tela, cada objeto é desenhado na ordem do desenho, como outros programas que abrem o arquivo fazem: uma hachura sólida, uma polilinha larga ou uma máscara de texto cobre as linhas e textos atrás dela, e o que está na frente dela a cobre. Onde uma linha cruza um texto, ambos aparecem. Imagens e páginas PDF anexadas ficam sob as linhas. Em um desenho muito grande cujos preenchimentos e traçados se sobrepõem e se alternam mais de 256 vezes, as primeiras 256 mantêm sua ordem, e o restante desenha seus preenchimentos sob as linhas, para que o redesenho continue rápido.

Um desenho aberto de outro programa mantém a ordem de desenho que esse programa salvou (sua tabela de entidades ordenadas, em DWG e DXF 2000 e posteriores), para o espaço modelo, cada folha e cada bloco; o relatório de abertura informa isso. Um desenho salvo pelo CadCraft leva sua ordem como a ordem de seus objetos. Um apagamento desfeito devolve o objeto à sua posição na ordem, não à frente de tudo. <!-- ORS.4 -->

### TEXTTOFRONT

Traz texto, cotas e linhas de chamada para a frente de tudo o mais no espaço aberto: `Text`, `Dimensions`, `Leaders` ou `All` ({{key:Enter}} = `All`). Um passo de desfazer. Informa quando não há nenhum, ou quando já estão na frente.

### HATCHTOBACK

Envia cada hachura do espaço aberto para trás de tudo o mais, para que os preenchimentos parem de cobrir traçados e textos no arquivo salvo. Sem perguntas. Um passo de desfazer.

### ISOLATEOBJECTS

Alias: `ISOLATE`. Mostra apenas os objetos selecionados: todo o resto do espaço aberto sai de vista até {{cmd:UNISOLATEOBJECTS}}. Diferente de {{cmd:LAYISO}}, funciona nos objetos que você escolhe, qualquer que seja a camada, e não altera camada alguma. Objetos ocultos não são desenhados, escolhidos, alvo de zoom nem plotados, e comandos que aceitam `ALL` os ignoram. O que você desenha enquanto objetos estão isolados aparece normalmente.

Isto vale apenas para a sessão: nada disso é salvo com o desenho, não é um passo de desfazer, e ao reabrir o desenho tudo aparece. Enquanto houver objetos ocultos, a barra de status mostra um botão com o número deles; clique para mostrá-los de novo.

### HIDEOBJECTS

Oculta os objetos selecionados até {{cmd:UNISOLATEOBJECTS}}. As mesmas regras de {{cmd:ISOLATEOBJECTS}}: somente para a sessão, não salvo, não é um passo de desfazer.

### HISTORY

Aliases: `HIST`; ou {{ui:Vista}} › {{ui:Mais}} › {{ui:Histórico…}}. O painel Histórico (CadCraft Studio): as versões deste desenho que o Studio guardou neste computador quando você o abriu e salvou, e as versões na nuvem de um desenho aberto de lá. Para cada uma: {{ui:Abrir}} (própria guia), {{ui:Restaurar}} (pergunta primeiro; o desenho como está agora é guardado), {{ui:Comparar}} (o que foi adicionado, removido e alterado, em cor no desenho), e {{ui:Nome}} / {{ui:Renomear}} / {{ui:Remover nome}}. {{ui:Nomear este desenho como ele está agora}} mantém o desenho sob um nome que você escolhe; uma versão nomeada nunca é descartada pelos limites de cópias e tamanho, e remover um nome nunca remove a versão. Veja [Histórico: versões e o que mudou](topic:history#name-a-version).

### UNISOLATEOBJECTS

Aliases: `UNISOLATE`, `UNHIDE`. Mostra de novo todo objeto oculto por {{cmd:ISOLATEOBJECTS}} ou {{cmd:HIDEOBJECTS}}, e informa quantos voltaram.

### LAYLOCKFADE

Define como os objetos em camadas bloqueadas aparecem e se um clique os alcança. Informa o estado atual, depois aceita:

- um número de 0 a 90: a quantidade de esmaecimento em porcentagem (50 no início). 0 desliga o esmaecimento.
- `ON` ou `OFF`: esmaecimento ligado ou desligado, mantendo a quantidade.
- `Pick`, depois `Yes` ou `No`: um clique pode selecionar objetos em camadas bloqueadas enquanto nenhum comando está em execução? `No` (o padrão): eles não podem ser escolhidos de forma alguma. `Yes`: um clique ou uma janela os seleciona para que {{ui:Propriedades}} possa mostrá-los; ainda não podem ser alterados, e o `Select objects` próprio de um comando nunca os pega.

Snaps de objeto encontram objetos em camadas bloqueadas de qualquer forma. Plotagens nunca são esmaecidas. As duas configurações são suas, não do desenho, e também estão em {{ui:Configurações}} em {{ui:Camadas bloqueadas}}.

### BURST

Explode referências de bloco e mantém o que seus atributos dizem. `Select block references to burst`, {{key:Enter}}: cada referência é substituída pelos objetos do bloco, e o valor de cada atributo visível se torna texto simples na camada desse atributo (um atributo na camada 0 cai na camada da referência, como os demais objetos do bloco na camada 0). Atributos invisíveis são descartados. Um bloco dentro do bloco continua sendo uma referência de bloco. Um passo de desfazer; informa as referências estouradas e os valores de atributos transformados em texto.

Recusa um desenho vinculado pelo nome (vincule-o antes, ou copie dele com {{cmd:NCOPY}}), e deixa os outros objetos selecionados em paz. Para referências de bloco, {{cmd:EXPLODE}} dá os mesmos objetos; {{cmd:BURST}} pega apenas referências de bloco e conta o texto dos atributos.

### TXT2MTXT

Alias: `T2M`. Une textos de linha única em um único texto de parágrafo. `Select single-line text to join`, {{key:Enter}}, depois `Paragraph` (as linhas se juntam e quebram na largura da linha mais larga) ou `Lines` (cada texto continua sendo uma linha própria); {{key:Enter}} escolhe o último usado. As linhas são ordenadas de cima para baixo, depois da esquerda para a direita, ao longo da direção do texto de cima. O parágrafo pende do canto superior esquerdo do texto de cima e herda sua altura, rotação, estilo, camada e cor. Um passo de desfazer.

Textos que já são de parágrafo, textos em branco e outros objetos na seleção são deixados em paz, e o comando informa quantos.

### NCOPY

Copia objetos de uma referência de bloco ou de um desenho vinculado para o desenho, sem explodir nada. `Pick an object inside a block reference or a linked drawing`: o objeto mais próximo do clique é copiado onde aparece, qualquer que seja a profundidade de blocos em que esteja; escolha mais, depois {{key:Enter}}. Em seguida `Base point to move the copies`: {{key:Enter}} os deixa no lugar, ou dê um ponto-base e um segundo ponto. O comando inteiro é um passo de desfazer.

Uma cópia assume a camada em que aparece: um objeto na camada 0 dentro de um bloco cai na camada da referência em que estava, e uma cor ByBlock se torna a cor dessa referência. De um desenho vinculado, a camada `Plan|Walls` se torna `Plan$0$Walls` (o nome que a vinculação dá), feita com a cor, tipo de linha e espessura de linha da camada vinculada. O valor de um atributo é copiado como texto. Referências de bloco em camadas bloqueadas não podem ser escolhidas.

### FLATTEN

Define a altura (Z) e a espessura dos objetos selecionados como 0. `Select objects to flatten`, {{key:Enter}}. Também aplana os objetos dentro das definições de bloco que a seleção usa (e os blocos dentro deles), de modo que cada referência a esses blocos muda; desenhos vinculados são deixados como estão. Um passo de desfazer; informa quantos objetos mudaram, e diz quando nenhum tinha altura ou espessura.

O que o CadCraft mantém da terceira dimensão em um desenho 2D é: uma altura em círculos, arcos, elipses, pontos, textos, referências de bloco, hachuras, linhas de chamada e polilinhas (sua elevação), uma altura em cada extremidade de uma linha, e uma espessura em linhas, círculos, arcos, polilinhas, pontos e textos, como o arquivo os tinha. {{cmd:FLATTEN}} limpa exatamente isso. Não toca no modelo 3D da guia 3D, nas faces 3D ou nos sólidos, e um objeto desenhado em um plano inclinado já foi trazido para o plano do desenho quando o arquivo foi aberto.

### BREAKLINE

Desenha uma linha com um símbolo de quebra, para uma vista que foi cortada. Informa o tamanho e a extensão atuais, depois `First point of the break line` (ou `Size` / `Extension` para alterá-los antes), `Second point`, e `Where the break symbol sits`: clique ao longo da linha, ou {{key:Enter}} para o meio. O resultado é uma polilinha na camada atual: a linha, passando de cada ponto pela extensão, com um traço em forma de Z tão alto quanto o tamanho e metade do comprimento.

`Size` e `Extension` ficam lembrados como suas configurações (o tamanho começa em duas vezes a altura do texto da cota vezes a escala da cota; a extensão em metade do tamanho). {{key:Enter}} repete o comando.

### AUDIT

Verifica o desenho aberto quanto a danos e os repara. Para extremidades quase coincidentes e linhas a uma fração de grau de desalinhamento, veja {{cmd:CLEANUP}}. {{cmd:AUDIT}} examina cada objeto no modelo, nas folhas e dentro de blocos, e a tabela de camadas, e lista o que encontra por tipo:

- números que não são finitos ou são absurdamente grandes;
- objetos sem tamanho: uma linha sem comprimento, um círculo sem raio, uma polilinha com um só ponto, um texto sem letras ou altura, uma referência de bloco de escala zero;
- objetos em uma camada que o desenho não tem; referências a um bloco que não existe; nomes de estilos de texto e de cota e de tipos de linha que não estão no desenho;
- blocos que contêm a si mesmos, diretamente ou por meio de outros blocos;
- objetos que compartilham um id, uma chave ou um identificador de arquivo;
- cotas sem os pontos de que são medidas, e hachuras cujo limite não é um contorno fechado.

Depois pergunta `Fix them? [Yes/No]`. `No` não muda nada. `Yes` repara tudo em um único passo de desfazer: o que não pode ser desenhado é removido (números ruins, sem tamanho, bloco ausente, cota quebrada, hachura sem limite utilizável, a referência que fecha um círculo de blocos); uma camada ausente é criada; nomes de estilo e de tipo de linha desconhecidos voltam aos padrões; uma chave compartilhada é substituída. Imprime quantos objetos foram removidos e quantos reparados. Os mesmos achados aparecem no painel Problemas, cada um com seu próprio {{ui:Reparar}}.

Não recusa nada, mas só verifica o que o próprio CadCraft desenha: dados mantidos para outros programas (sólidos 3D, objetos OLE) não são abertos.

### RECOVER

Abre um DXF ou DWG danificado. {{cmd:RECOVER}} pede o arquivo, lê o que pode ser lido em vez de recusar o arquivo, lista o que foi pulado ou presumido, depois verifica e repara o desenho como {{cmd:AUDIT}} faz com `Yes`.

- DXF: linhas que não fazem parte de um par código e valor são puladas até os pares se alinharem de novo; uma seção sem fim é fechada; um arquivo cortado é lido até o corte; um DXF binário cortado é lido até o último valor inteiro. Quando uma seção, um bloco ou um objeto ainda não pode ser lido, ele é deixado de fora e nomeado, e a leitura segue além dele.
- DWG: objetos que falham em suas verificações ou não podem ser decodificados são deixados de fora, e uma lista de objetos perdida é reconstruída percorrendo os dados dos objetos.

O arquivo no disco não é alterado. O desenho recuperado abre sem estar salvo: salve-o com um novo nome. Um arquivo do qual nada pode ser lido é recusado, com o motivo.

### LEGACYTEXT

Converte texto digitado com fontes vietnamitas antigas de 8 bits para Unicode. Nomes curtos `TEXTTOUNICODE` e `VNTEXT`.

Desenhos vietnamitas mais antigos guardam o texto como caracteres ocidentais que só a fonte transforma em vietnamita: texto TCVN3 nas fontes ABC (`.VnTime`, `.VnArial`, e as fontes em maiúsculas cujos nomes terminam em `H`), e texto VNI nas fontes VNI (`VNI-Times`). O CadCraft mostra esse texto como ele se lê assim que o desenho abre, pela fonte do seu estilo de texto, do objeto, ou de um trecho dentro de texto de parágrafo; o arquivo ainda guarda os caracteres antigos.

{{cmd:LEGACYTEXT}} informa quantos textos encontrou em cada codificação e pergunta `Convert … to Unicode?`. `Yes` reescreve cada um (modelo, folhas, blocos, valores e definições de atributos) e dá aos estilos de texto uma fonte Unicode (Times New Roman, Arial ou Courier New, conforme o tipo da fonte antiga), em um único passo de desfazer. A formatação dentro de texto de parágrafo é mantida.

Quando nenhum texto usa uma fonte conhecida (um estilo que perdeu o nome da fonte), pergunta `Read selected texts as [Tcvn3/Vni/None]`: escolha a codificação e selecione os textos. Texto que já é Unicode é deixado em paz. Substituições de texto de cota e texto de multichamada não são convertidas.

### CONIC

Aliases: `CON`. Desenha um arco cônico exato (um pedaço de elipse, parábola ou hipérbole) como um único objeto. `Start point`, `End point`, depois o `Apex`: o ponto onde as tangentes nas duas extremidades se encontram. Por último, `Point the curve passes through, or [Rho]`: clique em um ponto e a curva passa por ele, ou digite `R` e um número de 0,001 a 0,999, ou pressione {{key:Enter}} para manter o último rho (0,5 na primeira vez). Rho é a distância do meio da curva até o meio da linha entre início e fim, como parte do caminho até o vértice: abaixo de 0,5 um pedaço de elipse (0,4142 com o vértice no canto de um quadrado é um quarto de círculo), 0,5 uma parábola, acima de 0,5 um pedaço de hipérbole.

A cônica é uma spline: grau 2, três pontos de controle e pesos 1, w, 1 com w = rho / (1 − rho). DXF 2000 e DWG a mantêm como uma SPLINE racional real, para que outros programas a abram como spline. {{ui:Propriedades}} mostra seu tipo e rho; seus grips movem o início, o vértice, o fim e rho (o grip na curva). Como toda spline, deslocar, aparar, estender, concordar, quebrar e unir não funcionam nela: {{cmd:EXPLODE}} primeiro. Veja [Splines e polilinhas](topic:splines).

### TWEEN

Aliases: `TW`. Cria curvas intermediárias entre duas curvas. `Select the first curve`, `Select the second curve` (uma linha, arco, círculo, polilinha ou spline), depois `Number of curves in between [Match/Refit]` (1 a 500). Match escolhe como um ponto de uma curva se associa a um ponto da outra: por `Parameter` (o padrão: cada curva é ajustada à outra sem mudar sua forma, e as curvas intermediárias são misturadas com exatidão; dois círculos dão círculos) ou por `Length` (pontos na mesma fração do comprimento de cada curva são pareados; o resultado é ajustado dentro de uma tolerância). Refit reajusta cada nova curva com menos pontos de controle dentro de uma tolerância que você informa. Se as duas curvas correm em sentidos opostos, a segunda é virada para que não haja torção. As novas curvas são splines na camada da primeira curva; as duas permanecem.

### TEXTPATH

Aliases: `ARCTEXT`, `TEXTONPATH`. Coloca texto ao longo de uma curva. `Select a line, arc, circle, polyline, spline or ellipse`, `Enter the text`, a altura do texto (pulada quando o estilo de texto atual tem altura fixa), depois uma prévia e as opções: Side (as letras ficam acima ou abaixo da curva), Offset (a folga entre a curva e o texto), Justify (Left, Center, Right, ou Fit, que espalha as letras por toda a curva), SPacing (espaço extra entre letras), Reverse (corre no outro sentido), e, em uma curva fechada, Point (onde na curva o texto é justificado; sem ele, o topo). Pressione {{key:Enter}} para posicionar. Em um círculo, o texto começa centralizado sobre o topo, lido de fora. Em uma curva aberta, lê-se da esquerda para a direita.

Cada letra é um texto de linha única comum na camada atual, na estilo de texto atual, e as letras formam um grupo, então um clique as escolhe todas quando a seleção por grupo está ligada. DWG e DXF as mantêm como texto simples, e são plotadas como aparecem. Elas não seguem a curva se você a alterar: apague-as e execute o comando de novo. Para mudar o texto, faça o mesmo. Texto da direita para a esquerda e em escrita árabe é recusado, porque suas letras se unem. Em um canto vivo de polilinha, as letras podem se tocar ou se sobrepor no lado interno.

### PLINECONVERTMODE

`Enter new value for PLINECONVERTMODE (0 Lines, 1 Arcs)`. Como {{cmd:SPLINEDIT}} (converter em Polilinha) e {{cmd:PEDIT}} transformam uma spline em polilinha. 0 (o usual) dá segmentos de linha curtos, tantos por vão de nó quanto você digitar. 1 dá uma polilinha de arcos (segmentos de bulge): você digita uma tolerância, a maior distância permitida entre a curva e a polilinha, e os arcos se tocam tangentemente para que a curva fique suave. Arcos precisam de muito menos segmentos para a mesma tolerância, o que é o que programas de CNC, laser e fresadora querem. A configuração vale para a sessão; na pergunta de precisão você também pode digitar `A` (Arcos), e na pergunta de tolerância `L` (Linhas).

### PLINECONVERTTOL

`Enter the tolerance for converting a spline to arcs (0 = from the spline's size)`. A maior distância entre uma spline e a polilinha de arcos que a substitui quando {{cmd:PLINECONVERTMODE}} é 1. 0 (o usual) significa 0,01 % do tamanho da spline.

### ETRANSMIT

Aliases: `ARCHIVE`, `ETR`. Empacota o desenho aberto e tudo o que ele usa em um único zip, para enviar um trabalho a um consultor ou uma gráfica: os desenhos que ele vincula (e os que esses vinculam, enquanto houver), suas imagens, subjacentes PDF, os arquivos de fonte que seus estilos de texto citam, o arquivo de tabela de estilos de plotagem que suas folhas citam, e um texto de relatório que lista cada arquivo. Os caminhos dentro dos desenhos empacotados são tornados relativos, para que o zip abra em outro computador como está; um caminho que já serve é deixado como escrito. Seu desenho no disco não é alterado: o pacote é feito a partir de uma cópia salva da forma como {{cmd:SAVE}} gravaria. Um desenho vinculado que está carregado no CadCraft é salvo dentro do desenho empacotado.

No CadCraft Studio os arquivos são lidos ao lado do desenho quando o programa tem permissão. Em um navegador, e para o que o Studio não tem permissão de ler, a caixa lista os arquivos em "Not found: pick them", com {{ui:Escolha os arquivos}} e {{ui:Escolha uma pasta}}. Um arquivo com o mesmo nome é encontrado em qualquer lugar de uma pasta que você escolher. Fontes não encontradas são listadas somente no relatório: são lidas do computador que abrir o desenho. Um DWG cujos caminhos tiveram de mudar é gravado de novo pelo gravador DWG do CadCraft; o relatório diz quais arquivos foram.

### GISIMPORT

Aliases: `GIS`, `SHPIN`. Traz dados GIS. Escolha um shapefile (o .shp e seu .dbf, e o .prj e .shx se você os tiver, ou um zip que os contenha) ou um arquivo GeoJSON. Uma caixa de diálogo pergunta: o sistema de coordenadas (usar os números do arquivo, ou converter para um sistema que você escolher: necessário para GeoJSON, que está em longitude e latitude), a escala (unidades do desenho para uma unidade das coordenadas; começa nas unidades do desenho), as camadas (uma camada para cada camada do arquivo, ou uma para cada valor de um campo, com um prefixo de nome), e os atributos (dados estendidos em cada objeto, atributos de bloco, ambos ou nenhum, e quais campos).

Pontos viram pontos, linhas viram polilinhas (uma para cada parte), e áreas viram polilinhas fechadas, anéis externos e furos, prontas para {{cmd:HATCH}}. Elevações não são mantidas: o desenho é 2D. Os dados estendidos são gravados sob o nome de aplicativo CCGIS como strings `campo=valor`. Atributos de bloco usam um bloco chamado GIS_ e o nome da camada com um atributo invisível para cada campo; pontos recebem o bloco como seu símbolo, linhas e áreas o recebem no primeiro ponto e no centro. A importação inteira é um passo de desfazer. O CivilCraft lê os mesmos arquivos com o mesmo leitor.

### PREVIEWFILE

Alias: `PVF`. Escolha arquivos DWG ou DXF e veja a imagem de prévia salva em cada um, depois abra o que quiser. Salvar coloca uma pequena imagem da vista na tela nos arquivos DWG (todas as versões exceto 2007) e nos arquivos DXF 2000 e posteriores; desligue isso em Configurações, Arquivos, "Imagem de prévia em arquivos salvos". O painel Histórico mostra a imagem de cada versão que mantém neste computador. Arquivos de outros programas também mostram as deles. Mostrar as imagens no gerenciador de arquivos (Explorador do Windows, Finder) ainda não foi construído.
