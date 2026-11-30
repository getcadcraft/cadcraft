---
title: Blocos paramétricos
summary: Blocos cuja forma segue os seus valores. Coloque um pela Biblioteca, arraste seus grips ou digite tamanhos nas Propriedades, escolha na sua tabela de tamanhos e crie os seus próprios.
keywords: bloco paramétrico, blocos paramétricos, bloco dinâmico, bloco flexível, esticar, grip, tabela de tamanhos, pesquisa, tabela de blocos, espelhar, matriz, visibilidade, parâmetros, pblock, pbexport, bparams, biblioteca
from: f1aa65f7
---

Um bloco paramétrico é um único bloco que pode ter muitos tamanhos. Uma mesa de 1500 ou de 2400 de largura, uma porta de qualquer tamanho de folha que abre em qualquer ângulo, uma fila de estacionamento com 6 ou 40 vagas: cada um é um único bloco, e cada referência que você coloca mantém os próprios valores.

## Colocar um

1. Clique em {{ui:Biblioteca}} no grupo Blocos, ou digite `LIBRARY` e pressione {{key:Enter}}.
2. Clique na guia {{ui:Paramétrico}}. Ela lista os blocos paramétricos.
3. Clique em {{ui:Colocar}} em um bloco, depois clique onde ele deve ficar.

Os blocos vêm da Biblioteca. Sem conexão, a guia mostra o conjunto inicial que acompanha esta versão.

## Alterar um bloco colocado

Clique no bloco para selecioná-lo. Seus próprios grips aparecem ao lado do quadrado de grip que o move.

| Grip | O que faz |
|---|---|
| Seta | Clique nela, depois clique onde deve ir. O tamanho acompanha, mantido nos passos e limites que o bloco permite. |
| Redondo | Clique nele, depois clique em uma direção. O ângulo acompanha. |
| Seta dupla | Clique nele para espelhar o bloco (lado da dobradiça, mão esquerda ou direita). |
| Triângulo para baixo | Clique nele para ver uma lista: uma tabela de tamanhos, os valores que um tamanho pode assumir, ou os estados do bloco. |

Os mesmos valores estão em {{ui:Propriedades}} sob {{ui:Personalizado}}. Digite um número, ou uma fórmula como `Largura / 2`. Um valor que o bloco não permite é recusado, e a mensagem diz o que ele aceita. Um valor marcado como "(calculado)" vem dos outros; você ainda pode dar o seu próprio.

Cada alteração é um passo de desfazer.

:::note
Um bloco colocado a partir da Biblioteca é desenhado em milímetros, qualquer que seja a unidade do desenho, então seus valores aparecem em milímetros. Em um desenho em polegadas, o bloco continua com o tamanho certo.
:::

## Tabelas de tamanhos

Alguns blocos trazem uma tabela de tamanhos: uma cabeça de parafuso sextavado por tamanho de rosca, um perfil de aço pelo nome, uma cama pelo tamanho do colchão. Escolher uma linha define vários valores de uma vez. Se você alterar um valor à mão depois, a tabela mostra {{ui:Personalizado}}.

## Criar o seu

1. Crie um bloco ({{cmd:BLOCK}}) e abra-o no editor de blocos ({{cmd:BEDIT}}).
2. Digite {{cmd:BPARAMS}} e adicione os parâmetros: um nome, um tipo e um valor inicial. Em {{ui:Valores que aceita}}, escreva `300..2400 step 50` para um intervalo, ou `6, 8, 10` para uma lista.
3. Digite {{cmd:PBLOCK}} e diga o que os parâmetros fazem. Cada resposta que pede uma distância, um ângulo ou uma contagem aceita uma fórmula.

| Ação | O que faz |
|---|---|
| Esticar | Os pontos dentro de um quadro que você escolher se movem por uma distância, como faz {{cmd:STRETCH}}. Use `Largura - 900` quando o bloco for desenhado com 900 de largura. |
| Mover, Girar, Escalar | Os objetos se movem, giram ou escalam por inteiro. |
| Espelhar | Os objetos são invertidos em torno de uma linha enquanto um parâmetro sim/não estiver ligado. |
| Matriz, Polar | Os objetos se repetem um número de vezes, em linha ou em torno de um centro. |
| Grip | Uma alça no bloco colocado: linear, ângulo, espelhamento ou lista. Sua posição são duas fórmulas, então ela acompanha o bloco. |
| Tabela | Uma tabela de tamanhos: os parâmetros que ela define, depois uma linha por vez como `nome = valor, valor`. |

4. Salve o editor de blocos. Coloque o bloco e experimente os seus grips.

As ações rodam na ordem listada. {{cmd:BPARAMS}} as lista em {{ui:O que os parâmetros fazem}}, onde cada uma pode ser removida.

## Compartilhar um

{{cmd:PBEXPORT}} grava o bloco como um arquivo de item da Biblioteca. Abra esse arquivo em {{ui:Biblioteca}} › {{ui:Arquivos…}} para colocá-lo em outro desenho. O desenho precisa estar em milímetros ao exportar.

Ele pede um nome, um tipo, uma categoria da Biblioteca, uma classe IFC (como outros softwares o leem: IfcAnnotation para um símbolo apenas de desenho) e uma frase sobre o item. Pressione {{key:Enter}} para aceitar a resposta mostrada entre colchetes. O ponto base do bloco se torna o ponto de inserção do item, e o texto mantém seu alinhamento.

Um item da Biblioteca tem linhas, arcos, círculos, elipses, polilinhas, hachuras sólidas, textos e pontos. Uma spline é gravada como a polilinha que o CadCraft desenha para ela. Um texto de múltiplas linhas volta como um único texto quando o item é colocado no CadCraft, então uma cota escrita nele continua acompanhando os valores; o BimCraft desenha suas linhas nos mesmos lugares, e os programas que não leem blocos paramétricos o mostram como um texto por linha. Uma hachura com padrão fica de fora, e larguras de polilinha são desenhadas como linhas finas: PBEXPORT informa quantas.

Para usar um bloco paramétrico em outro desenho sem um arquivo, copie-o e cole-o ali: ele mantém seus parâmetros, seus grips e os valores que você definiu.

## No arquivo

DWG e DXF guardam os parâmetros, as ações, os grips, as tabelas de tamanhos e os valores próprios de cada referência em registros próprios do CadCraft. Abra o arquivo de novo no CadCraft e cada bloco está como você o deixou.

:::warning
Outro programa não lê esses registros. Ele mostra cada referência como o bloco foi desenhado primeiro, não no tamanho que você definiu. Antes de enviar um desenho a alguém que usa outro programa, selecione os blocos paramétricos e {{cmd:EXPLODE}}-os, ou envie um PDF.
:::

## Ainda não existe

- O número de item de um bloco da Biblioteca fica onde o bloco foi desenhado primeiro; ele não acompanha um esticamento.
- Um tamanho escrito no bloco (um rótulo) acompanha os valores; uma cota dentro do bloco não acompanha.
- No BimCraft os tamanhos são definidos na guia Biblioteca antes de o bloco ser colocado; ali ele não tem grips.
- Blocos dinâmicos de outro programa mantêm apenas os seus estados de visibilidade. Veja [Blocos dinâmicos](topic:dynamic-blocks).
