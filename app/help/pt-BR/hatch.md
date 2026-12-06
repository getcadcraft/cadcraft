---
title: Hachura e áreas de preenchimento
summary: Preencha uma área com uma cor sólida ou um padrão-padrão clicando dentro dela ou escolhendo formas fechadas, defina a escala e o ângulo do padrão, e altere uma hachura depois.
keywords: hachura, bhatch, preenchimento, preenchimento sólido, padrão, ansi31, ansi37, tijolo, terra, rede, linhas de seção, poché, ilha, limite, escala, ângulo
from: 2922c8d3
---

## O que você vai criar

Uma seção de parede preenchida com o padrão ANSI31, um pilar dentro dela deixado vazio e um preenchimento sólido no pilar.

## Hachurar clicando dentro de uma área

1. Desenhe um retângulo (`REC`, `0,0`, `@2000,1200`) e um círculo dentro dele (`C`, `1000,600`, `300`). Clique em {{ui:Extensão}}.
2. Clique em {{ui:Hachura}} no grupo {{ui:Desenhar}}, ou digite `H` e pressione {{key:Enter}}. O histórico diz qual padrão está atual, por exemplo `Hachura atual: ANSI31, escala 1, ângulo 0°`.
3. Digite `P` e pressione {{key:Enter}}, digite `ANSI31` e pressione {{key:Enter}}.
4. Digite `SC` e pressione {{key:Enter}}, digite `20` e pressione {{key:Enter}}. Os tamanhos de padrão são no papel, então um desenho plotado em 1:20 quer escala 20.
5. Em `Escolha o ponto interno`, clique dentro do retângulo, fora do círculo. A hachura aparece como prévia.
6. Pressione {{key:Enter}}. O retângulo é hachurado; o círculo dentro permanece vazio, porque é uma ilha.

Clique dentro de várias áreas antes de pressionar {{key:Enter}} para fazê-las uma só hachura. `U` desfaz a última área.

## Um preenchimento sólido

1. Digite `H` e pressione {{key:Enter}}.
2. Digite `P`, pressione {{key:Enter}}, digite `SOLID` e pressione {{key:Enter}}.
3. Clique dentro do círculo e depois pressione {{key:Enter}}.

## Hachurar formas fechadas que você escolhe

Em vez de clicar dentro, digite `S` (Selecionar objetos) em `Escolha o ponto interno` e escolha polilinhas fechadas, círculos ou elipses fechadas, depois pressione {{key:Enter}}. Formas dentro de outras ficam vazias por sua vez (a externa hachurada, a seguinte vazia, e assim por diante).

## Padrões

Digite `?` na pergunta do padrão para ver a lista. Os padrões-padrão são ANSI31 a ANSI38, LINE, NET, NET3, DASH, SQUARE, BRICK, DOTS e EARTH, e SOLID. Em um desenho em polegadas (ou com pés e polegadas como formato de comprimento), são usados os tamanhos em polegadas dos padrões, como no AutoCAD; caso contrário, os tamanhos em milímetros.

**Padrões de paisagismo e pavimentação.** Mais quatorze padrões, desenhados para plantas de implantação. Para cobertura de solo: GRASS (pequenos tufos de lâminas), GRAVEL (pedrinhas espalhadas), PLANTING (anéis de arbustos com uma marca central), MULCH (lascas curtas em todas as direções) e BARK (lascas longas). Para pavimentação e alvenaria: RUNBOND12 (aparelho de meia-vez, deslocado pela metade), RUNBOND13 (aparelho deslocado por um terço), STACKBOND (juntas alinhadas), BASKETWEAVE, HERRINGBONE (a 90°), ASHLAR (fiadas de comprimentos aleatórios), FLAGSTONE (pedras irregulares), SETTS (pequenas placas escalonadas) e HEXAGON. Os padrões "aleatórios" são sempre os mesmos cada vez que você os desenha, então um desenho nunca muda entre sessões. São linhas de padrão como as padrão, então escalam e giram como elas e são salvos em arquivos DXF e DWG com suas próprias linhas, como os padrões-padrão. O tamanho deles na escala 1 é um tamanho de papel, alguns milímetros por pedra: defina a escala para o tamanho real, por exemplo uma escala de 20 para desenhar tijolos de 6 mm como tijolos de 120 mm em um desenho 1:1 em milímetros. Em um desenho em polegadas os tamanhos são os mesmos padrões em polegadas. {{cmd:HATCHLIB}} mostra cada um com uma imagem.

{{ui:Ângulo}} (`A`) gira o padrão inteiro: ANSI31 a 90° inclina para o outro lado.

**Arquivos de padrão.** Digite `F` (Arquivo de padrão) em `Escolha o ponto interno` e escolha um arquivo `.pat`. Os padrões dele entram na lista; com mais de um, pergunta-se qual usar. Um arquivo sem nenhum padrão que o CadCraft consiga ler informa isso, e qualquer padrão que tenha sido pulado é contado. Tamanhos em um arquivo `.pat` não têm unidade própria, então são lidos nas unidades do desenho. Só foram testados arquivos escritos no formato `.pat` usual; nenhum feito por outro programa.

**Escolher a partir de imagens.** Em `Escolha o ponto interno`, digite `LB` (LiBrary), ou clique nele na linha de comando: a biblioteca de hachuras abre com uma imagem de cada padrão. Escolha um, feche a biblioteca e continue escolhendo áreas.

**Tamanho real.** Tijolo e madeira podem ser desenhados a partir de seus tamanhos reais em vez de uma escala. Na pergunta do padrão em `HATCH`, digite `RS`, ou abra {{cmd:HATCHLIB}}. Tijolo recebe seu aparelho (stretcher, inglês, flamengo ou stack), o comprimento do tijolo e a altura da fiada com uma junta, e a largura da junta: 225 x 75 com junta de 10 para começar, depois os seus. Madeira recebe uma lista: folga, tábua, folga, tábua (20, 50, 20, 100 para começar). Os tamanhos estão nas unidades do desenho e continuam editáveis em {{ui:Propriedades}}, em Tamanho real. Esses tamanhos iniciais não são um padrão verificado.

**A biblioteca.** {{cmd:HATCHLIB}} mostra uma imagem de cada padrão, permite carregar e exportar arquivos `.pat`, e edita uma cópia de qualquer padrão linha por linha, com uma prévia ao vivo.

## Alterar uma hachura

Selecione-a (clique em uma de suas linhas). Em {{ui:Propriedades}}: {{ui:Padrão}}, {{ui:Escala do padrão}} e {{ui:Ângulo do padrão}}. Hachuras de desenhos abertos mostram seu padrão quando é um dos padrões-padrão; os outros aparecem como um tom claro da cor deles.

## Ver as linhas sob um preenchimento

{{cmd:FILL}} `OFF` (ou {{cmd:FILLMODE}} `0`) transforma todo preenchimento sólido e de gradiente do desenho em seu contorno, e uma polilinha com largura em suas arestas. Use-o para ver linhas sob um preenchimento pesado, ou para economizar tinta em uma prova de plotagem; a plotagem segue a mesma configuração. `FILL` `ON` devolve os preenchimentos. Nada no desenho muda, e a configuração é salva com o arquivo. <!-- ORS2.6 -->

## Erros comuns

- **"Nenhum contorno fechado ao redor desse ponto."** Há uma falha no contorno, ou parte dele está fora da tela: o CadCraft olha apenas o que está na tela. Feche a falha (amplie os cantos) ou afaste a vista.
- **"O padrão é denso demais para ser desenhado nesta escala."** As linhas ficariam mais próximas do que o desenho consegue mostrar. Use uma escala maior: experimente a escala de plotagem (20 para 1:20).
- **O padrão parece enorme ou minúsculo.** A escala é em unidades do desenho por unidade do padrão; veja o passo 4 acima.
- **A hachura deixou de seguir o seu contorno.** Uma hachura feita com {{cmd:HATCH}} permanece com os objetos de que foi feita: mova, gire ou escale o contorno e a hachura vai junto; remodele-o com um grip e a hachura é recalculada. O vínculo termina quando o contorno deixa de fechar, quando você remodela a própria hachura à mão, ou quando a apara, e a linha de comando informa isso. Nada se perde: hachure a área de novo para vinculá-la outra vez.

## Uma hachura que permanece com o seu limite

Uma hachura que você cria com `HATCH` lembra o que a delimita. Mova, gire ou escale o limite e a hachura e o seu padrão vão junto. Arraste um grip para remodelar o limite e a hachura é recalculada. Mova a hachura sozinha e o seu limite vem junto, como uma forma preenchida em um programa de desenho.

O vínculo termina, e a linha de comando informa isso, se o limite deixar de fechar ou se você remodelar a hachura à mão. A própria hachura permanece. Digite `AS` durante a hachura para criar hachuras independentes. Copie uma hachura com seu limite e a cópia terá seu próprio vínculo.

`HATCHEDIT` (`HE`) altera o padrão, a escala, o ângulo e a origem de uma hachura, e a vincula a um limite ou encerra o vínculo. O vínculo é salvo em arquivos DWG e DXF 2000. Um arquivo DXF R12 não tem objeto de hachura, e vínculos feitos em outros programas não são lidos: use `HATCHEDIT` e Vincular para esses casos.

Uma hachura que não tem mais limite (o limite foi apagado, ou o arquivo veio sem ele) pode recuperá-lo: `HATCHGENERATEBOUNDARY` (`HGB`) desenha uma polilinha fechada ao redor de cada laço da hachura e, se você responder Sim, vincula a hachura a elas.

**Grips em uma hachura.** Selecione uma hachura e ela mostra um grip em cada canto do seu limite e um na origem do padrão. Arraste um canto para remodelar uma hachura não vinculada. Em uma hachura vinculada, o grip de canto remodela os objetos que a delimitam (uma ponta de linha, um vértice de polilinha) e a hachura segue; um canto que não é canto de nenhum objeto do limite (um pedaço de círculo) encerra o vínculo. Arraste o grip da origem para deslizar o padrão. Uma hachura com centenas de cantos mostra apenas o grip da origem.

## Uma forma com preenchimento próprio

{{cmd:SHAPEFILL}}, ou a opção Preencher de {{cmd:RECTANG}} e {{cmd:PLINE}}, dá a uma forma fechada um preenchimento próprio: uma hachura vinculada a ela, que você não consegue separar sem querer. Selecionar um dos dois seleciona ambos; mover, esticar e apagar agem sobre os dois. É a mesma hachura vinculada de cima, então o arquivo é uma polilinha e uma hachura, e qualquer programa pode abri-lo.

## Um preenchimento de gradiente

`GRADIENT` (`GD`) preenche uma área com um gradiente em vez de um padrão: as mesmas escolhas de `HATCH`, depois de perguntar o tipo (linear, cilíndrico, esférico, hemisférico, curvo, e cada um deles invertido), uma cor com um tom ou duas cores, o ângulo, e centralizado ou não. Em `HATCH`, a opção `G` faz o mesmo. `HATCHEDIT` `G`, ou {{ui:Propriedades}} em Gradiente, altera um gradiente ou transforma qualquer hachura em um.

Um gradiente aparece na tela e nas plotagens. Salve como DWG 2004 ou posterior e outros programas recebem uma hachura de gradiente de verdade. DXF 2004 e posteriores também o mantêm. DXF 2000 e DWG 2000 não têm gradiente: ali o CadCraft o mantém para si, e outros programas veem um preenchimento sólido na primeira cor.

## Aparar uma hachura

`TRIM` corta uma hachura como qualquer outro objeto. Clique na hachura do lado da aresta de corte que você quer remover: as arestas dividem a área hachurada, e essa parte é retirada. No modo Rápido, cada objeto é uma aresta de corte; escolha as arestas primeiro (opção `T`) quando houver muitas. Uma hachura aparada não fica mais vinculada ao seu limite, porque não preenche mais o limite.

### Recortar uma forma poligonal de uma hachura

1. Hachure uma área.
2. Desenhe a forma de corte como uma polilinha fechada: digite `PL`, clique nos cantos, depois digite `C` para fechá-la. Ela pode ficar dentro da hachura ou cruzar a sua borda.
3. Digite `TR` e pressione {{key:Enter}}.
4. Clique em uma das linhas da hachura **dentro** do polígono para remover essa parte e deixar um furo. Clique em uma linha da hachura **fora** do polígono para manter apenas o que está dentro dele.
5. Pressione {{key:Enter}}. Você pode apagar o polígono depois; a hachura mantém sua nova forma.

Se outras linhas cruzam a mesma área e também a cortam, digite `T` primeiro e escolha apenas o polígono como aresta de corte.
