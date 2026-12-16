# edugram

Um "Instagram" da família para a formatura da Eduarda.

Fluxo: **login → Parabéns! → stories (fotos) → feed → reels (vídeos da família) e perfil**.

Este README serve para duas coisas: **operar** o site (seções 1 e 2) e **estudar** como ele foi construído (da seção 3 em diante).

**Como ler as explicações.** Para separar fato de interpretação:

- **Documentado**: o motivo está escrito no código, num commit ou na versão anterior deste README.
- **Inferência**: o código mostra *o que* foi feito, mas não *por quê*; o motivo é uma leitura plausível.
- **Confirmar**: depende de configuração fora do repositório (painéis da Cloudflare, Dokploy, servidor).

## Sumário

1. [Rodar e publicar](#1-rodar-e-publicar)
2. [Cuidar do conteúdo](#2-cuidar-do-conteúdo)
3. [Visão geral da arquitetura](#3-visão-geral-da-arquitetura)
4. [Caminhos que os dados percorrem](#4-caminhos-que-os-dados-percorrem)
5. [As peças e as decisões](#5-as-peças-e-as-decisões)
6. [Variáveis de ambiente](#6-variáveis-de-ambiente)
7. [Limitações e riscos](#7-limitações-e-riscos)
8. [Quando algo der errado](#8-quando-algo-der-errado)
9. [Glossário](#9-glossário)
10. [Autoavaliação](#10-autoavaliação)

---

## 1. Rodar e publicar

### No computador

Use Node.js 22, a mesma versão do [Dockerfile](Dockerfile).

```bash
npm install
npm run dev      # abre em http://localhost:5173
```

O `.env` é opcional: sem ele, o site usa a pasta `media/` e valores padrão. Para personalizar, copie [.env.example](.env.example) para `.env`.

> Se o seu `.env` tiver `R2_BUCKET` preenchido, o modo de desenvolvimento lê o **bucket de verdade**, não a pasta local. Para testar com a pasta `media/`, deixe `R2_BUCKET` vazio.

Para testar como em produção, com tudo na porta 3001:

```bash
npm run build
npm start
```

### No Dokploy

É **um app só**: o Express serve a API e o front pronto.

1. **Create Application** → Provider **GitHub** → repositório `formatura-eduarda`, branch `main`.
2. **Build Type:** `Dockerfile`.
3. **Environment:** `SEGREDO` (um texto grande e aleatório), as quatro variáveis `R2_*` e, se quiser, `USUARIO`.
4. **Domains:** adicione o domínio, porta **3001**, HTTPS ligado. Se o acesso for por túnel da Cloudflare, leia antes a [seção 5.6](#56-túnel-da-cloudflare-dns-e-https).
5. **Deploy**.

Nos logs, a linha `Fotos e vídeos vindo de:` diz se o servidor está usando o R2 ou a pasta local.

### Preparar o R2 (uma vez)

1. Cloudflare → **R2 Object Storage** → **Create bucket**. Deixe o acesso público **desligado**.
2. R2 → **Manage R2 API Tokens** → **Create API Token**, permissão **Object Read & Write**, só para esse bucket.
3. Copie Account ID, Access Key ID, Secret Access Key e o nome do bucket para as variáveis `R2_*` do `.env` local (para enviar arquivos) e do Dokploy (para o site ler).

## 2. Cuidar do conteúdo

Coloque os arquivos nas pastas, sem mexer no código:

| Pasta | Vira |
|---|---|
| `media/stories/` | Stories (fotos ou vídeos curtos) |
| `media/reels/` | Reels: os vídeos da família |
| `media/posts/` | Fotos do feed e do perfil |
| `media/perfil.jpg` | Foto de perfil da Eduarda |

Depois, para mandar ao R2:

```bash
npm run enviar-midia
```

Esse comando também gera as versões menores das fotos. Se estiver testando só com a pasta local, rode `npm run gerar-versoes`; sem elas o site funciona, mas carrega as fotos originais.

- **O nome do arquivo vira o autor:** `02-vovo-maria.mp4` aparece como "Vovo Maria". O número na frente define a ordem.
- **Formatos exibidos:** jpg, jpeg, png, webp, gif, avif, svg / mp4, webm, mov, m4v. Aparecer na lista não garante que todo navegador reproduza: alguns `.mov` de celular só tocam em certos aparelhos. Fotos `.heic` são **ignoradas**; converta antes.
- **Nome com acento ou legenda:** use [media/conteudo.json](media/conteudo.json), onde também ficam nome, bio e boas-vindas:

  ```json
  {
    "itens": {
      "reels/02-vovo-maria.mp4": { "autor": "Vovó Maria", "legenda": "Muito orgulho de você, minha neta!" }
    }
  }
  ```

O que costuma confundir:

- **Apagar ou renomear no computador não apaga no R2.** Apague o arquivo antigo no painel do R2.
- **O `conteudo.json` do bucket vale mais que o do Git.** Com R2 ligado, edite e rode `npm run enviar-midia`; só fazer deploy não muda os textos.
- **O envio de fotos e vídeos compara só tamanho e regra de cache.** Um arquivo trocado por outro com exatamente o mesmo número de bytes é pulado; nesse caso, apague o antigo no painel e envie de novo. Os `.json` são enviados sempre.
- **Trocar um vídeo mantendo o nome pode demorar a aparecer** para quem já o viu: o navegador guarda a cópia por até 1 dia. Um nome novo evita isso.

---

## 3. Visão geral da arquitetura

São três responsabilidades separadas:

- **Interface** (React): o que aparece na tela.
- **Servidor** (Express): confere a sessão e monta a lista de conteúdo.
- **Arquivos** (R2 em produção, pasta `media/` no computador): guardam fotos e vídeos.

Não existe banco de dados.

```mermaid
flowchart LR
    N["Navegador<br/>React"]
    subgraph FORA["Fora do repositório: confirmar"]
        CF["Cloudflare<br/>DNS e túnel"]
        P["Proxy do Dokploy<br/>Traefik"]
    end
    subgraph APP["Contêiner Docker"]
        E["Express, porta 3001<br/>API + front pronto"]
    end
    R2[("Cloudflare R2<br/>bucket")]
    PC["Computador da Luiza<br/>npm run enviar-midia"]

    N -->|"páginas e /api"| CF --> P --> E
    E -->|"lista arquivos e lê conteudo.json"| R2
    N ==>|"fotos e vídeos por link assinado"| R2
    PC -->|"envia a pasta media/"| R2
```

A seta mais importante é a grossa: **as fotos e os vídeos não passam pelo servidor**. Ele só entrega links, e o navegador busca os arquivos direto no R2.

### Onde está cada coisa

| Caminho | Papel |
|---|---|
| [server/index.js](server/index.js) | Servidor: sessão, rotas e arquivos do front |
| [server/armazenamento.js](server/armazenamento.js) | Esconde a diferença entre pasta local e R2 |
| [scripts/enviar-midia.js](scripts/enviar-midia.js) | Envia `media/` ao bucket |
| [scripts/gerar-versoes.js](scripts/gerar-versoes.js) | Gera as versões menores das fotos |
| [client/src/App.jsx](client/src/App.jsx) | Decide qual tela aparece |
| [client/src/api.js](client/src/api.js) | Todas as chamadas à API |
| [client/src/components/](client/src/components/) | Login, boas-vindas, stories, reels, feed, perfil |
| [client/src/curtidas.js](client/src/curtidas.js) | Curtidas guardadas no navegador |
| [vite.config.js](vite.config.js) | Build do front e proxy de desenvolvimento |
| [Dockerfile](Dockerfile) | Receita da imagem de produção |

### Como o projeto evoluiu

| Commit | O que mudou | O que aprender |
|---|---|---|
| `02ba5f2` | Express + React, lendo tudo de `media/` | Começar pelo mais simples que funciona |
| `d88bc45` | Fotos e vídeos entram no `.gitignore` | Mídia privada não vai para repositório público |
| `0cd91ee` | Dockerfile e ajuste do cookie atrás de proxy | Produção tem camadas que o computador não tem |
| `c785890` | R2, links assinados e script de envio | Separar o código dos arquivos grandes |
| `b0107a4` | `R2_ACCOUNT_ID` aceita o endpoint inteiro | Tolerar um erro fácil de copiar e colar |

Veja qualquer um com `git show <commit>`. Há uma lógica nessa ordem: ao tirar a mídia do Git, ela deixou de chegar ao servidor, porque o deploy parte do repositório. O R2 resolve esse problema.

## 4. Caminhos que os dados percorrem

### 4.1 Abrir o site

1. O navegador pede a página. O pedido atravessa DNS, túnel/proxy (se houver) e chega ao Express.
2. O Express devolve `dist/index.html`, que carrega o JavaScript do React.
3. O React chama `GET /api/me` para saber se já existe sessão.
4. **Sem sessão**, a resposta é `401` e aparece o login. **Com sessão**, ele busca o conteúdo e vai direto ao feed, pulando o "Parabéns!".

Esse modelo se chama **SPA**: o servidor entrega uma página só, e o JavaScript troca as telas. Aqui nem há biblioteca de rotas; `App.jsx` guarda a etapa e a aba em estado do React.

### 4.2 Fazer login

1. O front envia usuário e senha para `POST /api/login`.
2. O servidor só verifica se **não estão em branco**. Qualquer combinação entra.
3. Ele cria um token `usuario.validade.assinatura` e o devolve no cookie `sessao`, válido por 30 dias.
4. O navegador manda esse cookie nos próximos pedidos. O servidor refaz a conta da assinatura (HMAC-SHA256 com `SEGREDO`) e confere se bate.

O token não é secreto por ser ilegível: dá para ler o usuário e a validade. Ele é confiável porque **ninguém consegue alterá-lo** sem conhecer o `SEGREDO`.

### 4.3 Ver uma foto ou um vídeo

```mermaid
sequenceDiagram
    participant N as Navegador
    participant E as Express
    participant R as R2

    N->>E: GET /api/conteudo (com cookie)
    E->>E: confere a sessão
    E->>R: lê conteudo.json e versoes.json, lista perfil, stories, reels e posts
    R-->>E: textos e nomes dos arquivos
    E->>E: ordena e assina os links de cada arquivo
    E-->>N: JSON com autor, legenda e links
    N->>R: GET do link assinado
    R-->>N: foto ou vídeo
```

Assinar um link é só um cálculo local com a chave secreta, sem chamada ao R2. O R2 repete a conta quando recebe o link e aceita se bater e ainda estiver na validade.

**Sem R2**, o `src` vira `/media/...`, e o próprio Express entrega o arquivo depois de conferir o cookie.

### 4.4 Enviar uma foto ou um vídeo

**O site não tem tela de upload.** O envio sai do computador:

1. `npm run enviar-midia` gera as versões menores em `media/versoes/`, percorre `media/` e separa os formatos conhecidos.
2. Para cada foto ou vídeo, pergunta ao R2 se já existe um com o mesmo tamanho e a mesma regra de cache (`HeadObject`).
3. Se não existir, envia (`PutObject`) com o tipo correto, como `video/mp4`, e o `Cache-Control`.
4. Os `.json` vão por último e sempre, para o índice nunca apontar para uma foto que ainda não chegou.

Nem o servidor, nem o túnel, nem o Dokploy participam. Na próxima vez que alguém carregar o conteúdo, o arquivo aparece na listagem, **sem novo deploy**.

## 5. As peças e as decisões

### 5.1 React + Vite (front)

**O que é.** React monta a tela a partir de componentes e estado. Vite serve o código durante o desenvolvimento e gera a versão final em `dist/`.

**Aqui.** No desenvolvimento há dois processos: Vite na 5173 e Express na 3001. O proxy do [vite.config.js](vite.config.js) repassa `/api` e `/media` ao Express, então o navegador enxerga um endereço só. Em produção o Vite não roda; sobra apenas o resultado em `dist/`.

**Por que faz sentido (inferência).** Stories, reels e abas têm muito estado: qual vídeo toca, progresso, pausa, som. React organiza bem isso.

**Trade-off.** Nada aparece antes de o JavaScript carregar. Não há SEO, o que é irrelevante num site privado.

**Alternativas.** HTML e JavaScript puros (menos dependências, mais trabalho manual) ou Next.js (recursos de servidor que este projeto não precisa).

### 5.2 Express em um app só (back)

**O que é.** Biblioteca para criar servidores HTTP em Node.js.

| Rota | Faz | Exige login |
|---|---|---|
| `POST /api/login` | Cria a sessão | não |
| `POST /api/logout` | Apaga o cookie | não |
| `GET /api/me` | Diz quem está logada | sim |
| `GET /api/conteudo` | Perfil, stories, reels e posts | sim |
| `GET /media/*` | Arquivos da pasta local | sim |
| demais `GET` | Front pronto (`dist/`) | não |

**Por que um app só.** Documentado que é assim; o motivo é inferência: um único deploy, um domínio, cookie simples e nenhuma configuração de CORS para a API.

**Trade-off.** Front e back sobem e caem juntos. Para este tamanho, a simplicidade compensa.

**Alternativa.** Front em hospedagem estática (como Cloudflare Pages) e API separada: mais independência, mais configuração.

### 5.3 Persistência sem banco

| Informação | Onde fica |
|---|---|
| Fotos e vídeos | R2 ou `media/` |
| Ordem e autor | No nome do arquivo |
| Legendas e textos | `conteudo.json` |
| Sessão | Cookie assinado no navegador |
| Curtidas | `localStorage` do navegador |

**Por que faz sentido (inferência).** Uma pessoa cuida do conteúdo e as demais só olham. Um banco traria backup, migrações e mais um serviço, sem ganho claro.

**Trade-off.** As curtidas não são compartilhadas entre pessoas nem aparelhos. Comentar e Enviar são botões decorativos, e "Salvar" se perde ao recarregar.

**Quando mudar.** Se quiser comentários reais, curtidas somadas ou contas individuais, aí sim um banco (SQLite já bastaria).

### 5.4 Cloudflare R2

**O que é.** Armazenamento de objetos: cada arquivo tem uma chave, como `reels/01-mae.mp4`, dentro de um bucket. As "pastas" são só prefixos no nome. O R2 fala a mesma linguagem do Amazon S3, por isso o projeto usa as bibliotecas `@aws-sdk/*` **sem usar a AWS**.

**Por que existe aqui (documentado).** Fotos e vídeos da família não devem ir para o GitHub, pois o repositório é público.

**Outros ganhos (inferência).** O contêiner pode ser recriado sem perder mídia, a imagem Docker fica pequena e os vídeos não ocupam a banda do servidor. O R2 também não cobra pela saída de dados; confira os preços atuais no site da Cloudflare.

**Três decisões em [server/armazenamento.js](server/armazenamento.js):**

1. **Mesma interface para dois armazenamentos.** `local()` e `r2()` oferecem `listar`, `url` e `lerTexto`. O resto do servidor não sabe qual está em uso. Quem decide é a presença de `R2_BUCKET`. Isso permite testar sem internet e trocar de fornecedor mexendo em pouca coisa.
2. **Bucket privado com link assinado.** Cada link vale 7 dias (o máximo permitido) a partir da data arredondada, ou seja, entre 4 e 7 dias na prática. Quem tem o link consegue abrir o arquivo sem login até ele expirar.
3. **Data arredondada na assinatura (documentado).** Assinar com o horário exato geraria um endereço diferente a cada visita, e o navegador trataria a mesma foto como nova. Arredondando, o endereço fica igual por janelas de 3 dias, o que permite reaproveitar o cache. O preço: um link vazado funciona por mais tempo.

| Alternativa | Vantagem | Desvantagem |
|---|---|---|
| Bucket público | Link fixo, simples de cachear | Quem tem o link vê para sempre |
| Passar a mídia pelo Express | Controle total a cada acesso | Servidor e túnel carregam todos os vídeos |
| Volume no servidor | Sem serviço externo | Backup e envio de arquivos por sua conta |
| Mídia no Git | Deploy trivial | Repositório público e pesado |

#### Fotos rápidas na primeira visita

**O problema.** As bolinhas dos stories, com 64px, baixavam as fotos originais: cerca de 2,5 MB só nelas, mais 6,7 MB no feed.

**A solução**, dividida em quatro partes:

1. **Versões menores em WebP.** O [scripts/gerar-versoes.js](scripts/gerar-versoes.js) cria três larguras: 200px (bolinhas), 480px (grade do perfil) e 1080px (feed e stories). As bolinhas caíram para cerca de 46 KB e o feed para 1,5 MB.
2. **Nome pelo conteúdo.** O arquivo se chama `<hash da foto>-<largura>.webp`. A mesma foto em `stories/` e `posts/` vira um arquivo só, e uma foto trocada ganha outro nome. Por isso o cache pode ser longo sem risco de mostrar a versão antiga.
3. **Espaço reservado.** O índice `versoes.json` guarda largura e altura. O navegador reserva o lugar antes de a foto chegar, a página não pula e o `loading="lazy"` baixa só o que está perto da tela.
4. **Pré-carregamento.** A tela de "Parabéns!" já baixa os três primeiros stories, e cada story baixa o seguinte.

**Trade-off.** As versões são geradas no computador, antes do envio. Enviar uma foto direto pelo painel do R2 funciona, mas ela aparece na versão original. A alternativa seria redimensionar na hora (como o Cloudflare Images faz): menos passos, mais um serviço.

### 5.5 Docker e Dokploy

**Docker.** Empacota o app com o ambiente de que ele precisa. O [Dockerfile](Dockerfile) tem duas etapas:

1. **build**: instala tudo e gera `dist/`.
2. **final**: instala só as dependências de produção e copia `dist/`, `server/` e `media/`.

O Vite e o código-fonte do front ficam fora da imagem final. O `package*.json` é copiado antes do resto para aproveitar o cache: se as dependências não mudaram, o Docker não as reinstala. O [.dockerignore](.dockerignore) impede que o `.env` entre na imagem; em produção, as variáveis vêm do Dokploy.

**Dokploy.** Painel que você instala no próprio servidor: busca o código no GitHub, constrói a imagem, roda o contêiner e configura o proxy **Traefik**, que leva cada domínio ao contêiner certo.

**Por que faz sentido (inferência).** Dá a comodidade de um Vercel ou Render, num servidor seu, sem montar proxy e deploy na mão.

**Trade-off.** Atualizações, segurança e disponibilidade da máquina ficam com você.

**O detalhe do proxy.** Quem fala com o Express é o proxy, não o navegador. Duas linhas de [server/index.js](server/index.js) tratam disso:

- `trust proxy = 1`: confia em uma camada de proxy, que informa pelo cabeçalho `X-Forwarded-Proto` se o acesso original foi por HTTPS.
- `secure: req.secure`: marca o cookie como "só por HTTPS" quando for o caso. Antes dependia de `NODE_ENV`, o que impediria o login ao rodar em modo produção por HTTP comum.

**Confirmar:** se o deploy automático a cada push está ligado. O repositório não tem CI nem registra isso.

### 5.6 Túnel da Cloudflare, DNS e HTTPS

> **Não há nenhuma evidência do túnel neste repositório**: nem `cloudflared`, nem configuração, nem menção em commits. Se ele está em uso, foi montado no painel da Cloudflare e no servidor. O que segue é o conceito, não a descrição da sua instalação.

**O que é cada coisa.**

- **DNS** traduz o domínio para um destino.
- **HTTPS** criptografa o trajeto, usando um certificado.
- **Túnel** liga o servidor à Cloudflare **de dentro para fora**. O programa `cloudflared` abre a conexão, e os visitantes chegam por ela.

```text
Sem túnel: navegador → IP público do servidor (portas 80/443) → Traefik → Express
Com túnel: navegador → Cloudflare ⇄ cloudflared no servidor → Traefik → Express
```

O túnel também pode apontar direto para o Express, sem passar pelo Traefik.

**Por que costuma fazer sentido.** Não exige abrir portas no roteador ou firewall, funciona sem IP público fixo e não expõe o endereço do servidor. É muito útil quando a máquina fica em casa.

**Trade-offs.** O site depende da Cloudflare e do `cloudflared` ligado, e surge mais uma camada para investigar. Túnel **não é login**: qualquer pessoa com o endereço chega ao site, a menos que você adicione algo como o Cloudflare Access.

**Alternativas.** Abrir 80/443 com certificado Let's Encrypt pelo Traefik, ou Tailscale se só aparelhos conhecidos precisarem entrar.

**R2 e túnel são independentes.** Os dois são da Cloudflare, mas o túnel leva páginas e API; a mídia vai direto do R2 ao navegador.

**O que confirmar:**

- [ ] No painel de túneis (Zero Trust → Networks): existe um túnel ativo? Para qual serviço interno ele aponta?
- [ ] No DNS: o domínio é um CNAME para o túnel (`...cfargotunnel.com`) ou um registro A para o IP do servidor?
- [ ] Onde roda o `cloudflared` e ele volta sozinho depois de reiniciar a máquina?
- [ ] Onde o HTTPS termina? Se a Cloudflare já cuida dele e chama o Traefik por HTTP, um redirecionamento para HTTPS no Traefik pode causar loop.
- [ ] No navegador (F12 → Application → Cookies), `sessao` está com **Secure** marcado? Se não, o aviso de HTTPS está se perdendo entre os proxies.

### 5.7 Sessão em cookie assinado

**Aqui.** O cookie é `httpOnly` (o JavaScript da página não o lê) e `sameSite=lax` (outros sites não o enviam em formulários `POST`). O servidor não guarda lista de sessões.

**Vantagem.** Com `SEGREDO` fixo, a sessão sobrevive a reinícios e deploys. Sem ele, o servidor sorteia um a cada início e todo mundo precisa entrar de novo.

**Trade-off.** Não dá para cancelar uma sessão específica. "Sair" apaga o cookie daquele navegador, mas uma cópia do token valeria até expirar. Trocar o `SEGREDO` derruba todas de uma vez.

**O login aberto é intencional (documentado).** A tela faz parte da brincadeira e já vem preenchida; ela **não protege** as fotos.

## 6. Variáveis de ambiente

Os valores reais ficam no `.env` (fora do Git) e no Dokploy. **Nunca** os coloque em código, commit ou print.

| Variável | Para quê | Se faltar |
|---|---|---|
| `SEGREDO` | Assina as sessões | É sorteado a cada início; todos saem quando o servidor reinicia |
| `USUARIO` | O `@` do perfil; **não use ponto** (ver seção 7) | `eduarda` |
| `PORT` | Porta do Express | `3001` |
| `R2_BUCKET` | Nome do bucket; **é o que liga o R2** | Usa `media/` |
| `R2_ACCOUNT_ID` | ID da conta ou endpoint inteiro | Com `R2_BUCKET` definido: ausente, o servidor não inicia; vazia, o acesso ao R2 falha |
| `R2_ACCESS_KEY_ID` | Identifica a chave | O acesso ao R2 falha |
| `R2_SECRET_ACCESS_KEY` | Parte secreta da chave | O acesso ao R2 falha |

O proxy do Vite aponta para a 3001 fixa; se mudar `PORT` no computador, ajuste também o [vite.config.js](vite.config.js).

## 7. Limitações e riscos

**Privacidade e segurança**

- **Qualquer pessoa com o endereço do site vê as fotos.** Todo login é aceito. Para proteger de verdade, compare com uma senha guardada em variável de ambiente ou coloque o Cloudflare Access na frente.
- **`.gif`, `.avif` e `.m4v` não estão no `.gitignore`.** O site aceita esses formatos, então um `git add` poderia publicá-los. `.svg` também passa, mas hoje é usado de propósito em `perfil.svg`.
- **O `conteudo.json` está no Git**, com nomes e parentescos da família. Se o repositório é público, isso também é.
- **Se a imagem Docker for construída no computador, as mídias locais entram nela**, porque o `.dockerignore` não exclui `media/`. No deploy a partir do GitHub isso não acontece.
- **A mesma chave serve para ler e enviar.** O servidor só precisa de leitura; uma segunda chave, somente leitura, reduziria o estrago de um vazamento.

**Funcionamento**

- **`USUARIO` com ponto quebra o login.** O ponto separa as partes do token; com `duda.silva`, o login responde "ok" e a sessão é recusada em seguida.
- **Página aberta por mais de 4 dias** pode ficar com links vencidos. Recarregar resolve.
- **Erro no R2 parece erro de login:** quando `/api/conteudo` falha, a tela volta ao login sem explicar.
- **Buckets com jurisdição** (endereço `<id>.eu.r2...`) não funcionam: o código aproveita só o ID e descarta o `eu`.
- **Foto de perfil em `.webp`** perde para o `perfil.svg`, que vem antes em ordem alfabética. Use `.jpg` ou `.png`, ou apague o SVG do armazenamento.
- **As mídias não têm cópia no Git.** Guarde um backup além do computador e do R2.
- Não há testes automatizados, CI nem verificação de saúde do contêiner.

## 8. Quando algo der errado

| Sintoma | Comece por |
|---|---|
| Servidor não inicia, erro citando `trim` | `R2_BUCKET` definido sem `R2_ACCOUNT_ID` |
| Login volta para o login | Logs do app (`Erro ao carregar o conteúdo`), chaves do R2, ponto em `USUARIO` |
| Todos precisam entrar após cada deploy | `SEGREDO` não definido no Dokploy |
| Foto nova não aparece | Rodou `enviar-midia`? O formato é aceito? Está no prefixo certo do bucket? |
| Textos não mudam | O `conteudo.json` do bucket é o antigo |
| Fotos com erro 403 | Link vencido (recarregue), chave revogada ou bucket errado |
| Site fora do ar, app saudável no Dokploy | Túnel, DNS e domínio/porta no proxy |

## 9. Glossário

- **Bucket**: recipiente de arquivos no R2.
- **Cache**: cópia guardada para não baixar de novo.
- **Contêiner / imagem**: a imagem é o pacote pronto; o contêiner é ela em execução.
- **CORS**: regra do navegador para uma página ler dados de outro domínio.
- **HMAC**: assinatura calculada com um segredo; revela alterações.
- **Link assinado**: URL temporária que carrega a própria autorização.
- **Proxy reverso**: recebe os pedidos e repassa ao app certo. Aqui, o Traefik.
- **S3**: serviço da Amazon cuja API virou padrão; o R2 é compatível com ela.
- **SPA**: site de uma página só, cujas telas são trocadas por JavaScript.
- **Variável de ambiente**: configuração entregue ao programa por fora do código.

## 10. Autoavaliação

Tente responder em voz alta antes de abrir.

<details>
<summary>1. O vídeo de um reel passa pelo Express em produção?</summary>

Não, com o R2 ligado. O Express entrega um link assinado, e o navegador baixa direto do R2. Na pasta local, passa.
</details>

<details>
<summary>2. Por que os vídeos não estão no GitHub, e como o site os encontra?</summary>

O repositório é público e os vídeos são da família. Eles vão do computador ao R2 pelo script, e o servidor lista o bucket a cada carregamento do conteúdo.
</details>

<details>
<summary>3. O bucket é privado. Então as fotos estão protegidas?</summary>

Só em parte. Ninguém abre um arquivo sem link assinado, mas o site entrega esses links a qualquer pessoa que passe pelo login, e o login aceita tudo. A proteção vale tanto quanto o elo mais fraco.
</details>

<details>
<summary>4. O que acontece se você trocar o SEGREDO?</summary>

Todas as sessões deixam de valer, porque as assinaturas antigas não batem mais. As pessoas entram de novo; fotos e curtidas não são afetadas.
</details>

<details>
<summary>5. Por que arredondar a data ao assinar os links?</summary>

Para a mesma foto manter o mesmo endereço por até 3 dias. O navegador usa o endereço para reconhecer o que já está no cache.
</details>

<details>
<summary>6. Você corrigiu uma legenda, fez commit e deploy, e nada mudou. Por quê?</summary>

Com R2 ligado, vale o `conteudo.json` do bucket. Faltou `npm run enviar-midia`.
</details>

<details>
<summary>7. Para que serve o "trust proxy"?</summary>

Para o Express acreditar no proxy quando ele diz que o acesso original foi por HTTPS e, assim, marcar o cookie como `Secure`.
</details>

<details>
<summary>8. Se o túnel cair, o que para? E se o R2 cair?</summary>

Sem túnel (se ele for o único caminho), ninguém abre o site, embora links do R2 já emitidos continuem válidos. Sem R2, a página abre, mas o conteúdo não carrega.
</details>

<details>
<summary>9. O que precisaria mudar para ter comentários de verdade?</summary>

Um banco de dados, rotas para criar e listar comentários e contas reais: hoje todos entram como o mesmo usuário.
</details>

<details>
<summary>10. Por que o Dockerfile tem duas etapas?</summary>

O Vite só é necessário para gerar o front. A segunda etapa leva o resultado e deixa as ferramentas para trás.
</details>
