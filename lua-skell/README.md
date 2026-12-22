# A história de Lua Skell

Código-fonte do site de histórias de Sophia, com leitura autenticada e painel administrativo.

## Estrutura

- `site/`: página principal, capítulos originais, fragmentos, estilos, fontes, imagens e livro em PDF.
- `site/admin.html` e `site/js/admin.js`: editor de novos capítulos e fragmentos, rascunhos e publicações.
- `worker/index.js`: servidor, controle de acesso, API e persistência.
- `drizzle/`: migração SQL do banco de dados D1.
- `scripts/build.mjs`: gera o Worker de produção em `dist/server/index.js`.
- `tests/`: testes automatizados de permissões, publicação e privacidade.
- `.openai/hosting.json`: configuração do projeto no ChatGPT Sites.

## Construir e testar

Pré-requisito: Node.js 24 ou superior (necessário para os testes com SQLite integrado).
No terminal, entre na pasta extraída e execute:

```bash
npm run build
npm test
```

Não há dependências npm externas. O build gera a pasta `dist/`.

## Autenticação e implantação

O site publicado usa autenticação nativa do ChatGPT Sites. O Worker identifica os
usuários pelos cabeçalhos de identidade verificados e injetados pela plataforma.
Ele também necessita de um banco de dados Cloudflare D1 com binding `DB`, criado
com a migração em `drizzle/0000_stories.sql`.

Configure no ambiente de hospedagem:

- `LUA_ADMIN_EMAIL`: e-mail autenticado da proprietária (segredo).
- `LUA_REQUIRE_READER_LOGIN`: `true` para exigir login de leitores.
- `LUA_PUBLIC_ABOUT`: `false` para preservar a biografia pessoal.

Nenhuma senha, token de acesso ou valor dos segredos de produção está neste ZIP.

A autenticação e o banco de produção são serviços da hospedagem; abrir
`site/index.html` diretamente ou servir os arquivos em um servidor estático não
reproduz esses recursos nem oferece proteção de conteúdo. Para hospedar
fora do ChatGPT Sites, implemente autenticação confiável no servidor e jamais
confie em cabeçalhos de identidade enviados pelo próprio visitante.

O banco de dados ao vivo (incluindo histórias novas salvas pelo painel) não
está incluído neste arquivo. A história original e o PDF estão incluídos.
O ZIP é uma cópia privada do código, que inclui também a biografia original.

## Site publicado

https://vida-de-lua-skell.nimblecrust4096.chatgpt.site

Painel: https://vida-de-lua-skell.nimblecrust4096.chatgpt.site/admin
