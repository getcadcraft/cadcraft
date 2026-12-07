---
title: Formas de parede, cortes, deslocamentos e travamentos para paredes 2D
summary: Desenhe paredes como retângulos, polígonos e arcos, divida-as e una-as novamente, mova-as por uma cota, e trave uma parede a outra ou a uma linha de eixo. As mesmas ferramentas das paredes do BimCraft.
keywords: parede, paredes, barra de paredes, botões de parede, WALLRECT, WALLROT, WALLPOLY, WALLARC, WALLTAN, WALLPICK, WALLTRACE, WALLSPLIT, WALLSPLITGAP, WALLDISJOIN, WALLJOINSTYLE, estilo de junção, meia-esquadria, topo, cortar em esquadro, cadeado, grip, arrastar extremidade, girar, WALLDELSEG, WALLREJOIN, WALLJOIN, WJ, unir duas paredes, estender paredes até encontrar, WALLDIM, WALLOFFSET, WALLSTRETCH, WALLHOLD, WALLHOLDDIM, WALLGRID, WALLUNHOLD, WALLHOLDS, WALLJOINS, junção, desautorizar junção, travar, linha de eixo, dividir, vão, deslocamento, linha de localização, meia-esquadria
from: ea4be29a
---

Estas ferramentas atuam sobre as paredes 2D criadas por `WALL` (veja "Desenhar paredes, portas e janelas inteligentes em 2D"). Elas usam as mesmas regras das ferramentas de parede do BimCraft, então uma parede se comporta do mesmo jeito nos dois.

## Onde estão as ferramentas

- Na barra de ferramentas, o grupo {{ui:Paredes}} tem {{ui:Parede}}, {{ui:Retângulo}}, {{ui:Dividir}} e {{ui:Deslocar}}. Seu menu {{ui:Mais}} tem todas as outras ferramentas de parede, cada uma com seu ícone.
- Nos estilos de menu em faixa, a aba {{ui:Paredes}} tem os painéis {{ui:Desenhar paredes}}, {{ui:Cortar}}, {{ui:Definir e modificar}}, {{ui:Travar}} e {{ui:Unir}}.
- Em um layout, as linhas de ferramentas e a caixa de ferramentas mostram o mesmo grupo {{ui:Paredes}}.
- Você também pode digitar qualquer comando citado abaixo.

## As junções são guardadas

Quando a ponta de uma parede cai sobre outra parede, o CadCraft guarda essa junção com as duas paredes. Ele não recalcula as junções a partir de onde as pontas por acaso estão. Assim:

- Paredes unidas a uma parede que você move a seguem e continuam unidas. Suas pontas deslizam ao longo das próprias linhas, então nada gira.
- Arraste uma ponta de uma parede pelo seu grip e a parede unida ali mantém a sua direção também. A sua ponta desliza ao longo da própria linha para encontrar a parede arrastada, então a ponta arrastada cai sobre essa linha, nem sempre sob o cursor. A prévia mostra onde. Uma parede que se encosta na parede arrastada acompanha ao longo da própria linha. Arrastar a ponta reto ao longo da parede altera o seu comprimento, e a parede unida ali se move com ele.
- `ROTATE` em uma parede unida funciona do mesmo modo: as pontas das vizinhas deslizam ao longo das próprias linhas até a parede girada.
- Para mover um canto, selecione as duas paredes que se encontram ali e arraste o grip do canto. As duas paredes permanecem no canto e as duas giram. As paredes mais adiante permanecem como estavam.
- Mantenha {{key:Alt}} pressionado ao clicar no novo lugar do grip para desfazer as junções de propósito: a parede vai para onde você a colocou, e nada acompanha.
- Se um arrasto fizer uma parede unida girar para trás através da sua própria extremidade distante, ele é recusado e nada muda.
- Uma parede desenhada com {{ui:Desautorizar junções}} (`D` em `WALL`), ou desligada em Propriedades ({{ui:Desautorizar junção no início}}, {{ui:Desautorizar junção no fim}}), permanece livre nessa ponta, mesmo que toque outra parede, até você autorizá-la de novo.
- `WALLDISJOIN` ({{ui:Desautorizar junção}} no grupo {{ui:Paredes}}) faz o mesmo com um clique: clique em uma parede perto de uma extremidade para desautorizar as junções ali, e clique de novo para autorizá-las.
- Um desenho mais antigo ainda não tem junções guardadas. A primeira alteração que você fizer as encontra uma vez, a partir de como as paredes estavam antes da alteração, e as guarda. `WALLJOINS` faz isso de imediato.
- Arquivos DWG e DXF carregam as junções dentro de cada parede. O CadCraft as lê de volta como foram salvas. Um programa que não guarda dados estendidos mostra as paredes como blocos comuns e descarta as junções, e uma junção cujas paredes foram movidas em outro programa é descartada na próxima vez que você alterar uma das duas paredes.

## Estilo de junção de um canto

Um canto onde duas paredes se encontram ponta a ponta é desenhado como meia-esquadria, a menos que você escolha outro estilo.

- `WALLJOINSTYLE` ({{ui:Estilo de junção}} no grupo {{ui:Paredes}}): clique no canto. Cada clique passa para o próximo estilo: {{ui:Meia-esquadria}}, {{ui:Topo}}, {{ui:Cortar em esquadro}}, e depois {{ui:Meia-esquadria}} de novo. Digite `T` para trocar qual das duas paredes passa pelo canto em que você clicou por último. Pressione {{key:Enter}} para terminar. Uma execução do comando é um passo de desfazer.
- {{ui:Topo}}: uma parede passa até a face distante da outra, e a outra para encostada à sua lateral. {{ui:Cortar em esquadro}}: o mesmo, mas a parede que passa termina em esquadro consigo mesma. Em ângulo reto as duas ficam parecidas.
- Em Propriedades de uma parede: {{ui:Estilo de junção no início}}, {{ui:Estilo de junção no fim}}, e {{ui:Passa através no início}}, {{ui:Passa através no fim}}.
- O estilo é salvo com as duas paredes e viaja nos arquivos DWG e DXF. Uma cópia de uma parede começa sem ele.
- Uma junção em T não tem estilo para escolher: a parede cujo lado é encontrado é a que passa. Um canto onde três ou mais paredes se encontram continua sendo meia-esquadria. Também continuam assim um canto muito agudo (abaixo de cerca de 30 graus) e duas paredes em uma mesma linha.

## Desenhar formas de parede

Cada uma cria as paredes em um passo de desfazer, com os cantos unidos. Em `WALL`, `O` define um deslocamento de posicionamento (o quanto à esquerda dos seus cliques a parede vai) e `D` desliga a união para as paredes que você desenhar em seguida.

- `WALLRECT` (`WR`): dois cantos opostos, como `RECTANG`. Sua opção `3P` (3 Pontos) é `WALLROT`.
- `WALLROT`: o primeiro lado, depois a distância que o outro lado vai para fora, para um retângulo em qualquer ângulo.
- `WALLPOLY` (`WP`): o número de lados (3 a 64), o centro, `I` para inscrito ou `C` para circunscrito, depois o raio, como `POLYGON`: clique nele, ou digite-o (um raio digitado vai na direção do ponteiro, ou ao longo de X quando o ponteiro ainda está sobre o centro).
- `WALLARC` (`WARC`): centro, início, fim. `D` inverte o sentido do arco.
- `WALLTAN`: clique perto da extremidade de uma parede, depois a extremidade do arco, que sai ao longo dessa parede.
- `WALLPICK`: clique em uma linha ou polilinha e diga se deve pegar também as linhas unidas a ela.
- `WALLTRACE`: clique dentro de uma área fechada de linhas e paredes para colocar paredes em volta da menor.

As paredes de planta são retas, então um arco é desenhado como pequenas paredes retas de 15 graus cada. Elas se unem como qualquer canto.

## Cortar paredes

- `WALLSPLIT` (`WS`): clique na parede, depois no ponto. `C` corta onde outra parede a cruza, `G` deixa um vão entre as partes, `F` deixa as pontas do corte livres em vez de unidas. A primeira parte mantém o lugar da parede no desenho, e portas e janelas acompanham a sua parte. Um corte através de uma porta ou janela é recusado.
- `WALLSPLITGAP` ({{ui:Dividir com vão}}): a mesma divisão, mas pede o vão primeiro.
- `WALLDELSEG`: clique na parede, depois nas duas extremidades do trecho a apagar.
- `WALLREJOIN`: clique em duas partes de uma mesma parede para torná-las uma de novo.

## Unir duas paredes

- `WALLJOIN` (`WJ`, {{ui:Unir paredes}}): clique em duas paredes, cada uma na parte que você quer manter. As duas paredes avançam até o ponto onde suas linhas de eixo se encontram e formam um canto, como FILLET com raio 0 faz com linhas. Quando esse ponto cai bem dentro de uma parede, a outra parede termina ali e forma um T. Paredes que se cruzam são aparadas de volta até o canto. Um "Desautorizar junção" em uma extremidade que se move é retirado. Portas e janelas permanecem onde estão; se uma delas não couber mais na sua parede, a junção é recusada.

## Mover paredes por distância

- `WALLDIM` ({{ui:Editar por cota}}): clique em uma cota linear ou alinhada que vai de uma parede a outra, depois digite o novo valor. A parede na extremidade distante se move em esquadro consigo mesma, a parede na primeira extremidade permanece, e as paredes unidas a ela acompanham. O ponto distante da cota se move com a sua parede, então a cota mostra o valor que você digitou. Quando uma extremidade da cota está em uma porta ou janela (um batente, o seu meio, ou a ponta de uma folha de porta aberta), essa porta ou janela desliza ao longo da sua parede pela diferença, e a parede da outra extremidade permanece. Meça da porta ou janela até uma parede para posicioná-la com exatidão.
- `WALLOFFSET` (`WO`): clique em uma parede, depois no lado para onde movê-la (`D` digita uma distância, `C` faz uma cópia no lugar).
- `WALLSTRETCH`: uma janela em volta das extremidades da parede, depois um ponto-base e um segundo ponto.
- Em Propriedades, um {{ui:Comprimento}} digitado mantém o início e leva consigo a parede unida na extremidade distante, e uma nova {{ui:Espessura}} cresce a partir da {{ui:Linha de localização}} que você escolheu (a face esquerda, a face direita ou o centro).

## Cotar entre linhas de eixo das paredes

A linha de eixo de uma parede não é desenhada, mas o encaixe a objetos a encontra. Com o encaixe a objetos ligado ({{key:F3}}), mova o ponteiro para o meio da espessura de uma parede: o marcador diz `Eixo da parede: extremidade` ou `Eixo da parede: ponto médio`, e a linha de eixo aparece como uma linha tracejada enquanto o marcador está sobre ela. Com {{ui:Perpendicular}} ou {{ui:Mais próximo}} ligados na lista de encaixes a objetos, eles também funcionam na linha de eixo.

1. Inicie `DIMLINEAR` (ou `DIMALIGNED`).
2. Clique na primeira parede onde o marcador diz `Eixo da parede: ponto médio` ou `Eixo da parede: extremidade`.
3. Clique na segunda parede do mesmo modo, depois clique onde a linha de cota vai.
4. Para alterar a distância, inicie `WALLDIM`, clique na cota e digite o novo valor. A segunda parede se move.

O encaixe à linha de eixo funciona em todo comando que pede um ponto.

## Travar paredes

Um travamento permanece com a parede no arquivo. Se você mover uma parede travada, a outra acompanha. Se uma alteração mover as duas paredes de modos diferentes, ela é recusada e nada muda.

- `WALLHOLD`: trava uma parede a outra parede. `A` a move primeiro para a linha da outra parede, `K` mantém a distância que ela tem.
- `WALLHOLDDIM`: trava a distância entre duas paredes paralelas.
- `WALLGRID`: trava uma parede a uma linha de eixo (uma linha em uma camada de grade com a sua etiqueta em texto em uma extremidade), ao longo dela ou com uma extremidade sobre ela. Uma parede travada ao longo da linha mantém a distância que tem dela. Mova a linha de eixo com `GRIDMOVE` e a parede acompanha inteira, com as suas paredes unidas. Uma parede que fica ao longo de uma linha de eixo se move inteira com ela mesmo sem um travamento, e uma parede que apenas termina na linha é esticada por essa extremidade.
- `WALLHOLDS` lista os travamentos. `WALLUNHOLD` retira os travamentos de uma parede.
- Cada travamento mostra um pequeno cadeado na planta: ao lado do meio da parede travada, ou ao lado da extremidade travada a uma linha de eixo. Clique em um cadeado para retirar esse travamento.

## O que ainda não existe aqui

Os travamentos usam as linhas de eixo das paredes. As paredes aqui não têm camadas, então não há prioridade de camada em uma junção, e as paredes não se curvam (veja os arcos acima). Ninguém testou estas ferramentas em um desenho grande, e elas não foram verificadas em outro programa de CAD.
