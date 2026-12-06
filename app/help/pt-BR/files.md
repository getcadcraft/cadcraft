---
title: Arquivos: o que abre, o que salva
summary: Os formatos que o CadCraft abre, salva e exporta, o que é mantido ou convertido, e para onde vão os arquivos.
keywords: xclip, clip, limite de recorte, recortar vinculado, dwg, dxf, pdf, r12, abrir, salvar, exportar, importar, formatos, conversão, download, saveas, dxfout, salvar como, salvamento dwg, formato, qsave, xref, xattach, desenho vinculado, referência externa, vincular, recarregar, desvincular
from: 75c21326
---

## Resumo

| Formato | Abrir | Salvar | Observações |
|---|---|---|---|
| DXF (texto ou binário, qualquer versão) | Sim | Sim, como DXF R12, ou como DXF 2000, 2004, 2007, 2010, 2013 ou 2018, texto ou binário | Um DXF binário abre como um de texto e volta a salvar como binário. Um DXF é salvo na versão em que entrou. |
| DWG | Sim | Sim, como DWG (AutoCAD 2000, 2004, 2007, 2010, 2013 ou 2018) | Lido e gravado pela biblioteca de DWG própria do CadCraft (arquivos AutoCAD R13 a 2018). Seu DWG nunca é alterado. Arquivos danificados, ou versões que o leitor não trata, são recusados com uma mensagem. |
| PDF | Traz uma página: como base (underlay) ou como objetos ([bases PDF](topic:pdf-underlay)) | Sim, por plotagem | PDF vetorial de uma folha, ou do modelo em uma escala. |
| Página da web (HTML) | Não | Sim, por plotagem | Um arquivo `.html` de uma folha ou do modelo que abre offline em qualquer navegador, com movimentação, zoom, lista de camadas e medida de distância ([Plotar em PDF](topic:plot-pdf#save-as-a-web-page)). |

Cada desenho que você abre (ou inicia com {{ui:Novo}}) ganha sua própria guia sobre a área de desenho; um desenho novo, que ninguém tocou ainda, é usado no lugar de abrir uma guia. Clique em uma guia para trocar, no seu {{ui:×}} para fechá-la (o CadCraft pergunta antes se há alterações não salvas), ou organize os desenhos abertos lado a lado: veja [Dividir a tela](topic:split-screen).

## Abrir um desenho

- Pressione {{key:Mod+O}}, clique em {{ui:Abrir}}, ou digite `OPEN`, depois escolha o arquivo.
- Ou arraste um arquivo `.dwg` ou `.dxf` para a área de desenho.

O arquivo é lido dentro do seu navegador. Ele não é enviado para lugar nenhum. O histórico informa quantos objetos e camadas entraram e quanto tempo levou, e a seção {{ui:Desenho}} do painel esquerdo mostra o formato, por exemplo "DWG 2018 (AC1032)".

O leitor de DWG faz parte do CadCraft e é baixado com o primeiro DWG que você abre depois que a página carrega (algumas centenas de KB), então não há um download separado para esperar. Ele lê o arquivo em segundo plano, então a página continua respondendo enquanto um DWG grande abre.

Um DXF é lido em partes de cerca de 4 MB, nunca como um bloco único de texto, então um DXF acima de 512 MB também abre. O que limita é a memória do seu computador: enquanto um DXF abre, espere que ele use cerca de 16 a 20 vezes o tamanho do arquivo (um DXF de 100 MB com cerca de 690.000 objetos usou cerca de 1,5 GB no nosso teste).

### O que entra

- Linhas, arcos, círculos, polilinhas (com segmentos de arco), elipses, pontos, textos e textos de várias linhas, sólidos, hachuras (os padrões-padrão desenhados como suas linhas, os outros como um tom liso), referências de bloco com seus atributos (valores que você pode editar; veja [Atributos de bloco](topic:attributes)), cotas e layouts com suas viewports.
- Splines entram como splines (grau, pontos de controle, nós, pesos, pontos de ajuste); veja [Splines e polilinhas](topic:splines).
- Multichamadas com uma linha de chamada e texto entram como multichamadas do CadCraft que você pode editar (veja {{cmd:MLEADER}}). As outras (com um bloco, várias linhas de chamada ou linhas curvas) são desenhadas como o outro programa as desenhou e se movem como um só; o histórico informa quantas.
- Imagens (pictures) aparecem como um quadro com o nome do arquivo da imagem até você dar ao CadCraft o arquivo com {{cmd:IMAGE}}: veja [Imagens em um desenho](topic:pictures#show-the-pictures-a-dwg-uses). Máscaras de apagamento (wipeouts) aparecem como seu quadro, e o que está sob elas continua visível.
- Tabelas em um DWG entram como o outro programa as desenhou.
- Faces 3D no espaço modelo entram na guia {{ui:3D}}, não como objetos 2D; o mesmo vale para as que estão dentro de blocos, uma vez por referência de bloco no modelo. Em um bloco e em uma folha elas também são desenhadas planas, como contornos. Veja [Modelar em 3D](topic:3d-solids).
- Camadas mantêm sua cor, e as configurações de ligada, congelada, bloqueada e de plotagem. DEFPOINTS nunca é plotada.
- Cotas viram cotas reais do CadCraft, editáveis, quando seus pontos podem ser lidos. Primeiro aparecem exatamente como o outro programa as desenhou; assim que você altera uma, o CadCraft a redesenha no seu próprio estilo.
- Cada layout vira uma guia de folha. No outro programa, todo layout tem uma primeira viewport oculta que é a própria folha; o CadCraft a deixa de fora.

### O que ainda não entra

Tudo o que o CadCraft não consegue desenhar é contado, não adivinhado. A caixa "Sobre este arquivo" no painel esquerdo lista como "Ainda não mostrado:" seguido de cada tipo de objeto e quantos são. Casos típicos são tabelas em um DXF, malhas e sólidos 3D dentro de blocos. Sólidos 3D, regiões e corpos no espaço modelo aparecem na guia 3D (veja [Modelar em 3D](topic:3d-solids#solids-from-other-programs)). Viewports torcidas no arquivo aparecem giradas, como lá, e mantêm a torção ao salvar; o mesmo vale para o UCS atual, os UCS nomeados e uma vista girada.

O texto é desenhado em uma só fonte no estilo Helvetica. Um rótulo que cabe em uma linha na fonte mais estreita do programa original pode quebrar em duas linhas no CadCraft.

## Salvar

{{ui:Fechar}} no grupo {{ui:Arquivo}} (ou o comando {{cmd:CLOSE}}) fecha o desenho aberto, pedindo antes quando há alterações não salvas; fechar o último desenho deixa um novo, vazio.

Há três maneiras de salvar. Cada uma baixa uma cópia.

- **Salvar**: pressione {{key:Mod+S}}, clique em {{ui:Salvar}}, ou digite `SAVE` (também `QSAVE`). Salva no formato do desenho: DWG se você abriu um DWG, DXF se abriu um DXF. Um DWG mantém a versão em que entrou (um arquivo 2018 é salvo como 2018). Um desenho novo usa o formato e a versão de DWG que você escolheu por último em Salvar como neste navegador; se nunca escolheu um, DWG no formato AutoCAD 2000.
- **Salvar como**: pressione {{key:Mod+Shift+S}}, clique em {{ui:Salvar como}}, ou digite `SAVEAS`. A caixa de diálogo {{ui:Salvar uma cópia como}} oferece {{ui:DWG}}, com uma lista de {{ui:Versão}} (AutoCAD 2018, 2013, 2010, 2007, 2004 ou 2000), {{ui:DXF R12}}, {{ui:DXF 2000}} (uma lista de {{ui:Versão}} para o texto e outra para o binário: 2018, 2013, 2010, 2007, 2004 ou 2000) e a forma CBOR, cada um com o nome de arquivo que vai receber, e com o formato e a versão atuais do desenho já escolhidos. Clique em {{ui:Salvar}} para baixar, ou em {{ui:Cancelar}} (ou {{key:Esc}}) para não salvar nada; o histórico então diz "Não salvo." O que você escolhe fica: {{key:Mod+S}} usa essa escolha para este desenho a partir de então, e os desenhos novos neste navegador começam com ela.
- **DXFOUT**: digite `DXFOUT`. Ele sempre baixa uma cópia DXF R12, e o próximo {{key:Mod+S}} continua salvando no formato próprio do desenho.

**Qual versão de DXF.** A versão muda o que o arquivo contém, não apenas o nome. A partir de 2004, uma hachura de gradiente é um gradiente de verdade, e a transparência é do próprio arquivo (um arquivo 2000 não a comporta, e o salvamento informa isso). A partir de 2007 o texto é UTF-8, então todos os idiomas são gravados como são; antes disso, caracteres fora da página de códigos do arquivo são gravados como sequências `\U+`, que todo programa lê. Arquivos mais novos também trazem as configurações de cabeçalho da sua versão. Um DXF aberto aqui mantém o que o CadCraft não desenha (veja abaixo), então uma versão mais antiga que a de entrada descarta apenas o que aquela versão antiga não comporta.

**Mantido de Abrir até Salvar.** Quando você abre um DXF, os objetos que o CadCraft não usa permanecem com o desenho e voltam ao arquivo quando você o salva como DXF: entidades de tipos que ele não desenha (tolerâncias, superfícies, hélices, luzes e afins), seus dicionários de extensão, registros como XRECORD, os dicionários próprios do outro programa, classes, viewports nomeadas, tipos de linha com formas ou textos, configurações de cabeçalho e tabelas que ele não conhece. Cada um mantém seu identificador (handle) e seu dono. Não podem ser selecionados nem editados aqui. Se você apagar o objeto ao qual um item mantido pertencia, ele sai junto, e um objeto mantido que precisa de uma versão mais nova que a que você salva fica de fora; o salvamento informa quantos.

**Páginas de código antigas.** Um DXF em uma página de código antiga (as páginas DOS 437, 850, 852, 855, 857, 860, 861, 863, 864, 865, 866 e 869, as páginas do Windows 1250 a 1258, as páginas cirílica, grega, turca, báltica, tailandesa, chinesa, japonesa e coreana, ISO 8859 e Mac Roman) abre com o texto correto. A página coreana Johab não é lida.

**A vista.** Um desenho salvo aqui abre na vista em que você o deixou, no CadCraft e em outros programas: o arquivo guarda o centro e a altura da vista no registro da viewport ativa. A vista própria de cada folha é guardada separada da do modelo. {{ui:Configurações}} › {{ui:Ao abrir um desenho salvo}} muda para {{ui:Ampliar para o desenho inteiro}}. Um arquivo cuja vista salva não mostra o seu desenho sempre abre ampliado para o desenho inteiro.

O navegador baixa `<nome do desenho>.dwg` ou `<nome do desenho>.dxf`. Cada salvamento é um **novo download**; o arquivo que você abriu nunca é sobrescrito ou alterado. O histórico confirma, por exemplo "Cópia salva como Plan.dwg (DWG (AutoCAD 2018)). Seu original Plan.dxf não foi alterado." Para um DXF ele diz "(DXF R12, abre em qualquer programa CAD)". As linhas abaixo listam o que mudou no caminho.

Quando o CadCraft roda no aplicativo para desktop, salvar funciona como em outros programas de desktop: {{key:Mod+S}} grava o desenho de volta no arquivo que você abriu, no seu próprio formato e versão, e o histórico informa onde foi salvo. {{ui:Salvar como}} e as exportações mostram a caixa de salvar do sistema, e um arquivo `.dwg`, `.dxf` ou `.ccsheets` em que você dá duplo clique abre no CadCraft.

Para um PDF, plote (veja abaixo).

## O que um DWG mantém e altera

O CadCraft escreve o DWG por conta própria, dentro do seu navegador, com a mesma biblioteca de DWG com que o lê. Escolha a versão em Salvar como: o formato AutoCAD 2000 (versão de arquivo AC1015) abre na maioria dos programas, inclusive os antigos; os formatos mais novos (2004, AC1018, até 2018, AC1032) também mantêm cores verdadeiras. Nada é enviado, e salvar um DWG funciona offline.

Cada versão é verificada relendo os arquivos salvos com os leitores de DWG de três outros programas e com o próprio CadCraft. Um DWG do CadCraft ainda não foi aberto no próprio AutoCAD.

### O que um DWG mantém

- Linhas, arcos, círculos, elipses, pontos e polilinhas com seus segmentos de arco.
- Textos de uma linha com seu alinhamento e fator de largura.
- Textos de várias linhas e textos quebrados, como texto de várias linhas. O outro programa os quebra de novo na mesma largura.
- Cores dos objetos: por camada, por bloco, as 255 cores padrão, e cores verdadeiras nos formatos 2004 em diante.
- Camadas com sua cor, tipo de linha, espessura de linha e as configurações de ligada, congelada, bloqueada e de plotagem; tipos de linha próprios dos objetos, espessuras de linha e escalas de tipo de linha, os padrões de tipo de linha e a escala de tipo de linha do desenho.
- As unidades do desenho e o formato de comprimento (decimal, pés e polegadas, frações…).
- Blocos com seu ponto-base e definições de atributo, inclusive as invisíveis, constantes e predefinidas.
- Referências de bloco com sua escala, rotação e valores de atributos.
- Preenchimentos sólidos, e hachuras com padrão, com seu padrão, escala e ângulo (as próprias linhas do padrão, então outros programas desenham as mesmas linhas que o CadCraft desenha).
- Cotas, como cotas reais: outros programas as remedem quando são esticadas. Cada uma mantém suas próprias configurações (altura do texto, tamanho da seta, casas decimais, formato de comprimento) e seu texto, e leva a cópia desenhada que toda cota de DWG tem.
- Folhas (layouts): cada folha com seu tamanho de papel e unidades, o que é desenhado nela, e suas viewports com sua vista e escala.
- Vistas nomeadas.
- Multichamadas, como multichamadas.
- Nomes de camadas e blocos como você digitou, em maiúsculas e minúsculas. (DXF R12 os grava em maiúsculas.)

### O que um DWG altera

Cada um destes itens é listado no histórico depois que você salva, quando se aplica ao seu desenho.

| No CadCraft | No DWG salvo |
|---|---|
| Cores verdadeiras (escolhidas com o seletor de cor), no formato 2000 | A cor padrão mais próxima: o formato 2000 tem apenas as 255. Salve como 2004 ou posterior para mantê-las |
| Vistas nomeadas de uma folha | Vistas no espaço de papel: um DWG não diz qual folha, então, quando o CadCraft abre o arquivo de novo, elas pertencem à primeira folha |
| Texto de várias linhas com fator de largura | Largura de letra normal: em um DWG o fator de largura só se aplica a texto de uma linha |
| Nomes de camadas ou blocos com caracteres que o DWG não permite | Alterados: um nome vindo de um desenho vinculado, como `Base\|Walls`, vira `Base$0$Walls` (do jeito que a vinculação o nomeia), e outros caracteres viram `_` |

### Por que R12, e o que converte

Quando você salva como DXF, o CadCraft grava DXF R12, a versão que todo programa CAD abre. Ela é mais antiga que alguns recursos, então algumas coisas são gravadas de uma forma mais simples:

| No CadCraft | No arquivo R12 salvo |
|---|---|
| Texto de várias linhas | Um objeto de texto por linha |
| Elipses | Polilinhas que seguem a elipse |
| Hachuras (de arquivos abertos) | Apenas os seus contornos |
| Cores verdadeiras (escolhidas com o seletor de cor) | A cor padrão mais próxima |
| Espessuras de linha, e escalas de tipo de linha próprias dos objetos | Deixadas de fora: o R12 não tem nenhuma (os tipos de linha são mantidos) |
| Nomes de camadas e blocos | Gravados em maiúsculas; espaços e outros caracteres viram `_`, e os nomes são cortados em 31 caracteres ("Title block" vira `TITLE_BLOCK`) |
| Camadas configuradas para não plotar | Outros programas vão plotá-las (o CadCraft lembra a configuração quando o desenho tem uma folha) |
| Cotas | Cotas reais com seu próprio bloco desenhado, então outros programas as mostram como você as vê |
| Multichamadas | As linhas, a seta e o texto que elas desenham |
| Vistas nomeadas | Mantidas, com nomes em maiúsculas; as vistas de uma folha voltam na primeira folha |
| Várias folhas | A primeira folha é o espaço de papel que todo programa mostra; as outras são mantidas como blocos chamados `CCLAYOUT_1`, `CCLAYOUT_2` … que o CadCraft transforma de volta em folhas quando abre o arquivo |

O histórico lista cada um desses que se aplicou ao seu desenho.

:::tip
Para continuar trabalhando em um desenho ao longo de vários dias, salve como DXF e abra esse DXF da próxima vez. Tudo o que o CadCraft consegue desenhar sobrevive ao ciclo, incluindo cotas, blocos e todas as folhas.
:::

## Desenhos vinculados (referências externas)

{{cmd:XATTACH}} (`XA`, ou {{ui:Blocos}} › {{ui:Mais}} › {{ui:Vincular um desenho (xref)}}) vincula outro DWG ou DXF: escolha o arquivo e depois clique onde ele vai ({{key:Enter}} o coloca em 0,0). Ele entra como um só bloco com o nome do arquivo, na escala certa quando os dois desenhos têm unidades diferentes. Suas camadas e blocos mantêm seus nomes com o nome do vínculo na frente — `Plan|Walls`, `Plan|Door` — para nunca se misturarem com os seus: ligue e desligue as camadas vinculadas, congele-as ou bloqueie-as como às suas. Um vínculo é somente leitura: altere o outro desenho e recarregue-o. O que você define nas camadas de um vínculo (cor, tipo de linha, espessura de linha, ligada/desligada, congelada, bloqueada, plotagem) é mantido ao recarregá-lo, ao salvar o desenho como DWG enquanto o vínculo ainda é um vínculo, e quando outro desenho vincula este.

{{cmd:XREF}} (`XR`): `?` lista os vínculos (carregados ou não, qual arquivo, quantas referências); `A` anexa; `R` recarrega um a partir do seu arquivo (escolha o arquivo de novo: o navegador não consegue alcançar suas pastas por conta própria); `B` vincula um (ele se torna blocos e camadas comuns chamados `Plan$0$Walls`); `D` desvincula um (suas referências e camadas saem). Cada um é um passo de desfazer.

{{cmd:XCLIP}} (`XC`) recorta referências de bloco e vínculos: selecione-os, `N` para um novo limite, depois `R` e dois cantos ou `P` e os pontos de um polígono ({{key:Enter}} fecha). `D` remove o recorte. Só o que está dentro aparece e é plotado, e o recorte acompanha a referência. DWG e DXF 2000 mantêm recortes; DXF R12 salva a referência inteira e informa isso. Ao vincular um vínculo que tem referências recortadas, {{cmd:XREF}} `B` pergunta: `A` vincula tudo, `C` mantém apenas a parte recortada de cada referência (linhas e arcos são cortados no limite; textos e blocos aninhados permanecem quando o ponto de inserção está dentro).

Um desenho que você abre pode vincular arquivos que o CadCraft não consegue ver: ele informa quantos não estão carregados. Use {{cmd:XREF}}, `R` e escolha cada arquivo para vê-los.

Ao salvar, um vínculo carregado é **vinculado** ao arquivo (outros programas veem blocos e camadas comuns chamados `Plan$0$…`), e o histórico informa isso. Um vínculo que não está carregado continua sendo um vínculo para o seu arquivo, em DWG e DXF.

## Abrir em 3D

{{ui:Vista}} › {{ui:Mais}} › {{ui:Abrir no ModelCraft}} ({{cmd:OPENIN3D}}) abre o desenho no aplicativo de modelagem 3D, em uma nova guia, como DWG, sem enviá-lo. Alterações feitas lá ficam lá; salve-as lá. O item de menu aparece apenas onde esse aplicativo consegue receber um desenho entregue.

## Plotar um PDF

Pressione {{key:Mod+P}}, clique em {{ui:Plotar}}, ou digite `PLOT`. O PDF é feito dentro do navegador e baixado, ou aberto em uma nova guia para impressão. Veja [Plotar em PDF](topic:plot-pdf).

## Onde ficam os arquivos

Cada salvamento e cada plotagem é um download, então os arquivos vão para onde o seu navegador envia os downloads: geralmente a pasta Downloads. Para escolher uma pasta toda vez, altere a configuração de download no seu navegador; [Navegadores e computadores](common:browsers) mostra onde.

Nada que você abre ou salva é enviado para nós. Veja [Onde estão os seus arquivos](common:your-files).

## Arquivos de projeto PLN e PLA

O CadCraft abre desenhos DWG e DXF, não os arquivos próprios do Archicad (`.pln`, `.pla`, `.tpl`, `.bpn`). Ao abrir um deles, o programa informa o que é. No Archicad, salve as vistas ou layouts de que precisa como DWG e abra-os aqui, ou exporte o modelo como IFC e abra-o no BimCraft. Onde o BimCraft consegue assumir o arquivo, o CadCraft oferece {{ui:Abrir no BimCraft}}.

## Se a página fechar antes de você salvar

O CadCraft mantém uma cópia de cada desenho que você altera, apenas neste navegador, logo depois que você para de editar. Se a aba fechar, o navegador parar ou o computador reiniciar antes de você salvar, o CadCraft pergunta **Recuperar seu trabalho?** na próxima vez que iniciar: {{ui:Recuperar}} abre o desenho de novo, sem salvar, em sua própria guia. Salvar o desenho remove a cópia dele. Veja [Recuperar seu trabalho](common:recover).

## Online e offline

Abrir, desenhar, salvar (DWG e DXF) e plotar acontecem todos no seu computador, então funcionam sem conexão quando o CadCraft já carregou.

Para usar o CadCraft sem nenhuma conexão, clique em {{ui:Salvar para uso offline}} na barra no topo enquanto estiver online. O rótulo conta ("Salvando 40 de 212") e termina em "Pronto para offline". A cópia salva inclui o leitor de DWG, cerca de 5 MB ao todo, então **os arquivos DWG também abrem offline** depois de salva. Clique de novo no botão para {{ui:Salvar de novo (obter a versão mais recente)}} ou {{ui:Remover a cópia offline}}. "Não foi possível salvar" significa que alguns arquivos não foram baixados: verifique a conexão e clique para tentar de novo. "Offline não disponível" significa que esta janela do navegador não consegue manter uma cópia (janelas privadas e alguns computadores gerenciados).

Sem uma cópia salva, o leitor de DWG é baixado na primeira vez que você abre um DWG depois que a página carrega, então abrir um DWG offline pode falhar; arquivos DXF nunca precisam dele. Não recarregue a página offline a menos que o CadCraft esteja salvo.

Veja [Trabalhar offline](common:offline) para os detalhes.

:::offline
Você está offline agora. Os desenhos são salvos como DWG ou DXF e plotados normalmente, e arquivos DXF abrem. Arquivos DWG abrem se o CadCraft mostrar "Pronto para offline", ou se o leitor de DWG já foi carregado nesta aba.
:::

## Restrições nos arquivos

Restrições e parâmetros (veja [Restringir um desenho](topic:constraints)) são salvos em DWG e em DXF. Cada objeto restrito carrega uma pequena nota do CadCraft (dados estendidos), e um bloco não usado chamado `CADCRAFT_PARAMETRIC` guarda as restrições e a tabela de parâmetros. Outros programas abrem o desenho normalmente e ignoram os dois; eles podem apagar o bloco não usado ao limpar. As notas se referem aos objetos por sua própria chave, não pelos identificadores do arquivo, então um programa que renumera os identificadores não as quebra. Quando outro programa apagou ou alterou um objeto restrito, o CadCraft descarta as restrições dele ao abrir o arquivo e informa quantas. Um arquivo sem elas abre sem restrições.

Dados estendidos que uma rotina ou outro programa guarda em um objeto (textos, números, pontos, nomes de camadas, chaves de controle) são mantidos em DWG e DXF e gravados de volta, com os nomes de aplicativos que o arquivo registrou. {{cmd:XDLIST}} os mostra e {{cmd:XDATA}} os altera. Identificadores dentro de dados estendidos não são mantidos em um arquivo salvo, porque os identificadores são renumerados.

Um esboço exportado de um modelador de peças (`.json`) também abre: veja [Mover esboços de e para outros modeladores de peças](topic:solidworks-sketches).

## Ainda não disponível

- Multichamadas como objetos de multichamada em um DXF salvo (o R12 não tem nenhum: elas são salvas como o que desenham).
- Imagens em um DXF salvo (são salvas como seus quadros; o DWG as mantém como imagens), e máscaras de apagamento que escondem o que está sob elas.
- Salvar uma versão de DXF mais nova que a 2000.
- Salvamento na nuvem e sincronização entre computadores.

Veja [Ainda não implementado](topic:not-built-yet) para a lista completa.

## Empacotar um desenho, trazer dados GIS e prévias salvas

{{cmd:ETRANSMIT}} empacota o desenho aberto com os desenhos que ele vincula, suas imagens, bases PDF, fontes e tabela de estilos de plotagem em um único zip, com caminhos relativos, para enviar um trabalho adiante. {{cmd:GISIMPORT}} traz um shapefile ou um arquivo GeoJSON como pontos, polilinhas e polilinhas fechadas, com os atributos em camadas, dados estendidos ou atributos de bloco. Salvar coloca uma pequena imagem de prévia nos arquivos DWG (que não sejam da versão 2007) e nos arquivos DXF 2000 e posteriores, e {{cmd:PREVIEWFILE}} mostra as imagens salvas nos arquivos antes de você abri-los; Configurações, Arquivos desliga a imagem. O Studio também grava os arquivos de bloqueio `.dwl` e `.dwl2` que outros programas DWG usam ao lado de um DWG que ele abre, e informa quando outro programa está com o desenho ({{cmd:WHOHAS}}).
