---
title: Histórico: versões e o que mudou
summary: Veja as versões de um desenho (cópias que o Studio guarda ao salvar, e as da nuvem), dê um nome a uma delas, abra ou restaure uma, e compare duas com o que mudou mostrado em cor.
keywords: nomear versão, versão nomeada, marco, renomear versão, histórico, versões, histórico de versões, restaurar, versão anterior, desfazer um salvamento, comparar, comparar desenhos, dwgcompare, alterações, adicionado, removido, alterado, instantâneo, cópia de segurança, versões da nuvem
from: e5912483
---

## O que você vai fazer

Olhar uma versão anterior de um desenho, e uma lista do que é diferente de agora: o que foi adicionado, o que foi removido e o que foi alterado, marcado em cor no desenho.

## Abrir o Histórico

Digite `HISTORY` (ou `HIST`) e pressione {{key:Enter}}, ou escolha {{ui:Histórico…}} no menu {{ui:Mais}} do grupo {{ui:Vista}}. O painel abre ao lado do desenho e permanece aberto enquanto você trabalha, então você pode mover e ampliar o desenho com as cores nele.

O Histórico funciona no CadCraft Studio. Em um navegador, o painel apenas informa isso.

## De onde vêm as versões

- **Neste computador.** Cada vez que você abre um desenho a partir de um arquivo no Studio, e cada vez que o salva, o Studio guarda uma cópia do arquivo no próprio armazenamento neste computador. A primeira cópia é {{ui:Como foi aberto}}: o arquivo como era antes do seu primeiro salvamento por cima. O Studio guarda as 25 cópias mais recentes de cada desenho, e as mais antigas saem primeiro quando todas as cópias juntas passam de 400 MB. Um salvamento que não muda nada não guarda nada. Nada é enviado.
- **Na nuvem.** Quando você abre um desenho dos seus arquivos da nuvem no Studio, o painel também lista {{ui:Na nuvem}}: cada versão que a nuvem guarda, com seu número, quem a salvou e a nota. O painel apenas lê essas versões. O CadCraft ainda não envia os seus salvamentos para a nuvem, então estas são as versões salvas a partir de outros dispositivos e da web. Entre de novo no Studio se ele disser que o login expirou.

Um desenho que você ainda não salvou não tem cópias: salve-o primeiro.

## Nomear uma versão

Uma versão que você nomeia é uma que você pode encontrar, comparar e restaurar depois pelo nome.

- Para nomear o desenho como ele está agora, digite um nome em {{ui:Nomear este desenho como ele está agora}} (por exemplo, Emitido para licença) e clique em {{ui:Manter com este nome}}. Se o desenho for igual à cópia mais recente, essa cópia recebe o nome; se você o alterou desde então, o Studio guarda uma nova cópia com o nome. Isso exige um desenho que tenha um arquivo no Studio: salve-o primeiro.
- Para nomear uma versão na lista, clique em {{ui:Nomear}} nela, digite o nome e clique em {{ui:Salvar nome}}. {{ui:Renomear}} altera um nome; {{ui:Remover nome}} o tira. Remover um nome nunca remove a versão: ela continua no Histórico como qualquer outra.
- Um nome aparece no lugar de "Salvo aqui", e em {{ui:Comparar com}}, para que você possa comparar duas versões nomeadas: escolha uma em {{ui:Comparar com}}, depois clique em {{ui:Comparar}} na outra. {{ui:Mostrar somente versões nomeadas}} oculta o restante da lista.
- O Studio descarta as cópias sem nome mais antigas quando passam dos limites de 25 cópias e 400 MB, mas nunca descarta uma cópia nomeada por causa desses limites. Uma cópia que perde o nome volta a ficar dentro dos limites.
- Os nomes têm no máximo 80 caracteres, em uma linha.
- As versões da nuvem também podem ser nomeadas. A nuvem guarda o nome junto com a versão, então todo computador e todo membro da equipe que pode ver o desenho o vê. Nomear exige permissão para alterar o desenho: quem só pode vê-lo vê os nomes, mas não consegue defini-los. Se a nuvem não estiver acessível quando você nomear uma, o nome fica à espera neste computador, a linha diz isso, e o Histórico o envia na próxima vez que abrir online.

## Abrir ou restaurar uma versão

- {{ui:Abrir}} coloca essa versão em uma guia própria. Seu desenho não é tocado.
- {{ui:Restaurar}} substitui este desenho por essa versão. Ele pergunta antes. O Studio guarda uma cópia do desenho como ele está agora no Histórico (marcada como {{ui:Antes de uma restauração}}) antes de fazer isso, e nada é gravado no arquivo até você salvar. Uma restauração não pode ser desfeita com {{key:Mod+Z}}; use essa cópia.

## Comparar

1. Clique em {{ui:Comparar}} em uma versão. Ela é comparada com {{ui:O desenho como ele está agora}}; para compará-la com outra versão, escolha essa outra antes em {{ui:Comparar com}}.
2. Leia o resultado abaixo da lista: quantos objetos foram adicionados, removidos e alterados, e uma lista deles. Clique em um item da lista para levar a vista até ele.
3. No desenho:
   - objetos em **verde** foram adicionados,
   - objetos em **vermelho** foram removidos (estão apenas na versão mais antiga),
   - objetos em **laranja** foram alterados: a nova forma é sólida e a antiga tracejada.
4. {{ui:Mostrar no desenho}} liga e desliga as cores; {{ui:Limpar as cores}} tira o resultado. Fechar o painel também as limpa.

A lista diz o que mudou em um objeto alterado: seu texto, se foi movido, sua forma, sua camada, cor, tipo de linha ou espessura de linha. Cada folha é comparada separadamente; as cores aparecem na folha que está aberta.

:::note
Um desenho não tem um número duradouro para cada objeto, então o CadCraft associa os objetos pelo que eles são: o mesmo objeto nos dois lados fica sem alteração; um objeto do mesmo tipo e camada que está dentro do próprio tamanho de um antigo é o mesmo objeto, alterado; o que sobra é adicionado ou removido. Um objeto movido para muito longe do lugar onde estava aparece como removido em um lugar e adicionado no outro. Uma referência de bloco conta o conteúdo do seu bloco.
:::

## Erros comuns

- **"Ainda não há cópias."** O Studio guarda uma cópia a cada abertura e salvamento de um desenho que tem um arquivo neste computador. Um desenho aberto em uma guia do navegador, ou nunca salvo, não tem nenhuma.
- **A lista da nuvem não aparece.** Ela surge para um desenho aberto da nuvem no Studio; um arquivo aberto do disco não é um desenho da nuvem.
- **Tudo parece alterado.** Duas versões salvas por programas diferentes gravam o mesmo desenho de maneiras diferentes (nomes de blocos anônimos, arredondamentos). Compare versões salvas pelo CadCraft.
