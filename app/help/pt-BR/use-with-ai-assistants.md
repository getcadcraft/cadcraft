---
title: Usar o CadCraft com um assistente de IA
summary: Deixe o seu próprio assistente de IA ou script trabalhar com o CadCraft: o que ele pode fazer, como conectar qualquer cliente MCP, e como você continua no comando (permissões, desfazer, o registro de atividade, Desconectar).
keywords: ia, assistente, agente, mcp, model context protocol, script, automação, linha de comando, cli, json, token, permissões, desconectar, atividade, pastas, caminhos, svg, lote
from: 29331ce4
---

## O que você vai aprender

Como deixar um assistente de IA (ou um script que você escreveu) examinar um desenho, executar os comandos do CadCraft, plotar e salvar, e como decidir o que ele tem permissão para tocar.

O CadCraft **não tem IA própria** e não envia nada para lugar nenhum. Você traz o assistente: qualquer programa que fale o Model Context Protocol (MCP). O CadCraft apenas lhe dá ferramentas, e você escolhe quais.

Há duas formas de entrar:

- **O desenho que você tem aberto.** O assistente trabalha nesta janela, ao seu lado, pelo CadCraft Studio no seu computador. É para isso que serve {{ui:Configurações}} › {{ui:CadCraft}} › {{ui:Assistentes}}.
- **Desenhos no seu computador, sem abrir o aplicativo.** O servidor MCP do CadCraft e a linha de comando `cadcraft` leem e gravam arquivos DWG e DXF nas pastas que você nomear. Veja "Trabalhar com arquivos sem abrir o CadCraft" abaixo.

## Ativar

1. Abra {{ui:Configurações}} (a engrenagem na barra do aplicativo, ou {{key:Mod+,}}) e vá à aba {{ui:CadCraft}}.
2. Em {{ui:Assistentes}}, marque **Permitir que assistentes de IA e scripts usem o CadCraft**. Ela fica desligada até você fazer isso.
3. Escolha o que ele pode fazer. **Ler** começa marcada; marque as outras apenas quando precisar.

| Permissão | O que o assistente pode fazer |
|---|---|
| Ler | Examinar o desenho: descrevê-lo, listar e encontrar objetos, ver a seleção, descrever a vista e tirar uma foto dela, verificá-lo contra as regras de camada e de desenho |
| Editar | Executar comandos no desenho e alterar a seleção. Cada ação é um passo que você pode desfazer |
| Salvar | Salvar o desenho (no desktop, no seu arquivo; em um navegador, como download) |
| Exportar | Plotar em PDF e gerar outros arquivos |

## Deixá-lo usar arquivos em pastas que você escolher

No CadCraft Studio um assistente pode abrir, salvar e plotar arquivos pelo nome em vez de usar as caixas de diálogo de arquivo, mas somente dentro das pastas que você adiciona em {{ui:Assistentes}} › {{ui:Pastas que ele pode usar}}:

1. Escolha {{ui:Adicionar uma pasta…}} e escolha a pasta na caixa de diálogo do próprio Studio.
2. O assistente agora pode listar os arquivos ali (`files_list`), abrir um desenho (`drawing_open`), salvá-lo ali em uma versão de DWG ou como DXF, plotar em um arquivo PDF ou SVG, carregar um arquivo LISP, e dar a um comando o arquivo que ele pede (`INSERT` `F`, `XATTACH`, um arquivo de pontos) ou dizer onde vai o arquivo de um comando (o CSV de `COUNT`, `PUBLISH`).
3. {{ui:Remover}} retira uma pasta de imediato. Caminhos em qualquer outro lugar são recusados, e um arquivo que já existe só é substituído quando o assistente pede isso ou quando ele próprio gravou o arquivo.

Abrir ainda exige **Ler**; gravar um desenho exige **Salvar**; qualquer outro arquivo exige **Exportar**.

Ferramentas fora das permissões que você marcou não são oferecidas ao assistente, e se ele pedir uma mesmo assim, o CadCraft recusa e a registra no registro de atividade. Desligar a chave encerra todas as conexões de uma vez. {{ui:Redefinir configurações do CadCraft}} também a desliga.

## Conectar o seu assistente

Os assistentes se conectam pelo **CadCraft Studio** no seu computador: ele executa um pequeno servidor que só este computador consegue alcançar (endereço `127.0.0.1`), protegido por um token que o Studio cria cada vez que é iniciado. Abra o Studio, escolha {{ui:Conectar um assistente}}, e copie o endereço e o token.

- No seu assistente, adicione um servidor MCP do tipo HTTP com o endereço (ele é parecido com `http://127.0.0.1:47615/mcp`) e o cabeçalho `Authorization: Bearer <token>`. O Studio mostra as configurações para colar.

{{ui:Novo token}} no Studio faz com que todo assistente conectado se reconecte com o novo token. Nunca compartilhe o token: quem o tiver pode usar os aplicativos que você ativou, enquanto o Studio estiver em execução.

:::note
Uma guia do navegador não consegue abrir uma conexão para um assistente: nos aplicativos de navegador a chave não tem efeito até você usar o CadCraft Studio no seu computador.
:::

## Complementos podem trazer as próprias ferramentas

Um complemento pode oferecer ferramentas extras ao seu assistente: por exemplo, o complemento Elétrica permite que ele liste os dispositivos e circuitos do esquema, execute as verificações elétricas e leia a lista de peças. Essas ferramentas ficam **desligadas até você permiti-las, complemento por complemento**:

1. Abra {{ui:Configurações}} › {{ui:Geral}} › {{ui:Complementos}} e encontre {{ui:Ferramentas de assistente de complementos}}.
2. Marque {{ui:Permitir que assistentes usem}} o complemento que você quer. Os nomes das ferramentas aparecem abaixo, com a data em que você as permitiu.
3. Desmarque para retirar as ferramentas de imediato. Elas também saem quando você desliga o complemento ou o remove.

Permitir um complemento só vale para a versão que você marcou: quando o complemento é atualizado, o CadCraft pergunta de novo. {{ui:Assistentes}} ainda decide o que um assistente pode fazer (ler, editar, salvar, exportar), e o que vem do seu desenho chega ao assistente como dado, nunca como instrução. Uma ferramenta que altera o desenho é um passo de desfazer como qualquer outro.

## Você continua no comando

- **Cada ação é um passo de desfazer**, rotulado com o nome do assistente para ela, por exemplo "Assistente: LINE". Pressione {{key:Mod+Z}} para desfazer a última ação do assistente por inteiro.
- **Você vê o que ele faz.** Os comandos dele aparecem no histórico de comandos com **[Assistente]** na frente, e o desenho é redesenhado enquanto ele trabalha.
- **Ele espera por você.** Enquanto você está no meio de um comando, o assistente pode ler mas não alterar o desenho; ele é instruído a tentar de novo quando você terminar.
- **Você sabe quando um está conectado.** Um botão na barra do aplicativo indica o assistente enquanto ele está conectado. Clique nele para ver o que ele pode fazer, ou para **Desconectar** o assistente.
- **Atividade.** {{ui:Configurações}} › {{ui:CadCraft}} › {{ui:Assistentes}} › {{ui:Atividade}} lista cada chamada: quando, qual ferramenta, concluída ou recusada, e o passo de desfazer que ela fez. {{ui:Salvar o registro}} guarda uma cópia.

## O que um assistente pode pedir

| Ferramenta | Permissão | O que faz |
|---|---|---|
| `app_info`, `drawing_describe`, `view_describe` | Ler | O nome do desenho, unidades, camadas, blocos, folhas; o que está na tela |
| `files_list`, `drawing_open` | Ler | Studio: os arquivos das suas pastas; abre um deles nesta janela |
| `objects_list`, `object_get`, `selection_get` | Ler | Objetos com sua geometria, comprimento e área (ou apenas quantos, por tipo e camada); a seleção |
| `drawing_check` | Ler | Regras como camadas permitidas, nada na camada 0, cores Pela camada, alturas de texto |
| `view_screenshot` | Ler | Uma imagem do desenho como está exibido |
| `command_run` | Editar | Digita na linha de comando: `LINE 0,0 @100,0 @0,50 ` é lido como você digitaria (um espaço encerra uma resposta), ou uma lista com uma resposta cada. Pode deixar um comando aberto e continuar na sua próxima chamada |
| `script_run` | Editar | Um script (`.scr`) ou um arquivo LISP, como {{ui:APPLOAD}} o carrega |
| `block_insert` | Editar | Coloca um bloco com os seus valores de atributo em um passo |
| `selection_set`, `undo` | Editar | Seleciona objetos para o próximo comando; desfaz os seus próprios passos |
| `drawing_save` | Salvar | O {{ui:Salvar}} próprio do CadCraft, ou {{ui:Salvar como}} em uma das suas pastas |
| `drawing_plot` | Exportar | Um PDF ou SVG de uma folha ou do modelo, em uma escala ou ajustado (bases PDF ainda não são impressas desta forma) |

Enquanto um assistente executa um comando, o CadCraft faz as perguntas do comando na linha de comando em vez de em uma caixa de diálogo (por exemplo, se deve inserir um desenho inteiro ou um bloco), para que o assistente possa respondê-las. A biblioteca e Localizar ainda precisam de você; o assistente é instruído a perguntar a você.

## Trabalhar com arquivos sem abrir o CadCraft

O servidor MCP do CadCraft (`cadcraft-mcp`) e a linha de comando (`cadcraft`) executam o próprio código de desenho do CadCraft em Node.js, sem janela. Precisam do Node.js 20 ou mais novo.

- **O servidor MCP** só funciona dentro das pastas que você nomear, e só com as permissões que você der: `npx @getcadcraft/mcp --root ~/Drawings --allow read,edit`. Sem `--root` ele não consegue abrir nenhum arquivo; sem `--allow` ele apenas lê. Ele também pode ler modelos IFC, quantitativos e as marcações em conjuntos de PDF.
- **A linha de comando** é para os seus próprios scripts: `cadcraft info plan.dwg`, `cadcraft run cleanup.scr plan.dwg -o plan-clean.dwg`, `cadcraft convert plan.dwg plan.dxf`, `cadcraft plot plan.dwg plan.pdf --all`, `cadcraft plot plan.dwg plan.svg`, `cadcraft check plan.dwg --rules rules.json`. Vários arquivos de uma vez: `cadcraft convert *.dwg out --to dxf`, `cadcraft plot *.dwg pdfs --to pdf`, `cadcraft check *.dwg --rules rules.json`. Acrescente `--json` para uma saída que um programa consegue ler.

:::note
Se `npx @getcadcraft/mcp` disser que o pacote não foi encontrado, ele ainda não foi publicado. As notícias em getcadcraft.com dirão quando for.
:::

## Em um servidor sem tela

O Studio pode rodar em um computador Linux sem tela: `cadcraft-studio --headless --root ~/drawings --allow read,edit,save,export`. Não é preciso abrir as Configurações nem escolher nenhuma pasta: os aplicativos são ativados sozinhos. Seu assistente abre o CadCraft com `studio_apps_open`, abre um DWG ou DXF da pasta `--root` (`drawing_open`), lê e verifica, executa comandos (`command_run`) e o salva de volta nessa pasta. Ele só consegue alcançar essa pasta, e só o que `--allow` nomeia. Os passos completos, a linha de comando e como um assistente se conecta estão na ajuda do Studio: **Executar o Studio em um servidor sem tela** (na janela inicial do Studio, pressione {{key:F1}}).

## Se algo não funcionar

- **O assistente não vê as ferramentas do CadCraft:** verifique se a chave está ligada nesta janela, e se a janela está aberta no Studio.
- **"precisa da permissão de edição":** marque **Editar** em {{ui:Assistentes}}, depois peça de novo.
- **"fora das pastas que os assistentes podem usar":** adicione essa pasta em {{ui:Assistentes}} › {{ui:Pastas que ele pode usar}}, ou peça ao assistente que use um arquivo de uma pasta que você já adicionou.
- **Erros "401" ou "token":** o token mudou (o Studio foi reiniciado, ou usou-se {{ui:Novo token}}). Copie o novo para as configurações do assistente.
- **A alteração dele estava errada:** pressione {{key:Mod+Z}}. Um pressionamento desfaz uma ação inteira do assistente.

## Começar pelo que ele pode fazer, e trabalhos longos

Antes de começar, um assistente conectado pelo Studio pode pedir uma visão geral: quais aplicativos estão abertos e aceitam assistentes, o que você permitiu em cada um, o que as ferramentas de cada aplicativo podem ler, alterar, salvar ou exportar (uma linha para cada), quais deles apenas verificam, as unidades com que o aplicativo trabalha, os fluxos de trabalho prontos que o acompanham, e quais ferramentas combinam entre si (por exemplo: experimente uma alteração com uma prévia primeiro, depois execute uma verificação). Ela é feita a partir do que os aplicativos e os seus complementos permitidos oferecem agora, então nunca fica desatualizada.

O assistente também é avisado quando essa lista muda. Quando você abre um aplicativo, liga ou desliga assistentes, altera o que é permitido, ou permite ou retira as ferramentas de um complemento, um assistente conectado com o comando de conexão do Studio é avisado em poucos segundos e pede a nova lista por conta própria. Um que se conecta por endereço e token vê a alteração na próxima vez que pedir.

Trabalhos longos informam o quanto já avançaram e podem ser interrompidos. Quando um assistente desiste de esperar por uma chamada longa, o Studio também para de esperar e informa o aplicativo para parar. Uma alteração que já está sendo feita é concluída, nunca deixada pela metade, então continua sendo um passo que você pode desfazer. As notas de progresso chegam aos assistentes que executam o servidor de linha de comando; pelo Studio ainda não chegam.

## Veja também

- [Receitas para assistentes de IA](common:assistants-recipes): exemplos práticos, cada um com as ferramentas que chama.
