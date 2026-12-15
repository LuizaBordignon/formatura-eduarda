# edugram 🎓

Um "Instagram" da família para a formatura da Eduarda.

Fluxo: **login → Parabéns! → stories (fotos) → reels (vídeos da família) → feed e perfil com mais fotos**.

## Rodar

```bash
npm install
npm run dev      # abre em http://localhost:5173
```

Para publicar: `npm run build` e depois `npm start` (tudo sai na porta 3001).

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
