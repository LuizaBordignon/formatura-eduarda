# edugram 🎓

Um "Instagram" da família para a formatura da Eduarda.

Fluxo: **login → Parabéns! → stories (fotos) → reels (vídeos da família) → feed e perfil com mais fotos**.

## Rodar

```bash
npm install
npm run dev      # abre em http://localhost:5173
```

Para publicar: `npm run build` e depois `npm start` (tudo sai na porta 3001).

## Subir no Dokploy

É **um app só**: o Express serve a API, as fotos e o front pronto.

1. **Create Application** → Provider **GitHub** → repositório `formatura-eduarda`, branch `main`.
2. **Build Type:** `Dockerfile`.
3. **Environment:** `SEGREDO=<um texto grande e aleatório>` e as quatro variáveis `R2_*` (veja abaixo).
4. **Domains:** adicione o domínio, porta **3001**, HTTPS ligado.
5. **Deploy**.

## Fotos e vídeos no Cloudflare R2

As fotos e vídeos não vão para o GitHub; ficam num bucket do R2.

1. Cloudflare → **R2 Object Storage** → **Create bucket** (ex.: `edugram`). Deixe o acesso público **desligado**.
2. R2 → **Manage R2 API Tokens** → **Create API Token**, permissão **Object Read & Write**, só para esse bucket.
3. Copie o **Account ID**, o **Access Key ID** e o **Secret Access Key** para o `.env`:
   ```
   R2_ACCOUNT_ID=...
   R2_ACCESS_KEY_ID=...
   R2_SECRET_ACCESS_KEY=...
   R2_BUCKET=edugram
   ```
4. Envie a pasta `media/` inteira:
   ```bash
   npm run enviar-midia
   ```

Para adicionar fotos depois: coloque na pasta `media/` e rode `npm run enviar-midia` de novo (só envia o que é novo).
Para apagar uma foto do site, apague o arquivo no painel do R2.

## Login

Qualquer usuário e qualquer senha entram (só não pode deixar em branco).
O `@` que aparece no perfil vem de `USUARIO` no arquivo `.env`.

## Colocar fotos e vídeos

É só jogar os arquivos nas pastas, sem mexer no código:

| Pasta            | Vira                                   |
|------------------|----------------------------------------|
| `media/stories/` | Stories (fotos ou vídeos curtos)       |
| `media/reels/`   | Reels: os vídeos da família            |
| `media/posts/`   | Fotos do feed e do perfil              |
| `media/perfil.jpg` | Foto de perfil da Eduarda            |

- **O nome do arquivo vira o nome de quem mandou:** `02-vovo-maria.mp4` aparece como "Vovo Maria".
- O número na frente define a ordem (`01-`, `02-`, …).
- Formatos: jpg, png, webp, gif, svg / mp4, webm, mov.
- As imagens `.svg` que já estão nas pastas são só exemplos; pode apagar.

Para legenda ou nome com acento, use `media/conteudo.json`:

```json
{
  "itens": {
    "reels/02-vovo-maria.mp4": { "autor": "Vovó Maria", "legenda": "Muito orgulho de você, minha neta!" }
  }
}
```

Lá também dá para mudar o nome, a bio e a mensagem de boas-vindas.
