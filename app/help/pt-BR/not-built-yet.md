---
title: Ainda não construído
summary: O que esta versão do aplicativo de desenho CadCraft ainda não faz, e o que fazer no lugar hoje.
keywords: faltando, limitações, ctb, stb, estilo de plotagem, propriedades, ucs, anotativo, bloco dinâmico, spline, roteiro, não suportado, salvamento dwg, hachura, esticar, matriz, juntar, matchprop, quebrar, alongar, tipo de linha, espessura de linha, xref, nuvem, 3d, sólidos, booleanas, multichamada, máscara de apagamento
from: 1b283c57
---

O CadCraft está em desenvolvimento. Esta página lista o que a versão atual não faz, para que você não precise procurar. Cada item diz o que fazer no lugar hoje.

## Arquivos e salvamento

| Ainda não construído | No lugar, hoje |
|---|---|
| Um DWG do CadCraft verificado no próprio AutoCAD | Cada versão salva é relida pelos leitores de DWG de três outros programas e pelo CadCraft. Veja [O que um DWG mantém e altera](topic:files#what-a-dwg-keeps-and-changes). |
| Multichamadas em um DXF salvo | Um DXF não tem multichamada aqui: ele é salvo como as linhas, a seta e o texto que desenha, em todas as versões. Salve como DWG para mantê-la como multichamada. |
| Salvar sobre o arquivo aberto no navegador | Cada salvamento baixa uma nova cópia; substitua o arquivo antigo por conta própria, se quiser. No CadCraft Studio, {{key:Mod+S}} grava de volta no arquivo que você abriu. |
| Salvamento na nuvem e sincronização entre computadores | O CadCraft ainda não envia seus salvamentos para a nuvem: mantenha seus arquivos DWG e DXF em suas próprias pastas. No CadCraft Studio, o [Histórico](topic:history) lista as versões da nuvem de um desenho salvo em outro lugar e as cópias dos seus próprios salvamentos neste computador. |
| Sobreposições, e editar um desenho vinculado no lugar | Anexe o desenho como um vínculo e recarregue-o depois de alterar o outro desenho. Um vínculo continua sendo vínculo quando você salva como DWG, e {{cmd:XCLIP}} o recorta. |
| Imagens em DXF; máscaras de apagamento que escondem o que está sob elas | O DXF mantém uma imagem como o seu quadro com o nome do arquivo; o DWG a mantém como imagem — veja [Imagens em um desenho](topic:pictures). Uma máscara de apagamento aparece como o seu quadro. |
| Editar multichamadas com linhas de chamada curvas, com linhas de chamada dos dois lados do conteúdo, ou com um bloco girado ou escalado de forma desigual | São desenhadas como o outro programa as desenhou e se movem como um só. Multichamadas com linhas de chamada retas para um só ponto de pouso, e com texto ou bloco como conteúdo, entram editáveis ({{cmd:MLEADEREDIT}}). |
| Em tabelas de outros programas: uma célula que contém um bloco, formatação de texto dentro de uma célula, bordas e cores por célula da tabela de um DXF, uma tabela dividida em colunas | A tabela abre como uma tabela editável ({{cmd:TABLEDIT}}) e é mostrada como o outro programa a desenhou até você editá-la; depois o CadCraft a redesenha a partir das suas células: texto simples, fórmulas como `=G3*H3` e `=Sum(I3:I9)`, alinhamento e alturas de texto. Uma célula de bloco fica então vazia. Uma tabela de DWG que você não tocou é salva de volta com os dados de célula com que chegou. |
| Um objeto de tabela real em um DXF salvo | Um DWG mantém uma tabela como uma tabela que outros programas podem editar. Um DXF a mantém como o bloco que a desenha, com o registro próprio do CadCraft: o CadCraft a abre de novo como tabela; outros programas veem um bloco. Uma tabela espelhada ou escalada de forma desigual também é salva assim em um DWG. |
| Colar objetos do CadCraft em outro programa como objetos, e colar objetos de desenho de outro programa no CadCraft | Objetos do CadCraft são copiados entre desenhos e guias do CadCraft. Uma cópia também coloca uma imagem (SVG e PNG) na área de transferência do sistema, então outros programas colam o desenho como imagem. Para mover os próprios objetos, salve como DWG ou DXF e abra lá. Veja [Copiar, colar e duplicar](topic:copy-paste#into-other-programs). |

## Desenho e edição

| Ainda não construído | No lugar, hoje |
|---|---|
| Padrões de hachura que o CadCraft não tem, e preenchimentos de gradiente exatamente como outros programas os pintam | Hachuras abertas com padrões que o CadCraft não tem aparecem como um tom. Um preenchimento de gradiente ({{cmd:GRADIENT}}) é pintado do jeito próprio do CadCraft para cada tipo: parecido com o dos outros programas no tipo, não ponto a ponto. DWG e DXF 2004 em diante o mantêm como uma hachura de gradiente real; em um arquivo DXF 2000 ou DWG 2000 só o CadCraft o lê de volta, e outros programas veem um preenchimento sólido. Padrões são carregados de um arquivo `.pat`, e uma hachura pode ser vinculada ao seu limite e então o segue: veja [Hachura e áreas de preenchimento](topic:hatch). |
| Tipos de linha com formas ou textos nelas, e espessuras de linha em um DXF R12 salvo | Formas e textos no tipo de linha de um arquivo ficam de fora dos seus traços na tela e nas plotagens; um DXF 2000 a 2018 salvo a partir de um DXF mantém o registro próprio de tipo de linha do arquivo. Salve como DWG para manter as espessuras de linha. |
| Editar o que um DXF guarda e que o CadCraft não desenha | Esses objetos (superfícies, tolerâncias, hélices, dicionários, registros) são mantidos e gravados de volta pelo Salvar como DXF, mas não podem ser selecionados nem editados. |
| A página de código coreana Johab | Um DXF na página de código Johab abre com seu texto dessa página mostrado como caracteres ocidentais. |
| Hachuras com padrão em um DXF salvo | O R12 não tem hachura: elas são salvas como seus contornos. Salve como DWG para manter o padrão. |
| Uma biblioteca de padrões de hachura guardada dentro do arquivo do desenho | A biblioteca de hachuras ({{cmd:HATCHLIB}}) guarda os seus próprios padrões neste navegador. Um arquivo de desenho guarda um padrão apenas por meio das hachuras que o usam, então um padrão que nenhuma hachura usa não está no arquivo. Madeira em tamanho real tem folgas e tábuas, mas não comprimentos de tábua nem juntas de extremidade. |
| Matrizes feitas por outro programa ou que ele pode editar; linhas e níveis em matrizes de caminho e polares; uma matriz que segue sua curva de caminho | Uma matriz feita com Associativo ({{cmd:ARRAY}}, {{cmd:ARRAYPATH}}; alterada com {{cmd:ARRAYEDIT}}) é salva como uma referência de bloco com os números próprios do CadCraft: outros programas a mostram, movem, plotam e explodem, mas não conseguem alterar suas contagens, e uma matriz feita em outro programa abre aqui como uma referência de bloco comum. Uma matriz de caminho mantém uma cópia do seu caminho: editar a curva depois não move os itens. |
| Viewports de folha recortadas de e para outros programas | Uma viewport recortada com {{cmd:VPCLIP}} ou feita com {{cmd:MVIEW}} Poligonal ou Objeto é salva com o contorno próprio do CadCraft: outros programas a abrem como o retângulo em volta dela, e uma viewport recortada em outro programa abre aqui como o seu retângulo. O DXF R12 mantém apenas o retângulo. |
| {{cmd:PEDIT}} Editar vértice (um vértice de cada vez na linha de comando) | Grips, e o navegador de vértices em Propriedades (cada vértice, suas larguras e curvatura). O resto do PEDIT está construído: veja [Splines e polilinhas](topic:splines). |
| {{cmd:BREAK}}, {{cmd:LENGTHEN}}, {{cmd:OFFSET}}, {{cmd:TRIM}}, {{cmd:EXTEND}}, {{cmd:FILLET}} e {{cmd:JOIN}} em elipses e splines | {{cmd:EXPLODE}} uma spline (ou {{cmd:PEDIT}} nela) para obter uma polilinha que esses comandos aceitam. |
| Concordância e chanfro entre um segmento de arco de uma polilinha e o segmento vizinho; concordância que une uma linha a uma polilinha | {{cmd:EXPLODE}} a polilinha, depois faça a concordância nas peças. O arco de concordância é acrescentado como objeto próprio. |
| Aparar e estender: a opção Projetar (3D) e estender a ponta em arco de uma polilinha | Apare no plano do desenho; para uma ponta em arco, explode a polilinha ou desenhe o arco de novo. |
| Objetos OLE: inseri-los, executá-los ou editá-los; mostrar os que um DWG tem onde o arquivo os coloca; imagens metarquivo | Veja [Imagens](topic:pictures#objects-from-other-programs-ole). Os objetos de um DXF aparecem como seu mapa de bits ou um quadro rotulado; os de um DWG são mantidos, não desenhados no lugar (OLELIST os lista e coloca uma cópia de uma imagem onde você indicar). |
| Digitar códigos de formatação (negrito, frações empilhadas, cores por palavra) em texto de parágrafo; fontes além da fonte no estilo Helvetica; colunas | Formatação que veio em um arquivo é mantida, desenhada e salva (veja Texto); um novo texto de parágrafo tem uma altura e uma cor. |
| Texto de parágrafo editado na sua rotação | O editor abre nivelado; o texto mantém a sua rotação. |
| Multichamadas salvas como objetos de multichamada em um DXF | Um DWG as mantém como multichamadas, com cada linha de chamada e um bloco como conteúdo; um DXF mantém o que elas desenham (linhas, setas e o texto ou o bloco). |
| Em tabelas ({{cmd:TABLE}}): texto que quebra dentro de uma célula, tabelas que se dividem em partes, o próprio estilo de texto de um estilo de tabela e cores por tipo de linha em uma caixa de diálogo, um vínculo de dados com um arquivo de planilha (`.xlsx`) ou um que lê o arquivo sozinho | O texto de uma célula só quebra onde você o quebra ({{key:Alt+Enter}}); alargue a coluna. {{cmd:DATALINK}} lê um arquivo `.csv`, e {{cmd:DATALINKUPDATE}} pede que você escolha o arquivo de novo. {{cmd:DATAEXTRACTION}} e {{cmd:COUNTTABLE}} criam uma tabela que não segue o desenho sozinha: execute-os de novo (uma contagem ao vivo: {{cmd:BOMTABLE}}). |
| Definições de atributo mantidas sozinhas em um arquivo salvo (fora de um bloco), atributos de várias linhas | Coloque as definições de atributo em um bloco antes de salvar: sozinhas, são salvas como texto que mostra a etiqueta. |
| Estados de camada no formato que outros programas leem (um arquivo de estados, e os registros de estado de camada de um DWG ou DXF): os estados de outro programa não são listados aqui, e um DWG os descarta ao salvar | {{cmd:LAYERSTATE}} mantém seus estados no registro próprio do CadCraft, em DXF e DWG; os estados de outro programa em um DXF são transportados sem alteração. |
| Filtros de seleção salvos | Cerca (`F`), Janela, Cruzamento, polígonos de janela e cruzamento (`WP`, `CP`), Remover (`R`), {{cmd:QSELECT}} para uma regra, {{cmd:SELECTSIMILAR}}. |

## O painel Propriedades

| Ainda não construído | No lugar, hoje |
|---|---|
| Desenhar as escolhas de Ajuste, e a posição horizontal do texto e o texto abaixo da linha em cotas que não são lineares nem alinhadas | Ficam guardadas no objeto, são mostradas em Propriedades e salvas; o CadCraft posiciona o texto pela sua própria regra. |
| Materiais que outros programas veem | Um arquivo salvo mantém o nome do material para o CadCraft; outros programas mostram o material da camada. |
| Transparência em arquivos DWG 2000 e DXF | Outros programas mostram esses objetos sólidos; o CadCraft mantém a transparência. Salve como DWG 2004 ou posterior para todos. |
| Um vínculo de hachura feito em outro programa | O CadCraft salva o seu próprio vínculo em arquivos DWG e DXF 2000; vínculos feitos em outros programas não são lidos. Use `HATCHEDIT` e Vincular: veja [Hachura e áreas de preenchimento](topic:hatch). |
| Coordenadas em Propriedades no UCS | Propriedades mostra coordenadas do mundo; a barra de status e {{cmd:ID}} mostram as do UCS. Veja [Girar a vista e usar suas próprias coordenadas](topic:ucs-and-turned-view). |
| Uma posição separada para um objeto anotativo em cada uma das suas escalas; ler os registros por escala que outros programas guardam | Um texto ou cota anotativo mantém uma lista de escalas ({{cmd:OBJECTSCALE}}) e cada viewport o mostra no tamanho da sua escala, no mesmo lugar. A lista é salva como dados próprios do CadCraft: outro programa vê o objeto na única escala para a qual ele está dimensionado, e uma lista feita em outro programa não é lida. Veja [Unidades, papéis e escalas](topic:units-papers-scales#annotate-by-scale). |
| Escolher uma linha de consulta em uma lista para o parâmetro de consulta de um bloco dinâmico (distâncias, ângulos, pontos, espelhamentos, matrizes e esticamentos polares estão construídos: Propriedades › Personalizado e os grips os alteram); blocos dinâmicos mantidos dinâmicos ao salvar em outra versão de DWG ou como DXF | O texto da consulta aparece em Propriedades › {{ui:Personalizado}} apenas para leitura. Um bloco dinâmico continua dinâmico quando você o salva como DWG na versão em que o desenho entrou. Veja [Blocos dinâmicos](topic:dynamic-blocks). |
| Tolerância de ajuste de spline, splines de grau 6 em diante, splines 3D | Pontos de ajuste e de controle, graus 1 a 5 e pesos estão construídos: veja [Splines e polilinhas](topic:splines). A altura (Z) de uma spline não é mantida. |

## Auxílios de precisão

| Ainda não construído | No lugar, hoje |
|---|---|
| Rastreamento a partir de pontos entre comandos, e a caixa de configurações de rastreamento (ângulos polares relativos, ângulos extras) | {{cmd:POLARANG}} define o passo; adquira os pontos de novo no comando seguinte. |
| Encaixe na grade | Digite as coordenadas; a grade é apenas um guia visual. |
| Opções de Arco e Comprimento ao escolher os cantos de uma área, e MEASUREGEOM Volume | Desenhe o contorno com {{cmd:PLINE}} (com arcos), depois {{cmd:AREA}} `O`. |
| Entrada dinâmica para grips, e sua lista de opções (a seta para baixo) | A linha de comando mostra as opções. |
| Ângulos em graus-minutos-segundos, grados ou rumos topográficos | Digite graus decimais: `30.5` para 30°30'. |
| Uma caixa de diálogo de gerenciador de vistas; vistas nomeadas de uma folha que voltam nessa folha | {{cmd:NAMEDVIEW}} lista e restaura vistas. Um arquivo salvo as mantém, mas as vistas de uma folha voltam na primeira folha. |

## Folhas, cotas e plotagem

| Ainda não construído | No lugar, hoje |
|---|---|
| Campos para a escala de uma viewport, um objeto nomeado como uma camada ou um bloco, um hiperlink, e campos de conjunto de folhas além do número e nome da folha; campos gravados como objetos de campo que outros programas atualizam | {{cmd:FIELD}} tem a data, o nome do arquivo, o número da folha, o nome e a contagem, as propriedades do desenho ({{cmd:DWGPROPS}}), a área, o comprimento e outras propriedades de um objeto, e fórmulas, em textos, atributos e células de tabela. Outro programa mostra um campo do CadCraft como o texto que leu por último; o CadCraft lê campos de data, nome de arquivo, propriedade, folha e expressão de outro programa e deixa os outros tipos como texto. A escala de uma viewport é digitada à mão. |
| Salvar qual estilo de cota está atual; texto de cota arrastado para um lugar livre | Um desenho abre com Padrão atual. O texto fica sobre a linha de cota (DIMTEDIT Esquerda / Direita / Centro). Veja [Definir tamanhos de cota](topic:dimension-settings). |
| Cotas angulares editáveis de duas linhas de arquivos abertos que o CadCraft não consegue calcular | São mostradas como desenhadas no arquivo. Cotas de ordenada, de comprimento de arco e de raio com quebra abrem como cotas que você pode editar. |
| Verificar os leitores e gravadores de CTB e STB contra um arquivo de outro programa (estão construídos, a partir da descrição publicada), tramas, números de caneta, tons de cinza a partir de um CTB, ajuste adaptativo de tipo de linha, e estilos de fim, junção e preenchimento em uma tabela nomeada | Crie a tabela em {{ui:Tabelas de estilos de plotagem}} (cor, cinza, tinta, espessura de linha, tipo de linha, fim e junção de linha, e estilo de preenchimento por cor): veja [Tabelas de estilos de plotagem](topic:plot-pdf#plot-style-tables). |
| Ler uma definição de plotter (PC3) e escolher a lista de papéis de uma impressora real a partir de uma configuração de página | Nomeie o papel em {{ui:PAGESETUP}} (adicione seus próprios tamanhos com margens); a impressora é escolhida na hora de imprimir. |
| Hindi e outras escritas que exigem formatação complexa em PDFs, e ideogramas raros (impressão em escritas europeias, cirílico, grego, hebraico, árabe, persa, urdu, tailandês, chinês, japonês e coreano) | Elas são impressas como "?". |
| Incorporar uma fonte OpenType com contornos PostScript (.otf), uma coleção de fontes (.ttc) ou uma fonte que proíbe incorporação, em um PDF plotado | O texto é impresso na fonte padrão; o histórico nomeia a fonte e o seu estilo de texto. Fontes TrueType são incorporadas como subconjunto: veja [O que o PDF carrega](topic:plot-pdf#what-the-pdf-carries). |
| Texto em escrita árabe e em chinês, japonês ou coreano no mesmo PDF plotado | Uma plotagem carrega uma fonte: uma das duas escritas é impressa como "?". |
| Marcas explícitas de direção no texto (incorporações, substituições, isolamentos) | São ignoradas: cada linha é ordenada apenas pelas suas letras. |
| Imagens dentro de uma página PDF anexada, em uma plotagem | Os traços, preenchimentos e textos da página são impressos. Uma página que é apenas uma imagem entra com {{cmd:SCANATTACH}}, e as imagens são impressas. Veja [Bases PDF](topic:pdf-underlay#plot-and-save). |
| Enviar um trabalho a um laser a partir do CadCraft Studio (o Studio não tem Web Serial) | Salve o G-code e envie-o com o programa do próprio laser, ou envie-o pelo Chrome ou Edge. Veja [Enviar um desenho para um laser](topic:laser-cutting#send-from-the-browser). |

## Restrições e parâmetros

| Ainda não construído | No lugar, hoje |
|---|---|
| Restrições em folhas, em blocos, em elipses, splines ou textos | Restrinja na guia {{ui:Modelo}}, em linhas, polilinhas, círculos, arcos e pontos. |
| Suave (G2), e restringir diretamente a curvatura de um arco de polilinha | Tangente e igual; um segmento de arco segue as suas duas extremidades. |
| Restrições dimensionais de referência (dirigidas), e `3Point` em {{cmd:DCANGULAR}} | Uma cota comum (DIMLINEAR …) mostra um valor sem dirigi-lo. |
| Restrições dimensionais de tamanho fixo no papel, e plotá-las | Aparecem apenas na tela; adicione cotas comuns para a plotagem. |
| Restrições mantidas através de EXPLODE, BREAK, JOIN e outros comandos que criam novos objetos, e em polilinhas aparadas | Restrinja-as de novo (AUTOCONSTRAIN ajuda). {{cmd:MIRROR}} e {{cmd:TRIM}} de linhas, arcos e círculos as mantêm. |
| Tabelas de projeto (configurações) no CadCraft | Altere os parâmetros no painel. |
| Um ciclo de ida e volta testado com o SolidWorks | Verifique o esboço que a macro cria antes de confiar nele. |

## 3D

| Ainda não construído | No lugar, hoje |
|---|---|
| Arredondamentos, chanfros, cascas e lofts; varreduras ao longo de um caminho que sobe (caminhos 3D) | Extrude contornos com arcos, empurre e puxe faces, revolucione e varra ao longo de caminhos planos. |
| Extrudar em outra direção que não para cima | Desenhe a forma no chão e extrude-a para cima ou para baixo (com uma conicidade ou ao longo de um caminho, se quiser); gire o sólido depois. |
| Elevação e espessura de objetos 2D | O desenho fica no chão (altura 0) na guia 3D. |
| Editar sólidos, regiões e corpos de outros programas; mostrar os que estão dentro de blocos; suas faces em superfícies varridas, lofts ou outras superfícies livres; malhas poliface e de polígonos | Sólidos do espaço do modelo aparecem na guia 3D como estão e são salvos de volta sem alteração em DWG; o que não é desenhado é listado quando a guia 3D abre. Peça malhas como faces 3D no espaço do modelo. Veja [Sólidos de outros programas](topic:3d-solids#solids-from-other-programs). |
| Copiar e colar sólidos | Na guia 3D, use {{cmd:COPY}}. A área de transferência guarda apenas objetos 2D. |
| Seções, vistas que seguem alterações posteriores nos sólidos, e sólidos sombreados em folhas plotadas | {{cmd:VIEWBASE}} coloca vistas planas (um instantâneo); execute-o de novo depois de alterar os sólidos. |
| Configurações de materiais, texturas e iluminação | Os estilos visuais: sombreado, arestas, linha oculta, arame, raio-X. |
| Camadas de mapa plotadas, nas viewports das folhas e na guia 3D; imagens de arquivos salvos com o desenho; a localização de um desenho gravada para outros programas em DWG 2000–2007 e DXF R12 | Camadas de mapa aparecem sob o espaço do modelo na tela; o sistema e a lista de camadas são salvos com o desenho: veja [Camadas de mapa sob o desenho](topic:map-layers) |
| Varreduras E57 com mais de 6 milhões de pontos ou 512 MB, arquivos próprios dos fabricantes de scanners (RCP, RCS, FLS, LGS, TZF, ZFS), uma nuvem de pontos salva com o desenho ou plotada, encaixe em uma nuvem na guia 3D, cortes verticais (seções) na guia Modelo | Exporte varreduras grandes ou dos fabricantes como LAS ou LAZ ([Formatos de nuvem de pontos](topic:point-cloud-formats)); anexe a nuvem toda vez que abrir o desenho; trace a partir de um corte em planta na guia Modelo: veja [Traçar linhas como construídas sobre uma nuvem de pontos](topic:point-clouds) |
| Registrar varreduras: encontrar alvos (esferas, tabuleiros de xadrez) numa varredura sozinho, resolver todas as varreduras juntas (ajuste de feixe), escala, registrar contra um modelo | Escolha pontos correspondentes ou digite as coordenadas dos alvos, depois refine uma varredura por vez com ICP: veja [Registrar várias varreduras em uma](topic:register-scans) |

## Rotinas e personalização

| Ainda não construído | No lugar, hoje |
|---|---|
| LISP compilado ou protegido (.fas, .vlx), programas nativos (.arx, .crx, .dbx) e VBA (.dvb) | Carregue o código-fonte .lsp de uma rotina com {{cmd:APPLOAD}}. |
| `grread` do LISP, reatores (`vlr-…`), funções de curva (`vlax-curve-…`), dicionários, `acet-…` das Express Tools | O resto da linguagem funciona: veja [Executar rotinas LISP](topic:run-lisp). A linha de comando nomeia uma função ausente quando uma rotina a alcança. |
| Imagens e slides na caixa de diálogo de uma rotina | Aparecem como quadros em branco; o resto da caixa de diálogo funciona. |
| CraftScript (.craft), Lua e Python no CadCraft | Execute-os no espaço Script do PartCraft. |
| Listas de camadas, cores e tipos de linha dentro dos estilos de menu da faixa | Use o painel {{ui:Camadas}} e {{ui:Propriedades}}. |
| A Suíte de Inicialização e os aliases guardados no seu computador ou sincronizados | Ficam guardados neste navegador; o aplicativo para desktop e o serviço na nuvem os guardarão para você. No Studio, `acad.lsp` e `acaddoc.lsp` são lidos de uma pasta de suporte que você escolhe (Carregar aplicativos). |

## Ajuda

A ajuda descreve esta versão. Quando algo é adicionado, sai desta página e passa para os tutoriais.
