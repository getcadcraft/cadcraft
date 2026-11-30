---
title: Cotar uma planta
summary: Adicione cotas lineares, alinhadas, angulares, de raio e de diâmetro, encadeie-as com Contínua e Linha de base, e substitua o texto.
keywords: cota, cotar, dimlinear, dli, dimaligned, dimangular, dimradius, dimdiameter, dimcontinue, dimbaseline, encadear, cadeia, anotar, ferramenta de cota, onde, encontrar, barra de ferramentas, medir, mm, cm, m, km, unidades, grip do texto, mover texto da cota, dimtedit, texto angular, texto dentro do arco
from: eb011e2a
---

## O que você vai fazer

Um cômodo cotado: largura e altura totais, uma cadeia de cotas ao longo de uma parede, uma parede inclinada, um canto curvo e um ângulo.

Antes de começar, leia [Definir tamanhos de cota](topic:dimension-settings) se o seu desenho for grande: o texto da cota tem 2.5 unidades de desenho de altura por padrão, o que é minúsculo em um desenho medido em milímetros. Para os passos abaixo, digite `DIMSCALE`, pressione {{key:Enter}}, digite `50` e pressione {{key:Enter}} primeiro.

## Onde ficam as ferramentas de cota

Com o estilo de menu do CadCraft (o que o CadCraft inicia), as ferramentas de cota ficam na barra de ferramentas acima do desenho, no grupo {{ui:Anotar}}: {{ui:Linear}}, {{ui:Alinhada}}, {{ui:Ângulo}}, {{ui:Raio}} e {{ui:Diâmetro}}. O menu {{ui:Mais}} do grupo tem {{ui:Cota contínua}} e {{ui:Cota de linha de base}}. Passe o ponteiro sobre um botão para ver o que ele faz.

- Com o estilo {{ui:Desenho clássico}} ou {{ui:Faixa de opções}}, abra a guia {{ui:Anotar}}: as ferramentas ficam no painel {{ui:Cotas}}. {{ui:Desenho clássico}} também tem {{ui:Linear}} na guia {{ui:Início}}, em {{ui:Anotação}}. Veja [Menus, teclas e mouse](topic:menus-keys-and-mouse).
- Ou digite o comando na linha de comando abaixo do desenho e pressione {{key:Enter}}: `DLI` (linear), `DAL` (alinhada), `DAN` (angular), `DRA` (raio), `DDI` (diâmetro), `DCO` (contínua), `DBA` (linha de base).
- Em uma tela estreita a barra de ferramentas fica em uma única linha: deslize-a para o lado para chegar a {{ui:Anotar}}.

Para mostrar os comprimentos em milímetros, centímetros, metros ou quilômetros, veja [Cotas em mm, cm, m ou km](topic:dimension-settings#dimensions-in-mm-cm-m-or-km).

## Desenhar algo para cotar

1. Digite `PL` e pressione {{key:Enter}}.
2. Digite `0,0` e pressione {{key:Enter}}.
3. Digite `@6000,0` e pressione {{key:Enter}}.
4. Digite `@1500<60` e pressione {{key:Enter}}.
5. Digite `@0,2700` e pressione {{key:Enter}}.
6. Digite `@-6750,0` e pressione {{key:Enter}}.
7. Digite `C` e pressione {{key:Enter}}. O contorno se fecha.
8. Digite `C` e pressione {{key:Enter}} para iniciar um círculo.
9. Clique dentro do cômodo, longe das paredes, para o centro.
10. Digite `600` e pressione {{key:Enter}}. Isso é uma coluna.
11. Clique em {{ui:Extensão}}.

## Linear: horizontal ou vertical

1. Digite `DLI` e pressione {{key:Enter}}.
2. Em `Especifique a origem da primeira linha de chamada`, faça snap no canto inferior esquerdo (Extremidade) e clique.
3. Em `Especifique a origem da segunda linha de chamada`, faça snap no canto inferior direito e clique.
4. Mova a mira abaixo do cômodo. A cota acompanha, horizontal.
5. Clique para colocar a linha de cota.

O histórico diz `Texto da cota = 6000`.

Onde você coloca a linha decide a direção: abaixo ou acima dá uma cota horizontal; à esquerda ou à direita dá uma vertical. Para forçar, digite `H` (horizontal), `V` (vertical) ou `R` (girada, depois um ângulo) antes de colocá-la.

:::tip
Pressione {{key:Enter}} no primeiro prompt em vez de escolher um ponto, depois clique em uma linha, arco, círculo ou segmento de polilinha. O CadCraft pega as duas extremidades para você.
:::

## Contínua: uma cadeia de cotas

{{cmd:DIMCONTINUE}} ({{ui:Anotar}} › {{ui:Mais}} › {{ui:Cota contínua}}, ou `DCO`) continua a partir da última cota linear ou alinhada que você fez, com cada nova começando onde a última terminou.

1. Digite `DLI` e pressione {{key:Enter}}.
2. Digite `0,0` e pressione {{key:Enter}} para a primeira origem.
3. Digite `2000,0` e pressione {{key:Enter}} para a segunda origem.
4. Clique abaixo do cômodo para colocá-la.
5. Digite `DCO` e pressione {{key:Enter}}.
6. Digite `4500,0` e pressione {{key:Enter}}. Uma segunda cota segue a primeira, na mesma linha.
7. Faça snap no canto inferior direito e clique. Uma terceira completa a cadeia.
8. Pressione {{key:Enter}} para terminar o comando.

Aqui os pontos são digitados como coordenadas absolutas de propósito. Um ponto com `@` conta a partir do último ponto que você deu, e o último ponto é onde você colocou a linha de cota anterior, não o fim da cota. Pontos absolutos, snaps ou uma distância direta com {{ui:Orto}} ligado são mais seguros em uma cadeia de cotas.

:::note
Digite `U` e pressione {{key:Enter}} para desfazer a última cota da cadeia sem sair do comando.
:::

## Linha de base: cotas empilhadas a partir de uma linha

{{cmd:DIMBASELINE}} ({{ui:Anotar}} › {{ui:Mais}} › {{ui:Cota de linha de base}}, ou `DBA`) mede cada nova cota a partir da primeira origem da última, e empilha cada uma um passo mais para fora.

1. Digite `DLI` e pressione {{key:Enter}}.
2. Faça snap no canto inferior esquerdo e clique.
3. Faça snap no canto superior esquerdo e clique.
4. Mova a mira para a esquerda do cômodo e clique. Aparece uma cota vertical.
5. Digite `DBA` e pressione {{key:Enter}}.
6. Faça snap na extremidade superior da parede de 60 graus (Extremidade) e clique. Aparece uma segunda cota vertical, um passo mais para fora que a primeira.
7. Pressione {{key:Enter}} para terminar.

## Alinhada: comprimento verdadeiro de uma linha inclinada

1. Digite `DAL` e pressione {{key:Enter}}.
2. Pressione {{key:Enter}} para selecionar um objeto.
3. Clique na parede de 60 graus.
4. Mova para fora e clique para colocar.

O texto diz 1500: o comprimento verdadeiro, medido ao longo da parede.

## Raio e diâmetro

1. Digite `DRA` e pressione {{key:Enter}}.
2. Clique no círculo da coluna.
3. Mova a mira. A linha de chamada aponta do centro em direção à mira.
4. Clique para colocar o texto.

O texto diz `R600`. {{cmd:DIMDIAMETER}} (`DDI`) faz o mesmo com um sinal de ⌀ e o diâmetro.

## Angular

Aqui as paredes são uma única polilinha, então meça o canto pelo vértice. (Entre duas linhas separadas, você pode clicar nas linhas.)

1. Digite `DAN` e pressione {{key:Enter}}.
2. Em `Selecione arco, círculo ou linha, ou Enter para um vértice`, pressione {{key:Enter}}.
3. Em `Especifique o vértice do ângulo`, faça snap no canto inferior direito e clique.
4. Em `Especifique a primeira extremidade do ângulo`, faça snap no canto inferior esquerdo e clique.
5. Em `Especifique a segunda extremidade do ângulo`, faça snap na extremidade superior da parede de 60 graus e clique.
6. Mova a mira para dentro do cômodo, perto do canto, e clique.

O texto diz `120°`, o ângulo interno do canto. Colocada do outro lado do canto, a cota mede o ângulo desse lado. Clique em um arco no primeiro prompt para cotar o ângulo que ele abrange, ou clique em duas linhas para cotar o ângulo entre elas.

O ângulo fica no meio do arco, que é interrompido em volta dele; quando o arco é curto demais para isso, o texto fica do lado de fora. Para escolher, clique na cota e, em {{ui:Propriedades}} › {{ui:Texto}}, defina {{ui:Texto angular}} como {{ui:Sobre o arco}}, {{ui:Fora do arco}} ou {{ui:Dentro do arco}}. A mesma configuração está em um estilo de cota ({{cmd:DIMSTYLE}}, {{ui:Modificar…}}).

## Mover o texto com o seu grip

Toda cota tem um grip no meio do texto, além dos grips em seus pontos.

1. Clique na cota. Grips azuis aparecem em seus pontos e um no texto.
2. Clique no grip do texto.
3. Clique onde o texto deve ir. Snaps e Orto se aplicam.

O texto permanece onde você o colocou, e a cota ainda mede: suas linhas e seu arco são desenhados inteiros por baixo. Em uma cota linear ou alinhada, o grip que move a linha de cota fica na extremidade da linha; em uma angular, ele fica ao longo do arco, perto da primeira extremidade.

Para devolver o texto à posição que o estilo define, digite {{cmd:DIMTEDIT}}, selecione a cota e responda `H` (Início). Um arquivo DWG ou DXF mantém essa posição: o texto fica ali em outros programas, e o CadCraft o encontra de novo quando o arquivo é aberto.

## Alterar o texto

Para escrever seu próprio texto, digite `T` e pressione {{key:Enter}} antes de colocar a cota, depois digite o texto. No seu texto, `<>` representa o valor medido: `<> TYP.` dá `6000 TYP.`. Pressione {{key:Enter}} em uma linha vazia para manter o valor medido.

Para alterar uma cota existente:

1. Clique nela.
2. No painel da direita, digite em {{ui:Texto}}. Deixe vazio para o valor medido.
3. Pressione {{key:Enter}}.

## As cotas seguem a geometria

Uma cota lembra os seus pontos. Arraste um de seus grips, ou mova, gire ou escale-a com os objetos que ela mede, e ela mede de novo. Se você esticar a geometria sem mover a cota, a cota não acompanha: ela mantém os próprios pontos.

## Erros comuns

- **O texto e as setas estão microscópicos ou enormes.** Defina a escala geral: veja [Definir tamanhos de cota](topic:dimension-settings).
- **"Escolha um ponto dentro do ângulo que você quer medir."** O ponto que você clicou para uma cota angular está sobre uma das pernas. Mova-o para dentro do ângulo.
- **A cadeia Contínua começou a partir da cota errada.** Ela sempre continua a partir da última cota linear ou alinhada feita nesta sessão. Faça (ou refaça) primeiro a que deve servir de base.
- **A cota saiu vertical.** Você a colocou ao lado. Digite `H` antes de colocá-la.
- **Pés e polegadas.** Defina primeiro o formato de comprimento do desenho como {{ui:Arquitetônico}}, ou o {{ui:Formato}} de uma cota em {{ui:Propriedades}}: veja [Pés e polegadas em cotas](topic:dimension-settings#feet-and-inches-in-dimensions).
- **Os números não estão na unidade que você quer.** Escolha {{ui:Unidades no texto}}: veja [Cotas em mm, cm, m ou km](topic:dimension-settings#dimensions-in-mm-cm-m-or-km).
