---
title: Formas, cortes, deslocamentos e travamentos de paredes 2D
summary: Desenhe paredes como retângulos, polígonos e arcos, divida e reúna-as, mova-as por uma cota, e trave uma parede a outra ou a uma linha de grade. As mesmas ferramentas das paredes do BimCraft.
keywords: parede, ferramentas de paredes, WALLRECT, WALLROT, WALLPOLY, WALLARC, WALLTAN, WALLPICK, WALLTRACE, WALLSPLIT, WALLSPLITGAP, WALLDISJOIN, WALLJOINSTYLE, estilo de união, meia-esquadria, topo, reto, cadeado, grip, arrastar extremidade, girar, WALLDELSEG, WALLREJOIN, WALLJOIN, WJ, unir duas paredes, estender paredes até encontrar, WALLDIM, WALLOFFSET, WALLSTRETCH, WALLHOLD, WALLHOLDDIM, WALLGRID, WALLUNHOLD, WALLHOLDS, WALLJOINS, união, desabilitar união, travar, linha de grade, dividir, vão, deslocamento, linha de localização
from: 0a34fe70
---

Estas ferramentas trabalham nas paredes 2D criadas por `WALL` (veja "Desenhar paredes, portas e janelas inteligentes em 2D"). Elas usam as mesmas regras das ferramentas de parede do BimCraft, então uma parede se comporta igual nos dois.

## Onde estão as ferramentas

- Na barra de ferramentas, o grupo {{ui:Paredes}} tem {{ui:Parede}}, {{ui:Retângulo}}, {{ui:Dividir}} e {{ui:Deslocar}}. Seu menu {{ui:Mais}} tem todas as outras ferramentas de parede, cada uma com seu ícone.
- Nos estilos de faixa de opções, a guia {{ui:Paredes}} tem os painéis {{ui:Desenhar paredes}}, {{ui:Cortar}}, {{ui:Definir e modificar}}, {{ui:Manter}} e {{ui:Unir}}.
- Em uma folha, as linhas de ferramentas e a caixa de ferramentas mostram o mesmo grupo {{ui:Paredes}}.
- Você também pode digitar qualquer comando citado abaixo.

## As uniões são armazenadas

Quando a extremidade de uma parede cai sobre outra parede, o CadCraft salva essa união nas duas paredes. Ele não recalcula mais as uniões a partir de onde as extremidades por acaso estão. Então:

- Paredes unidas a uma parede que você move a acompanham e permanecem unidas. Suas extremidades deslizam ao longo das próprias linhas, então nada gira.
- Arraste uma extremidade de uma parede pelo seu grip e a parede unida ali mantém a própria direção. A extremidade dela desliza ao longo da própria linha para encontrar a parede arrastada, então a extremidade arrastada cai sobre essa linha, nem sempre sob o cursor. A prévia mostra onde. Uma parede que se encosta na parede arrastada acompanha ao longo da própria linha. Arrastar a extremidade diretamente ao longo da parede muda o comprimento dela, e a parede unida ali se move com ela.
- {{ui:Girar}} em uma parede unida funciona da mesma forma: as extremidades dos vizinhos deslizam ao longo das próprias linhas até a parede girada.
- Para mover um canto, selecione as duas paredes que se encontram ali e arraste o grip do canto. Ambas permanecem no canto e ambas giram. As paredes mais adiante permanecem como estavam.
- Mantenha {{key:Alt}} pressionado ao clicar na nova posição do grip para desfazer as uniões de propósito: a parede vai para onde você a colocou, e nada a acompanha.
- Se um arrasto fizer uma parede unida girar de volta por sua própria extremidade distante, ele é recusado e nada muda.
- Uma parede que você desenha com {{ui:Desabilitar uniões}} (`D` em `WALL`), ou desliga em Propriedades ({{ui:Impedir união no início}}, {{ui:Impedir união no fim}}), fica livre nessa extremidade, mesmo que toque outra parede, até você permitir de novo.
- `WALLDISJOIN` ({{ui:Desabilitar união}} no grupo {{ui:Paredes}}) faz o mesmo com um clique: clique em uma parede perto de uma extremidade para desabilitar as uniões ali, e clique de novo para permiti-las.
- Um desenho mais antigo não tem uniões armazenadas ainda. A primeira alteração que você fizer as encontra uma vez, a partir de como as paredes estavam antes da alteração, e as salva. `WALLJOINS` faz isso de imediato.
- Arquivos DWG e DXF carregam as uniões dentro de cada parede. O CadCraft as lê de volta como salvas. Um programa que não mantém dados estendidos mostra as paredes como blocos comuns e descarta as uniões, e uma união cujas paredes foram movidas em outro programa é descartada na próxima vez que você alterar qualquer uma das duas.

## Estilo de união de um canto

Um canto onde duas paredes se encontram ponta a ponta é desenhado como meia-esquadria, a menos que você escolha outro estilo.

- `WALLJOINSTYLE` ({{ui:Estilo de união}} no grupo {{ui:Paredes}}): clique no canto. Cada clique passa para o próximo estilo: {{ui:Meia-esquadria}}, {{ui:Topo}}, {{ui:Reto}}, e depois {{ui:Meia-esquadria}} de novo. Digite `T` para alternar qual das duas paredes passa pelo canto em que você clicou por último. Pressione {{key:Enter}} para terminar. Uma execução do comando é um passo de desfazer.
- {{ui:Topo}}: uma parede passa até a face distante da outra, e a outra para encostada no lado dela. {{ui:Reto}}: o mesmo, mas a parede que passa termina em esquadro com ela mesma. Em ângulo reto, os dois são parecidos.
- Em Propriedades de uma parede: {{ui:Estilo de união no início}}, {{ui:Estilo de união no fim}}, e {{ui:Passa por cima no início}}, {{ui:Passa por cima no fim}}.
- O estilo é salvo com as duas paredes e viaja em arquivos DWG e DXF. Uma cópia de uma parede começa sem ele.
- Uma união em T não tem estilo para escolher: a parede cujo lado é encontrado é a que passa. Um canto onde três ou mais paredes se encontram continua sendo meia-esquadria. Também continua sendo, um canto muito agudo (abaixo de cerca de 30 graus) e duas paredes em uma só linha.

## Desenhar formas de parede

Cada uma faz as paredes em um passo de desfazer, com os cantos unidos. Em `WALL`, `O` define um deslocamento de posicionamento (a que distância à esquerda dos seus cliques a parede vai) e `D` desliga a união para as paredes que você desenhar a seguir.

- `WALLRECT` (`WR`): dois cantos opostos, como `RECTANG`. Sua opção `3P` (3Pontos) é `WALLROT`.
- `WALLROT`: o primeiro lado, depois a distância que o outro lado vai, para um retângulo em qualquer ângulo.
- `WALLPOLY` (`WP`): o número de lados (3 a 64), o centro, `I` para inscrito ou `C` para circunscrito, depois o raio, como `POLYGON`: clique, ou digite (um raio digitado vai na direção do ponteiro, ou ao longo de X quando o ponteiro ainda está no centro).
- `WALLARC` (`WARC`): centro, início, fim. `D` inverte o sentido do arco.
- `WALLTAN`: clique perto da extremidade de uma parede, depois na extremidade do arco, que sai ao longo dessa parede.
- `WALLPICK`: clique em uma linha ou polilinha e diga se quer também as linhas unidas a ela.
- `WALLTRACE`: clique dentro de uma área fechada de linhas e paredes para colocar paredes em volta da menor delas.

Paredes em planta são retas, então um arco é desenhado como pequenas paredes retas de 15 graus cada. Elas se unem como qualquer canto.

## Cortar paredes

- `WALLSPLIT` (`WS`): clique na parede, depois no ponto. `C` corta onde outra parede a cruza, `G` deixa uma folga entre as partes, `F` deixa as extremidades cortadas livres em vez de unidas. A primeira parte mantém o lugar da parede no desenho, e portas e janelas vão com a parte delas. Um corte através de uma porta ou janela é recusado.
- `WALLSPLITGAP` ({{ui:Dividir com vão}}): o mesmo corte, mas pede a folga primeiro.
- `WALLDELSEG`: clique na parede, depois nas duas extremidades do pedaço a apagar.
- `WALLREJOIN`: clique em duas partes de uma mesma parede para torná-las uma só de novo.

## Unir duas paredes

- `WALLJOIN` (`WJ`, {{ui:Unir paredes}}): clique em duas paredes, cada uma na parte que quer manter. Ambas vão até o ponto onde suas linhas de centro se encontram e formam um canto, como a Concordância com raio 0 faz para linhas. Quando esse ponto está bem dentro de uma parede, a outra termina nele e forma um T. Paredes que se cruzam são aparadas até o canto. Um "Impedir união" em uma extremidade que se move é retirado. Portas e janelas permanecem onde estão; se uma delas não couber mais na parede, a união é recusada.

## Mover paredes por distância

- `WALLDIM` ({{ui:Editar por dimensão}}): clique em uma cota linear ou alinhada que vai de uma parede a outra, depois digite o novo valor. A parede na extremidade distante se move em esquadro consigo mesma, a parede na primeira extremidade permanece, e as paredes unidas a ela acompanham. O ponto distante da cota se move com a parede, então a cota mostra o valor que você digitou.
- `WALLOFFSET` (`WO`): clique em uma parede, depois no lado para o qual movê-la (`D` digita uma distância, `C` faz uma cópia no lugar).
- `WALLSTRETCH`: uma janela em volta das extremidades das paredes, depois um ponto base e um segundo ponto.
- Em Propriedades, um {{ui:Comprimento}} digitado mantém o início e leva junto a parede unida na extremidade distante, e uma nova {{ui:Espessura}} cresce a partir da {{ui:Linha de localização}} que você escolheu (a face esquerda, a face direita ou o centro).

## Cotar entre linhas de centro de paredes

A linha de centro de uma parede não é desenhada, mas o snap de objeto a encontra. Com o snap de objeto ligado ({{key:F3}}), mova o ponteiro sobre o meio da espessura de uma parede: o marcador diz `Centro da parede: extremidade` ou `Centro da parede: ponto médio`, e a linha de centro aparece tracejada enquanto o marcador está sobre ela. Com {{ui:Perpendicular}} ou {{ui:Mais próximo}} ligados na lista de snaps de objeto, esses também funcionam na linha de centro.

1. Inicie `DIMLINEAR` (ou `DIMALIGNED`).
2. Clique na primeira parede onde o marcador diz `Centro da parede: ponto médio` ou `Centro da parede: extremidade`.
3. Clique na segunda parede da mesma forma, depois clique onde a linha de cota deve ficar.
4. Para alterar a distância, inicie `WALLDIM`, clique na cota e digite o novo valor. A segunda parede se move.

O snap de linha de centro funciona em todo comando que pede um ponto.

## Travar paredes

Um travamento permanece com a parede no arquivo. Se você mover uma parede travada, a outra a acompanha. Se uma alteração mover as duas paredes de maneiras diferentes, ela é recusada e nada muda.

- `WALLHOLD`: trava uma parede a outra parede. `A` a move primeiro para a linha da outra parede, `K` mantém a distância que ela tem.
- `WALLHOLDDIM`: trava a distância entre duas paredes paralelas.
- `WALLGRID`: trava uma parede a uma linha de grade (uma linha em uma camada de grade com sua etiqueta em texto em uma das extremidades), seja ao longo dela, seja com uma extremidade sobre ela. Uma parede travada ao longo da linha mantém a distância que tem dela. Mova a linha de grade com `GRIDMOVE` e a parede a acompanha inteira, com suas paredes unidas. Uma parede que fica ao longo de uma linha de grade se move inteira com ela mesmo sem trava, e uma parede que apenas termina na linha é esticada por essa extremidade.
- `WALLHOLDS` lista os travamentos. `WALLUNHOLD` retira os travamentos de uma parede.
- Cada travamento mostra um pequeno cadeado no plano: ao lado do meio da parede travada, ou ao lado da extremidade travada a uma linha de grade. Clique em um cadeado para retirar esse travamento.

## O que ainda não existe aqui

Os travamentos usam as linhas de centro das paredes. Paredes aqui não têm camadas, então não há prioridade de camada em uma junção, e as paredes não são curvas (veja os arcos acima). Ninguém testou essas ferramentas em um desenho grande, e elas não foram verificadas em outro programa CAD.
