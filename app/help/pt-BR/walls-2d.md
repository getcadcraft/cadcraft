---
title: Desenhar paredes, portas e janelas inteligentes em 2D
summary: Desenhe paredes como uma polilinha, una-as com limpeza e insira portas e janelas, cada uma com seu próprio projeto. Tudo em 2D, sem modelo 3D.
keywords: parede, paredes, WALL, WA, porta, PORTA, DOOR, DR, janela, WINDOW, WN, DELOPENING, OPENING, OPENINGMODE, porta de correr embutida, batente, montante, travessa, peitoril, abertura, parede inteligente, planta baixa, giro, dobradiça, vão
from: f0daa0f9
---

As paredes aqui são objetos de desenho 2D. Elas não criam um modelo 3D, então uma planta fica tão leve quanto um desenho de linhas. Para um modelo de edificação, use o BimCraft.

## Desenhar paredes

Digite `WALL` (`WA`), ou escolha {{ui:Parede}} no menu {{ui:Mais}} do grupo {{ui:Desenhar}}, depois clique em pontos como faria para uma polilinha. Pressione {{key:Enter}} para terminar, ou digite `C` para fechar o cômodo.

- `T` define a espessura.
- `J` define a que seus cliques seguem: o centro da parede, ou sua face esquerda ou direita.
- `F` define o preenchimento: nenhum, sólido ou hachura.

A parede que você está desenhando mostra o próprio comprimento ao lado dela na prévia. Quando você move uma parede com {{cmd:MOVE}}, a prévia mostra a distância livre até a parede mais próxima que corre paralela a ela; digite uma distância (por exemplo `500`) para movê-la essa distância na direção do ponteiro.

Os cantos fazem chanfro automaticamente. Uma parede que termina dentro da espessura de outra parede se une a ela em um T limpo, e paredes que se cruzam se abrem uma para a outra. As uniões são salvas com as paredes. Para retângulos, polígonos, arcos, cortes, travamentos e o restante, veja "Formas de parede, cortes, deslocamentos e travamentos em paredes 2D".

## Adicionar portas e janelas

Digite `DOOR` (`DR`) ou `WINDOW` (`WN`) e clique em uma parede. Uma porta gira para o lado da parede em que você clicar. `W` define a largura, `Y` o tipo e `H` o lado da dobradiça. Continue clicando para colocar mais, e pressione {{key:Enter}} para terminar. Portas podem ser simples, duplas, de correr, embutidas ou uma passagem aberta. Janelas podem ser fixas, de abrir ou de correr. A folha de uma porta de correr embutida desliza para dentro da parede: o vão embutido é desenhado como uma caixa tracejada dentro da parede, e a folha é sólida. Ela precisa de espaço na parede igual ao comprimento da porta, do lado da dobradiça.

## Alterá-las

Selecione uma parede para ver os grips:

- Os grips das extremidades esticam a parede. As paredes unidas a ela acompanham.
- O grip do meio move a parede.
- Um grip em uma abertura a desliza ao longo da parede. Escolha uma abertura (acima) para ver apenas os grips dela.
- As setas invertem a dobradiça de uma porta e o sentido de abertura.

Propriedades mostra a espessura da parede, o preenchimento e as uniões, e uma linha dizendo quantas portas e janelas ela tem. `DELOPENING` remove a abertura mais próxima de onde você clicar.

## Escolher uma porta ou janela sozinha

Clique em uma porta ou janela (seus batentes, folha, linha de abertura ou peitoril), ou digite `OPENING` e clique nela. A parede continua selecionada, a abertura é escolhida, e Propriedades muda para uma página só daquela abertura. Clique na parte sólida da parede para voltar à página da parede.

A página da abertura tem o seu projeto:

- **Tipo**, **Largura** e **Posição ao longo da parede**.
- **Largura do batente** e **Profundidade do batente**. Um batente é desenhado como uma caixa em cada lado da abertura, e a folha se encaixa no vão livre entre eles. Uma profundidade de 0 significa a parede inteira.
- **Espessura da folha** (portas e janelas de abrir). 0 desenha a folha como uma linha só.
- **Dobradiça** (em qual extremidade a folha é presa), **Lado de abertura**, **Ângulo de abertura** em graus, e **Abertura desenhada como**: um arco, um arco tracejado, uma linha tracejada da ponta da folha fechada até a aberta, ou nenhum.
- Para uma porta de correr embutida, se a folha fica deslizada para dentro do vão.
- Para janelas, **Montantes transversais** (0 a 20, igualmente espaçados), **Bandeira** (uma linha tracejada atravessando a abertura, porque fica acima do corte) e **Projeção do peitoril** (um peitoril que sai da face da parede do lado da abertura).
- **Remover esta abertura**.

Com uma abertura escolhida, os grips das extremidades da parede e os grips dessa abertura (deslizar ao longo da parede, inverter dobradiça e abertura) são mostrados. Tudo é salvo com a parede.

## Esticar uma parede

Por padrão, as portas e janelas de uma parede mantêm a distância do início da parede, então vão junto quando você arrasta o início. Digite `OPENINGMODE` e escolha `Stay` para que elas mantenham o lugar no desenho: quando você estica uma parede ou digita um novo comprimento, as aberturas permanecem onde estão (e ficam dentro da parede se ela encurtar). Uma abertura que você escolheu junto com a parede se move com ela. Mover, girar ou escalar uma parede inteira sempre leva as aberturas junto.

`MOVE`, `ROTATE`, `MIRROR`, `SCALE`, `COPY` e `ERASE` funcionam como de costume. Portas e janelas acompanham a parede, paredes unidas mantêm suas uniões, e um Desfazer desfaz tudo.

## Em outros programas

Cada parede é salva como um bloco comum, então outros programas CAD a mostram corretamente e podem movê-la, mas não podem editá-la como parede. As partes tracejadas (embutido, bandeira, arco tracejado) são desenhadas com o tipo de linha tracejada padrão. As configurações de batente, folha, montante e peitoril são mantidas com a parede para o CadCraft. `EXPLODE` transforma uma parede em linhas e arcos simples, e ela deixa de ser uma parede.
