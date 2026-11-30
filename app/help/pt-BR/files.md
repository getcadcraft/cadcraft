---
title: Arquivos: o que abre, o que salva
summary: Os formatos que o CadCraft abre, salva e exporta, o que é mantido ou convertido, e para onde vão os arquivos.
keywords: xclip, recorte, contorno de recorte, dwg, dxf, pdf, r12, abrir, salvar, exportar, importar, formatos, conversão, baixar, saveas, dxfout, salvar como, salvar dwg, formato, qsave, xref, xattach, desenho vinculado, referência externa, vincular, recarregar, desvincular
from: 58c12e82
---

## Resumo

| Formato | Abrir | Salvar | Observações |
|---|---|---|---|
| DXF (texto ou binário, qualquer versão) | Sim | Sim, como DXF R12, ou como DXF 2000, 2004, 2007, 2010, 2013 ou 2018, texto ou binário | Um DXF binário abre como um de texto e volta a salvar como binário. Um DXF é salvo de volta na versão em que chegou. |
| DWG | Sim | Sim, como DWG (AutoCAD 2000, 2004, 2007, 2010, 2013 ou 2018) | Lido e gravado pela biblioteca de DWG própria do CadCraft (arquivos AutoCAD R13 a 2018). Seu DWG nunca é alterado. Arquivos danificados, ou versões que o leitor não trata, são recusados com uma mensagem. |
| PDF | Traz uma página: como sobreposição ou como objetos ([sobreposições de PDF](topic:pdf-underlay)) | Sim, por plotagem | PDF vetorial de uma folha, ou do modelo em uma escala. |

Cada desenho que você abre (ou inicia com {{ui:Nova}}) ganha sua própria aba sobre a área de desenho; um desenho novo que ninguém tocou ainda é usado no lugar de abrir outra aba. Clique em uma aba para trocar, em seu {{ui:×}} para fechá-la (o CadCraft pergunta antes se houver alterações não salvas), ou organize os desenhos abertos lado a lado: veja [Dividir a tela](topic:split-screen).

## Abrir um desenho

- Pressione {{key:Mod+O}}, clique em {{ui:Abrir}}, ou digite `OPEN`, depois escolha o arquivo.
- Ou arraste um arquivo `.dwg` ou `.dxf` para a área de desenho.

O arquivo é lido dentro do seu navegador. Ele não é enviado a lugar nenhum. O histórico informa quantos objetos e camadas entraram e quanto tempo levou, e a seção {{ui:Desenho}} do painel da esquerda mostra o formato, por exemplo "DWG 2018 (AC1032)".

O leitor de DWG faz parte do CadCraft e é baixado com o primeiro DWG que você abrir depois que a página carrega (algumas centenas de KB), então não há nenhum download separado para esperar. Ele lê o arquivo em segundo plano, então a página continua respondendo enquanto um DWG grande abre.

Um DXF é lido em partes de cerca de 4 MB, nunca como um bloco único de texto, então um DXF acima de 512 MB também abre. O que limita é a memória do seu computador: enquanto um DXF abre, espere que ele use cerca de 16 a 20 vezes o tamanho do arquivo (um DXF de 100 MB com cerca de 690.000 objetos usou cerca de 1,5 GB no nosso teste).

### O que entra

- Linhas, arcos, círculos, polilinhas (com segmentos de arco), elipses, pontos, textos e textos de múltiplas linhas, sólidos, hachuras (os padrões padrão desenhados como suas linhas, os outros como um tom liso), referências de bloco com seus atributos (valores que você pode editar; veja [Atributos de bloco](topic:attributes)), cotas e layouts com suas viewports.
- Splines entram como splines (grau, pontos de controle, nós, pesos, pontos de ajuste); veja [Splines e polilinhas](topic:splines).
- Multichamadas com uma linha de chamada e texto entram como multichamadas do CadCraft que você pode editar (veja {{cmd:MLEADER}}). Outras (com um bloco, várias linhas de chamada ou linhas curvas) são desenhadas como o outro programa as desenhou e se movem como um conjunto; o histórico informa quantas.
- Imagens aparecem como um quadro com o nome do arquivo da imagem até você dar ao CadCraft o arquivo com {{cmd:IMAGE}}: veja [Imagens em um desenho](topic:pictures#show-the-pictures-a-dwg-uses). Máscaras de apagamento aparecem como o seu quadro, e o que está sob elas permanece visível.
- Tabelas em um DWG entram como o outro programa as desenhou.
- Faces 3D no espaço modelo entram na guia {{ui:3D}}, não como objetos 2D; o mesmo vale para as que estão dentro de blocos, uma vez por referência de bloco no modelo. Em um bloco e em uma folha, elas também são desenhadas planas, como contornos. Veja [Modelar em 3D](topic:3d-solids).
- As camadas mantêm suas configurações de cor, ligada, congelada, bloqueada e de plotagem. DEFPOINTS nunca é plotado.
- Cotas tornam-se cotas reais e editáveis do CadCraft quando seus pontos podem ser lidos. Primeiro elas são mostradas exatamente como o outro programa as desenhou; assim que você altera uma, o CadCraft a redesenha no próprio estilo.
- Cada layout se torna uma guia de folha. No outro programa, cada layout tem uma primeira viewport oculta que é a própria folha; o CadCraft a deixa de fora.

### O que ainda não entra

Qualquer coisa que o CadCraft não consiga desenhar é contada, não adivinhada. A caixa "Sobre este arquivo" no painel da esquerda a lista como "Ainda não mostrado:" seguido de cada tipo de objeto e quantos são. Casos típicos são tabelas em um DXF, malhas e sólidos 3D dentro de blocos. Sólidos 3D, regiões e corpos no espaço modelo aparecem na guia 3D (veja [Modelar em 3D](topic:3d-solids#solids-from-other-programs)). Viewports torcidas no arquivo aparecem torcidas, como lá, e mantêm a torção ao salvar; o mesmo vale para o SCP atual, os SCPs nomeados e uma vista girada.

O texto é desenhado em uma única fonte de estilo Helvetica. Um rótulo que cabe em uma linha na fonte mais estreita do programa original pode quebrar em duas linhas no CadCraft.

## Salvar

Há três maneiras de salvar. Cada uma baixa uma cópia.

- **Salvar**: pressione {{key:Mod+S}}, clique em {{ui:Salvar}}, ou digite `SAVE` (também `QSAVE`). Ele salva no formato do desenho: DWG se você abriu um DWG, DXF se abriu um DXF. Um DWG mantém a versão em que chegou (um arquivo 2018 é salvo como 2018). Um desenho novo usa o formato e a versão DWG que você escolheu por último em Salvar como neste navegador; se nunca escolheu um, DWG no formato AutoCAD 2000.
- **Salvar como**: pressione {{key:Mod+Shift+S}}, clique em {{ui:Salvar como}}, ou digite `SAVEAS`. A caixa {{ui:Salvar uma cópia como}} oferece {{ui:DWG}}, com uma lista de {{ui:Versão}} (AutoCAD 2018, 2013, 2010, 2007, 2004 ou 2000), {{ui:DXF R12}}, {{ui:DXF 2000}} (uma lista de {{ui:Versão}} para o texto e outra para o binário: 2018, 2013, 2010, 2007, 2004 ou 2000) e a forma CBOR, cada uma com o nome de arquivo que terá, e com o formato e a versão atuais do desenho já escolhidos. Clique em {{ui:Salvar}} para baixar, ou em {{ui:Cancelar}} (ou {{key:Esc}}) para não salvar nada; o histórico então diz "Não salvo." O que você escolhe fica: {{key:Mod+S}} usa essa escolha para este desenho daí em diante, e os novos desenhos neste navegador começam com ela.
- **DXFOUT**: digite `DXFOUT`. Ele sempre baixa uma cópia DXF R12, e o próximo {{key:Mod+S}} ainda salva no formato próprio do desenho.

**Qual versão DXF.** A versão altera o que o arquivo contém, não apenas o rótulo. A partir de 2004, um gradiente de hachura é um gradiente real e a transparência é do próprio arquivo (um arquivo 2000 não pode carregá-la, e o salvamento informa isso). A partir de 2007, o texto é UTF-8, então todo idioma é gravado como está; antes disso, caracteres fora da página de código do arquivo são gravados como escapes `\U+`, que todo programa lê. Arquivos mais novos também carregam as configurações de cabeçalho de sua versão. Um DXF aberto aqui mantém o que o CadCraft não desenha (veja abaixo), então uma versão mais antiga que a de origem descarta apenas o que essa versão antiga não comporta.

**Mantido de Abrir até Salvar.** Quando você abre um DXF, os objetos de que o CadCraft não tem uso permanecem com o desenho e voltam ao arquivo quando você o salva como DXF: entidades de tipos que ele não desenha (tolerâncias, superfícies, hélices, luzes e afins), seus dicionários de extensão, registros como XRECORD, os dicionários próprios do outro programa, classes, viewports nomeadas, tipos de linha com formas ou textos, configurações de cabeçalho e tabelas que ele não conhece. Cada um mantém seu handle e seu proprietário. Eles não podem ser selecionados nem editados aqui. Se você excluir o que um objeto mantido pertencia, ele vai junto, e um objeto mantido que precise de uma versão mais nova do que a que você salva é deixado de fora; o salvamento informa quantos.

**Páginas de código antigas.** Um DXF em uma página de código antiga (as páginas DOS 437, 850, 852, 855, 857, 860, 861, 863, 864, 865, 866 e 869, as páginas do Windows 1250 a 1258, as páginas cirílica, grega, turca, báltica, tailandesa, chinesa, japonesa e coreana, ISO 8859 e Mac Roman) abre com seu texto correto. A página coreana Johab não é lida.

**A vista.** Um desenho salvo aqui abre na vista em que você o deixou, no CadCraft e em outros programas: o arquivo guarda o centro e a altura da vista no registro da viewport ativa. A vista de cada folha é mantida separada da do modelo. {{ui:Configurações}} › {{ui:Quando um desenho salvo abrir}} muda para {{ui:Ampliar o desenho inteiro}}. Um arquivo cuja vista salva não mostra o desenho sempre abre ampliado para o desenho inteiro.

O navegador baixa `<nome do desenho>.dwg` ou `<nome do desenho>.dxf`. Cada salvamento é um **novo download**; o arquivo que você abriu nunca é sobrescrito nem alterado. O histórico confirma, por exemplo "Cópia salva como Plano.dwg (DWG (AutoCAD 2018)). Seu original Plano.dxf não foi alterado." Para um DXF ele diz "(DXF R12, abre em qualquer programa CAD)". As linhas abaixo dele listam tudo o que mudou no caminho.

Quando o CadCraft roda no aplicativo de desktop, salvar funciona como em outros programas de desktop: {{key:Mod+S}} grava o desenho de volta no arquivo que você abriu, no formato e na versão próprios, e o histórico informa onde foi salvo. {{ui:Salvar como}} e as exportações mostram a caixa de salvar do sistema, e um arquivo `.dwg`, `.dxf` ou `.ccsheets` em que você dê um duplo clique abre no CadCraft.

Para um PDF, plote em vez disso (veja abaixo).

## O que um DWG mantém e altera

O CadCraft grava o DWG por conta própria, dentro do seu navegador, com a mesma biblioteca de DWG que usa para ler. Escolha a versão em Salvar como: o formato AutoCAD 2000 (versão de arquivo AC1015) abre na maioria dos programas, inclusive os antigos; os formatos mais novos (2004, AC1018, até 2018, AC1032) também mantêm cores verdadeiras. Nada é enviado, e salvar um DWG funciona offline.

Cada versão é verificada relendo os arquivos salvos com os leitores de DWG de outros três programas e com o próprio CadCraft. Um DWG do CadCraft ainda não foi aberto no próprio AutoCAD.

### O que um DWG mantém

- Linhas, arcos, círculos, elipses, pontos e polilinhas com seus segmentos de arco.
- Texto de linha única com seu alinhamento e fator de largura.
- Textos de múltiplas linhas e quebrados, como texto de múltiplas linhas. O outro programa os quebra de novo a partir da mesma largura.
- Cores dos objetos: por camada, por bloco, as 255 cores padrão, e cores verdadeiras no formato 2004 e posteriores.
- Camadas com sua cor, tipo de linha, espessura de linha e suas configurações de ligada, congelada, bloqueada e de plotagem; tipos de linha, espessuras e escalas de tipo de linha próprios dos objetos, os padrões de tipo de linha e a escala de tipo de linha do desenho.
- As unidades do desenho e o formato de comprimento (decimal, pés e polegadas, frações…).
- Blocos com seu ponto base e suas definições de atributo, incluindo as invisíveis, constantes e predefinidas.
- Referências de bloco com sua escala, rotação e valores de atributo.
- Preenchimentos sólidos e hachuras com padrão, com seu padrão, escala e ângulo (as próprias linhas do padrão, para que outros programas desenhem as mesmas linhas que o CadCraft).
- Cotas, como cotas reais: outros programas as remedem quando são esticadas. Cada uma mantém suas próprias configurações (altura do texto, tamanho da seta, casas decimais, formato de comprimento) e seu texto, e carrega o desenho copiado que todo DWG tem.
- Folhas (layouts): cada folha com seu tamanho de papel e unidades, o que é desenhado nela, e suas viewports com a vista e a escala.
- Vistas nomeadas.
- Multichamadas, como multichamadas.
- Nomes de camadas e de blocos como você os digitou, em maiúsculas e minúsculas. (DXF R12 os grava em maiúsculas.)

### O que um DWG altera

Cada uma destas coisas é listada no histórico depois que você salva, quando se aplica ao seu desenho.

| No CadCraft | No DWG salvo |
|---|---|
| Cores verdadeiras (escolhidas no seletor de cor), no formato 2000 | A cor padrão mais próxima: o formato 2000 tem apenas as 255. Salve como 2004 ou posterior para mantê-las |
| Vistas nomeadas de uma folha | Vistas de espaço papel: um DWG não informa a qual folha pertencem, então, quando o CadCraft abre o arquivo de novo, elas pertencem à primeira folha |
| Texto de múltiplas linhas com fator de largura | Largura de letra normal: em um DWG, o fator de largura se aplica apenas ao texto de linha única |
| Nomes de camadas ou de blocos com caracteres que o DWG não permite | Alterados: um nome de um desenho vinculado como `Base\|Paredes` se torna `Base$0$Paredes` (como a vinculação de um desenho vinculado nomeia), e outros caracteres viram `_` |

### Por que R12, e o que é convertido

Quando você salva como DXF, o CadCraft grava DXF R12, a versão que todo programa CAD abre. Ela é anterior a alguns recursos, então algumas coisas são gravadas de forma mais simples:

| No CadCraft | No R12 salvo |
|---|---|
| Texto de múltiplas linhas | Um objeto de texto por linha |
| Elipses | Polilinhas que seguem a elipse |
| Hachuras (de arquivos abertos) | Apenas os contornos |
| Cores verdadeiras (escolhidas no seletor de cor) | A cor padrão mais próxima |
| Espessuras de linha, e escalas de tipo de linha próprias dos objetos | Deixadas de fora: o R12 não tem nenhum dos dois (os tipos de linha são mantidos) |
| Nomes de camadas e de blocos | Gravados em maiúsculas; espaços e outros caracteres viram `_`, e os nomes são cortados em 31 caracteres ("Legenda" vira `LEGENDA`) |
| Camadas configuradas para não plotar | Outros programas as plotarão (o CadCraft lembra a configuração quando o desenho tem uma folha) |
| Cotas | Cotas reais com seu próprio bloco desenhado, para que outros programas as mostrem como você as vê |
| Multichamadas | As linhas, a seta e o texto que elas desenham |
| Vistas nomeadas | Mantidas, com nomes em maiúsculas; as vistas de uma folha voltam na primeira folha |
| Várias folhas | A primeira folha é o espaço papel que todo programa mostra; as outras são mantidas como blocos chamados `CCLAYOUT_1`, `CCLAYOUT_2` … que o CadCraft transforma de volta em folhas quando abre o arquivo |

O histórico lista cada uma destas que se aplicou ao seu desenho.

:::tip
Para continuar trabalhando em um desenho ao longo de vários dias, salve como DXF e abra esse DXF na próxima vez. Tudo o que o CadCraft consegue desenhar sobrevive à ida e volta, incluindo cotas, blocos e todas as folhas.
:::

## Vínculos de desenhos (referências externas)

{{cmd:XATTACH}} (`XA`, ou {{ui:Blocos}} › {{ui:Mais}} › {{ui:Vincular um desenho (xref)}}) vincula outro DWG ou DXF: escolha o arquivo e depois clique onde ele deve ficar ({{key:Enter}} o coloca em 0,0). Ele entra como um único bloco com o nome do arquivo, na escala certa quando os dois desenhos têm unidades diferentes. Suas camadas e blocos mantêm os nomes com o nome do vínculo à frente: `Plano|Paredes`, `Plano|Porta`, para nunca se misturarem com os seus; ligue, desligue, congele ou bloqueie as camadas vinculadas como as suas. Um vínculo é somente leitura: altere o outro desenho e recarregue-o. O que você define nas camadas de um vínculo (cor, tipo de linha, espessura, ligada/desligada, congelada, bloqueada, plotagem) é mantido quando você o recarrega, quando salva o desenho como DWG enquanto o vínculo ainda é um vínculo, e quando outro desenho vincula este.

{{cmd:XREF}} (`XR`): `?` lista os vínculos (carregados ou não, qual arquivo, quantas referências); `A` anexa; `R` recarrega um a partir do arquivo (escolha o arquivo de novo: o navegador não consegue acessar suas pastas sozinho); `B` vincula um (ele se torna blocos e camadas comuns com nomes como `Plano$0$Paredes`); `D` desvincula um (suas referências e camadas vão embora). Cada um é um passo de desfazer.

{{cmd:XCLIP}} (`XC`) recorta referências de bloco e vínculos: selecione-os, `N` para um novo limite, depois `R` e dois cantos ou `P` e os pontos de um polígono ({{key:Enter}} fecha-o); `D` remove o recorte. Apenas o que está dentro aparece e é plotado, e o recorte se move com a referência. DWG e DXF 2000 mantêm os recortes; DXF R12 salva a referência inteira e informa isso. Ao vincular um link que tem referências recortadas, {{cmd:XREF}} `B` pergunta: `A` vincula tudo, `C` mantém apenas a parte recortada de cada referência (linhas e arcos são cortados na borda; textos e blocos aninhados ficam quando o ponto de inserção está dentro).

Um desenho que você abre pode vincular arquivos que o CadCraft não consegue acessar: ele informa quantos não estão carregados. Use {{cmd:XREF}}, `R` e escolha cada arquivo para vê-los.

Ao salvar, um vínculo carregado é **vinculado** ao arquivo (outros programas veem blocos e camadas comuns com nomes `Plano$0$…`), e o histórico informa isso. Um vínculo que não está carregado permanece um vínculo para o arquivo dele, em DWG e em DXF.

## Abrir em 3D

{{ui:Vista}} › {{ui:Mais}} › {{ui:Abrir no ModelCraft}} ({{cmd:OPENIN3D}}) abre o desenho no aplicativo de modelagem 3D, em uma nova aba, como DWG, sem enviá-lo. Alterações feitas lá permanecem lá; salve-as lá. O item do menu aparece apenas onde esse aplicativo aceita um desenho entregue.

## Plotar um PDF

Pressione {{key:Mod+P}}, clique em {{ui:Plotar}}, ou digite `PLOT`. O PDF é gerado dentro do navegador e baixado, ou aberto em uma nova aba para impressão. Veja [Plotar em PDF](topic:plot-pdf).

## Onde os arquivos ficam

Cada salvamento e cada plotagem é um download, então os arquivos vão para onde o seu navegador coloca os downloads: normalmente a pasta Downloads. Para escolher uma pasta a cada vez, altere a configuração de download no seu navegador; [Navegadores e computadores](common:browsers) mostra onde.

Nada que você abre ou salva é enviado para nós. Veja [Onde seus arquivos vão](common:your-files).

## Arquivos de projeto PLN e PLA

O CadCraft abre desenhos DWG e DXF, não os arquivos próprios do Archicad (`.pln`, `.pla`, `.tpl`, `.bpn`). Ao abrir um deles, o CadCraft informa o que é. No Archicad, salve as vistas ou layouts de que precisa como DWG e abra-os aqui, ou exporte o modelo como IFC e abra-o no BimCraft. Quando o BimCraft consegue receber o arquivo, o CadCraft oferece {{ui:Abrir no BimCraft}}.

## Se a página fechar antes de você salvar

O CadCraft mantém uma cópia de cada desenho que você altera, neste navegador apenas, um momento depois de você parar de editar. Se a aba fechar, o navegador parar ou o computador reiniciar antes de você salvar, o CadCraft pergunta **Recuperar seu trabalho?** da próxima vez que iniciar: {{ui:Recuperar}} abre o desenho de novo, não salvo, em sua própria aba. Salvar o desenho remove a cópia dele. Veja [Recuperar seu trabalho](common:recover).

## Online e offline

Abrir, desenhar, salvar (DWG e DXF) e plotar acontecem todos no seu computador, então funcionam sem conexão depois que o CadCraft carrega.

Para usar o CadCraft sem nenhuma conexão, clique em {{ui:Salvar para uso off-line}} na barra superior enquanto estiver online. O rótulo faz a contagem ("Salvando 40 de 212") e termina em "Pronto para uso offline". A cópia salva inclui o leitor de DWG, cerca de 5 MB no total, então **arquivos DWG também abrem offline** depois que ela é salva. Clique no botão de novo para {{ui:Salvar de novo (obter a versão mais nova)}} ou {{ui:Remover a cópia off-line}}. "Não foi possível salvar" significa que alguns arquivos não foram baixados: verifique a conexão e clique para tentar de novo. "Offline não disponível" significa que esta janela do navegador não consegue manter uma cópia (janelas privativas e alguns computadores gerenciados).

Sem uma cópia salva, o leitor de DWG é baixado na primeira vez que você abre um DWG depois que a página carrega, então abrir um DWG offline pode falhar; arquivos DXF nunca precisam dele. Não recarregue a página offline a menos que o CadCraft esteja salvo.

Veja [Trabalhar offline](common:offline) para os detalhes.

:::offline
Você está offline agora. Os desenhos são salvos como DWG ou DXF e plotados normalmente, e arquivos DXF abrem. Arquivos DWG abrem se o CadCraft mostrar "Pronto para uso offline", ou se o leitor de DWG já estiver carregado nesta aba.
:::

## Restrições em arquivos

Restrições e parâmetros (veja [Restringir um desenho](topic:constraints)) são salvos tanto em DWG quanto em DXF. Cada objeto restrito carrega uma pequena anotação do CadCraft (dados estendidos), e um bloco não usado chamado `CADCRAFT_PARAMETRIC` guarda as restrições e a tabela de parâmetros. Outros programas abrem o desenho normalmente e ignoram os dois; eles podem excluir o bloco não usado quando purgarem. As anotações se referem aos objetos pela chave própria deles, não pelos handles do arquivo, então um programa que renumera handles não as quebra. Quando outro programa excluiu ou alterou um objeto restrito, o CadCraft descarta as restrições dele ao abrir o arquivo e informa quantas. Um arquivo sem elas abre sem restrições.

Dados estendidos que uma rotina ou outro programa guarda em um objeto (textos, números, pontos, nomes de camadas, chaves de bloco) são mantidos em DWG e DXF e gravados de volta, com os nomes de aplicativo que o arquivo registrou. {{cmd:XDLIST}} os mostra, e {{cmd:XDATA}} os altera. Handles dentro de dados estendidos não são mantidos em um arquivo salvo, porque os handles são renumerados.

Um esboço exportado de um modelador de peças (`.json`) também abre: veja [Mover esboços para outros modeladores de peças e de volta](topic:solidworks-sketches).

## Ainda não disponível

- Multichamadas como objetos de multichamada em um DXF salvo (o R12 não tem nenhum: são salvas como o que desenham).
- Imagens em um DXF salvo (são salvas como seus quadros; o DWG as mantém como imagens), e máscaras de apagamento que ocultam o que está sob elas.
- Salvar uma versão de DXF mais nova que 2000.
- Salvamento na nuvem e sincronização entre computadores.

Veja [Ainda não implementado](topic:not-built-yet) para a lista completa.

## Empacotar um desenho, trazer dados GIS e prévias salvas

{{cmd:ETRANSMIT}} empacota o desenho aberto com os desenhos que ele vincula, suas imagens, sobreposições de PDF, fontes e a tabela de estilos de plotagem em um único zip, com caminhos relativos, para enviar um trabalho adiante. {{cmd:GISIMPORT}} traz um shapefile ou um arquivo GeoJSON como pontos, polilinhas e polilinhas fechadas, com os atributos em camadas, dados estendidos ou atributos de bloco. Salvar coloca uma pequena imagem de prévia em arquivos DWG (exceto a versão 2007) e em arquivos DXF 2000 e posteriores, e {{cmd:PREVIEWFILE}} mostra as imagens salvas nos arquivos antes de você abri-los; Configurações, Arquivos desliga a imagem. O Studio também grava os arquivos de bloqueio `.dwl` e `.dwl2` que outros programas DWG usam ao lado de um DWG que ele abre, e avisa quando outro programa está com o desenho ({{cmd:WHOHAS}}).
