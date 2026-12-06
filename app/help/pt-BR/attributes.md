---
title: Atributos de bloco
summary: Veja e altere os valores que uma referência de bloco carrega, como um número de item ou um fabricante, e mantenha-os quando salvar uma cópia.
keywords: eattedit, attedit, ddatte, battman, attsync, refedit, refclose, legenda, editar no local, editor de atributos, attdef, definir atributo, bedit, editor de blocos, bclose, atributo, atributos, attdef, attrib, etiqueta, número do item, valor, invisível, constante, bloco, propriedades, lista, etiqueta de equipamento
from: dad6d2e0
---

## O que são atributos

Um atributo é um valor nomeado que acompanha uma referência de bloco: o número de item de uma etiqueta de equipamento, o nome de uma etiqueta de cômodo, a classificação de fogo de uma porta. A definição do bloco diz quais atributos ele tem (cada um tem uma **etiqueta**, um **prompt**, um **padrão** e uma posição, tamanho e ângulo para seu texto). Cada referência ao bloco carrega os próprios valores.

Alguns atributos são **invisíveis**: guardam dados, como um fabricante ou um número de modelo, mas nunca são desenhados. Outros são **constantes**: iguais em toda referência, fixados pelo bloco.

## De onde vêm os atributos

- Blocos em arquivos DWG e DXF que você abre mantêm os atributos, com os valores de cada referência.
- Blocos que você traz com {{cmd:INSERT}} e a opção {{ui:Arquivo}} mantêm os deles. Veja [Inserir de um arquivo ou da biblioteca](topic:insert-from-file-and-library).
- Itens da biblioteca entram como blocos com atributos: um número de item visível e os dados do item, invisíveis.

- Blocos que você mesmo cria: defina os atributos com {{cmd:ATTDEF}} primeiro (abaixo), depois selecione-os junto com os outros objetos ao criar o bloco.

## Definir atributos para os seus próprios blocos

1. Desenhe as linhas do bloco, por exemplo uma etiqueta de cômodo.
2. Escolha {{ui:Blocos}} › {{ui:Mais}} › {{ui:Definir atributo}}, ou digite `ATT` e pressione {{key:Enter}}.
3. O histórico mostra os modos (`Invisible=No Constant=No Preset=No`). Digite `I`, `C` ou `P` para alternar um, e pressione {{key:Enter}} quando estiverem certos. Valores invisíveis são guardados, mas não desenhados; um valor constante é igual em toda referência; um valor predefinido não é pedido quando você insere o bloco.
4. Digite a etiqueta (por exemplo `ROOM_NO`: maiúsculas, sem espaços), o prompt (`Room number`) e um valor padrão (`101`).
5. Clique onde o valor vai, e informe a altura e a rotação. A etiqueta aparece no desenho.
6. Crie o bloco com {{cmd:BLOCK}}, selecionando as linhas e as definições de atributo juntas. A referência que as substitui recebe os valores padrão; cada novo {{cmd:INSERT}} os pede.

Uma definição de atributo selecionada mostra {{ui:Etiqueta}}, {{ui:Prompt}}, {{ui:Padrão}} e os modos em {{ui:Propriedades}}.

## Alterar um bloco: o editor de blocos

{{ui:Blocos}} › {{ui:Mais}} › {{ui:Editar bloco}} ({{cmd:BEDIT}}, `BE`) abre um bloco isoladamente: digite o nome dele (ou selecione antes uma referência). Uma barra no topo indica qual bloco você está editando. Desenhe, apague e altere os objetos dele com os comandos habituais, e adicione ou altere definições de atributo. Depois clique em {{ui:Salvar bloco}} (ou digite {{cmd:BCLOSE}} e `S`): toda referência mostra a alteração, e um {{key:Mod+Z}} desfaz tudo. {{ui:Descartar alterações}} (`BCLOSE`, `D`) deixa o bloco como estava.

Quando você adicionou, removeu ou alterou definições de atributo, salvar também atualiza todas as referências: valores que você digitou são mantidos, um atributo novo recebe o padrão, um atributo removido sai, e cada atributo volta à posição que a definição indica. O histórico informa quantas referências foram atualizadas.

## Editar uma legenda onde ela está (REFEDIT)

Uma legenda em uma folha costuma ficar dentro de um bloco. Para alterar suas linhas ou textos sem sair da folha:

1. Selecione a legenda, depois {{ui:Blocos}} › {{ui:Mais}} › {{ui:Editar no local}} (ou digite {{cmd:REFEDIT}}).
2. O conteúdo dela se torna objetos comuns, onde estão; todo o resto não pode ser alterado e fica esmaecido, a menos que você tenha escolhido mostrar ou ocultar ({{cmd:EDITFADE}}, ou os botões da barra).
3. Altere, apague ou desenhe: objetos novos passam a fazer parte do bloco.
4. Clique em {{ui:Salvar o bloco}} na barra no topo (ou digite {{cmd:REFCLOSE}} e `S`). Toda referência mostra a alteração, e um {{key:Mod+Z}} desfaz a edição inteira. {{ui:Descartar}} deixa o bloco como estava.

Um desenho vinculado, um bloco dinâmico, ou uma referência escalada de forma diferente em X e Y não pode ser editada no local: use {{cmd:BEDIT}} (ou abra o desenho vinculado).

:::note
Salve ou descarte no editor de blocos antes de salvar o desenho: um arquivo salvo com o editor aberto tem o bloco como estava antes.
:::

## Preencher os valores ao colocar um bloco

1. Digite `I` e pressione {{key:Enter}}, digite o nome do bloco e pressione {{key:Enter}}.
2. Clique onde ele deve ir.
3. O CadCraft pede cada valor, por exemplo `Enter Item number (ITEM) <>`. Digite o valor e pressione {{key:Enter}}, ou pressione {{key:Enter}} para manter o padrão mostrado entre colchetes angulares.

Valores que o bloco marca como predefinidos, e os constantes, não são pedidos. Eles assumem o padrão.

## Ver e alterar os valores

1. Clique em uma referência de bloco.
2. No painel direito, em {{ui:Atributos}}, cada etiqueta tem seu valor. Os invisíveis dizem `hidden`.
3. Clique em um valor, digite o novo e pressione {{key:Enter}}.

O desenho mostra o novo valor de imediato. Cada alteração é um passo: {{key:Mod+Z}} a desfaz.

**O editor de atributos.** Clique duas vezes em uma referência com atributos (ou use {{cmd:EATTEDIT}}): a caixa de diálogo {{ui:Editar atributos}} lista cada etiqueta com seu prompt e valor. Digite novos valores; clique em uma linha para alterar a {{ui:Altura}}, {{ui:Rotação}}, {{ui:Fator de largura}}, {{ui:Justificar}}, {{ui:Camada}}, {{ui:Cor}} e {{ui:Invisível}} desse atributo apenas nesta referência. {{ui:Aplicar}} mantém a caixa aberta; {{ui:OK}} aplica e fecha. Cada {{ui:Aplicar}} ou {{ui:OK}} é um passo de desfazer.

**Na linha de comando**, {{cmd:ATTEDIT}} pede cada valor em sequência: digite um novo, ou pressione {{key:Enter}} para manter o atual.

## Alterar as definições de atributo (BATTMAN, ATTSYNC)

{{ui:Blocos}} › {{ui:Mais}} › {{ui:Gerenciador de atributos}} ({{cmd:BATTMAN}}) lista os atributos de um bloco: altere uma etiqueta, prompt ou padrão, marque {{ui:Invisível}}, {{ui:Constante}} ou {{ui:Predefinido}}, e mova-os para cima ou para baixo (a ordem em que os valores são pedidos). Com {{ui:Atualizar as referências (valores mantidos)}} marcado, {{ui:Aplicar}} também coloca todas as referências em linha; uma etiqueta renomeada mantém seus valores. Cada {{ui:Aplicar}} é um passo de desfazer.

{{cmd:ATTSYNC}} põe as referências em linha com as definições do bloco manualmente: `S` escolhe uma referência, `N` nomeia um bloco, `A` faz todos os blocos. Os valores são mantidos.

Os valores dos campos próprios de um item da biblioteca (seu id, versão, licença e atribuição) são mostrados, mas não podem ser editados, para que a verificação de atualizações continue funcionando. O número e a quantidade do item são seus para alterar.

## Listá-los

Selecione referências e digite `LI` (para {{cmd:LIST}}). O histórico mostra cada atributo como `TAG = value`, com `(invisible)` ou `(constant)` onde couber.

## Mover, girar e explodir

- {{cmd:MOVE}}, {{cmd:ROTATE}}, {{cmd:SCALE}} e {{cmd:MIRROR}} mantêm os valores; o texto se move com o bloco e continua legível.
- {{cmd:EXPLODE}} transforma os atributos visíveis em texto simples com seus valores. Os invisíveis são descartados.

## Salvar

Um DWG salvo e um DXF salvo mantêm cada atributo: as definições de cada bloco (inclusive as invisíveis, constantes e predefinidas) e os valores de cada referência. Outros programas de CAD os leem como atributos de bloco comuns.

Em um DXF R12, um valor com mais de 255 caracteres é cortado para 255, e o histórico informa isso.

## Erros comuns

- **Um valor não aparece no desenho.** Ele está invisível, ou está vazio. Valores invisíveis continuam aparecendo no painel direito.
- **O valor que digitei foi para a linha de comando.** Clique primeiro na caixa de valor no painel direito.
