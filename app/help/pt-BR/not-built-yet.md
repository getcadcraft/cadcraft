---
title: Ainda não implementado
summary: O que esta versão do aplicativo de desenho CadCraft ainda não faz, e o que fazer no lugar hoje.
keywords: faltando, limitações, ctb, stb, estilo de plotagem, propriedades, ucs, anotativo, bloco dinâmico, spline, roteiro, não suportado, salvar dwg, hachura, esticar, matriz, unir, matchprop, quebrar, alongar, tipo de linha, espessura de linha, xref, nuvem, 3d, sólidos, booleanas, multichamada, máscara de apagamento
from: c18dd0b4
---

O CadCraft está em desenvolvimento. Esta página lista o que a versão atual não faz, para que você não precise procurar. Cada item diz o que fazer no lugar hoje.

## Arquivos e salvamento

| Ainda não implementado | No lugar, hoje |
|---|---|
| Um DWG do CadCraft verificado no próprio AutoCAD | Cada versão salva é relida pelos leitores de DWG de outros três programas e pelo CadCraft. Veja [O que um DWG mantém e altera](topic:files#what-a-dwg-keeps-and-changes). |
| Multichamadas em um DXF salvo | Um DXF não tem multichamada aqui: ele é salvo como as linhas, a seta e o texto que desenha, em todas as versões. Salve como DWG para mantê-la como multichamada. |
| Salvar sobre o arquivo aberto no navegador | Cada salvamento baixa uma nova cópia; substitua o arquivo antigo você mesmo, se quiser. No CadCraft Studio, {{key:Mod+S}} grava de volta no arquivo aberto. |
| Salvamento na nuvem e sincronização entre computadores | O CadCraft ainda não envia seus salvamentos para a nuvem: mantenha seus arquivos DWG e DXF em suas próprias pastas. No CadCraft Studio, o [Histórico](topic:history) lista as versões na nuvem de um desenho salvo em outro lugar e cópias dos seus próprios salvamentos neste computador. |
| Sobreposições, e edição de um desenho vinculado no lugar | Anexe o desenho como um vínculo e recarregue-o depois de alterar o outro desenho. Um vínculo continua sendo um vínculo ao salvar como DWG, e {{cmd:XCLIP}} o recorta. |
| Imagens em DXF; máscaras de apagamento que ocultam o que está sob elas | DXF mantém uma imagem como seu quadro com o nome do arquivo; DWG a mantém como imagem — veja [Imagens em um desenho](topic:pictures). Uma máscara de apagamento aparece como o seu quadro. |
| Editar multichamadas com linhas de chamada curvas, com linhas de chamada dos dois lados do conteúdo, ou com um bloco girado ou escalado de forma desigual | Elas são desenhadas como o outro programa as desenhou e se movem como um conjunto. Multichamadas com linhas de chamada retas para um único ponto de pouso, e com texto ou bloco como conteúdo, chegam editáveis ({{cmd:MLEADEREDIT}}). |
| Em tabelas de outros programas: uma célula que contém um bloco, formatação de texto dentro de uma célula, bordas e cores por célula de uma tabela de DXF, uma tabela dividida em colunas | A tabela abre como uma tabela editável ({{cmd:TABLEDIT}}) e é mostrada como o outro programa a desenhou até você editá-la; depois o CadCraft a redesenha a partir das suas células: texto simples, fórmulas como `=G3*H3` e `=Sum(I3:I9)`, alinhamento e alturas de texto. Uma célula de bloco fica vazia então. Uma tabela de DWG que você não alterou é salva de volta com os dados de célula com que chegou. |
| Um objeto de tabela real em um DXF salvo | Um DWG mantém uma tabela como um objeto de tabela que outros programas podem editar. Um DXF a mantém como o bloco que a desenha, com o registro próprio do CadCraft: o CadCraft a abre como tabela de novo; outros programas veem um bloco. Uma tabela espelhada ou escalada de forma desigual é salva assim também em um DWG. |
| Colar objetos do CadCraft em outro programa como objetos, e colar objetos de desenho de outro programa no CadCraft | Objetos do CadCraft são copiados entre desenhos e abas do CadCraft. Uma cópia também coloca uma imagem (SVG e PNG) na área de transferência do sistema, para que outros programas colem o desenho como imagem. Para mover os próprios objetos, salve como DWG ou DXF e abra ali. Veja [Copiar, colar e duplicar](topic:copy-paste#into-other-programs). |

## Desenho e edição

| Ainda não implementado | No lugar, hoje |
|---|---|
| Padrões de hachura que o CadCraft não tem, e preenchimentos de gradiente exatamente como outros programas os pintam | Hachuras abertas com padrões que o CadCraft não tem aparecem como um tom. Um preenchimento de gradiente ({{cmd:GRADIENT}}) é pintado do jeito próprio do CadCraft para cada tipo: parecido com o de outros programas em tipo, não ponto a ponto. DWG e DXF 2004 e posteriores o mantêm como uma hachura de gradiente real; em um arquivo DXF 2000 ou DWG 2000 só o CadCraft o lê de volta, e outros programas veem um preenchimento sólido. Padrões são carregados de um arquivo `.pat`, e uma hachura pode ser vinculada ao seu contorno e então o acompanha: veja [Hachura e preenchimento de áreas](topic:hatch). |
| Tipos de linha com formas ou textos, e espessuras de linha em um DXF R12 salvo | Formas e textos de um tipo de linha de arquivo ficam de fora dos seus traços na tela e nas plotagens; um DXF 2000 a 2018 salvo a partir de um DXF mantém o registro de tipo de linha próprio do arquivo. Salve como DWG para manter as espessuras de linha. |
| Editar o que um DXF guarda e que o CadCraft não desenha | Esses objetos (superfícies, tolerâncias, hélices, dicionários, registros) são mantidos e gravados de volta pelo Salvar como DXF, mas não podem ser selecionados nem editados. |
| A página de código coreana Johab | Um DXF nessa página de código abre com seu texto dessa página mostrado como caracteres ocidentais. |
| Hachuras com padrão em um DXF salvo | R12 não tem hachura: elas são salvas como seus contornos. Salve como DWG para manter o padrão. |
| Uma biblioteca de padrões de hachura guardada dentro do arquivo do desenho | A biblioteca de hachuras ({{cmd:HATCHLIB}}) guarda seus próprios padrões neste navegador. Um arquivo de desenho guarda um padrão apenas por meio das hachuras que o usam, então um padrão que nenhuma hachura usa não está no arquivo. Madeira em tamanho real tem vãos e tábuas, mas não tem comprimentos de tábua nem emendas. |
| Matrizes feitas por outro programa, ou que ele pode editar; linhas e níveis em matrizes de caminho e polares; uma matriz que acompanha sua curva de caminho | Uma matriz feita com ASsociative ({{cmd:ARRAY}}, {{cmd:ARRAYPATH}}; alterada com {{cmd:ARRAYEDIT}}) é salva como uma referência de bloco com os números próprios do CadCraft: outros programas a mostram, movem, plotam e explodem, mas não conseguem alterar suas contagens, e uma matriz feita em outro programa abre aqui como uma referência de bloco simples. Uma matriz de caminho mantém uma cópia do seu caminho: editar a curva depois não move os itens. |
| Viewports de folha recortadas, para e de outros programas | Uma viewport recortada com {{cmd:VPCLIP}} ou criada com {{cmd:MVIEW}} Polígono ou Objeto é salva com o contorno próprio do CadCraft: outros programas a abrem como o retângulo em volta dela, e uma viewport recortada em outro programa abre aqui como o seu retângulo. DXF R12 mantém apenas o retângulo. |
| {{cmd:PEDIT}} Editar vértice (um vértice por vez na linha de comando) | Os grips, e o navegador de vértices em Propriedades (cada vértice, suas larguras e seu bulge). O restante do PEDIT está implementado: veja [Splines e polilinhas](topic:splines). |
| {{cmd:BREAK}}, {{cmd:LENGTHEN}}, {{cmd:OFFSET}}, {{cmd:TRIM}}, {{cmd:EXTEND}}, {{cmd:FILLET}} e {{cmd:JOIN}} em elipses e splines | {{cmd:EXPLODE}} uma spline (ou {{cmd:PEDIT}} nela) para obter uma polilinha que esses comandos aceitam. |
| Concordância e chanfro entre um segmento de arco de uma polilinha e o segmento ao lado; concordância que une uma linha a uma polilinha | {{cmd:EXPLODE}} a polilinha, depois faça a concordância dos pedaços. O arco da concordância é adicionado como objeto próprio. |
| Aparar e estender: a opção Projeto (3D) e estender a extremidade em arco de uma polilinha | Apare no plano do desenho; para uma extremidade de arco, explode a polilinha ou desenhe o arco de novo. |
| Objetos OLE: inseri-los, executá-los ou editá-los; mostrar os que um DWG guarda onde o arquivo os coloca; imagens metarquivo | Veja [Imagens](topic:pictures#objects-from-other-programs-ole). Os objetos de um DXF aparecem como o seu bitmap ou um quadro com rótulo; os de um DWG são mantidos, não desenhados no lugar (OLELIST os lista e coloca uma cópia de uma imagem onde você indicar). |
| Digitar códigos de formatação (negrito, frações empilhadas, cores por palavra) em texto de parágrafo; fontes diferentes da fonte de estilo Helvetica; colunas | A formatação que veio em um arquivo é mantida, desenhada e salva (veja Texto); novo texto de parágrafo tem uma altura e uma cor. |
| Texto de parágrafo editado em sua rotação | O editor abre nivelado; o texto mantém sua rotação. |
| Multichamadas salvas como objetos de multichamada em um DXF | Um DWG as mantém como multichamadas, com cada linha de chamada e um bloco como conteúdo; um DXF mantém o que elas desenham (linhas, setas, e o texto ou o bloco). |
| Em tabelas ({{cmd:TABLE}}): texto que quebra dentro de uma célula, tabelas que se dividem em partes, o estilo de texto próprio de um estilo de tabela e cores por tipo de linha em um diálogo, uma ligação de dados com uma planilha (`.xlsx`) ou uma que lê o arquivo sozinha | O texto de uma célula só quebra onde você quebrá-lo ({{key:Alt+Enter}}); alargue a coluna. {{cmd:DATALINK}} lê um arquivo `.csv`, e {{cmd:DATALINKUPDATE}} pede que você escolha o arquivo de novo. {{cmd:DATAEXTRACTION}} e {{cmd:COUNTTABLE}} criam uma tabela que não acompanha o desenho sozinha: execute-os de novo (uma contagem ao vivo: {{cmd:BOMTABLE}}). |
| Definições de atributo guardadas por conta própria em um arquivo salvo (fora de um bloco), atributos de múltiplas linhas | Coloque as definições de atributo em um bloco antes de salvar: sozinhas, elas são salvas como texto que mostra a etiqueta. |
| Estados de camada na forma que outros programas leem (um arquivo de estados, e os registros de estados de camada de um DWG ou DXF): os estados de outro programa não são listados aqui, e um DWG os descarta ao salvar | {{cmd:LAYERSTATE}} mantém seus estados no registro próprio do CadCraft, em DXF e DWG; os estados de outro programa em um DXF são preservados sem alteração. |
| Filtros de seleção salvos | Cerca (`F`), Janela, Cruzamento, polígonos de janela e cruzamento (`WP`, `CP`), Remover (`R`), {{cmd:QSELECT}} para uma regra, {{cmd:SELECTSIMILAR}}. |

## O painel Propriedades

| Ainda não implementado | No lugar, hoje |
|---|---|
| Desenhar as opções de Ajuste, e a posição horizontal do texto e o texto abaixo da linha em cotas que não sejam lineares nem alinhadas | Elas são mantidas no objeto, mostradas em Propriedades e salvas; o CadCraft posiciona o texto pela sua própria regra. |
| Materiais que outros programas veem | Um arquivo salvo mantém o nome do material para o CadCraft; outros programas mostram o material da camada. |
| Transparência em DWG 2000 e arquivos DXF | Outros programas mostram esses objetos sólidos; o CadCraft mantém a transparência. Salve como DWG 2004 ou posterior para todos verem. |
| Um vínculo de hachura feito em outro programa | O CadCraft salva o próprio vínculo em arquivos DWG e DXF 2000; vínculos feitos em outros programas não são lidos. Use `HATCHEDIT` e Vincular: veja [Hachura e preenchimento de áreas](topic:hatch). |
| Coordenadas em Propriedades no SCP | Propriedades mostra coordenadas do mundo; a barra de status e {{cmd:ID}} mostram as do SCP. Veja [Girar a vista e usar suas próprias coordenadas](topic:ucs-and-turned-view). |
| Uma posição separada para um objeto anotativo em cada uma das suas escalas; ler os registros por escala que outros programas guardam | Um texto ou uma cota anotativa guarda uma lista de escalas ({{cmd:OBJECTSCALE}}) e cada viewport o mostra no tamanho da sua escala, no mesmo lugar. A lista é salva como dados próprios do CadCraft: outro programa vê o objeto na única escala para a qual ele é dimensionado, e uma lista feita em outro programa não é lida. Veja [Unidades, papéis e escalas](topic:units-papers-scales#annotate-by-scale). |
| Alterar a rotação, a matriz, o esticamento polar ou os valores de pesquisa de um bloco dinâmico, e seus ângulos de alinhamento (distâncias com esticar ou escalar, pontos com mover e espelhamentos já estão implementados; Propriedades › Personalizado e os grips os alteram); blocos dinâmicos que continuam dinâmicos ao salvar em outra versão de DWG ou como DXF | Altere o estado de visibilidade em Propriedades › {{ui:Personalizado}}; os outros valores aparecem ali somente leitura. Ele continua dinâmico ao salvar como DWG na versão em que o desenho chegou. Veja [Blocos dinâmicos](topic:dynamic-blocks). |
| Tolerância de ajuste de spline, grau de spline 6 ou superior, splines 3D | Pontos de ajuste e de controle, graus de 1 a 5 e pesos estão implementados: veja [Splines e polilinhas](topic:splines). A altura (Z) de uma spline não é mantida. |

## Auxílios de precisão

| Ainda não implementado | No lugar, hoje |
|---|---|
| Rastreamento a partir de pontos entre comandos, e a caixa de configurações de rastreamento (ângulos polares relativos, ângulos extras) | {{cmd:POLARANG}} define o passo; adquira os pontos de novo no próximo comando. |
| Snap na grade | Digite as coordenadas; a grade é apenas um guia visual. |
| Opções de Arco e Comprimento ao escolher os cantos de uma área, e Volume em MEASUREGEOM | Desenhe o contorno com {{cmd:PLINE}} (arcos incluídos), depois {{cmd:AREA}} `O`. |
| Entrada dinâmica para grips, e sua lista de opções (a seta para baixo) | A linha de comando mostra as opções. |
| Ângulos em graus-minutos-segundos, grados ou rumos de agrimensor | Digite graus decimais: `30.5` para 30°30'. |
| Uma caixa de gerenciamento de vistas; vistas nomeadas de uma folha que voltam nessa folha | {{cmd:NAMEDVIEW}} lista e restaura vistas. Um arquivo salvo as mantém, mas as vistas de uma folha voltam na primeira folha. |

## Folhas, cotas e plotagem

| Ainda não implementado | No lugar, hoje |
|---|---|
| Campos para a escala de uma viewport, um objeto nomeado como uma camada ou um bloco, um hiperlink, e campos de conjunto de folhas além do número e do nome da folha; campos gravados como objetos de campo que outros programas atualizam | {{cmd:FIELD}} tem a data, o nome do arquivo, o número e o nome da folha, o número de folhas, as propriedades do desenho ({{cmd:DWGPROPS}}), a área, o comprimento e outras propriedades de um objeto, e fórmulas, em textos, atributos e células de tabela. Outro programa mostra um campo do CadCraft como o texto que ele leu por último; o CadCraft lê campos de data, nome de arquivo, propriedade, folha e expressão de outro programa e deixa os outros tipos como texto. A escala de uma viewport é digitada à mão. |
| Salvar qual estilo de cota está atual; texto de cota arrastado para um lugar livre | Um desenho abre com Padrão como atual. O texto fica sobre a linha de cota (DIMTEDIT Esquerda / Direita / Centro). Veja [Definir tamanhos de cota](topic:dimension-settings). |
| Cotas angulares de duas linhas de arquivos abertos que o CadCraft não consegue resolver | São mostradas como desenhadas no arquivo. Cotas de ordenada, de comprimento de arco e de raio com quebra abrem como cotas editáveis. |
| Verificar os leitores e gravadores CTB e STB contra um arquivo de outro programa (eles são construídos a partir da descrição publicada), tramas, números de caneta, escala de cinza a partir de um CTB, ajuste adaptativo de tipo de linha, e estilos de terminação, junção e preenchimento em uma tabela nomeada | Faça a tabela em {{ui:Tabelas de estilos de plotagem}} (cor, cinza, tinta, espessura de linha, tipo de linha, terminação e junção de linha, e estilo de preenchimento por cor): veja [Tabelas de estilos de plotagem](topic:plot-pdf#plot-style-tables). |
| Ler um arquivo de definição de plotadora (PC3) e escolher a lista de papéis de uma impressora real a partir de uma configuração de página | Dê nome ao papel em {{ui:PAGESETUP}} (adicione seus próprios tamanhos com margens); a impressora é escolhida na hora de imprimir. |
| Hindi e outros idiomas que precisam de formação complexa de caracteres em PDFs, e ideogramas raros (escritas europeias, cirílico, grego, hebraico, árabe, persa, urdu, tailandês, chinês, japonês e coreano) | Eles são impressos como "?". |
| Incorporar uma fonte OpenType com contornos PostScript (.otf), uma coleção de fontes (.ttc) ou uma fonte que proíbe incorporação, em um PDF plotado | O texto é impresso na fonte padrão; o histórico informa a fonte e o seu estilo de texto. Fontes TrueType são incorporadas como um subconjunto: veja [O que o PDF carrega](topic:plot-pdf#what-the-pdf-carries). |
| Texto em escrita árabe e chinesa, japonesa ou coreana no mesmo PDF plotado | Uma plotagem carrega uma fonte: um dos dois conjuntos de escrita é impresso como "?". |
| Marcas explícitas de direção em texto (incorporações, substituições, isolamentos) | Elas são ignoradas: cada linha é ordenada apenas pelas suas letras. |
| Imagens dentro de uma página de PDF anexada, em uma plotagem | Os traços, preenchimentos e textos da página são impressos. Uma página que é apenas uma imagem entra com {{cmd:SCANATTACH}}, e as imagens são impressas. Veja [Sobreposições de PDF](topic:pdf-underlay#plot-and-save). |
| Enviar um trabalho para um laser a partir do CadCraft Studio (o Studio não tem Web Serial) | Salve o G-code e envie-o com o programa do seu laser, ou envie-o do Chrome ou do Edge. Veja [Enviar um desenho para um laser](topic:laser-cutting#send-from-the-browser). |

## Restrições e parâmetros

| Ainda não implementado | No lugar, hoje |
|---|---|
| Restrições em folhas, em blocos, em elipses, splines ou textos | Restrinja na guia {{ui:Modelo}}, em linhas, polilinhas, círculos, arcos e pontos. |
| Suave (G2), e restringir diretamente o bulge de um arco de polilinha | Tangente e igual; um segmento de arco acompanha as duas extremidades. |
| Cotas de restrição de referência (dirigidas), e `3Point` em {{cmd:DCANGULAR}} | Uma cota comum (DIMLINEAR …) mostra um valor sem dirigi-lo. |
| Cotas de restrição de tamanho fixo no papel, e plotá-las | Elas aparecem apenas na tela; adicione cotas comuns para a plotagem. |
| Restrições mantidas por EXPLODE, BREAK, JOIN e outros comandos que criam objetos novos, e em polilinhas aparadas | Restrinja-os de novo (AUTOCONSTRAIN ajuda). {{cmd:MIRROR}} e {{cmd:TRIM}} de linhas, arcos e círculos as mantêm. |
| Tabelas de projeto (configurações) no CadCraft | Altere os parâmetros no painel. |
| Um teste completo de ida e volta com o SolidWorks | Verifique o esboço que a macro cria antes de confiar nele. |

## 3D

| Ainda não implementado | No lugar, hoje |
|---|---|
| Concordâncias, chanfros, cascas e loft; varreduras ao longo de um caminho que sobe (caminhos 3D) | Extrude contornos com arcos, empurre e puxe faces, gire e varra ao longo de caminhos planos. |
| Extrudar em outra direção que não para cima | Desenhe a forma no chão e extrude-a para cima ou para baixo (com uma conicidade ou ao longo de um caminho, se quiser); gire o sólido depois. |
| Elevação e espessura de objetos 2D | O desenho fica no chão (altura 0) na guia 3D. |
| Editar sólidos, regiões e corpos de outros programas; mostrar os que estão dentro de blocos; suas faces em superfícies varridas, lofts ou outras superfícies livres; malhas poliface e de polígonos | Sólidos do espaço modelo aparecem na guia 3D como estão e são salvos de volta sem alteração em DWG; o que não é desenhado é listado quando a guia 3D abre. Peça malhas como faces 3D no espaço modelo. Veja [Sólidos de outros programas](topic:3d-solids#solids-from-other-programs). |
| Copiar e colar sólidos | Na guia 3D, use {{cmd:COPY}}. A área de transferência guarda apenas objetos 2D. |
| Seções, vistas que acompanham alterações posteriores dos sólidos, e sólidos sombreados em folhas plotadas | {{cmd:VIEWBASE}} coloca vistas planas (um instantâneo); execute-o de novo depois de alterar os sólidos. |
| Materiais, texturas e configurações de iluminação | Os estilos visuais: sombreado, arestas, linha oculta, arame, raio-X. |
| Camadas de mapa plotadas, nas viewports das folhas e na guia 3D; imagens de arquivos salvos com o desenho; a localização de um desenho gravada para outros programas em DWG 2000–2007 e DXF R12 | Camadas de mapa aparecem sob o espaço modelo na tela; o sistema e a lista de camadas são salvos com o desenho: veja [Mapas sob o desenho](topic:map-layers). |
| Escaneamentos E57 acima de 6 milhões de pontos ou 512 MB, arquivos próprios dos fabricantes de scanners (RCP, RCS, FLS, LGS, TZF, ZFS), uma nuvem de pontos salva com o desenho ou plotada, snap em uma nuvem na guia 3D, fatias verticais (seção) na guia Modelo | Exporte escaneamentos grandes ou de fabricantes como LAS ou LAZ ([Formatos de nuvem de pontos](topic:point-cloud-formats)); anexe a nuvem toda vez que abrir o desenho; trace a partir de uma fatia de planta na guia Modelo: veja [Traçar linhas como construído sobre uma nuvem de pontos](topic:point-clouds). |
| Registrar escaneamentos: encontrar alvos (esferas, tabuleiros de xadrez) em um escaneamento sozinho, resolver todos os escaneamentos juntos (ajuste de feixe), escala, registrar contra um modelo | Escolha pares de pontos correspondentes ou digite as coordenadas dos alvos, depois refine um escaneamento de cada vez com ICP: veja [Registrar vários escaneamentos em um só](topic:register-scans). |

## Rotinas e personalização

| Ainda não implementado | No lugar, hoje |
|---|---|
| LISP compilado ou protegido (.fas, .vlx), programas nativos (.arx, .crx, .dbx) e VBA (.dvb) | Carregue o código-fonte `.lsp` de uma rotina com {{cmd:APPLOAD}}. |
| `grread` do LISP, reatores (`vlr-…`), funções de curva (`vlax-curve-…`), dicionários, e as funções `acet-…` do Express Tools | O restante da linguagem funciona: veja [Executar rotinas LISP](topic:run-lisp). A linha de comando nomeia uma função ausente quando uma rotina a alcança. |
| Imagens e slides no diálogo de uma rotina | Aparecem como quadros em branco; o restante do diálogo funciona. |
| CraftScript (.craft), Lua e Python no CadCraft | Execute-os no espaço de Script do PartCraft. |
| Listas de camada, cor e tipo de linha dentro dos estilos de faixa de opções | Use o painel {{ui:Camadas}} e {{ui:Propriedades}}. |
| A Suíte de Inicialização e os aliases guardados no seu computador ou sincronizados | São guardados neste navegador; o aplicativo de desktop e o serviço na nuvem os guardarão para você. No Studio, `acad.lsp` e `acaddoc.lsp` são lidos de uma pasta de suporte que você escolhe (Carregar aplicativos). |

## Ajuda

A ajuda descreve esta versão. Quando algo é adicionado, sai desta página e passa para os guias passo a passo.
