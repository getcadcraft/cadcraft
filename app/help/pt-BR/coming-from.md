---
title: Vindo de outro software de desenho
summary: Como comandos, teclas e hábitos conhecidos se correspondem no CadCraft, e as diferenças que pegam desenhistas experientes de surpresa.
keywords: alternar, diferenças, migrar, hábitos, aliases, entrada dinâmica, pickfirst, pickadd, qsave, saveas, salvar como, mtext, ctb, rastreamento polar, xref, atalhos de teclado, familiar, copyclip, pasteclip, pasteorig, copybase, área de transferência
from: 3f3a60fc
---

Se você já usou o AutoCAD, ou um programa baseado no mesmo modelo, a maior parte do que você sabe funciona aqui: a linha de comando, aliases como `L`, `C`, `TR` e `O`, Enter ou Espaço para repetir, seleção por janela e por cruzamento, snaps de objeto em F3, Orto em F8, espaço modelo com layouts e viewports. Esta página lista o que mapeia diretamente e depois as diferenças que pegam as pessoas de surpresa. Leia a segunda metade mesmo que apenas dê uma olhada na primeira.

## O que mapeia diretamente

| Hábito | No CadCraft |
|---|---|
| `L`, `PL`, `C`, `A`, `REC`, `POL`, `EL`, `PO`, `T`, `DT` | Mesmos comandos, mesmos aliases |
| `M`, `CO`, `RO`, `SC`, `MI`, `O`, `TR`, `EX`, `F`, `X`, `E` | Igual |
| `DLI`, `DAL`, `DAN`, `DRA`, `DDI`, `DCO`, `DBA` | Mesmos comandos de cota |
| `DIMSCALE`, `DIMTXT`, `DIMASZ`, `DIMDEC`, `DIMGAP`, `DIMEXE`, `DIMEXO` digitados na linha de comando | Igual, para novas cotas |
| `B` para criar um bloco, `I` para inserir, `PU` para limpar | Igual (limpar remove apenas blocos não usados) |
| `LAYOUT`, `MV`, `PLOT`, `DI`, `ID`, `LI`, `Z` seguido de `E` ou `W` | Igual |
| Digitar `_LINE` ou `-LAYER` a partir de um script ou de um hábito | O `_`, `-`, `.` ou `'` iniciais são ignorados |
| Enter ou Espaço em um prompt vazio repete o último comando | Igual |
| Esc cancela; Esc de novo limpa a seleção | Igual |
| `@dx,dy`, `@d<a`, ângulos digitados no sentido anti-horário a partir do leste | Igual |
| Janela da esquerda para a direita, cruzamento da direita para a esquerda, clique-clique; pressionar e arrastar para um laço, Espaço alterna janela / cruzamento / cerca (LASSOMODE) | Igual |
| Selecionar primeiro, depois o comando (substantivo-verbo) | Igual; um comando concluído limpa a seleção |
| `ALL` e `L` em Selecionar objetos | Igual |
| Shift+clique remove da seleção | Igual. As configurações podem fazer um clique substituir a seleção, como faz PICKADD 0: veja [Configurações do CadCraft](topic:settings) |
| Ctrl+C, Ctrl+X, Ctrl+V, Ctrl+Shift+V (COPYCLIP, CUTCLIP, PASTECLIP, PASTEORIG), COPYBASE | Mesmos comandos e teclas; colar posiciona a cópia pelo canto inferior esquerdo, como faz o PASTECLIP |
| F3 snap de objeto, F7 grade, F8 Orto | Mesmas teclas |
| Clicar duas vezes na roda para dar zoom na extensão | Igual |
| Texto espelhado continua legível | Igual (como com MIRRTEXT 0) |
| Ctrl+Z, Ctrl+Y, Ctrl+S, Ctrl+O, Ctrl+P, Ctrl+A | Igual; em um Mac, Command também funciona |

A [Referência de comandos](topic:commands) lista cada comando e alias.

:::tip
Se você gosta da faixa de opções do AutoCAD, escolha o estilo de menu {{ui:Desenho clássico}} em {{ui:Configurações}} › {{ui:CadCraft}} › {{ui:Menus, teclas e mouse}}: as guias Início, Inserir, Anotar, Paramétrico, Vista, Gerenciar e Saída sobre a mesma linha de comando, e o botão do meio desloca a vista enquanto um clique com o botão direito é Enter. Veja [Menus, teclas e mouse](topic:menus-keys-and-mouse).
:::

O [Mapa de comandos](topic:command-map) lista cada comando que o CadCraft tem com seus nomes curtos, e a [folha de consulta](topic:cheat-sheet) os 40 que você mais usará (também como um PDF de uma página).

## Diferenças que pegam as pessoas de surpresa

### Pontos digitados são absolutos

Com a entrada dinâmica ativada, o outro programa trata um `100,0` digitado para um segundo ponto como relativo. **A linha de comando do CadCraft não faz isso:** ali, `x,y` é sempre medido a partir da origem. Com {{ui:Din}} ({{key:F12}}) ativado, use os campos dele em vez disso: distância, {{key:Tab}}, ângulo. Use `@100,0` para "100 à direita do último ponto", ou mova o cursor na direção certa e digite apenas `100`.

### Shift ignora snaps; não ativa o Orto

Manter Shift pressionado enquanto você clica ignora os snaps de objeto para aquele clique. Ele não alterna temporariamente o Orto. Use F8 ou o botão {{ui:Orto}}.

### O botão direito é sempre Enter

Não há menu de contexto. Um clique com o botão direito no desenho é Enter: encerra um comando, finaliza uma seleção ou repete o último comando. Durante um movimento de grip ou uma caixa de seleção, ele cancela. Arraste com o botão direito para deslocar a vista.

### Sem deslocamento com a barra de espaço

Espaço é Enter, então manter Espaço pressionado e arrastar não desloca a vista. Desloque com o botão do meio ou o botão direito, ou amplie e reduza em outro ponto com a roda.

### Aparar e estender

Aparar e Estender começam no modo Rápido: todo objeto visível é uma aresta de corte ou um limite, a peça sob o ponteiro mostra o que será removido, um caminho arrastado apara cada peça que cruza, e um objeto que nada cruza é apagado. {{key:Shift}} alterna entre aparar e estender. `O` alterna para o modo Padrão (escolha as arestas primeiro), `F` e `C` são cerca e cruzamento, `E` é EDGEMODE, `R` apaga. Não existe a opção `P` (Projetar): o CadCraft apara no plano do desenho.

### Concordância e chanfro

{{cmd:FILLET}} e {{cmd:CHAMFER}} aceitam as opções que você conhece: Desfazer, Polilinha, Raio (ou Distância, Ângulo e mEthod), Aparar e Múltiplo, e {{key:Shift}}+clique para um canto vivo. Uma concordância entre uma polilinha e uma linha adiciona o arco como objeto próprio, em vez de uni-los na polilinha, e os cantos de polilinha ao lado de um segmento de arco são deixados como estão.

### Texto de parágrafo e texto de linha única

`T`, `MT` e `MTEXT` são texto de parágrafo digitado no local, com largura, espaçamento de linhas e justificação; `DT` e `DTEXT` são texto de linha única, como você os conhece. Não há estilos de texto nem colunas, e você ainda não pode digitar formatação dentro do texto (negrito, frações empilhadas); a formatação que vem em um arquivo é mantida, desenhada e salva (veja [Adicionar texto e rótulos](topic:text#formatting-inside-paragraph-text-from-other-programs)). Tudo é desenhado em uma fonte no estilo Helvetica.

### Salvar significa "baixar uma cópia"

{{key:Mod+S}}, `SAVE` e `QSAVE` baixam uma cópia no formato do desenho: um DWG que você abriu é salvo como DWG, um DXF como DXF. No navegador nada é sobrescrito no lugar, e arquivos abertos nunca são alterados. No CadCraft Studio, {{key:Mod+S}} grava de volta no arquivo que você abriu.

`SAVEAS` ({{key:Mod+Shift+S}}) é uma pequena caixa de diálogo, não um navegador de arquivos: escolha {{ui:DWG}} (com sua {{ui:Versão}}, AutoCAD 2000 a 2018), {{ui:DXF R12}} ou {{ui:DXF 2000}} (versões 2000 a 2018, texto ou binário) e clique em {{ui:Salvar}}. O navegador decide para onde vai o download. `DXFOUT` sempre baixa DXF R12.

Um DWG que você abriu é salvo na versão em que veio; um desenho novo é salvo no formato AutoCAD 2000, a menos que você escolha outro. Folhas, cotas e padrões de hachura são mantidos. Veja [Arquivos: o que abre, o que salva](topic:files#saving).

### Camadas: mais simples

- Cada alteração de camada (ligar, congelar, bloquear, cor, plotagem, tipo de linha, espessura de linha, camada atual) é um passo de desfazer.
- Desligar e congelar têm o mesmo efeito no CadCraft.
- Camadas que um desenho congela em uma viewport permanecem congeladas ali: na tela, nas plotagens e ao salvar como DWG ou DXF.
- Uma viewport que mostra uma camada com a própria cor, tipo de linha, espessura de linha ou transparência continua fazendo isso na tela, nas plotagens e em um DWG salvo (o DXF mantém as configurações próprias da camada, e o salvamento informa isso). Alterar isso por viewport ainda não foi construído.
- O gerenciador de {{cmd:LAYER}} lista cada camada com suas chaves, e {{cmd:LAYERSTATE}} salva e restaura estados de camada; {{cmd:RENAME}}, {{cmd:LAYMRG}} e {{cmd:LAYDEL}} renomeiam, mesclam e apagam camadas. Tipos e espessuras de linha são definidos no painel direito (veja [Espessuras e tipos de linha](topic:units-papers-scales#line-weights-and-linetypes)); {{cmd:LAYISO}}, {{cmd:LAYOFF}}, {{cmd:LAYFRZ}} e {{cmd:LAYMCUR}} funcionam por escolha; {{cmd:LAYWALK}} percorre as camadas uma de cada vez.
- Salvar em DXF R12 grava os nomes das camadas em maiúsculas. Um DWG mantém-nos como você os digitou.

### Estilos de cota

`DIMSTYLE` abre um gerenciador de estilos nomeados (novo, modificar, definir atual, comparar, aplicar). `DIMSCALE` e as demais configurações ainda alteram o que as novas cotas usam, e cada cota mantém seus próprios tamanhos, que você também pode alterar no painel Propriedades. O estilo atual não é salvo no arquivo. As cotas seguem o formato de comprimento do desenho (decimal, ou pés e polegadas com {{cmd:UNITS}}), ou o próprio {{ui:Formato}}. Veja [Definir tamanhos de cota](topic:dimension-settings).

### Plotagem mais simples

Tabelas de estilos de plotagem funcionam por cor, como os arquivos CTB: Monocromático, Colorido e Escala de cinza são internos, você pode criar os seus, e cada folha mantém a sua tabela. A leitura de arquivos CTB é construída a partir da descrição publicada e só foi testada em arquivos que nós mesmos criamos; tabelas de estilos de plotagem nomeadas (STB) e configurações de página ainda não foram construídas. Linhas são plotadas na espessura de linha delas, as demais com uma largura de caneta. Folhas são plotadas em 1:1 no próprio papel; o modelo é plotado em uma escala escolhida ou ajustada. Veja [Plotar em PDF](topic:plot-pdf).

### Trabalhar dentro de uma viewport

Como você já conhece: clique duas vezes dentro de uma viewport (ou digite {{cmd:MSPACE}}) para trabalhar no modelo por meio dela, e clique duas vezes fora dela (ou {{cmd:PSPACE}}) para voltar à folha. Lá dentro, deslocar e dar zoom mudam o que a viewport mostra, a menos que a exibição esteja bloqueada; então movem a folha. Clicar em uma guia sob o desenho também sai da viewport. Veja [Trabalhar no modelo por meio de uma viewport](topic:sheets-and-viewports#work-on-the-model-through-a-viewport).

### Rastreamento e entrada dinâmica sim, snap de grade ainda não

A grade serve apenas para visualização; os pontos não se encaixam nela (não há um modo de snap F9). O rastreamento polar ({{key:F10}}, passo definido com {{cmd:POLARANG}}) e o rastreamento de snap de objeto ({{key:F11}}: pare sobre um ponto de snap para adquiri-lo) funcionam como você conhece; veja [Snap em pontos de objetos](topic:object-snaps#polar-tracking). A entrada dinâmica ({{key:F12}}) mostra distância e ângulo (ou X e Y) junto à mira; veja [Entrada de coordenadas e distâncias](topic:coordinate-entry#dynamic-input).

### Pés e polegadas

Escolha {{ui:Formato de comprimento}} {{ui:Arquitetônico}} ou {{ui:Engenharia}} (ou digite {{cmd:UNITS}}), e digite comprimentos como você já faz: `12'6"`, `12'6-1/2"`. Use um hífen, não um espaço, antes de uma fração: {{key:Space}} é {{key:Enter}}. Defina também {{ui:Unidades}} como {{ui:Polegadas}}, para que folhas e plotagens ofereçam escalas arquitetônicas. O formato é mantido em arquivos DWG e DXF salvos. Veja [Pés e polegadas](topic:units-papers-scales#feet-and-inches-and-fractions).

### Copiar e colar permanece dentro do CadCraft

{{key:Mod+C}}, {{key:Mod+X}} e {{key:Mod+V}} copiam, recortam e colam objetos dentro de um desenho, entre desenhos e entre guias do CadCraft no mesmo navegador. A área de transferência é própria do CadCraft: você não pode colar objetos do CadCraft em outro programa, nem objetos de outro programa no CadCraft. Colar a partir de um desenho em outras unidades não reescala: use {{cmd:SCALE}} depois. {{key:Mod+D}} é um duplicar que se move com o ponteiro, uma adição do CadCraft. Veja [Copiar, colar e duplicar](topic:copy-paste).

### Teclas do navegador que você não pode usar

Uma página da web não pode usar {{key:Mod+N}}, {{key:Mod+W}} ou {{key:Mod+T}} do navegador: elas abrem e fecham janelas e guias. Use o botão {{ui:Novo}} ou digite `NEW`. Veja [Teclas, mouses e trackpads](common:keys).

## Comandos que você pode procurar e que ainda não existem aqui

{{cmd:TABLE}} não foi construído. Digitá-lo mostra "Unknown command". ({{cmd:PEDIT}}, {{cmd:SPLINE}}, {{cmd:SPLINEDIT}} e {{cmd:XREF}} estão construídos.) [Ainda não implementado](topic:not-built-yet) lista o que fazer em vez disso hoje.
