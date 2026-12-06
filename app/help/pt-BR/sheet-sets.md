---
title: Conjuntos de folhas
summary: Reúna folhas de vários desenhos em uma só lista numerada, preencha suas legendas a partir do conjunto, publique-as como um único PDF e arquive o conjunto como um zip.
keywords: conjunto de folhas, gerenciador de conjuntos de folhas, ssm, sheetset, ccsheets, dst, lista de folhas, índice de folhas, legenda, campos, publicar, renumerar, arquivar, etransmit, transmittal, subconjuntos, folha de rosto, lista de desenhos
from: 1223e30b
---

## O que você vai aprender

Como reunir folhas (layouts) de vários arquivos de desenho em um **conjunto de folhas**, numerá-las e dar-lhes títulos, fazer com que suas legendas sejam preenchidas para você, publicar o conjunto inteiro como um só PDF e empacotar tudo em um zip para enviar.

Um conjunto de folhas vive em um pequeno arquivo próprio, `<nome>.ccsheets`, na pasta que contém os desenhos. O arquivo do conjunto lista as folhas com caminhos a partir dessa pasta, então você pode mover ou copiar a pasta inteira.

:::note
Para abrir uma pasta para ler e gravar, é preciso Chrome ou Edge (eles podem deixar uma página trabalhar em uma pasta que você escolhe), ou o aplicativo para desktop. Outros navegadores abrem um conjunto somente para leitura: você pode vê-lo e publicá-lo, e o arquivo do conjunto é baixado em vez de salvo.
:::

## Iniciar um conjunto

1. Encontre a seção {{ui:Conjunto de folhas}} no painel esquerdo, e abra o seu menu {{ui:Conjunto}}. Digitar {{cmd:SHEETSET}} (ou `SSM`) também leva até lá.
2. Escolha {{ui:Novo conjunto…}}. Dê um nome ao conjunto e, se quiser, o nome e o número do projeto.
3. Escolha a pasta que contém os desenhos. O arquivo do conjunto é salvo ali.

Para abrir um conjunto depois, escolha {{ui:Abrir conjunto…}} e escolha a mesma pasta. Se a pasta tiver mais de um conjunto, o CadCraft pergunta qual.

## Adicionar folhas

1. Escolha {{ui:Adicionar folhas de um desenho…}} e escolha um dos desenhos da pasta.
2. O CadCraft lê esse desenho em segundo plano (ele não abre na tela) e lista as suas folhas. Marque as que quiser e clique em {{ui:OK}}.
3. Selecione uma folha e pressione {{key:F2}} (ou {{ui:Renomear e renumerar…}}) para dar a ela um número e um título, como `A-101` e `Planta baixa`.

{{ui:Nova folha a partir de modelo…}} cria um novo desenho a partir da folha de outro desenho (a legenda e as viewports dela), com o nome da nova folha, e a adiciona. O conjunto lembra o desenho que você usou como modelo.

## Organizar o conjunto

- **Subconjuntos** agrupam folhas, como Arquitetura › Plantas: selecione onde deve ir e escolha {{ui:Novo subconjunto…}}.
- **Ordem**: arraste uma folha para outro lugar na lista, ou sobre um subconjunto para movê-la para lá. Pelo teclado, selecione-a e pressione {{key:Alt+Up}} ou {{key:Alt+Down}}.
- **Abrir uma folha**: clique duas vezes nela (ou pressione {{key:Enter}}). O seu desenho abre em sua própria guia, nessa folha.
- **Remover**: selecione-a e pressione {{key:Delete}}. O próprio desenho não é alterado.
- **Desfazer**: {{ui:Desfazer alteração do conjunto}} e {{ui:Refazer alteração do conjunto}} percorrem o que você alterou no conjunto.
- **Renumerar**: {{ui:Renumerar folhas…}} numera todas as folhas, ou as de um subconjunto, na ordem da lista: um prefixo, um início e um passo (`A-` e `101` dão A-101, A-102 …).

Cada alteração é salva no arquivo do conjunto imediatamente.

## Numerar folhas a partir dos seus campos

Em vez de numerar as folhas à mão, deixe uma regra montar cada número a partir dos campos da folha, para que uma folha que passa para outro pavimento ou outra disciplina receba o seu novo número sozinha.

1. Dê a cada folha os seus campos: selecione-a, clique em {{ui:Renomear…}} e, em {{ui:Campos desta folha}}, escreva um por linha, por exemplo `DISCIPLINA = A` e `PAVIMENTO = 1`. Um campo que todo o conjunto compartilha (digamos `DISCIPLINA = A`) pode ir nas {{ui:Propriedades…}} do conjunto.
2. Abra o menu do painel e clique em {{ui:Regra de numeração…}}.
3. Escreva a regra, por exemplo `{DISCIPLINA}-{PAVIMENTO}{SEQ:2}`. `{SEQ}` conta de um em um entre as folhas cujos outros campos têm o mesmo valor, então o pavimento 1 recebe A-101, A-102 e o pavimento 2 recomeça em A-201. `{SEQ:2}` escreve com dois dígitos; `{SUBCONJUNTO}` é o nome do subconjunto em que uma folha está.
4. Escolha o que acontece quando um campo muda: {{ui:Renumerar as folhas}} mantém os números seguindo a regra após cada alteração; a outra escolha os numera uma vez, agora.

A regra é salva no arquivo do conjunto. Enquanto ele renumera sozinho, altere os campos de uma folha em vez do seu número.

## Preencher legendas a partir do conjunto

Uma legenda recebe o seu texto do conjunto quando os seus atributos são marcados com o nome de um campo:

| Etiqueta | O que mostra |
|---|---|
| `SHEETNUMBER` (ou `SHEET_NO`, `DWG_NO`) | O número da folha |
| `SHEETTITLE` (ou `TITLE`, `SHEET_TITLE`) | O título da folha |
| `SHEETDESC` | A descrição da folha |
| `PROJECTNAME` (ou `PROJECT`) | O nome do projeto |
| `PROJECTNUMBER` (ou `PROJECT_NO`, `JOB_NO`) | O número do projeto |
| `SHEETSETNAME` | O nome do conjunto |
| `SHEETINDEX`, `SHEETCOUNT` | "3 de 12", e 12 |
| Os seus próprios, como `CLIENT` | O que você escreveu para ele em {{ui:Campos do conjunto…}} |

{{ui:Campos do conjunto…}} guarda o nome e o número do projeto e os seus próprios campos, um por linha, como `NOME = valor`.

{{ui:Atualizar desenhos}} grava os números, os títulos e os campos nas legendas de todos os desenhos do conjunto, e renomeia a guia de layout de cada folha conforme o conjunto indica (por padrão número e título, como `A-101 Planta baixa`; {{ui:Campos do conjunto…}} › {{ui:Nomes das guias de layout}} muda isso). Cada desenho é salvo no lugar, no seu próprio formato e versão. Depois que você renumerar ou renomear folhas, execute de novo e as guias e as legendas acompanham.

## Uma lista de folhas na folha de rosto

Selecione a folha de rosto na lista e escolha {{ui:Colocar a lista de folhas nesta folha}}. Uma tabela de todas as folhas (número e título, sob o seu subconjunto) é colocada no canto superior esquerdo da folha. {{ui:Atualizar desenhos}} e {{ui:Publicar em PDF}} a mantêm atualizada. É um só bloco, `CC_SHEETLIST`: mova-o como qualquer referência de bloco.

## Alterar várias folhas de uma vez

Clique em uma folha, depois **Shift+clique** em outra para pegar todas as folhas entre elas (na ordem que a árvore mostra), ou **Ctrl+clique** (Cmd+clique em um Mac) para acrescentar ou tirar uma. Pelo teclado: **Shift+Seta** estende a seleção, **Ctrl+A** pega todas as folhas do subconjunto em que você está, **Esc** volta a uma só folha. Shift+clique em um subconjunto seleciona as suas folhas. O rodapé do painel diz quantas estão selecionadas, por exemplo "12 selecionadas".

Com várias folhas selecionadas, o menu age sobre todas como um só passo que você pode desfazer:

- {{ui:Renomear e renumerar…}} (ou F2, ou Enter) abre uma só janela para todas, com o título "12 folhas". Um campo que tem o mesmo valor em todas as folhas mostra esse valor; um campo que difere mostra *Varia* e só é alterado se você digitar nele. Título, descrição, revisão, data de emissão, desenhado por, verificado por e os seus próprios campos podem ser alterados; o número, o arquivo e o layout não podem, porque cada folha tem o seu. Para dar o seu próprio campo a todas as folhas, escreva `FASE = Licitação` na lista; para retirá-lo de todas, escreva `FASE =` sem nada depois do sinal.
- {{ui:Renumerar folhas…}} oferece *As folhas selecionadas*: elas são numeradas na ordem da árvore. Se um número já for usado por uma folha fora da seleção, nada muda, e o histórico nomeia essa folha.
- {{ui:Mover folhas selecionadas para um subconjunto…}} e {{ui:Remover}} as movem ou removem em conjunto. Remover deixa os desenhos em paz.
- {{ui:Publicar somente as folhas selecionadas}} gera um PDF apenas com essas páginas.

Uma legenda mostra os campos por meio de atributos marcados com `CHECKEDBY` (também `CHECKED_BY`), `DRAWNBY`, `REVISION` e `DATE`; {{ui:Atualizar desenhos}} os grava.

## Publicar o conjunto

{{ui:Publicar em PDF}} gera um PDF com uma página por folha, na ordem do conjunto, em cada tamanho de papel da folha, com um marcador por folha ("A-101 — Planta baixa"). Com um subconjunto selecionado, o CadCraft pergunta se deve publicar apenas esse subconjunto. As legendas no PDF são preenchidas a partir do conjunto mesmo antes de você atualizar os desenhos; os próprios desenhos não são alterados ao publicar. O PDF é baixado.

{{ui:Publicar em DWG…}} grava cada folha como um DWG próprio (DWG 2018): o modelo e aquela folha, com a legenda preenchida a partir do conjunto, nomeado pelo seu número e título (`A-101 Planta baixa do Pavimento 1.dwg`). Escolha {{ui:DWG}}, ou {{ui:DWG + PDF}} para o PDF do conjunto ao lado deles. Um `publish.json` lista cada arquivo com o seu tamanho e SHA-256. Quando a pasta do conjunto pode ser gravada (CadCraft Studio, ou uma pasta que você escolheu no navegador), os arquivos vão para uma pasta `<nome do conjunto> - publicado`; caso contrário, são baixados como um zip. As [substituições de classe](topic:viewport-overrides) das viewports vêm junto em cada DWG.

## Arquivar o conjunto

{{ui:Arquivar como zip}} empacota o arquivo do conjunto, cada desenho que ele usa e o que esses desenhos vinculam (desenhos vinculados, e os deles em seguida, e imagens), mantendo as suas pastas, mais um `Transmittal.txt` que lista cada arquivo. Um vínculo que não está na pasta do conjunto é listado ali como ausente. Os vínculos são encontrados pelo seu caminho a partir do desenho, depois pelo nome do arquivo em qualquer lugar da pasta.

## O arquivo do conjunto

O arquivo `.ccsheets` é JSON que você pode ler em qualquer editor de texto:

```
{
  "format": "cadcraft-sheetset", "version": 1,
  "name": "Clínica Riverside",
  "properties": { "PROJECTNAME": "Clínica Riverside", "PROJECTNUMBER": "2026-014" },
  "layoutNames": "number-title",
  "sheets": [],
  "subsets": [ { "id": "plans", "name": "Plantas", "sheets": [
    { "id": "p1", "file": "plans/Pavimento 1.dwg", "layout": "A-101 Planta baixa do Pavimento 1", "number": "A-101", "title": "Planta baixa do Pavimento 1" }
  ] } ]
}
```

Os caminhos são relativos à pasta do conjunto, com `/` entre as pastas. O CadCraft verifica o arquivo ao abri-lo: um caminho absoluto, uma folha sem arquivo ou layout, ou um texto que não é simples é deixado de fora, e o histórico informa isso.

## Solução de problemas

| O que você vê | Por quê | O que fazer |
|---|---|---|
| "Esta pasta é somente leitura aqui" | O navegador não consegue gravar em uma pasta | Use Chrome ou Edge, ou o aplicativo para desktop; enquanto isso, {{ui:Baixar o arquivo do conjunto}} mantém as suas alterações |
| Uma folha fica de fora do PDF: "não tem um layout chamado …" | O layout da folha foi renomeado ou removido no seu desenho | Abra o desenho e confira as suas guias; remova a folha e adicione-a de novo |
| Uma legenda fica vazia | Os seus atributos têm outras etiquetas | Renomeie as etiquetas dos atributos para os nomes de campo acima (BEDIT) |
| "já tem um layout chamado … então a guia não foi renomeada" | Duas folhas de um mesmo desenho receberiam o mesmo nome de guia | Dê a uma delas outro número ou título |
