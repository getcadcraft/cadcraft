---
title: Deslocar, aparar, estender, arredondar e chanfrar paredes
summary: Transforme linhas simples em paredes duplas com Deslocar, limpe os cantos com Arredondar, e corte e alongue linhas com Aparar e Estender.
keywords: deslocar, aparar, estender, arredondar, chanfrar, chanfro, quebrar, quebrar no ponto, alongar, paredes, canto, cortar, alongar, paralelo, raio, limpeza
from: 8c7372ab
---

## O que você vai fazer

Um pequeno cômodo com paredes de 200 de espessura: a face interna é desenhada, a face externa é deslocada, os cantos são limpos, e um vão de porta é cortado em uma das paredes.

## Desenhar a face interna

1. Digite `L` e pressione {{key:Enter}}.
2. Digite `0,0` e pressione {{key:Enter}}.
3. Digite `@5000,0` e pressione {{key:Enter}}.
4. Digite `@0,4000` e pressione {{key:Enter}}.
5. Digite `@-5000,0` e pressione {{key:Enter}}.
6. Digite `C` e pressione {{key:Enter}}.
7. Clique em {{ui:Extensão}}.

Você tem quatro linhas separadas. (Uma polilinha fechada seria deslocada de uma vez; linhas separadas mostram como Arredondar limpa os cantos.)

## Deslocar a face externa

1. Digite `O` e pressione {{key:Enter}}. O prompt diz `Especifique a distância do deslocamento [Através] <Através>:`.
2. Digite `200` e pressione {{key:Enter}}.
3. Em `Selecione o objeto a deslocar`, clique na linha inferior.
4. Em `Especifique o ponto no lado a deslocar`, clique em qualquer lugar abaixo dela. Uma linha paralela aparece 200 abaixo.
5. Clique na linha da direita, depois clique à direita dela.
6. Clique na linha superior, depois clique acima dela.
7. Clique na linha da esquerda, depois clique à esquerda dela.
8. Pressione {{key:Enter}} para encerrar o comando.

Você deve ver quatro linhas externas, cada uma do mesmo comprimento da sua linha interna, de modo que os cantos externos não se encontram.

:::tip
Pressione {{key:Enter}} no prompt de distância para usar de novo a última distância. Digite `T` para Através: então cada cópia passa pelo ponto que você clica, na distância que for.
:::

{{cmd:OFFSET}} funciona em linhas, arcos, círculos e polilinhas. Deslocar uma polilinha fechada desloca o contorno inteiro, cantos incluídos.

## Uma fenda ou o contorno de uma parede em um só passo

Quando você tem uma linha de eixo e quer o contorno em volta dela, não precisa deslocar duas vezes e fechar as pontas à mão.

1. Desenhe uma linha (ou arco, ou polilinha).
2. Digite `O` e pressione {{key:Enter}}, digite a meia largura (por exemplo `5`) e pressione {{key:Enter}}.
3. Digite `B` e pressione {{key:Enter}} (Ambos os lados: Ligado), depois `C` e pressione {{key:Enter}}, depois `R` para pontas arredondadas ou `F` para pontas retas.
4. Clique na linha. Uma polilinha fechada aparece em volta dela: uma fenda com pontas arredondadas, ou um retângulo com pontas retas. A hachura a preenche porque ela é fechada.

Com a tampa definida como `N`, você obtém as duas cópias paralelas e nenhuma ponta. OFFSETGAPTYPE ainda decide os cantos de uma polilinha. Pressione `B` de novo para desligar Ambos e voltar a escolher um lado. Formas fechadas dão uma cópia interna e uma externa. Splines e elipses não são deslocadas.

## Limpar os cantos externos com Arredondar

{{cmd:FILLET}} une duas linhas em um canto: apara ou estende as duas para que se encontrem. Com raio 0, o canto fica quadrado.

1. Digite `F` e pressione {{key:Enter}}. O prompt diz `Selecione a primeira linha [Raio]:`.
2. Se o último arredondamento que você fez usou um raio, digite `R`, pressione {{key:Enter}}, digite `0` e pressione {{key:Enter}}.
3. Clique na linha inferior externa perto da sua extremidade direita.
4. Em `Selecione a segunda linha`, clique na linha externa da direita perto da sua extremidade inferior.

As duas linhas agora se encontram em um canto vivo, e o comando termina.

5. Pressione {{key:Enter}} para repetir {{cmd:FILLET}}, e faça o próximo canto.
6. Repita até que os quatro cantos externos se encontrem.

Clique em cada linha na parte que deseja **manter**. Com um raio acima de 0, Arredondar acrescenta um arco entre as linhas em vez disso.

:::tip
Digite `M` no primeiro prompt para fazer os quatro cantos de uma vez, ou desenhe a face externa como uma só polilinha fechada e digite `P`: cada canto é feito de uma vez. Mantenha {{key:Shift}} pressionado ao clicar na segunda linha para um canto vivo, sem mudar o raio.
:::

## Chanfrar um canto com Chanfro

{{cmd:CHAMFER}} corta um canto com uma linha reta.

1. Digite `CHA` e pressione {{key:Enter}}.
2. Digite `D` e pressione {{key:Enter}}. Digite `300` e pressione {{key:Enter}} para a primeira distância, depois pressione {{key:Enter}} para usar 300 também na segunda.
3. Clique na linha superior interna perto da sua extremidade esquerda, depois na linha esquerda interna perto da sua extremidade superior.

O canto é cortado 300 ao longo de cada linha, e uma linha de chanfro as une. Digite `A` em vez de `D` para informar um comprimento na primeira linha e um ângulo.

## Cortar um vão de porta com Aparar

Primeiro desenhe as duas ombreiras da porta atravessando a parede inferior, depois apare as linhas da parede entre elas.

1. Digite `L` e pressione {{key:Enter}}.
2. Digite `1000,200` e pressione {{key:Enter}}.
3. Digite `@0,-600` e pressione {{key:Enter}}, depois pressione {{key:Enter}} de novo.
4. Pressione {{key:Enter}} para repetir {{cmd:LINE}}.
5. Digite `1900,200` e pressione {{key:Enter}}.
6. Digite `@0,-600` e pressione {{key:Enter}}, depois pressione {{key:Enter}} de novo.

Agora você tem duas linhas curtas cruzando a parede inferior, a 900 uma da outra.

7. Digite `TR` e pressione {{key:Enter}}. O histórico diz `Configurações atuais: modo Rápido, arestas: Sem estender`.
8. Clique na linha inferior interna entre as duas ombreiras. Essa peça desaparece. (Deixe o ponteiro sobre ela primeiro: a peça que vai sair fica cinza e tracejada.)
9. Clique na linha inferior externa entre as duas ombreiras. Essa peça também desaparece.
10. Clique na parte de cada ombreira que sobressai acima da parede, e na parte abaixo dela.
11. Pressione {{key:Enter}} para encerrar o comando.

Você deve ver uma abertura de 900 na parede inferior, com as ombreiras fechando as extremidades da parede.

No modo Rápido (o padrão), Aparar não pede que você escolha primeiro as arestas de corte: cada objeto visível é uma aresta de corte. Escolha a peça que quer remover, ou arraste um caminho por várias peças para aparar todas de uma vez. Digite `U` e pressione {{key:Enter}} para desfazer a última escolha ou arrasto sem sair do comando. Cerca, cruzamento, arestas escolhidas e {{key:Shift}} para estender estão em [Aparar e estender](topic:trim-and-extend).

## Estender uma linha até encontrar outra

{{cmd:EXTEND}} alonga a ponta de uma linha, arco ou polilinha até que encontre o próximo objeto nessa direção.

1. Digite `L` e pressione {{key:Enter}}.
2. Digite `1000,2000` e pressione {{key:Enter}}.
3. Digite `@2000,0` e pressione {{key:Enter}}, depois pressione {{key:Enter}} de novo. A linha para 2000 antes da parede direita.
4. Digite `EX` e pressione {{key:Enter}}.
5. Clique na nova linha perto da sua extremidade direita.
6. Pressione {{key:Enter}} para encerrar o comando.

A linha agora vai até a face interna da parede direita. Todo objeto visível é um limite; escolha perto da extremidade que deve crescer. Dentro de {{cmd:TRIM}}, {{key:Shift}} com clique faz o mesmo.

## Quebrar e alongar

{{cmd:BREAK}} (`BR`, ou {{ui:Modificar}} › {{ui:Mais}} › {{ui:Quebrar}}) corta uma lacuna sem uma aresta de corte: clique no objeto onde a lacuna começa (esse clique é o primeiro ponto), depois clique onde ela termina. Em um círculo, vai a parte no sentido anti-horário do primeiro ponto ao segundo. `F` na segunda pergunta permite informar o primeiro ponto de novo, e {{cmd:BREAKATPOINT}} divide um objeto em dois em um ponto, sem lacuna.

{{cmd:LENGTHEN}} (`LEN`) altera um comprimento em uma ponta:

1. Digite `LEN` e pressione {{key:Enter}}. Clique em uma linha, perto da extremidade que deve se mover: seu comprimento atual aparece, e você é solicitado a informar o novo comprimento total. Digite-o (menor para encurtar, maior para alongar) e pressione {{key:Enter}}; a extremidade em que você clicou se move, e a outra permanece. Só {{key:Enter}} mantém o comprimento.
2. Ou escolha o modo: `DE` (Delta: uma quantidade a acrescentar, negativa para tirar; `A` para o ângulo de um arco), `P` (Percentual: 50 reduz pela metade), `T` (Total: o comprimento que deve ter) ou `DY` (Dinâmico: arraste a extremidade).
3. Clique em cada objeto perto da extremidade que deve se mover. O prompt nomeia o modo e a quantidade (`Total 1200`); digite `DE`, `P`, `T` ou `DY` ali para trocar o modo. `U` desfaz o último; {{key:Enter}} encerra.

Linhas, arcos e polilinhas abertas (o seu segmento final) podem ser alongados.

## Erros comuns

- **Uma linha inteira desapareceu.** Nada a cruzava, então o modo Rápido a apagou. Digite `U` para trazê-la de volta; confira se a linha de corte realmente cruza essa (amplie) e se ela não está em uma camada desligada.
- **"Nenhum limite nessa direção."** Estender não encontrou nada onde terminar. Escolha mais perto da extremidade que deve crescer.
- **"O raio é grande demais."** O arco passaria além da extremidade de uma das linhas. Use um raio menor.
- **"Só o primeiro ou o último segmento de uma polilinha aberta pode ser encurtado."** Escolha dois segmentos da polilinha lado a lado, ou digite `P` para arredondar todos os cantos dela.
- **O deslocamento foi para o lado errado.** O lado é onde você clica depois de escolher o objeto. Desfaça com {{key:Mod+Z}} e clique do outro lado.
- **"Não é possível deslocar tanto."** O deslocamento viraria o arco, o círculo ou a polilinha do avesso. Use uma distância menor.
