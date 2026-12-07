---
title: Teclado e mouse
summary: Cada tecla, ação do mouse e tecla da linha de comando no aplicativo de desenho CadCraft, como o código as trata.
keywords: teclado, atalhos, teclas, mouse, roda, deslocar, zoom, clique com o botão direito, botão do meio, f3, f7, f8, ctrl, tecla de comando, teclas de atalho, copiar, recortar, colar, duplicar, área de transferência, selecionar tudo
from: 42bc8877
---

Os atalhos são mostrados para o seu computador. Em um Mac, todo atalho {{key:Mod}} abaixo usa a tecla Command, e a tecla Control também funciona. Como as teclas são escritas, e como usar as teclas F em um Mac, está em [Teclas, mouses e trackpads](common:keys).

## Digitar comandos

| Tecla | O que faz |
|---|---|
| Qualquer letra, dígito ou símbolo | Vai para a linha de comando, onde quer que o ponteiro esteja, a menos que uma caixa em um painel tenha o cursor |
| {{key:Enter}} | Envia o que você digitou. Em um prompt vazio: repete o último comando, encerra um comando, finaliza uma seleção, ou aceita o padrão em `<…>` |
| {{key:Space}} | O mesmo que {{key:Enter}}, exceto enquanto o CadCraft pede texto (texto, nomes de blocos, texto de cota), onde digita um espaço |
| {{key:Esc}} | Cancela o comando. Sem comando em execução: cancela um movimento de grip ou uma caixa de seleção, depois limpa a seleção |
| {{key:Tab}} | Aceita o comando sugerido mostrado à direita da linha de comando. Sem nada digitado e com o ponteiro sobre objetos sobrepostos: destaca o próximo deles (clique para escolhê-lo) |
| {{key:Up}} {{key:Down}} | Percorre as linhas que você digitou antes (as últimas 100) |

## Desenho e edição

| Tecla | O que faz |
|---|---|
| {{key:Mod+Z}} | Desfaz o último comando |
| {{key:Alt+M}} | Abre o [menu de marcação](topic:marking-menu), se você o ativou em Configurações |
| {{key:Mod+Y}} ou {{key:Mod+Shift+Z}} | Refaz |
| {{key:Mod+A}} | Seleciona todo objeto que você pode editar na guia aberta ({{cmd:SELECTALL}}). Se você digitou algo na linha de comando, seleciona esse texto em vez disso |
| {{key:Delete}} | Apaga os objetos selecionados ({{cmd:ERASE}}), a menos que você tenha digitado algo na linha de comando |
| {{key:Backspace}} | Apaga os objetos selecionados quando a linha de comando não tem o cursor; na linha de comando apaga o que você digitou |
| {{key:Esc}} | Sem comando em execução: limpa a seleção ({{cmd:DESELECT}}) |
| {{key:Mod+S}} | Salva uma cópia no formato do desenho (DWG ou DXF) |
| {{key:Mod+Shift+S}} | Salvar como: escolha DWG ou DXF, depois salve uma cópia |
| {{key:Mod+O}} | Abre um DWG ou DXF |
| {{key:Mod+P}} | Plota em PDF |

Desfazer, refazer, selecionar tudo e plotar não fazem nada enquanto um comando está em execução: pressione {{key:Esc}} antes.

## Copiar, recortar e colar

| Tecla | O que faz |
|---|---|
| {{key:Mod+C}} | Copia a seleção para a área de transferência ({{cmd:COPYCLIP}}). Nada selecionado: o CadCraft pede objetos |
| {{key:Mod+X}} | Recortar: copia a seleção e depois a apaga ({{cmd:CUTCLIP}}) |
| {{key:Mod+V}} | Colar: a cópia segue o cursor; clique, ou digite um ponto, para posicioná-la ({{cmd:PASTECLIP}}) |
| {{key:Mod+Shift+V}} | Colar no mesmo lugar: nas coordenadas de onde foi copiada ({{cmd:PASTEORIG}}) |
| {{key:Mod+D}} | Duplicar: uma cópia da seleção se move com o ponteiro; clique para posicioná-la, {{key:Esc}} não deixa nada ({{cmd:DUPLICATE}}) |

As mesmas ações estão no grupo {{ui:Editar}} da barra de ferramentas ({{ui:Copiar}}, {{ui:Colar}}) e no seu menu {{ui:Mais}}. Enquanto outro comando estiver em execução, termine-o ou pressione {{key:Esc}} antes; pressionar {{key:Mod+V}} ou {{key:Mod+D}} de novo enquanto uma cópia segue o cursor recomeça. Quando você digitou algo na linha de comando, ou um comando está pedindo texto, essas teclas copiam, recortam e colam esse texto. Veja [Copiar, colar e duplicar](topic:copy-paste).

## Alternâncias

| Tecla | Alternância | Botão da barra de status |
|---|---|---|
| {{key:F3}} | Encaixes de objeto ligados ou desligados | {{ui:Encaixe}} |
| {{key:F7}} | Grade ligada ou desligada | {{ui:Grade}} |
| {{key:F8}} | Orto ligado ou desligado | {{ui:Orto}} |
| {{key:F10}} | Rastreamento polar ligado ou desligado | {{ui:Polar}} |
| {{key:F11}} | Rastreamento de encaixe a objeto ligado ou desligado | {{ui:Rastrear}} |
| {{key:F12}} | Entrada dinâmica ligada ou desligada | {{ui:Dinâm}} |

:::mac
Em um Mac, F3, F7 e F8 costumam ser o Controle de Missão e as teclas de mídia. Mantenha **fn** com elas, ou ative as teclas de função padrão em Ajustes do Sistema, como descrito em [Teclas, mouses e trackpads](common:keys). Os botões da barra de status sempre funcionam.
:::

:::firefox
F7 no Firefox também pode perguntar se você quer ativar a navegação com cursor. Escolha **Não**, e use o botão {{ui:Grade}} se ele continuar perguntando.
:::

## Ajuda

| Tecla | O que faz |
|---|---|
| {{key:F1}} | Abre ou fecha esta ajuda, ao lado do desenho. Funciona mesmo enquanto um comando está em execução, e nunca chega à linha de comando. |
| {{key:Esc}} | Com o cursor no painel de ajuda: limpa a busca, ou fecha o painel |

O botão {{ui:Ajuda}} na barra no topo faz o mesmo que {{key:F1}}. Enquanto você digita na caixa de busca da ajuda, nada chega à linha de comando. Clique no desenho para devolver as teclas ao CadCraft; o painel permanece aberto ao lado dele.

:::mac
Em um teclado de Mac, mantenha **fn** pressionada e aperte F1, ou clique em {{ui:Ajuda}}.
:::

## Tela

| Tecla | O que faz |
|---|---|
| {{key:Ctrl+Shift+F}} | Alterna entre normal, tela cheia e tela cheia com as barras ocultas. Usa a tecla Control em todos os computadores, inclusive no Mac. |
| {{key:Left}} {{key:Right}} | Com uma guia sob o desenho em foco: a guia anterior ou a próxima |

Em tela cheia, o navegador pode usar o primeiro {{key:Esc}} para sair da tela cheia. Pressione {{key:Esc}} de novo para cancelar um comando.

## Caixas de diálogo

| Tecla | O que faz |
|---|---|
| {{key:Esc}} | Fecha a caixa de diálogo ({{ui:Plotar em PDF}}, ou uma pergunta como "Alterações não salvas", onde significa {{ui:Cancelar}}) |
| {{key:Tab}} | Move entre as configurações e os botões da caixa de diálogo |

Enquanto uma caixa de diálogo está aberta, as teclas do desenho ficam desligadas.

## Campos de painel

Em uma caixa do painel direito ou esquerdo:

| Tecla | O que faz |
|---|---|
| {{key:Enter}} | Aplica o valor e sai da caixa |
| {{key:Esc}} | Devolve o valor antigo e sai da caixa |
| {{key:Tab}} | Aplica e vai para a próxima caixa |

Enquanto uma caixa tem o cursor, as letras são digitadas nela, não na linha de comando.

## Mouse

| Ação | O que faz |
|---|---|
| Clique | Escolhe um ponto quando um comando pede um; escolhe um objeto quando pede objetos; caso contrário, seleciona um objeto, ou um grip |
| Shift+clique | Remove um objeto selecionado da seleção (com {{ui:Clicar em objetos}} definido como {{ui:Substitui a seleção}} em [Configurações](topic:settings): adiciona-o). Ao escolher um ponto: ignora os encaixes a objetos para esse clique |
| Clique em espaço vazio, depois clique de novo | Uma caixa de seleção: da esquerda para a direita é uma janela, da direita para a esquerda um cruzamento |
| Arraste em espaço vazio | Um laço: começar indo para a direita é uma janela, para a esquerda um cruzamento; {{key:Space}} enquanto arrasta alterna entre janela, cruzamento e cerca; {{key:Esc}} o solta (LASSOMODE 0, ou Configurações, faz voltar a ser o retângulo) |
| Arraste por peças em APARAR ou ESTENDER | Apara (ou estende) cada peça que o caminho cruza; mantenha {{key:Shift}} para o outro |
| Arraste um grip | Move o grip (ou clique no grip e depois onde ele deve ir) |
| Clique duas vezes em um texto | Seleciona-o e coloca o cursor na sua caixa {{ui:Texto}} no painel direito |
| Clique com o botão direito | Enter. Durante um movimento de grip ou uma caixa de seleção: cancela |
| Arraste com o botão direito | Desloca |
| Roda | Amplia e reduz em torno da mira |
| Arraste com a roda (botão do meio) | Desloca |
| Clique duas vezes na roda | Amplia para o desenho inteiro (extensão) |
| Solte um DWG ou DXF sobre o desenho | Abre-o |

Em um trackpad ou em uma tela sensível ao toque, veja [Mouse, trackpad e toque](topic:mouse-trackpad-touch).

## Teclas que o navegador mantém

{{key:Mod+N}}, {{key:Mod+W}} e {{key:Mod+T}} sempre pertencem ao navegador. O CadCraft não as usa: use {{ui:Novo}} ou digite `NEW` para um novo desenho. A área de transferência do CadCraft é própria: {{key:Mod+C}} e {{key:Mod+V}} copiam objetos entre desenhos e guias do CadCraft, não de ou para outros programas.

:::mac
Se {{key:Mod+Y}} abrir o histórico do seu navegador em vez de refazer, use {{key:Mod+Shift+Z}} ou o botão {{ui:Refazer}}.
:::

## Onde está o Mover

Mover é o comando `MOVE` (tecla {{key:M}}): escolha os objetos, depois um ponto-base e um segundo ponto ou uma distância digitada. `ALIGN` e `DISTRIBUTE` também estão aqui. O BimCraft usa os mesmos nomes para as mesmas tarefas em elementos de construção, mas o {{key:M}} dele é Medir: o Mover dele é {{key:Shift+M}}.
