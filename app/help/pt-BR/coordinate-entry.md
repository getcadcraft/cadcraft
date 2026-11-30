---
title: Entrada de coordenadas e distâncias
summary: Todas as formas de digitar um ponto, uma distância, um ângulo ou um número na linha de comando do CadCraft, com exemplos.
keywords: entrada dinâmica, dyn, f12, tab, coordenadas, absolutas, relativas, polar, @, distância direta, ângulo, graus, último ponto, lastpoint, digitar pontos, entrada, aritmética, cálculo, calculadora, cal, mais, fração, expressão
from: 22f6d5b0
---

## Pontos

Quando o prompt pedir um ponto, digite uma destas formas e pressione {{key:Enter}}:

| Você digita | Significado | Exemplo |
|---|---|---|
| `x,y` | Absoluto: medido a partir da origem 0,0 | `2500,1200` |
| `#x,y` | Também absoluto (aceito por hábito) | `#2500,1200` |
| `@dx,dy` | Relativo: para a direita e para cima a partir do último ponto | `@600,0` |
| `@d<a` | Polar relativo: distância e ângulo a partir do último ponto | `@1500<45` |
| `d<a` | Polar absoluto: distância e ângulo a partir da origem | `3000<90` |
| um único número | Distância direta: a essa distância do ponto base, na direção da mira | `1200` |
| `*x,y`, `@*dx,dy` | Coordenadas do mundo enquanto um SCP estiver definido | `*0,0` |

Com um SCP definido ({{cmd:UCS}}), `x,y`, `@dx,dy` e o ângulo em `d<a` são medidos ao longo dos eixos do SCP. Veja [Girar a vista e usar suas próprias coordenadas](topic:ucs-and-turned-view).

Ou clique no desenho; snaps de objeto e o Orto se aplicam aos cliques.

Regras:

- Uma vírgula separa X de Y. Decimais usam ponto: `1250.75,300`.
- Valores negativos vão para a esquerda e para baixo: `@-600,0`.
- Não digite espaços: {{key:Space}} envia a linha, como {{key:Enter}}.
- Números podem usar expoentes: `1e3` é 1000.
- Não se digitam unidades, nem a notação de pés e polegadas. Digite números simples nas unidades do desenho.

## O último ponto

`@` conta a partir do **último ponto que você informou em qualquer prompt de ponto**, em qualquer comando: um clique, um snap ou um ponto digitado. Ele é lembrado entre comandos, então você pode começar uma nova linha a `@0,500` de onde a última terminou. Antes de você informar qualquer ponto, `@` conta a partir de 0,0.

Alguns lugares em que isso importa:

- Em {{cmd:COPY}}, depois da primeira cópia, o último ponto é o ponto daquela cópia. `@600,0` duas vezes posiciona as cópias a 600 e 1200 do original.
- Depois de posicionar uma cota, o último ponto é onde você colocou a linha de cota, não o fim da cota.

Na dúvida, use um ponto absoluto, um snap ou uma distância direta.

## Entrada de distância direta

Um número simples é uma distância a partir do **ponto base** do comando (o ponto de onde a linha elástica começa) na direção da mira:

1. Mova a mira na direção desejada.
2. Digite a distância e pressione {{key:Enter}}.

Com {{ui:Orto}} ligado, a direção se alinha a horizontal ou vertical, o que torna esta a forma mais rápida de desenhar paredes em ângulo reto. Se não houver ponto base, ou se a mira estiver exatamente sobre ele, o número é recusado com a mensagem "Ponto ou palavra-chave de opção necessária."

## Ângulos

- Em graus, como número simples: `30`, `-45`, `112.5`.
- Medidos no sentido anti-horário a partir da direção X positiva (apontando para a direita): 0 é direita, 90 é para cima, 180 é esquerda, 270 ou -90 é para baixo.
- Quando um ângulo for pedido (rotação, ângulo do texto), você também pode clicar: o ângulo é medido do ponto base até o clique. Antes de existir um ponto base, o primeiro clique define o ponto base e o prompt pede um segundo ponto.

## Distâncias

Quando uma distância for pedida (raio, deslocamento, altura do texto, fator de escala):

- digite um número positivo (em um desenho com pés e polegadas, também `12'6"` ou `6-1/2`: veja [Pés e polegadas](topic:units-papers-scales#feet-and-inches-and-fractions)), ou
- clique em um ponto: a distância do ponto base do comando até ele, ou
- clique em dois pontos quando não houver ponto base: o prompt muda para `Especifique o segundo ponto`.

"Requer um número positivo ou dois pontos." significa que o valor não era um número, ou era negativo.

## Aritmética em um valor digitado

Em qualquer lugar onde se digita um comprimento, uma coordenada, um ângulo ou um número (a linha de comando, a entrada dinâmica, as caixas de Propriedades e as caixas de diálogo), você pode digitar um cálculo com `+`, `-`, `*`, `/` e parênteses, em vez de calcular antes:

| Digite | Resulta em |
|---|---|
| `4+7/16` | 4.4375 |
| `12'6"+3/4"` | 12'-6 3/4" (em um desenho com pés e polegadas) |
| `(24'-0")/3` | 8'-0" |
| `2*450mm` | 900 mm, nas unidades do desenho (quando as unidades estiverem definidas) |
| `@4+7/16,0` | um ponto 4.4375 à direita do último |
| `360/7` | um ângulo de 51.43 graus |

- Um hífen escrito dentro de um comprimento continua fazendo parte dele: `4-7/16` é 4 7/16 e `24'-6"` é 24 pés e 6 polegadas. Para subtrair depois de um sinal de pés, termine primeiro o comprimento, `24'-0"-6"`, ou coloque o cálculo entre parênteses com espaços ao redor do hífen, `(24' - 6")` (dentro de parênteses um espaço é um espaço; fora deles, pressiona {{key:Enter}}).
- Um número simples somado a um comprimento está em unidades do desenho; multiplicar ou dividir por um número altera a escala do comprimento. Dois comprimentos multiplicados formam uma área, então `2'*3'` é recusado.
- `abs`, `round`, `ceil` e `floor` também funcionam: `round(10/3)`.
- Um cálculo que não pode ser lido é recusado com a indicação do erro, por exemplo "O cálculo termina cedo demais (caractere 3): falta um valor." Nada é lido como 0. {{cmd:CAL}} mostra o valor de um cálculo.

## Entrada dinâmica

{{ui:Din}} ({{key:F12}}, na barra de status) mostra os valores ao lado da mira enquanto um comando pede um ponto.

- Sem ponto base ainda (o primeiro ponto de uma linha), os dois campos são **X** e **Y**.
- Depois disso, são a **distância** e o **ângulo** a partir do último ponto.

A digitação continua indo para a linha de comando; o campo ao lado da mira mostra o que está sendo digitado, e a linha elástica acompanha.

1. Digite um valor: ele vai para o campo destacado.
2. Pressione {{key:Tab}} (ou uma vírgula depois de X). O valor fica travado (em negrito) e o próximo campo é destacado. Uma distância travada mantém a linha elástica nesse comprimento enquanto você mira com o mouse.
3. Digite o segundo valor, ou apenas mire, e pressione {{key:Enter}}. `50`, {{key:Tab}}, `90`, {{key:Enter}} desenha 50 para cima a partir do último ponto.

Pressionar {{key:Enter}} depois de um único valor, sem {{key:Tab}}, funciona como entrada de distância direta. Pés e polegadas também funcionam nos campos (`12'6"`). Os prompts de distância e de ângulo (raio de um círculo, rotação) também mostram o valor ao lado da mira.

## Opções e padrões

- As opções aparecem entre colchetes. Digite as letras maiúsculas de uma opção (`D` para `[Diâmetro]`, `CL` para `Fechar`) e pressione {{key:Enter}}. Começos mais longos da palavra também funcionam (`DIA`).
- Um padrão aparece entre sinais de menor e maior, como `<500>`. Pressione {{key:Enter}} ou clique com o botão direito para usá-lo.

## Vírgula decimal

Quando `2,5` significa dois e meio, você pode ativar {{ui:Vírgula decimal digitada}} em {{ui:Configurações}} (vem desativado por padrão, e só altera o que você digita: scripts, LISP e arquivos de comando sempre usam a forma com ponto). Então:

- Em um prompt de distância, número ou ângulo, e em uma caixa de cursor (entrada dinâmica), a vírgula é o separador decimal: `2,5` é 2.5, `22,5` é 22.5.
- Em um prompt de ponto, separe x e y com ponto e vírgula: `2,5;3,5` é o ponto (2.5, 3.5), e `@1,5;2` desloca 1.5 para a direita e 2 para cima. `2,5<90` continua sendo uma distância e um ângulo (2.5 a 90 graus).
- Nas caixas de cursor, pressione {{key:Tab}} para ir da caixa X para a caixa Y (ou da caixa de distância para a de ângulo); a vírgula não pula mais para a próxima caixa.
- Com as caixas de cursor desligadas (F12), uma vírgula isolada sem ponto e vírgula continua sendo x,y: `10,20` é o ponto (10, 20). Com elas ligadas, um `2,5` isolado é o valor da caixa em que você está, então digite pontos como `2;3`.

## Outros layouts de teclado e teclado numérico

Nomes de comandos, aliases e letras de opção são letras latinas. Com um layout grego, cirílico (russo, ucraniano, bielorrusso, sérvio, macedônio, búlgaro), hebraico, árabe, persa, tailandês ou coreano ativo, você não precisa trocar de layout: quando a palavra digitada não for um comando, alias ou opção tal como está, o CadCraft a interpreta pelas teclas que você pressionou. A tecla marcada com `L` em um teclado latino ainda inicia `LINE`, e a tecla `C` ainda responde `Fechar`, qualquer que seja a letra que o layout coloca nela. A lista de comandos correspondentes acima da linha de comando segue a mesma regra. Texto digitado onde um comando pede texto (o conteúdo de {{cmd:TEXT}}, um nome) nunca é alterado.

Em layouts cuja tecla decimal do teclado numérico gera vírgula, essa tecla digita um ponto na linha de comando e nas caixas numéricas, então `12.5` pode ser digitado no teclado numérico. A tecla de vírgula do teclado principal continua separando `x,y`.

Ambas as opções podem ser desligadas em {{ui:Configurações}}: {{ui:Comandos em um layout de teclado não latino}} e {{ui:Tecla decimal do teclado numérico}}.

## A exibição de coordenadas

A barra de status mostra o X e o Y da mira (no SCP, quando houver um), depois dos snaps e do Orto. Enquanto um comando tem um ponto base, ela acrescenta `Δ` com a distância e o ângulo a partir desse ponto, por exemplo `Δ 1500 < 30°`: os números que você digitaria como `@1500<30`.

Use {{cmd:ID}} para imprimir as coordenadas de um ponto e {{cmd:DIST}} para medir entre dois pontos.
