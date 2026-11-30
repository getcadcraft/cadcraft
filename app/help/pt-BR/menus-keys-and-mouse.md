---
title: Menus, teclas e mouse
summary: Escolha um estilo de menu que combine com a sua forma de trabalhar, dê a qualquer comando sua própria tecla ou uma tecla que digita um comando, mova comandos entre guias da faixa de opções e defina o que a roda e os botões do mouse fazem.
keywords: estilo de menu, menus, faixa de opções, barra de ferramentas, linha de comando, atalhos de teclado, teclas de atalho, atalhos, personalizar, redefinir, reatribuir, atalhos, teclas de texto, mouse, roda, inverter, direção do zoom, botão do meio, botão direito, deslocar, exportar, importar, alternar, familiar, desenho clássico
from: c3b3c4e0
---

Os comandos do CadCraft são os mesmos, qualquer que seja o caminho para chegar a eles, e a linha de comando sempre está ali com seus aliases (`L`, `C`, `TR` …). Um **estilo de menu** decide apenas onde ficam os botões na tela, como se chamam ali e quais teclas os executam. Escolha um em {{ui:Configurações}} ({{key:Mod+,}}) › {{ui:CadCraft}} › {{ui:Menus, teclas e mouse}}; a mudança é imediata, e este navegador a lembra.

## Os três estilos

| Estilo | O que você tem |
|---|---|
| {{ui:CadCraft}} | A barra de ferramentas própria do CadCraft: Arquivo, Editar, Vista, Desenhar, Modificar, Paredes, Anotar, Paramétrico, Blocos e Folhas, cada um com um menu {{ui:Mais}}. O início. |
| {{ui:Desenho clássico}} | Uma faixa de opções disposta como os programas clássicos de desenho 2D dispõem as suas: um menu {{ui:Arquivo}} e botões rápidos, depois as guias {{ui:Início}} (Desenhar, Modificar, Anotação, Camadas, Bloco, Propriedades, Utilitários, Área de transferência), {{ui:Inserir}}, {{ui:Anotar}}, {{ui:Paramétrico}}, {{ui:Vista}}, {{ui:Gerenciar}}, {{ui:Saída}} e {{ui:3D}}. Digite os comandos como sempre. O botão do meio desloca a vista; um clique com o botão direito é {{key:Enter}}, e arrastar com o botão direito não faz nada. |
| {{ui:Faixa de opções}} | Uma faixa de guias simples de tarefas: {{ui:Desenhar}}, {{ui:Modificar}}, {{ui:Anotar}}, {{ui:Paramétrico}}, {{ui:Blocos}}, {{ui:Folhas}}, {{ui:Vista}}, {{ui:3D}} e {{ui:Ferramentas}}, com um menu {{ui:Arquivo}} e botões rápidos à direita. Os botões do meio e da direita deslocam, como no estilo próprio do CadCraft. |

Todo estilo mantém as teclas do CadCraft: {{key:Mod+Z}}, {{key:Mod+Y}}, {{key:Mod+S}}, {{key:Mod+Shift+S}}, {{key:Mod+O}}, {{key:Mod+P}}, {{key:Mod+C}}, {{key:Mod+X}}, {{key:Mod+V}}, {{key:Mod+D}}, {{key:Mod+A}}, e {{key:F3}}, {{key:F7}}, {{key:F8}}, {{key:F10}}, {{key:F11}}, {{key:F12}} para os auxílios de desenho. Letras nunca são teclas de atalho: o CadCraft as digita na linha de comando.

A faixa também contém as ferramentas do painel de Camadas e os auxílios de desenho da barra de status. A guia {{ui:3D}} é preenchida depois que a guia 3D abaixo do desenho foi aberta; uma ferramenta 3D escolhida na guia Modelo abre primeiro a guia 3D, e uma ferramenta 2D escolhida na guia 3D volta primeiro para a guia Modelo.

:::tip
Uma tecla que pertence ao layout próprio do CadCraft, mas que seu estilo atribuiu a outro comando, não faz nada, e a barra de status informa para onde o comando dela foi ("Em Minhas teclas, Orto é Ctrl+Alt+O"). {{key:Delete}}, {{key:Esc}}, {{key:Enter}}, {{key:Tab}}, {{key:Space}} e as setas sempre mantêm o seu significado. Enquanto um comando roda, ou enquanto letras são digitadas na linha de comando, as teclas pertencem à linha de comando.
:::

## Fazer do seu jeito

1. Escolha o estilo mais próximo do que você quer, depois clique em {{ui:Personalizar…}}.
2. Em {{ui:Teclas e menus}}, encontre um comando (a caixa de busca ajuda). {{ui:Adicionar uma tecla}} e pressione a tecla. Clique em uma tecla para removê-la.
3. Com uma faixa, {{ui:Onde fica}} move o comando para outra guia e painel, para o menu {{ui:Arquivo}}, ou para {{ui:Só por teclas}}.
4. Em {{ui:Mouse}}, defina a roda e os botões que deslocam o desenho.
5. Dê um nome a ele e clique em {{ui:Salvar}}.

Salvar um estilo integrado cria a sua própria cópia ("Meu Desenho clássico"); o integrado nunca muda. Uma tecla atribuída a dois comandos aparece em vermelho e precisa ser corrigida antes de você salvar.

## Teclas que digitam um comando

{{cmd:SHORTCUTS}} (Vista › Mais › {{ui:Atalhos de teclado…}}) dá a uma tecla uma linha de comando inteira, como {{key:Ctrl+Alt+L}} para `LINE` ou {{key:F9}} para `ZOOM E`. Essas teclas pertencem ao estilo em uso: na primeira vez que esta versão abre, as teclas que você criou em uma versão anterior são levadas para o seu próprio estilo "Minhas teclas do CadCraft", uma única vez, e funcionam como antes. Exportar o estilo as leva junto.

## Mouse

- **Roda do mouse**: {{ui:Rolar para cima aproxima}} (o início) ou {{ui:Rolar para cima afasta}}, e a velocidade. Um gesto de pinça no trackpad sempre amplia no sentido em que os dedos se movem.
- **Deslocar o desenho com**: o botão do meio, o botão direito, ou ambos. Um clique com o botão direito sem arrastar é sempre {{key:Enter}}. O botão esquerdo sempre escolhe e desenha no CadCraft, então marcá-lo não altera nada aqui.
- **Arrastar nas vistas 3D**: a guia 3D mantém seus próprios botões em todos os estilos (o esquerdo orbita, o do meio e o direito deslocam).

## Levar com você

{{ui:Exportar}} salva o estilo em uso como um pequeno arquivo `.ccinput.json`; {{ui:Importar…}} adiciona um, de outro computador ou de um colega. Um arquivo importado só pode apontar para os comandos do próprio CadCraft: o que houver além disso é deixado de fora e contado na barra de status. {{ui:Excluir este estilo}} remove um dos seus.

:::note
Estas configurações permanecem neste navegador. {{ui:Usar este estilo em todos os aplicativos}} sob os cartões de estilo faz todo aplicativo abrir no estilo correspondente (a própria barra de ferramentas, uma faixa ou o Desenho clássico), com as alterações que você fez em cada aplicativo. O CadCraft não tem um estilo de barra de menus: quando a barra de menus de outro aplicativo é escolhida para todos os aplicativos, o CadCraft mantém a própria barra de ferramentas.
:::

Relacionados: [Teclado e mouse](topic:keyboard) · [Configurações do CadCraft](topic:settings) · [Vindo de outro software de desenho](topic:coming-from) · [Aliases de comandos](topic:command-aliases)
