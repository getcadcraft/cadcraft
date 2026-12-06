---
title: Mover, copiar, girar, escalar, espelhar, esticar e matriz
summary: Organize móveis em um cômodo com os comandos básicos de modificação, usando pontos-base, distâncias digitadas e desfazer.
keywords: mover, copiar, girar, escalar, espelhar, esticar, matriz, juntar, matchprop, igualar propriedades, pincel, arrayrect, arraypolar, matriz polar, apagar, explodir, desfazer, refazer, ponto-base, deslocamento, modificar, alinhar, distribuir, alinhar linhas, espaçar igualmente, limpeza, folga, quase encostado, folga pequena, quase horizontal, quase vertical, erro de ângulo, reparar folgas
from: 1a1fd80d
---

## O que você vai fazer

Uma mesa com uma cadeira, copiada em volta da mesa, girada, espelhada e redimensionada. Ao longo do caminho você usa {{cmd:MOVE}}, {{cmd:COPY}}, {{cmd:ROTATE}}, {{cmd:MIRROR}}, {{cmd:SCALE}} e {{cmd:UNDO}}.

## Desenhar as peças

1. Digite `REC` e pressione {{key:Enter}}, digite `0,0` e pressione {{key:Enter}}, depois digite `@1800,900` e pressione {{key:Enter}}. Esta é a mesa.
2. Digite `REC` e pressione {{key:Enter}}, digite `300,-700` e pressione {{key:Enter}}, depois digite `@450,450` e pressione {{key:Enter}}. Esta é uma cadeira, abaixo da mesa.
3. Clique em {{ui:Extensão}}.

## Mover: ponto-base, depois segundo ponto

Todo movimento, cópia, rotação e escala começa em um **ponto-base**: o ponto que é levado junto, ou em torno do qual se gira.

1. Clique na cadeira para selecioná-la.
2. Digite `M` e pressione {{key:Enter}}. O histórico diz `1 encontrado`.
3. Em `Especifique o ponto-base`, encaixe no canto superior esquerdo da cadeira (Extremidade) e clique.
4. Em `Especifique o segundo ponto`, digite `@0,200` e pressione {{key:Enter}}.

A cadeira sobe 200, mais perto da mesa.

:::tip
Digite `D` em `Especifique o ponto-base` para informar um deslocamento: o CadCraft então pede `Especifique o deslocamento`, e você digita quanto para o lado e para cima, como `0,200` (sem precisar de `@`).
:::

## Copiar, quantas vezes quiser

1. Clique na cadeira.
2. Digite `CO` e pressione {{key:Enter}}.
3. Encaixe no canto inferior esquerdo da cadeira e clique como ponto-base.
4. Digite `@600,0` e pressione {{key:Enter}}. Uma cópia aparece 600 à direita.
5. Digite `@600,0` de novo e pressione {{key:Enter}}. Uma segunda cópia aparece 1200 à direita do original.
6. Pressione {{key:Enter}} para encerrar o comando.

{{cmd:COPY}} continua até você pressionar {{key:Enter}}. Cada cópia é colocada pela distância do ponto-base até o ponto que você informa. Um ponto com `@` conta a partir do último ponto digitado, que depois da primeira cópia é o ponto dessa cópia, então `@600,0` duas vezes dá cópias em 600 e 1200. Digite `U` e pressione {{key:Enter}} para desfazer a última cópia sem sair do comando.

Você deve ver três cadeiras em fila abaixo da mesa.

:::tip
{{cmd:COPY}} serve para cópias dentro de um desenho, colocadas por um ponto-base. Para levar objetos a outro desenho ou guia, ou para colá-los depois, use a área de transferência: {{key:Mod+C}}, depois {{key:Mod+V}}. {{key:Mod+D}} faz uma cópia que se move com o ponteiro. Veja [Copiar, colar e duplicar](topic:copy-paste).
:::

## Espelhar a fila para o outro lado

1. Arraste um cruzamento (da direita para a esquerda) sobre as três cadeiras, sem tocar na mesa.
2. Digite `MI` e pressione {{key:Enter}}.
3. Em `Especifique o primeiro ponto da linha de espelho`, encaixe no Ponto médio do lado esquerdo da mesa e clique.
4. Em `Especifique o segundo ponto da linha de espelho`, encaixe no Ponto médio do lado direito da mesa e clique.
5. Em `Apagar os objetos de origem? [Sim/Não] <N>`, pressione {{key:Enter}} para mantê-los.

Você deve ver três cadeiras abaixo da mesa e três cadeiras espelhadas acima dela. Textos em uma seleção espelhada continuam legíveis: são colocados espelhados, mas não escritos ao contrário.

## Girar uma cadeira

1. Clique na cadeira mais à direita, abaixo da mesa.
2. Digite `RO` e pressione {{key:Enter}}.
3. Encaixe no canto inferior direito da cadeira e clique como ponto-base.
4. Digite `90` e pressione {{key:Enter}}.

A cadeira gira 90 graus no sentido anti-horário em torno do ponto-base. Um ângulo negativo gira no sentido horário. Em vez de digitar, você pode clicar em um segundo ponto: o ângulo é medido do ponto-base até esse ponto.

## Escalar a mesa

1. Selecione a mesa.
2. Digite `SC` e pressione {{key:Enter}}.
3. Encaixe no canto inferior esquerdo da mesa e clique como ponto-base.
4. Digite `1.2` e pressione {{key:Enter}}.

A mesa fica 20% maior, crescendo a partir do ponto-base. Um fator abaixo de 1 a torna menor.

:::note
Se você clicar em um ponto em vez de digitar o fator de escala, o fator é a distância do ponto-base até esse ponto. Clicar a uma unidade de desenho de distância dá um fator de 1. Digitar o número é normalmente o que você quer.
:::

## Desfazer e refazer

- {{key:Mod+Z}}, o botão {{ui:Desfazer}}, ou `U` e depois {{key:Enter}} desfaz o último comando. Um comando inteiro é um passo: desfazer um {{cmd:COPY}} que fez cinco cópias remove todas as cinco.
- {{key:Mod+Y}}, {{key:Mod+Shift+Z}}, o botão {{ui:Refazer}}, ou `REDO` o traz de volta.
- O histórico diz o que foi desfeito ("Desfeito COPY").

O CadCraft guarda os últimos 500 passos. As configurações de camada (ligada, congelada, bloqueada, cor) são configurações, não edições, e não são desfeitas.

## Esticar um cômodo para ficar mais largo

{{cmd:STRETCH}} (`S`, ou {{ui:Esticar}}) move apenas o que está dentro de uma janela de cruzamento: cantos e pontas de linhas dentro dela se movem, e todo o resto permanece parado, então o cômodo fica mais largo em vez de se mover.

1. Digite `S` e pressione {{key:Enter}}.
2. Arraste uma janela da direita para a esquerda sobre a parede direita, de modo que cubra os cantos da parede e as pontas de tudo o que a encontra.
3. Pressione {{key:Enter}}.
4. Clique em um ponto-base, depois digite `@600,0` e pressione {{key:Enter}}.

O retângulo fica 600 mais largo; linhas que terminavam na parede continuam terminando nela. Um arco com uma ponta dentro mantém sua altura, círculos e textos se movem quando o centro ou o ponto de inserção está dentro, e uma cota mede o novo comprimento. Objetos escolhidos um a um, sem janela, simplesmente se movem.

Você também pode selecionar antes: arraste a janela de cruzamento (ou um laço de cruzamento) sobre a parede sem nenhum comando em execução, depois digite `S`. STRETCH aproveita essa seleção e estica o que as janelas dela contêm, exatamente como se você as tivesse arrastado no próprio prompt dele.

## Matriz: linhas e colunas, ou em torno de um centro

{{cmd:ARRAY}} (`AR`, ou {{ui:Matriz}}) copia a seleção em uma grade ou em um círculo.

1. Selecione uma cadeira e digite `AR`, pressione {{key:Enter}}. Pressione {{key:Enter}} para Retangular.
2. Aparece uma prévia de 4 colunas e 3 linhas. Digite `COU`, pressione {{key:Enter}}, depois `5` para colunas e `2` para linhas.
3. Digite `S`, pressione {{key:Enter}}, depois `600` entre colunas e `-900` entre linhas (negativo vai para baixo).
4. Pressione {{key:Enter}} para fazer as cópias.

Para um anel de cadeiras em volta de uma mesa, escolha `PO` (Polar) em vez disso, clique no centro da mesa, e defina `I` (itens), `F` (ângulo de preenchimento: 360 para a volta inteira, 180 para meia volta) e `ROT` (se as cópias giram para ficar voltadas para o centro). {{cmd:ARRAYRECT}} e {{cmd:ARRAYPOLAR}} pulam a pergunta.

## Juntar peças em uma polilinha

{{cmd:JOIN}} (`J`, ou {{ui:Modificar}} › {{ui:Mais}} › {{ui:Juntar}}): selecione linhas, arcos e polilinhas abertas cujas pontas se encontram, e pressione {{key:Enter}}. Elas se tornam uma só polilinha, fechada quando dá a volta completa, que você pode então deslocar de uma vez. Linhas que estão sobre uma mesma reta tornam-se uma só linha, mesmo com folgas entre elas; arcos de um mesmo círculo tornam-se um só arco, ou o círculo.

## Igualar propriedades

{{cmd:MATCHPROP}} (`MA`, ou {{ui:Modificar}} › {{ui:Mais}} › {{ui:Igualar propriedades}}): clique no objeto cujo aspecto você quer, depois selecione os objetos a alterar e pressione {{key:Enter}}. Eles adotam a camada e a cor dele; um texto adota a altura do texto, uma cota adota os seus tamanhos, e uma hachura adota o padrão. Digite `S` (Configurações) na segunda pergunta para desligar qualquer um desses.

## Alinhar objetos

**Por pontos.** {{cmd:ALIGN}} (`AL`, ou {{ui:Modificar}} › {{ui:Mais}} › {{ui:Alinhar}}): selecione os objetos e pressione {{key:Enter}}, depois clique em um ponto deles (a origem) e onde ele deve ficar (o destino).

- Um par os move. Pressione {{key:Enter}} em `Especifique o segundo ponto de origem` para parar aí.
- Dois pares também os giram, de modo que a linha entre os dois pontos de origem fique sobre a linha entre os dois pontos de destino. O CadCraft então pergunta `Escalar os objetos com base nos pontos de alinhamento?`: `S` os deixa proporcionalmente maiores ou menores também.
- Um terceiro par os espelha quando os seus dois pontos estão em lados opostos dessa linha.

**Bordas e espaçamento.** {{ui:Modificar}} › {{ui:Mais}} › {{ui:Alinhar e distribuir}} (ou `ALIGNPANEL`) abre um pequeno painel sobre o desenho. Selecione os objetos, depois:

- escolha com o que alinhar em {{ui:Alinhar a}} (a seleção inteira, o primeiro ou o último objeto que você escolheu, ou um ponto em que você clica) e clique em {{ui:Esquerda}}, {{ui:Centro}}, {{ui:Direita}}, {{ui:Topo}}, {{ui:Meio}} ou {{ui:Base}};
- ou escolha {{ui:Vãos iguais}} ou {{ui:Centros iguais}} e clique em {{ui:Horizontal}} ou {{ui:Vertical}}: os dois objetos externos permanecem, e os demais são espaçados igualmente entre eles (pelo menos três objetos).

Cada clique é um passo de desfazer, e a seleção permanece, então você pode tentar outra coisa. Cada objeto é contado pela sua caixa delimitadora, no UCS quando um está definido. Na linha de comando, o mesmo é {{cmd:ALIGNTO}} e {{cmd:DISTRIBUTE}}.

## Apagar e explodir

- {{cmd:ERASE}} (`E`, ou {{key:Delete}}) remove os objetos selecionados.
- {{cmd:EXPLODE}} (`X`) divide uma polilinha em linhas e arcos, uma referência de bloco em seus objetos, e uma cota em linhas, setas e texto. Cotas explodidas deixam de se medir sozinhas.

## Encontrar e reparar pequenas folgas e erros de ângulo

Um desenho de outro escritório pode parecer certo e ainda assim não se comportar: uma hachura não preenche, uma junção para na metade. A causa costuma ser duas pontas que estão a 0,02 uma da outra, ou uma linha de parede 0,3° fora do nível. {{cmd:CLEANUP}} as encontra.

1. Digite {{cmd:CLEANUP}} (ou abra Modificar > Encontrar pequenas folgas e erros de ângulo). Abre-se uma pequena janela; ela não bloqueia o desenho.
2. Deixe **Folga até** e **Ângulo até** vazios para usar os padrões (calculados a partir do tamanho do desenho; o texto em cinza os mostra), ou digite os seus. Um valor digitado sempre prevalece. Pressione **Verificar**.
3. A lista é agrupada: folga (duas pontas que quase se encontram), para antes, passa do ponto, quase horizontal, quase vertical, quase paralela, quase quadrada. Cada item tem um anel no desenho. Verificar não muda nada: não há passo de desfazer e o desenho não é marcado como alterado.
4. Clique em uma linha da lista. A vista amplia até ela, e o reparo é desenhado como uma prévia tracejada em verde. Quando há duas ou mais formas de repará-lo, uma lista sob a linha permite escolher (para uma folga: ambas as pontas até o canto onde as linhas se cruzam, ambas até o meio, ou uma ponta sobre a outra).
5. Marque os que quiser e pressione **Corrigir marcados**, ou pressione **Corrigir todos**. Um pressionamento é um passo de desfazer. A lista é verificada de novo depois de um reparo. **Ignorar** tira um achado da lista.

Encaixes exatos e ângulos exatos nunca são listados, e uma folga ou um ângulo maior que o que você definiu nunca é tocado. Achados em camadas bloqueadas são listados como bloqueados e nunca reparados. O conteúdo de blocos e os desenhos vinculados não são examinados, e splines e elipses não são verificadas; a janela informa quantos deixou de fora. Ainda não testado: folhas, desenhos vinculados, telas sensíveis ao toque e as janelas do Studio.

## Erros comuns

- **Digitar uma distância sem `@` no segundo ponto.** `600,0` é o ponto absoluto 600,0, não "600 para a direita". Use `@600,0`, ou um simples `600` com a mira apontando para o lado certo.
- **A rotação foi no sentido errado.** Ângulos positivos giram no sentido anti-horário.
- **Desfazer removeu mais do que o esperado.** Um desfazer desfaz o último comando inteiro, incluindo cada cópia que ele fez.
- **O comando não pediu para selecionar objetos.** Os objetos já estavam selecionados, então ele os usou. Pressione {{key:Esc}} primeiro para começar sem nada selecionado.
