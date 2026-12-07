---
title: Selecionar objetos
summary: Escolha objetos um a um, com uma janela ou um cruzamento, antes ou durante um comando, e retire objetos de uma seleção.
keywords: selecionar, seleção, janela, cruzamento, substantivo-verbo, escolher, tudo, último, anterior, cerca, remover, adicionar, tab, ciclar, sobrepostos, qselect, seleção rápida, filtro, selecionar semelhantes, selectsimilar, shift, desmarcar, ctrl+a, pickfirst
from: 47f88398
---

## O que você vai aprender

Como escolher os objetos sobre os quais um comando atua. O CadCraft tem duas maneiras de trabalhar, e ambas são boas:

- **Selecionar primeiro, depois o comando** (substantivo-verbo). Selecione os objetos, depois digite `M` para Mover. O comando usa a sua seleção e segue direto para a próxima pergunta.
- **Comando primeiro, depois selecionar** (verbo-substantivo). Digite `M`; o comando pergunta `Selecione objetos:`; você seleciona, depois pressiona {{key:Enter}}.

## Escolher um objeto de cada vez

1. Sem nenhum comando em execução, clique em uma linha. Ela fica destacada e seus grips (pequenos quadrados) aparecem. O painel direito mostra as suas propriedades.
2. Clique em outro objeto. Ele é acrescentado à seleção.
3. Mantenha {{key:Shift}} pressionado e clique em um objeto selecionado. Ele é retirado da seleção.
4. Pressione {{key:Esc}}. Nada fica selecionado.

:::note
Se um clique seleciona um desenho inteiro ou vários objetos de uma vez, o objeto é um bloco ou um membro de um grupo. A linha de status diz qual, e o painel direito oferece {{ui:Explodir}} (bloco) ou {{ui:Desagrupar}} (grupo) para separá-lo. Veja [Criar e inserir blocos](topic:blocks#when-one-click-selects-a-whole-drawing).
:::

## Janela e cruzamento

Clique uma vez em um espaço vazio, mova e clique de novo: um retângulo. Pressionar e arrastar desenha um laço à mão livre, com os mesmos dois tipos (veja [Seleção por laço](topic:lasso-selection); as Configurações podem fazer um arrasto desenhar o retângulo). Quais objetos você obtém depende da direção:

| Você move | Caixa | Seleciona |
|---|---|---|
| Da esquerda para a direita | Janela | Apenas objetos **totalmente dentro** da caixa |
| Da direita para a esquerda | Cruzamento | Objetos dentro da caixa **e** objetos que ela toca |

1. Desenhe algumas linhas e círculos que se sobreponham.
2. Clique em um espaço vazio à esquerda de alguns objetos, mova para a direita e clique de novo. Apenas os objetos completamente dentro são selecionados.
3. Pressione {{key:Esc}}.
4. Clique em um espaço vazio à direita, mova para a esquerda cruzando alguns objetos e clique de novo. Tudo o que a caixa toca é selecionado.
5. Mantenha {{key:Shift}} pressionado e desenhe uma caixa ou um laço sobre alguns objetos selecionados. Eles saem da seleção.

## Selecionar, depois executar um comando

1. Selecione dois círculos.
2. Digite `M` e pressione {{key:Enter}}.

O histórico diz `2 encontrados`, e o prompt vai direto para `Especifique o ponto-base`. Termine o movimento (veja [Mover, copiar, girar, escalar e espelhar](topic:modify-objects)).

Quando um comando termina, a seleção é limpa, então o próximo comando começa do zero.

Comandos que recebem uma seleção desse modo: {{cmd:ERASE}}, {{cmd:MOVE}}, {{cmd:COPY}}, {{cmd:ROTATE}}, {{cmd:SCALE}}, {{cmd:MIRROR}}, {{cmd:EXPLODE}}, {{cmd:BLOCK}} e {{cmd:LIST}}. {{cmd:OFFSET}}, {{cmd:FILLET}} e {{cmd:CHAMFER}} sempre pedem que você escolha os objetos um a um; {{cmd:TRIM}} e {{cmd:EXTEND}} aceitam uma escolha ou um caminho que você arrasta pelas peças (veja [Aparar e estender](topic:trim-and-extend)).

## Executar um comando, depois selecionar

1. Certifique-se de que nada está selecionado ({{key:Esc}}).
2. Digite `E` e pressione {{key:Enter}}. O prompt diz `Selecione objetos:`.
3. Clique em objetos, ou arraste janelas e cruzamentos. O histórico conta cada escolha (`1 encontrado`, `3 encontrados`).
4. Pressione {{key:Enter}}, pressione {{key:Space}} ou clique com o botão direito para terminar a seleção.

Os objetos são apagados, e o histórico diz quantos.

Em um prompt `Selecione objetos:` você também pode digitar:

- `ALL`, depois {{key:Enter}}: todo objeto que você pode editar na guia aberta.
- `L` (ou `LAST`), depois {{key:Enter}}: o objeto desenhado mais recentemente.
- `P` (Anterior): os objetos com que o último comando trabalhou, se ainda estiverem lá.
- `F` (Cerca): clique ou digite pontos ao longo de uma linha; todo objeto que a linha cruzar é acrescentado. Pressione {{key:Enter}} para encerrar a cerca; `U` desfaz o seu último ponto.
- `W` (Janela) ou `C` (Cruzamento): dois cantos, em qualquer direção que você arraste.
- `WP` (Polígono de janela) ou `CP` (Polígono de cruzamento): clique nos cantos de um polígono com qualquer número de lados, depois {{key:Enter}} para fechá-lo; `U` desfaz o último canto. `WP` acrescenta objetos totalmente dentro do polígono, `CP` acrescenta objetos dentro dele ou que o tocam. Funcionam em todo prompt `Selecione objetos:`. Em {{cmd:STRETCH}}, um `CP` é o polígono de cruzamento: o que está dentro dele se move, pontas e vértices de linhas dentro dele se movem, e o resto permanece. <!-- ORS3.5 -->
- `R` (Remover): a partir de agora, cliques, janelas e cercas tiram objetos. O prompt diz `Remova objetos:`. `A` (Adicionar) volta ao normal.
- `?`: a lista destas opções no histórico.

Essas opções não aparecem no prompt, como no AutoCAD.

## Escolher um entre vários objetos sobrepostos

Onde objetos se sobrepõem ou se tocam, um clique pega o mais próximo. Para obter outro:

1. Mantenha o ponteiro parado sobre o local.
2. Pressione {{key:Tab}}. O próximo objeto ali é destacado, e a barra de status diz qual é ("2 de 3: Linha na camada Paredes").
3. Pressione {{key:Tab}} de novo até destacar o que você quer, depois clique sem mover.

Mover o ponteiro recomeça. Isso funciona sem comando em execução, em `Selecione objetos:` e onde quer que um comando peça para escolher um objeto.

Em {{ui:Configurações}}, o Ciclo de seleção pode ser definido como {{ui:Lista no ponteiro}} (é apenas Tab até você alterar). Então um clique onde vários objetos estão sobrepostos também abre uma pequena lista junto ao ponteiro, cada linha um objeto com sua camada. Clique em uma linha, ou pressione {{key:Tab}} ou as setas para descer por ela e {{key:Enter}} para escolher; {{key:Esc}} fecha a lista sem escolher. A linha em que você está fica destacada no desenho. <!-- ORS3.5 -->

## Selecionar por uma regra: Seleção rápida

{{cmd:QSELECT}} (`QS`, ou {{ui:Editar}} › {{ui:Mais}} › {{ui:Seleção rápida}}) seleciona todo objeto que corresponde a uma regra, como todo círculo com raio menor que 50, ou toda referência de bloco chamada DOOR-900.

1. Abra {{ui:Seleção rápida}}.
2. Escolha {{ui:Tipo de objeto}} (a lista conta cada tipo), depois {{ui:Propriedade}}: {{ui:Camada}}, {{ui:Cor}}, e para alguns tipos {{ui:Comprimento}}, {{ui:Raio}}, {{ui:Área}}, {{ui:Altura do texto}}, {{ui:Conteúdo do texto}}, {{ui:Nome do bloco}} ou {{ui:Padrão de hachura}}.
3. Escolha {{ui:Operador}} e {{ui:Valor}}. `*` faz correspondência com curingas (`DOOR-*`); {{ui:Selecionar tudo}} pega todo objeto do tipo. A contagem na parte de baixo mostra quantos correspondem enquanto você escolhe.
4. {{ui:Como aplicar}}: incluir as correspondências, ou tudo o que sobra. {{ui:Aplicar a}} {{ui:Seleção atual}} restringe o que você tinha selecionado; {{ui:Acrescentar à seleção atual}} adiciona a ela.
5. Clique em {{ui:Selecionar}}. Depois execute o comando que quiser: ele usa a seleção.

## Selecionar todos de um tipo, em uma palavra

Digite {{cmd:SELLINE}}, {{cmd:SELCRV}}, {{cmd:SELDIM}}, {{cmd:SELTEXT}}, {{cmd:SELCOLOR}}, {{cmd:SELLAYER}} ou {{cmd:SELDUP}} (também {{cmd:SELARC}}, {{cmd:SELCIRCLE}}, {{cmd:SELPOLY}}, {{cmd:SELHATCH}}, {{cmd:SELBLOCK}}, {{cmd:SELPOINT}}, {{cmd:SELALL}}, {{cmd:SELNONE}}, {{cmd:SELINVERT}}, {{cmd:SELLAST}}, {{cmd:SELPREV}}). Cada um acrescenta à seleção e informa quantos acrescentou, então você pode encadeá-los: `SELTEXT` e depois `SELLINE` selecionam os textos e as linhas. Estão listados em Editar e funcionam em scripts. <!-- ORS2.8 -->

## Selecionar semelhantes

Selecione um ou mais objetos e digite {{cmd:SELECTSIMILAR}} (`SIM`), ou escolha {{ui:Editar}} › {{ui:Mais}} › {{ui:Selecionar semelhantes}}. Todo objeto do mesmo tipo, na mesma camada e com a mesma cor é selecionado; referências de bloco também precisam do mesmo bloco, e hachuras do mesmo padrão. Digite `SE` no seu prompt `Selecione objetos` para escolher o que deve coincidir.

## Selecionar agora, usar depois

Digite `SELECT` e pressione {{key:Enter}}, escolha objetos com qualquer uma das formas acima, e pressione {{key:Enter}}. Eles permanecem selecionados para o próximo comando, e `P` os escolhe de novo em um prompt `Selecione objetos:` posterior.

## Selecionar tudo

Sem nenhum comando em execução, pressione {{key:Mod+A}}, ou escolha {{ui:Selecionar tudo}} no menu {{ui:Editar}} › {{ui:Mais}} da barra de ferramentas, para selecionar todo objeto que você pode editar na guia aberta. Se você tiver digitado algo na linha de comando, {{key:Mod+A}} seleciona esse texto em vez disso: pressione {{key:Esc}} para limpá-lo primeiro. Em um prompt `Selecione objetos:`, digite `ALL`. {{ui:Não selecionar nada}} no mesmo menu, ou {{key:Esc}}, limpa a seleção.

:::tip
Se você preferir que cada clique substitua a seleção (e {{key:Shift}} acrescente a ela), defina {{ui:Clicar em objetos}} como {{ui:Substitui a seleção}} em [Configurações do CadCraft](topic:settings).
:::

## O que não pode ser selecionado

- Objetos em uma camada que está **desligada**, **congelada** ou **bloqueada**. Objetos bloqueados continuam visíveis, e você ainda pode encaixar neles, mas não pode selecioná-los nem alterá-los.
- Em uma guia de folha, o modelo mostrado dentro de uma viewport. Você seleciona os objetos da própria folha (a legenda, as notas, os quadros das viewports). Para editar o modelo, vá à guia {{ui:Modelo}}.

## Apagar rapidamente

Selecione os objetos, depois pressione {{key:Delete}} (ou {{key:Backspace}} quando a linha de comando não tem o cursor). Em um teclado de Mac, a tecla rotulada como delete funciona depois que você clicou no desenho; enquanto a linha de comando tiver o cursor, pressione fn e delete juntos. Isso executa {{cmd:ERASE}} na seleção. Se nada acontecer, você digitou algo na linha de comando: pressione {{key:Esc}}, ou digite `E` e pressione {{key:Enter}} em vez disso.

## Erros comuns

- **A janela pegou muito pouco.** Você arrastou da esquerda para a direita, o que pega apenas o que está totalmente dentro. Arraste da direita para a esquerda para um cruzamento.
- **Um clique em um espaço vazio começou uma caixa.** Um clique em um espaço vazio inicia uma janela; o segundo clique a termina. Pressione {{key:Esc}} ou clique com o botão direito para desfazê-la.
- **Um clique em um espaço vazio soltou a seleção.** Solta, a menos que você mantenha {{key:Shift}} pressionado. Para manter a seleção nesse tipo de clique e limpá-la apenas com {{key:Esc}}, defina {{ui:Clicar em um ponto vazio}} como {{ui:Mantém a seleção}} em [Configurações do CadCraft](topic:settings#clicking-an-empty-spot).
- **O comando usou objetos que você não queria.** Algo ainda estava selecionado quando você o iniciou. Pressione {{key:Esc}} antes de um comando para começar sem nada selecionado.
- **Nada está selecionado depois de um comando.** Isso é proposital: um comando concluído limpa a seleção.
