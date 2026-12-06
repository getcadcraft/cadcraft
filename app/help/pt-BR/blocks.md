---
title: Criar e inserir blocos
summary: Transforme uma porta desenhada em um bloco, posicione-o novamente em outras posições, escalas e ângulos, e limpe os blocos não usados.
keywords: bloco, bmake, inserir, ddinsert, símbolo, purge, explodir, redefinir, ponto-base, referência, contar, bcount, quadro, csv, atributos, extração de dados
from: 485e52c9
---

## O que você vai criar

Um símbolo de porta transformado em um bloco chamado `DOOR-900`, depois colocado três vezes: como desenhado, girado 90 graus e espelhado.

Um bloco é um grupo nomeado de objetos. Você o desenha uma vez; cada lugar em que o usa é uma **referência de bloco** que aponta para a única definição. A seção {{ui:Blocos}} no painel esquerdo lista os blocos do desenho e quantas vezes cada um é usado.

## Desenhar a porta

1. Digite `L` e pressione {{key:Enter}}.
2. Digite `0,0` e pressione {{key:Enter}}.
3. Digite `@0,900` e pressione {{key:Enter}}, depois pressione {{key:Enter}} de novo. Esta é a folha da porta.
4. Digite `A` e pressione {{key:Enter}}.
5. Digite `C` e pressione {{key:Enter}} para informar primeiro o centro.
6. Digite `0,0` e pressione {{key:Enter}} para o centro.
7. Digite `900,0` e pressione {{key:Enter}} para o ponto inicial.
8. Digite `0,900` e pressione {{key:Enter}} para o ponto final. Este é o arco de abertura.
9. Clique em {{ui:Extensão}}.

Arcos vão no sentido anti-horário, do ponto inicial até o ponto final.

## Criar o bloco

1. Digite `B` e pressione {{key:Enter}}, ou clique em {{ui:Criar}} no grupo Blocos.
2. Em `Enter block name`, digite `DOOR-900` e pressione {{key:Enter}}.
3. Em `Specify insertion base point`, digite `0,0` e pressione {{key:Enter}}. Este é o eixo da dobradiça: o ponto que cai onde você posiciona o bloco.
4. Em `Select objects`, arraste uma janela ao redor da folha e do arco.
5. Pressione {{key:Enter}}.

O histórico diz `Block "DOOR-900" made from 2 objects, and they were replaced by one reference to it.` O painel {{ui:Blocos}} lista DOOR-900 com `1×` ao lado: uma referência. Clique na porta: agora ela se seleciona como um único objeto, uma "Referência de bloco".

:::tip
Você pode selecionar os objetos primeiro e depois digitar `B`. O CadCraft ainda pergunta o nome e o ponto-base, depois usa a sua seleção.
:::

## Inserir o bloco

1. Digite `I` e pressione {{key:Enter}}, ou clique em {{ui:Inserir}} ao lado de DOOR-900 no painel {{ui:Blocos}}.
2. Em `Enter block name or [File/Library] <DOOR-900>`, pressione {{key:Enter}}. (O botão {{ui:Inserir}} do painel preenche o nome para você.)
3. A porta segue a mira. Clique onde a dobradiça deve ficar.

Uma segunda porta aparece.

## Inserir girado ou escalado

1. Digite `I` e pressione {{key:Enter}}, depois pressione {{key:Enter}} para aceitar o nome.
2. Em `Specify insertion point [Scale/Rotate]`, digite `R` e pressione {{key:Enter}}.
3. Digite `90` e pressione {{key:Enter}}. A prévia gira.
4. Clique para posicionar.

Digite `S` em vez disso para definir um fator de escala; ele vale para as duas direções. A escala e a rotação são lembradas para a próxima inserção. Para espelhar uma porta, insira-a e depois use {{cmd:MIRROR}} na referência.

## Alterar um bloco posicionado

Selecione uma referência de bloco. No painel direito você pode alterar seus {{ui:X}}, {{ui:Y}}, {{ui:Escala X}}, {{ui:Escala Y}} e {{ui:Rotação}}. Um {{ui:Escala X}} negativo o espelha.

Para editar um bloco onde ele está, com o restante do desenho esmaecido, mostrado ou oculto como você escolher, veja [Editar uma legenda onde ela está](topic:attributes#edit-a-title-block-where-it-is-refedit) e [Esmaecer ou ocultar o restante da folha](topic:sheets-and-viewports#fade-or-hide-the-rest-of-the-sheet).

## Redefinir um bloco

Para mudar todas as portas de uma vez, crie um bloco com o mesmo nome:

1. Desenhe a nova versão da porta.
2. Digite `B` e pressione {{key:Enter}}, e digite `DOOR-900`.
3. Em `Block "DOOR-900" already exists. Redefine it?`, digite `Y` e pressione {{key:Enter}}.
4. Informe o ponto-base e selecione os novos objetos, como antes.

Cada referência a DOOR-900 agora mostra a nova versão.

Ou edite o próprio bloco: {{ui:Blocos}} › {{ui:Mais}} › {{ui:Editar bloco}} ({{cmd:BEDIT}}) o abre isoladamente, e {{ui:Salvar bloco}} o devolve. Veja [Atributos de bloco](topic:attributes#change-a-block-the-block-editor).

## Contar blocos e exportar uma tabela

Digite {{cmd:COUNT}} (ou {{ui:Blocos}} › {{ui:Mais}} › {{ui:Contar blocos}}), depois:

- clique em uma porta: toda porta deste espaço é selecionada, e o histórico informa quantas há aqui e no desenho inteiro;
- ou pressione {{key:Enter}}: o histórico lista cada bloco com sua contagem, a maior primeiro;
- ou digite `E`, depois `C` para um CSV das contagens (no modelo, nas folhas, no total) ou `A` para uma linha por referência com sua camada, posição, rotação e cada valor de atributo — uma tabela que você pode abrir em uma planilha.

Blocos sem nome (cotas, tabelas) e referências dentro de outros blocos não são contados. Células que começam como uma fórmula (`=`, `+`, `-`, `@`) recebem um `'` inicial para que a planilha as mostre como texto.

## Quando um clique seleciona um desenho inteiro

Um desenho que entrou como um único bloco, como um DWG importado, se seleciona como um único objeto: um clique em qualquer parte dele pega tudo. A linha de status diz por quê ("A block: its objects select as one. Explode (X) breaks it up."), e o painel direito mostra uma nota sob o seu título: "This is a block (name): several objects that select and move as one. Explode breaks it into its separate objects." com um botão {{ui:Explodir}}. Pressione-o, ou digite {{cmd:EXPLODE}}, e um clique passa a pegar um objeto. É um passo de desfazer.

Objetos em um grupo nomeado se selecionam juntos do mesmo modo. A linha de status diz quantos objetos foram pegos e em qual grupo ("N objects selected, in group name. UNGROUP takes it apart."), e a nota do painel diz "These objects are in a group (name), so one click selects all of them." com um botão {{ui:Desagrupar}}. {{ui:Desagrupar}} ou {{cmd:UNGROUP}} desfaz o grupo (um passo de desfazer), e um clique então pega um objeto. {{cmd:EXPLODE}} em objetos agrupados informa que estão em um grupo, não em um bloco, e aponta para {{cmd:UNGROUP}}; {{cmd:PICKSTYLE}} ajustado para `0` permite que um clique pegue um objeto sem desfazer o grupo.

## Explodir e limpar

- {{cmd:EXPLODE}} (`X`) transforma uma referência de bloco selecionada de volta em objetos separados. A definição permanece.
- {{cmd:PURGE}} (`PU`) remove definições de bloco que nada mais usa. O histórico informa quantas removeu.

## Nomes de blocos

Um nome pode ter até 255 caracteres e pode conter espaços, mas não pode começar com asterisco, e não pode conter `<` `>` `/` `\` `"` `:` `;` `?` `*` `|` `=` ou um acento grave. Ao salvar DXF R12, os nomes são gravados em maiúsculas, caracteres que não sejam letras, dígitos, `$`, `_` e `-` viram `_`, e os nomes são cortados em 31 caracteres; o histórico informa quantos mudaram. Nomes curtos em maiúsculas, dígitos e hifens, como `DOOR-900`, permanecem inalterados. Um DWG salvo mantém os nomes como você os digitou, com maiúsculas e minúsculas; apenas caracteres que o DWG não permite mudam (um `|` vira `$0$`, outros viram `_`).

## Gravar um bloco ou objetos em um arquivo próprio

Digite `W` ({{cmd:WBLOCK}}) e escolha **Objects**, **Block** ou **Entire drawing**. O resultado é um novo DWG ou DXF contendo apenas as camadas, estilos e blocos que ele usa, com o seu ponto-base como origem. Para objetos, você pode mantê-los, transformá-los em um bloco ou apagá-los deste desenho.

## Um código QR também é um bloco

{{cmd:QRCODE}} posiciona um código QR como uma referência de bloco de formas preenchidas na camada atual: selecione-o e execute `QRCODE` de novo para alterar o texto, ou {{cmd:EXPLODE}} para transformá-lo em formas simples. Veja [QRCODE](topic:commands).

## Erros comuns

- **O bloco caiu longe da mira.** O ponto-base não estava sobre os objetos. Crie o bloco novamente com o ponto-base em um canto ou em uma dobradiça.
- **"No objects selected; nothing made."** Você pressionou {{key:Enter}} antes de selecionar qualquer coisa.
- **"This drawing has no blocks yet: F inserts one from a file, L from the library (or make one with BLOCK)."** Digite `F` para trazer um bloco de outro desenho, ou `L` para a biblioteca. Veja [Inserir de um arquivo ou da biblioteca](topic:insert-from-file-and-library).
- **"A viewport cannot go in a block."** Deixe os quadros de viewport fora da seleção.
