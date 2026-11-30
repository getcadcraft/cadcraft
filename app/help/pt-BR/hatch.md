---
title: Hachura e preenchimento de áreas
summary: Preencha uma área com uma cor sólida ou um padrão padrão clicando dentro dela ou escolhendo formas fechadas, defina a escala e o ângulo do padrão, e altere uma hachura depois.
keywords: hachura, bhatch, preenchimento, preenchimento sólido, padrão, ansi31, ansi37, tijolo, terra, rede, linhas de corte, poché, ilha, contorno, escala, ângulo
from: 0617acf4
---

## O que você vai fazer

Um corte de parede preenchido com o padrão ANSI31, uma coluna nele deixada vazia, e um preenchimento sólido na coluna.

## Hachura clicando dentro de uma área

1. Desenhe um retângulo (`REC`, `0,0`, `@2000,1200`) e um círculo dentro dele (`C`, `1000,600`, `300`). Clique em {{ui:Extensão}}.
2. Clique em {{ui:Hachura}} no grupo {{ui:Desenhar}}, ou digite `H` e pressione {{key:Enter}}. O histórico informa qual padrão está atual, por exemplo `Hachura atual: ANSI31, escala 1, ângulo 0°`.
3. Digite `P` e pressione {{key:Enter}}, digite `ANSI31` e pressione {{key:Enter}}.
4. Digite `SC` e pressione {{key:Enter}}, digite `20` e pressione {{key:Enter}}. Os tamanhos do padrão são no papel, então um desenho plotado em 1:20 quer escala 20.
5. Em `Especifique um ponto interno`, clique dentro do retângulo, fora do círculo. A hachura aparece como uma prévia.
6. Pressione {{key:Enter}}. O retângulo é hachurado; o círculo dentro dele fica vazio, porque é uma ilha.

Clique dentro de várias áreas antes de pressionar {{key:Enter}} para fazer uma única hachura. `U` desfaz a última área.

## Um preenchimento sólido

1. Digite `H` e pressione {{key:Enter}}.
2. Digite `P`, pressione {{key:Enter}}, digite `SOLID` e pressione {{key:Enter}}.
3. Clique dentro do círculo e depois pressione {{key:Enter}}.

## Hachurar formas fechadas que você escolhe

Em vez de clicar dentro, digite `S` (Selecionar objetos) em `Especifique um ponto interno` e escolha polilinhas fechadas, círculos ou elipses fechadas, depois pressione {{key:Enter}}. Formas dentro de outras ficam vazias alternadamente (a externa hachurada, a seguinte vazia, e assim por diante).

## Padrões

Digite `?` na pergunta do padrão para ver a lista. Os padrões padrão são ANSI31 a ANSI38, LINE, NET, NET3, DASH, SQUARE, BRICK, DOTS e EARTH, e SOLID. Em um desenho em polegadas (ou com pés e polegadas como formato de comprimento), são usados os tamanhos em polegadas dos padrões, como no AutoCAD; caso contrário, os tamanhos em milímetros.

{{ui:Ângulo}} (`A`) gira o padrão inteiro: ANSI31 a 90° inclina para o outro lado.

**Arquivos de padrão.** Digite `F` (Arquivo de padrão) em `Especifique um ponto interno` e escolha um arquivo `.pat`. Os padrões nele se juntam à lista; com mais de um, você é perguntado qual usar. Um arquivo sem nenhum padrão que o CadCraft consiga ler informa isso, e qualquer padrão que ele tenha ignorado é contado. Os tamanhos em um arquivo `.pat` não têm unidade própria, então são lidos nas unidades do desenho. Só arquivos escritos no formato `.pat` usual foram testados; nenhum feito por outro programa.

**Escolher nas imagens.** Em `Especifique um ponto interno`, digite `LB` (LiBrary), ou clique nele na linha de comando: a biblioteca de hachuras abre com uma imagem de cada padrão. Escolha um, feche a biblioteca e continue escolhendo áreas.

**Tamanho real.** Tijolo e madeira podem ser desenhados com seus tamanhos reais em vez de uma escala. Na pergunta do padrão em `HATCH`, digite `RS`, ou abra {{cmd:HATCHLIB}}. Tijolo pede o amarramento (stretcher, English, Flemish ou stack), o comprimento do tijolo e a altura da fiada com uma junta, e a largura da junta: 225 x 75 com junta de 10 para começar, depois os seus. Madeira pede uma lista: vão, tábua, vão, tábua (20, 50, 20, 100 para começar). Os tamanhos estão nas unidades do desenho e continuam editáveis em {{ui:Propriedades}} sob Tamanho real. Estes tamanhos iniciais não são um padrão verificado.

**A biblioteca.** {{cmd:HATCHLIB}} mostra uma imagem de cada padrão, permite carregar e exportar arquivos `.pat`, e edita uma cópia de qualquer padrão linha por linha com uma prévia ao vivo.

## Alterar uma hachura

Selecione-a (clique em uma de suas linhas). Em {{ui:Propriedades}}: {{ui:Padrão}}, {{ui:Escala do padrão}} e {{ui:Ângulo do padrão}}. Hachuras de desenhos abertos mostram o padrão quando é um dos padrões padrão; os outros aparecem como um tom claro da cor delas.

## Ver as linhas sob um preenchimento

{{cmd:FILL}} `OFF` (ou {{cmd:FILLMODE}} `0`) transforma todo preenchimento sólido e de gradiente do desenho no seu contorno, e uma polilinha com largura nas suas arestas. Use para ver as linhas sob um preenchimento pesado, ou para economizar tinta em uma plotagem de conferência; a plotagem segue essa configuração. `FILL` `ON` devolve os preenchimentos. Nada no desenho muda, e a configuração é salva com o arquivo. <!-- ORS2.6 -->

## Erros comuns

- **"Nenhum contorno fechado em volta desse ponto."** Há uma falha no contorno, ou parte dele está fora da tela: o CadCraft olha apenas o que está na tela. Feche a falha (amplie os cantos), ou reduza o zoom.
- **"O padrão é denso demais para ser desenhado nesta escala."** As linhas ficariam mais próximas do que o desenho consegue mostrar. Use uma escala maior: experimente a escala de plotagem (20 para 1:20).
- **O padrão parece enorme ou minúsculo.** A escala é em unidades de desenho por unidade do padrão; veja o passo 4 acima.
- **A hachura deixou de acompanhar o contorno.** Uma hachura feita com {{cmd:HATCH}} permanece com os objetos de que foi feita: mova, gire ou escale o contorno e a hachura vai junto; redesenhe-a com um grip e a hachura é recalculada. O vínculo termina quando o contorno deixa de fechar, quando você redesenha a própria hachura à mão, ou quando a apara, e a linha de comando informa isso. Nada se perde: hachure a área de novo para criar o vínculo outra vez.

## Uma hachura que permanece com seu contorno

Uma hachura que você faz com `HATCH` lembra o que a limita. Mova, gire ou escale o contorno e a hachura e seu padrão vão junto. Arraste um grip para redesenhar o contorno e a hachura é recalculada. Mova a hachura sozinha e o contorno dela vem junto, como uma forma preenchida em um programa de desenho.

O vínculo termina, e a linha de comando informa isso, se o contorno deixar de fechar ou se você redesenhar a hachura à mão. A hachura em si permanece. Digite `AS` durante a hachura para criar hachuras independentes. Copie uma hachura com o contorno e a cópia terá seu próprio vínculo.

`HATCHEDIT` (`HE`) altera o padrão, a escala, o ângulo e a origem de uma hachura, e a vincula a um contorno ou encerra o vínculo. O vínculo é salvo em arquivos DWG e DXF 2000. Um arquivo DXF R12 não tem objeto de hachura, e vínculos feitos em outros programas não são lidos: use `HATCHEDIT` e Vincular para esses.

Uma hachura que não tem mais contorno (o contorno foi apagado, ou o arquivo veio sem ele) pode recebê-lo de volta: `HATCHGENERATEBOUNDARY` (`HGB`) desenha uma polilinha fechada em volta de cada laço da hachura e, se você responder Sim, vincula a hachura a elas.

**Grips em uma hachura.** Selecione uma hachura e ela mostra um grip em cada canto do seu contorno e um na origem do padrão. Arraste um canto para redesenhar uma hachura não vinculada. Em uma hachura vinculada, o grip do canto redesenha os objetos que a limitam (uma extremidade de linha, um vértice de polilinha) e a hachura acompanha; um canto que não é canto de nenhum objeto do contorno (um pedaço de círculo) encerra o vínculo. Arraste o grip da origem para deslizar o padrão. Uma hachura com centenas de cantos mostra apenas o grip da origem.

## Uma forma com preenchimento próprio

{{cmd:SHAPEFILL}}, ou a opção Preencher de {{cmd:RECTANG}} e {{cmd:PLINE}}, dá a uma forma fechada um preenchimento próprio: uma hachura vinculada a ela que você não consegue separar por acidente. Selecionar uma seleciona as duas; mover, esticar e apagar agem sobre as duas. É a mesma hachura vinculada descrita acima, então o arquivo é uma polilinha e uma hachura, e qualquer programa pode abri-lo.

## Um preenchimento de gradiente

`GRADIENT` (`GD`) preenche uma área com um gradiente em vez de um padrão: as mesmas escolhas de `HATCH`, depois de perguntar o tipo (linear, cilíndrico, esférico, hemisférico, curvo, e cada um deles invertido), uma cor com tom ou duas cores, o ângulo, e se é centralizado ou não. Em `HATCH`, a opção `G` faz o mesmo. `HATCHEDIT` `G`, ou {{ui:Propriedades}} em Gradiente, altera um gradiente ou transforma qualquer hachura em um.

Um gradiente aparece na tela e nas plotagens. Salvo como DWG 2004 ou posterior, outros programas recebem uma hachura de gradiente real. DXF 2004 e posteriores também o mantêm. DXF 2000 e DWG 2000 não têm gradiente: lá o CadCraft o mantém para si, e outros programas veem um preenchimento sólido na primeira cor.

## Aparar uma hachura

`TRIM` apara uma hachura como qualquer outro objeto. Clique na hachura do lado da aresta de corte que você quer remover: as arestas dividem a área hachurada e aquele pedaço é removido. No modo Rápido, todo objeto é uma aresta de corte; escolha as arestas primeiro (opção `T`) quando houver muitas. Uma hachura aparada deixa de estar vinculada ao seu contorno, porque deixa de preenchê-lo.

### Recortar uma forma poligonal de uma hachura

1. Hachure uma área.
2. Desenhe a forma de corte como uma polilinha fechada: digite `PL`, clique nos cantos e depois digite `C` para fechá-la. Ela pode ficar dentro da hachura ou cruzar a borda dela.
3. Digite `TR` e pressione {{key:Enter}}.
4. Clique em uma das linhas da hachura **dentro** do polígono para remover essa parte e deixar um furo. Clique em uma linha da hachura **fora** do polígono para manter apenas o que está dentro dele.
5. Pressione {{key:Enter}}. Você pode apagar o polígono depois; a hachura mantém a nova forma.

Se outras linhas cruzarem a mesma área e também a cortarem, digite `T` primeiro e escolha somente o polígono como aresta de corte.
