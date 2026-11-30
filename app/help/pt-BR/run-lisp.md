---
title: Executar rotinas LISP
summary: O que o LISP do CadCraft executa (funções, prompts, comandos, objetos, diálogos, objetos vla), como digitar LISP na linha de comando e o que ainda não tem.
keywords: lisp, rotina, lsp, dcl, diálogo, comando, defun, entget, ssget, vla, vlax, vl, getpoint, erro, compatibilidade, o que funciona
from: 336e83bb
---

## O que você vai aprender

O que esperar ao carregar uma rotina LISP escrita para outro programa CAD: quais partes são executadas no CadCraft e o que ainda não existe.

O CadCraft tem seu próprio LISP. Ele foi escrito a partir da referência pública do AutoLISP, não do programa de ninguém, então a maioria das rotinas escritas para o AutoCAD funciona sem alterações. Quando algo falta, a linha de comando nomeia a função, para que você distinga uma lacuna do CadCraft de um erro na rotina.

## Digitar LISP na linha de comando

Digite uma expressão que comece com `(` e pressione {{key:Enter}}: `(+ 1 2)` mostra `3`. `!nome` mostra o valor de uma variável. Uma expressão que ainda não fechou espera a próxima linha.

Em um prompt, uma expressão responde a ele: em "Especifique o raio", digite `(* 2 12.5)` para 25.

## O que é executado

- **A linguagem:** `defun` (com variáveis locais após `/`), `setq`, `lambda`, `if`, `cond`, `while`, `repeat`, `foreach`, `progn`, `and`, `or`, `quote`, `apply`, `mapcar`, `eval`, `read`, `load`, e `*error*` (um `*error*` local funciona). Os nomes não diferenciam maiúsculas de minúsculas; inteiros e reais são diferentes, como se espera (`(/ 7 2)` é 3).
- **Funções integradas:** matemática, listas (`car`, `cdr` e sua família, `assoc`, `nth`, `member`, `subst`, `append`…), textos (`strcat`, `substr`, `strcase`, `wcmatch`…), conversões (`rtos`, `atof`, `itoa`, `angtos`, `distof`, `cvunit`), geometria (`polar`, `distance`, `angle`, `inters`) e arquivos (`open`, `read-line`, `write-line`, `close`, `findfile`).
- **Comandos:** `(defun c:NOME …)` cria um comando. `(command …)` e `(command-s …)` acionam os comandos do próprio CadCraft, com `pause` para a sua resposta.
- **Prompts:** `getpoint`, `getcorner`, `getdist`, `getangle`, `getreal`, `getint`, `getstring`, `getkword` com palavras-chave de `initget`, `entsel`, `nentsel` e `ssget` (`W`, `C`, `F`, `WP`, `CP`, `P`, `L`, `X`, com listas de filtros e testes `-4`).
- **Objetos como listas:** `entget`, `entmod`, `entmake` (blocos também), `entdel`, `entlast`, `entnext` (os atributos de uma referência de bloco vêm depois dela como ATTRIBs, seguidos de um SEQEND, então as rotinas de atributos funcionam), `handent`, conjuntos de seleção, `tblsearch` e `tblnext`, `layoutlist`, `regapp`, `getvar` e `setvar` para as configurações que o CadCraft tem.
- **Diálogos:** arquivos `.dcl` com `load_dialog`, `new_dialog`, `action_tile`, `set_tile`, `get_tile`, `start_list`, `start_dialog`, `done_dialog`. Botões, caixas de edição, caixas de lista, listas suspensas, alternadores, botões de opção, linhas, colunas e caixas são todos exibidos. Uma rotina que grava seu diálogo em um arquivo temporário também funciona.
- **Objetos:** `vl-load-com` (não faz nada; nada precisa ser carregado), as funções de lista e de texto `vl-`, `vl-catch-all-apply`, e as propriedades `vla-get-…` / `vla-put-…`, os métodos `vla-…` e `vlax-for` sobre as coleções Blocos, Camadas e Layouts, espaço modelo e definições de bloco, com variantes e arrays seguros.

## Dados estendidos

Uma rotina pode guardar os próprios dados em um objeto, sob o nome do seu aplicativo, da mesma forma que as rotinas de outros programas. Os mesmos dados são os que {{cmd:XDLIST}} lista e {{cmd:XDATA}} altera.

- `(regapp "MEUAPP")` registra o nome (devolve o nome, ou `nil` quando já estava registrado ou não é um nome utilizável). `(tblsearch "APPID" "MEUAPP")` diz se um nome está registrado.
- `(entget en '("MEUAPP"))` devolve a lista do objeto com um grupo `-3` contendo os itens desse aplicativo: `(-3 ("MEUAPP" (1000 . "texto") (1040 . 2.5) (1070 . 7) (1010 1.0 2.0 3.0)))`. A lista de aplicativos pode conter vários nomes e curingas (`"MEU*"`, `"*"`). Sem a lista, não há grupo `-3`, como antes.
- `(entmod …)` e `(entmake …)` gravam um grupo `-3`: cada aplicativo nele substitui os próprios dados, aplicativos não nomeados permanecem como estão, e um aplicativo sem itens, `("MEUAPP")`, remove seus dados. Um aplicativo não registrado, itens que não correspondem ao código (um inteiro acima de 32767, um handle que não é hexadecimal, chaves `1002` desbalanceadas), dados acima do limite, e os nomes próprios do CadCraft e do outro programa (CADCRAFT…, ACAD) são recusados: a função devolve `nil` e o objeto fica como estava.
- `(xdroom en)` é quantos bytes de dados estendidos o objeto ainda pode receber (16.384 no total). `(xdsize list)` é quantos bytes uma lista ocupa, com ou sem o nome do aplicativo na frente.
- Os códigos de item são 1000 texto, 1002 uma chave (`"{"` ou `"}"`), 1003 um nome de camada, 1005 um handle, 1010 a 1013 um ponto, 1040 a 1042 um real, 1070 um inteiro e 1071 um inteiro longo. Um handle é mantido enquanto o desenho está aberto, e não em um arquivo salvo (os handles são renumerados): guarde um nome ou uma chave se a rotina precisar encontrar um objeto de novo.

Os dados são salvos com o desenho em DWG e DXF.

## Rotinas testadas

Os testes do CadCraft executam um conjunto de rotinas escritas para essas verificações (filtros de seleção, prompts, comandos, objetos, manipuladores de erro), e uma rotina popular que as pessoas pediram pelo nome: o DelBlocks de Lee Mac, pelo nome em seu diálogo e escolhendo um bloco. O CadCraft também tem seu próprio {{cmd:DELBLOCKS}}, então você não precisa de uma rotina para isso.

## Rotinas de exemplo

Rotinas para carregar, ler e alterar, cada uma com uma imagem do que faz: [github.com/getcadcraft/examples](https://github.com/getcadcraft/examples). BOXAREA desenha um retângulo e imprime sua área, NTAG coloca etiquetas numeradas, LAYSPLIT move cada objeto para uma camada com o nome do seu tipo, e TIDY coloca um desenho em conformidade com um padrão de escritório. Eles são Apache-2.0: copie-os para suas próprias rotinas.

## Ainda não implementado

- `grread` (rastrear o mouse você mesmo), reatores (`vlr-…`), funções de curva (`vlax-curve-…`), dicionários (`dictsearch`, `dictadd`), e as funções `acet-…` do Express Tools.
- Imagens e slides em diálogos aparecem como quadros em branco.
- Executar outro programa, o registro do Windows e arquivos fora dos que você carrega: uma rotina pode gravar e ler os próprios arquivos temporários, que duram até você fechar a página.

Quando uma rotina chega a um desses, a linha de comando mostra "sem definição de função" e o nome, e informa que o CadCraft ainda não tem a função.

## Erros a evitar

- **Um comando com o mesmo nome de um dos do CadCraft.** O comando do CadCraft permanece. Execute o da rotina como `(c:NOME)` na linha de comando.
- **Executar um LISP em que você não confia.** Uma rotina pode alterar qualquer coisa no desenho, mas nada fora dele: ela não consegue acessar seus arquivos, outros sites ou outros aplicativos.
