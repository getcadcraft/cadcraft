---
title: Deslocar, aparar, estender, concordar e chanfrar paredes
summary: Transforme linhas simples em paredes duplas com Deslocar, limpe os cantos com Concordância, e corte e alongue linhas com Aparar e Estender.
keywords: deslocar, aparar, estender, concordância, chanfro, quebrar, breakatpoint, alongar, paredes, canto, cortar, alongar, paralela, raio, limpeza
from: 69cce5c3
---

## O que você vai fazer

Um pequeno cômodo com paredes de 200 de espessura: a face interna é desenhada, a face externa é deslocada, os cantos são limpos, e uma passagem é cortada em uma das paredes.

## Desenhar a face interna

1. Digite `L` e pressione {{key:Enter}}.
2. Digite `0,0` e pressione {{key:Enter}}.
3. Digite `@5000,0` e pressione {{key:Enter}}.
4. Digite `@0,4000` e pressione {{key:Enter}}.
5. Digite `@-5000,0` e pressione {{key:Enter}}.
6. Digite `C` e pressione {{key:Enter}}.
7. Clique em {{ui:Extensão}}.

Você tem quatro linhas separadas. (Uma polilinha fechada se deslocaria de uma vez; linhas separadas mostram como a Concordância limpa os cantos.)

## Deslocar a face externa

1. Digite `O` e pressione {{key:Enter}}. O prompt diz `Especifique a distância do deslocamento [Através] <Através>:`.
2. Digite `200` e pressione {{key:Enter}}.
3. Em `Selecione o objeto a deslocar`, clique na linha inferior.
4. Em `Especifique o lado para deslocar`, clique em qualquer ponto abaixo dela. Uma linha paralela aparece 200 abaixo.
5. Clique na linha direita, depois clique à direita dela.
6. Clique na linha superior, depois clique acima dela.
7. Clique na linha esquerda, depois clique à esquerda dela.
8. Pressione {{key:Enter}} para terminar o comando.

Você deve ver quatro linhas externas, cada uma com o mesmo comprimento da sua linha interna, para que os cantos externos não se encontrem.

:::tip
Pressione {{key:Enter}} no prompt de distância para usar de novo a última distância. Digite `T` para Através: então cada cópia passa pelo ponto que você clicar, na distância que for.
:::

{{cmd:OFFSET}} funciona com linhas, arcos, círculos e polilinhas. Deslocar uma polilinha fechada desloca o contorno inteiro, com os cantos.

## Limpar os cantos externos com Concordância

{{cmd:FILLET}} une duas linhas em um canto: ele apara ou estende as duas para que se encontrem. Com raio 0, o canto é reto.

1. Digite `F` e pressione {{key:Enter}}. O prompt diz `Selecione a primeira linha [Raio]:`.
2. Se a última concordância que você fez usou um raio, digite `R`, pressione {{key:Enter}}, digite `0` e pressione {{key:Enter}}.
3. Clique na linha externa inferior perto da extremidade direita.
4. Em `Selecione a segunda linha`, clique na linha externa direita perto da extremidade inferior.

As duas linhas agora se encontram em um canto vivo, e o comando termina.

5. Pressione {{key:Enter}} para repetir {{cmd:FILLET}}, e faça o próximo canto.
6. Repita até que os quatro cantos externos se encontrem.

Clique em cada linha na parte que você quer **manter**. Com um raio acima de 0, a Concordância adiciona um arco entre as linhas.

:::tip
Digite `M` no primeiro prompt para fazer os quatro cantos de uma vez, ou desenhe a face externa como uma polilinha fechada e digite `P`: cada canto é feito de uma vez. Mantenha {{key:Shift}} pressionado ao clicar na segunda linha para um canto vivo sem mudar o raio.
:::

## Chanfrar um canto com Chanfro

{{cmd:CHAMFER}} corta um canto com uma linha reta.

1. Digite `CHA` e pressione {{key:Enter}}.
2. Digite `D` e pressione {{key:Enter}}. Digite `300` e pressione {{key:Enter}} para a primeira distância, depois pressione {{key:Enter}} para usar 300 também para a segunda.
3. Clique na linha superior interna perto da extremidade esquerda, depois na linha esquerda interna perto da extremidade superior.

O canto é cortado 300 ao longo de cada linha e uma linha de chanfro as une. Digite `A` em vez de `D` para dar um comprimento na primeira linha e um ângulo.

## Cortar uma passagem com Aparar

Primeiro desenhe as duas ombreiras da porta através da parede inferior, depois apare as linhas da parede entre elas.

1. Digite `L` e pressione {{key:Enter}}.
2. Digite `1000,200` e pressione {{key:Enter}}.
3. Digite `@0,-600` e pressione {{key:Enter}}, depois pressione {{key:Enter}} de novo.
4. Pressione {{key:Enter}} para repetir {{cmd:LINE}}.
5. Digite `1900,200` e pressione {{key:Enter}}.
6. Digite `@0,-600` e pressione {{key:Enter}}, depois pressione {{key:Enter}} de novo.

Agora você tem duas linhas curtas atravessando a parede inferior a 900 de distância.

7. Digite `TR` e pressione {{key:Enter}}. O histórico diz `Configurações atuais: modo Rápido, arestas: Sem estender`.
8. Clique na linha interna inferior entre as duas ombreiras. Aquele pedaço desaparece. (Pare o ponteiro sobre ele antes: o pedaço que vai embora fica cinza e tracejado.)
9. Clique na linha externa inferior entre as duas ombreiras. Aquele pedaço também desaparece.
10. Clique na parte de cada ombreira que sobressai acima da parede, e na parte abaixo dela.
11. Pressione {{key:Enter}} para terminar o comando.

Você deve ver uma abertura de 900 na parede inferior, com as ombreiras fechando as extremidades da parede.

No modo Rápido (o padrão), Aparar não pede para escolher as arestas de corte antes: todo objeto visível é uma aresta de corte. Escolha o pedaço que quer remover, ou arraste um caminho sobre vários pedaços para aparar todos de uma vez. Digite `U` e pressione {{key:Enter}} para devolver o último clique ou arrasto sem sair do comando. Cerca, cruzamento, arestas escolhidas e {{key:Shift}} para estender estão em [Aparar e estender](topic:trim-and-extend).

## Estender uma linha até encontrar outra

{{cmd:EXTEND}} alonga uma extremidade de linha, arco ou polilinha até encontrar o próximo objeto nessa direção.

1. Digite `L` e pressione {{key:Enter}}.
2. Digite `1000,2000` e pressione {{key:Enter}}.
3. Digite `@2000,0` e pressione {{key:Enter}}, depois pressione {{key:Enter}} de novo. A linha para 2000 antes da parede direita.
4. Digite `EX` e pressione {{key:Enter}}.
5. Clique na nova linha perto da extremidade direita.
6. Pressione {{key:Enter}} para terminar o comando.

A linha agora vai até a face interna da parede direita. Todo objeto visível é um limite; escolha perto da extremidade que deve crescer. Dentro de {{cmd:TRIM}}, {{key:Shift}}+clique faz o mesmo.

## Quebrar e alongar

{{cmd:BREAK}} (`BR`, ou {{ui:Modificar}} › {{ui:Mais}} › {{ui:Quebrar}}) corta uma lacuna sem uma aresta de corte: clique no objeto onde a lacuna começa (esse clique é o primeiro ponto), depois clique onde ela termina. Em um círculo, vale a parte no sentido anti-horário a partir do primeiro ponto. `F` na segunda pergunta permite informar o primeiro ponto de novo, e {{cmd:BREAKATPOINT}} divide um objeto em dois em um único ponto, sem lacuna.

{{cmd:LENGTHEN}} (`LEN`) altera um comprimento em uma extremidade:

1. Digite `LEN` e pressione {{key:Enter}}. Clique em uma linha, perto da extremidade que deve se mover: o comprimento atual aparece, e você é perguntado pelo novo comprimento total. Digite-o (menor para encurtar, maior para alongar) e pressione {{key:Enter}}; a extremidade em que você clicou se move e a outra permanece. {{key:Enter}} sozinho mantém o comprimento.
2. Ou escolha o modo: `DE` (Delta: uma quantidade a acrescentar, negativa para tirar; `A` para o ângulo de um arco), `P` (Percentual: 50 divide ao meio), `T` (Total: o comprimento que deve ter) ou `DY` (Dinâmico: arraste a extremidade).
3. Clique em cada objeto perto da extremidade que deve se mover. O prompt informa o modo e a quantidade (`Total 1200`); digite `DE`, `P`, `T` ou `DY` ali para alterar o modo. `U` desfaz o último; {{key:Enter}} termina.

Linhas, arcos e polilinhas abertas (o segmento final) podem ser alongados.

## Erros comuns

- **Uma linha inteira desapareceu.** Nada a cruzava, então o modo Rápido a apagou. Digite `U` para devolvê-la; verifique se a linha de corte realmente a cruza (amplie) e se não está em uma camada desligada.
- **"Nenhum limite nessa direção."** Estender não encontrou nada para atingir. Escolha mais perto da extremidade que deve crescer.
- **"O raio é grande demais."** O arco passaria além da extremidade de uma das linhas. Use um raio menor.
- **"Apenas o primeiro ou o último segmento de uma polilinha aberta pode ser recortado."** Escolha dois segmentos da polilinha lado a lado, ou digite `P` para arredondar cada canto dela.
- **O deslocamento foi para o lado errado.** O lado é onde você clica depois de escolher o objeto. Desfaça com {{key:Mod+Z}} e clique do outro lado.
- **"Não é possível deslocar tão longe."** O deslocamento viraria o arco, o círculo ou a polilinha do avesso. Use uma distância menor.
