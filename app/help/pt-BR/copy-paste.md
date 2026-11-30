---
title: Copiar, colar e duplicar
summary: Copie objetos para a área de transferência do CadCraft (e como imagem para outros programas), cole onde você clicar ou no mesmo lugar, duplique com o ponteiro e traga trabalho de outro desenho ou aba.
keywords: copiar, recortar, colar, colar no mesmo local, duplicar, área de transferência, copyclip, cutclip, pasteclip, pasteorig, copybase, ctrl c, ctrl v, ctrl x, ctrl d, entre desenhos, outra aba, ponto base
from: f648df5f
---

## O que você vai aprender

Como copiar objetos para a área de transferência e colá-los onde você clicar, colá-los nas suas próprias coordenadas, duplicá-los com o ponteiro, recortá-los e levá-los para outro desenho. Tudo isto também está no grupo {{ui:Editar}} da barra de ferramentas: {{ui:Copiar}}, {{ui:Colar}} e o menu {{ui:Mais}}.

## Copiar e colar onde você clica

1. Selecione os objetos: clique neles, ou arraste uma janela.
2. Pressione {{key:Mod+C}}, ou clique em {{ui:Copiar}} no grupo {{ui:Editar}}. A linha de comando informa quantos objetos foram copiados. Eles continuam selecionados.
3. Pressione {{key:Mod+V}}, ou clique em {{ui:Colar}}. A cópia aparece no cursor, pendurada pelo canto inferior esquerdo dos objetos copiados.
4. Clique onde esse canto deve ficar, ou digite um ponto como `2000,500` e pressione {{key:Enter}}. Snaps de objeto e o Orto funcionam normalmente.

Os objetos colados ficam selecionados, então você pode movê-los ou alterá-los imediatamente. Um {{key:Mod+Z}} desfaz a colagem inteira.

:::tip
Quer que a cópia fique pendurada em um ponto escolhido, como o canto de uma parede? Digite `COPYBASE`, clique no ponto base, selecione os objetos e pressione {{key:Enter}}. Ao colar, esse ponto é posicionado onde você clicar. Para pendurar cada cópia pelo centro em vez do canto inferior esquerdo, altere {{ui:Ponto de colagem}} em [Configurações do CadCraft](topic:settings).
:::

## Colar no mesmo local

Pressione {{key:Mod+Shift+V}}, ou escolha {{ui:Colar no mesmo local}} no menu {{ui:Mais}}. A cópia é inserida exatamente nas coordenadas de onde foi copiada, sem clique. Use para levar objetos para outro desenho no mesmo lugar, ou de uma folha para outra folha.

## Duplicar e mover

1. Selecione os objetos.
2. Pressione {{key:Mod+D}}, ou escolha {{ui:Duplicar e mover}} no menu {{ui:Mais}}.
3. Uma cópia fica sobre o original e acompanha o ponteiro. Clique onde ela deve ficar. Você também pode digitar um deslocamento como `@0,-600`, ou uma distância na direção do cursor.

{{key:Esc}} antes do clique não deixa nada para trás. A duplicação é um passo de desfazer e não usa a área de transferência.

## Recortar

Pressione {{key:Mod+X}}, ou escolha {{ui:Recortar}} no menu {{ui:Mais}}. Os objetos vão para a área de transferência e são apagados do desenho, em um único passo de desfazer. Cole-os de volta com {{key:Mod+V}} ou {{key:Mod+Shift+V}}.

## Entre desenhos e abas

A área de transferência mantém sua cópia quando você abre outro desenho, e ela é compartilhada por todas as abas do CadCraft neste navegador. Copie em uma aba e pressione {{key:Mod+V}} em outra.

- Os blocos usados pelos objetos vêm junto. Se o desenho em que você colar já tiver um bloco com o mesmo nome, a definição dele é usada, como faz o AutoCAD.
- As camadas usadas pelos objetos são adicionadas, com a cor e as configurações que tinham.
- A cópia não é reescalada quando os dois desenhos usam unidades diferentes: o CadCraft informa isso, e você pode usar {{cmd:SCALE}} depois.
- As viewports permanecem na folha; elas ficam de fora de uma cópia.

## Para outros programas

Cada cópia e cada recorte também colocam uma imagem vetorial (SVG) e uma imagem (PNG) dos objetos na área de transferência do sistema, ao lado dos dados próprios do CadCraft. Cole em um programa de escritório, de desenho ou de ilustração e você obtém o desenho como ele aparece: linhas com suas cores e espessuras, tracejados, linhas de hachura, preenchimentos sólidos e texto, com a ordem de desenho. A imagem é gerada da mesma forma que uma plotagem, então camadas desligadas ou configuradas para não exibir ficam de fora, e com {{cmd:FILL}} desligado os preenchimentos aparecem como contornos. São incluídos no máximo 20.000 objetos (a linha de comando informa quantos ficaram de fora); imagens e páginas de PDF da cópia não entram. Colar de volta no CadCraft ainda dá os objetos, não a imagem. <!-- ORS2.5 -->

:::note
O que a área de transferência do sistema aceita depende do navegador. O CadCraft pergunta a ela quais tipos (PNG, SVG e texto) aceita e grava esses; se ela recusar a imagem, a linha de comando informa isso e a cópia própria do CadCraft funciona como antes. O navegador pode pedir sua permissão na primeira vez. No CadCraft Studio, a mesma chamada vai para a visualização web do próprio Studio, que pode aceitar menos tipos que um navegador (PNG é o mais aceito); isso não foi verificado em todos os sistemas. Para colar algo de outro programa no CadCraft, copie uma imagem e use {{ui:Colar uma imagem}}; objetos de outro programa entram salvando como DWG ou DXF. Uma cópia muito grande pode ser grande demais para compartilhar entre abas; nesse caso, a linha de comando informa que só esta aba pode colá-la.
:::

## Erros comuns

- **{{key:Mod+V}} colou texto na linha de comando.** Você tinha digitado algo ali, então as teclas atuavam sobre o texto. Pressione {{key:Esc}} para limpar, depois pressione {{key:Mod+V}} de novo.
- **Nada aconteceu, e a barra de status pede para concluir o comando atual.** Outro comando está em execução. Pressione {{key:Esc}} primeiro.
- **A colagem caiu longe.** Ela fica pendurada pelo canto inferior esquerdo do que você copiou, que pode ser um objeto distante selecionado por engano. Use {{ui:Colar no mesmo local}}, ou copie com `COPYBASE`.
- **"Nada colado", com um motivo.** O que outra aba deixou na área de transferência não pôde ser lido (estava danificado, ou foi alterado manualmente). Copie os objetos de novo.

Veja a lista completa de teclas em [Teclado e mouse](topic:keyboard), e todos os prompts na [Referência de comandos](topic:commands#clipboard).
