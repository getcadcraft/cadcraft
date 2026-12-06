---
title: Definir a fonte e o tamanho do texto com estilos de texto
summary: Crie estilos de texto nomeados com uma fonte, altura, largura e inclinação, defina um como atual para novos textos, e altere um estilo para alterar todo texto que o usa.
keywords: estilo de texto, estilo, STYLE, ST, TEXTSTYLE, -STYLE, fonte, altura do texto, fator de largura, oblíquo, inclinação, alterar fonte, estilo padrão, aplicar estilo, DDSTYLE
from: ea5e8e87
---

## O que você vai fazer

Criar um estilo de texto chamado `Notas` com fonte e altura próprias, usá-lo para novos textos, e depois alterar o estilo para que cada nota que o usa mude de uma vez.

## Passos

1. Digite {{cmd:STYLE}} (`ST`) e pressione {{key:Enter}}, ou clique em {{ui:Estilo de texto}} na barra {{ui:Desenhar}}. A caixa {{ui:Estilo de texto}} lista os estilos do desenho. Todo desenho tem `Standard`.
2. Clique em {{ui:Novo…}}, digite `Notas` como nome do novo estilo e clique em {{ui:OK}}. A linha de status diz "Estilo de texto Notas criado e definido como atual."
3. Clique em {{ui:Fonte}} para abrir a lista de fontes. Ela sempre mostra todas as fontes, cada uma na sua própria face, seja qual for a configuração atual: {{ui:Embutidas}}, {{ui:Fontes SHX neste desenho}} (só quando você carregou alguma), {{ui:Fontes comuns}} e {{ui:Este computador}}. Clique em uma fonte, ou use {{key:Down}}, {{key:Up}} e {{key:Enter}}, ou digite as primeiras letras de um nome para ir até ele. {{key:Esc}} fecha a lista e não altera nada. Em um navegador que consegue ler as suas fontes, clique uma vez em {{ui:Mostrar as fontes do meu computador}} e permita; o CadCraft Studio as lista sem perguntar. Para qualquer outro nome, escolha {{ui:Outra...}} e digite-o. Defina {{ui:Altura (0 = perguntar a cada vez)}} como um número, como `2.5`, para que cada novo texto tenha essa altura. Deixe em `0` para ser perguntado a cada vez.
4. Defina {{ui:Fator de largura}} e {{ui:Ângulo oblíquo (°)}} se quiser letras mais estreitas, mais largas ou inclinadas. A linha de exemplo mostra o resultado.
5. Clique em {{ui:Fechar}}. Desenhe texto com {{cmd:TEXT}} ou {{cmd:MTEXT}}: o novo texto usa o estilo atual.
6. Para usar um estilo que você já criou, abra a caixa de novo, escolha-o na lista e clique em {{ui:Definir como atual}}.
7. Para aplicar um estilo a um texto já desenhado, selecione o texto, abra a caixa, escolha o estilo e clique em {{ui:Aplicar ao texto selecionado}}.

## Alterar um estilo depois

Altere a fonte, a altura, a largura ou a inclinação de um estilo na caixa e todo texto que o usa acompanha, em um só passo de desfazer ({{key:Mod+Z}}). A linha de status diz quantos textos acompanharam.

## Observações

- {{ui:Excluir}} recusa `Standard` e um estilo que ainda é usado por algum texto: altere esse texto para outro estilo primeiro.
- Os estilos são salvos na tabela STYLE do desenho, então arquivos DXF e DWG os mantêm.
- Na linha de comando, `-STYLE` faz o mesmo com opções (Atual, Novo, Fonte, Altura, Largura, Oblíquo, Excluir, Listar).
- Uma fonte que não está no computador que lê o desenho é mostrada em outra face.
- A caixa de texto de parágrafo ({{cmd:MTEXT}}) tem a mesma lista de fontes na sua linha de formatação.
