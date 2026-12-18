# INOVA + MECTEC | Central de manuais
Cópia de desenvolvimento da versão 4, base 69c4a4f. Trabalhe em uma pasta privada e envie as alterações para revisão da MECTEC antes da publicação.

## Primeiro teste
Use Node.js 24. Na raiz do projeto, execute `node teste.mjs`. O teste usa SQLite em memória e identidades simuladas. Verifica cadastro, confirmação manual, envio simulado, expiração, restrição do painel, aprovação, bloqueio e saída. Não dispara e-mails.

## Ambiente local
Depois de instalar as dependências uma vez com `npm ci`, o projeto roda sem internet:

1. `npm run dev`
2. Abra http://localhost:5173

O comando cria `.dev.vars`, o banco D1 local, as migrações e algumas pessoas fictícias. Não é preciso fazer build nem rodar `iniciar.mjs`.

| Conexão da versão publicada | No ambiente local |
| --- | --- |
| Login da hospedagem (ChatGPT) | Em Administrar, o botão de entrar usa a conta fictícia `seedy@sites.test` |
| Banco D1 | Arquivo em `.wrangler/state` |
| Envio de e-mail | "Abrir e-mail de teste", na tela do pedido, mostra o código |
| Arquivos dos manuais | Seus PDFs, importados com `npm run manuais`, ou páginas de exemplo |

Se o banco local falhar, a API passa a usar um mock em memória e a faixa amarela no topo avisa. Para usar só o mock, rode `npm run dev:mock`. Os dados do mock somem ao fechar o servidor. Para recomeçar do zero, pare o servidor e apague `.wrangler`.

Para ver os dois lados, peça acesso em `/?modo=visitante` e libere em `/?modo=admin` no mesmo navegador. `/?modo=teste` abre a simulação guiada.

### Ler os manuais
Abra **Manuais** no menu. Sem login, use "Abrir os manuais", no fim da página.

Para ver os documentos verdadeiros, coloque os PDFs na pasta `manuais`, com o número no começo do nome (`1.pdf`, `2 - Secadora.pdf`), e rode `npm run manuais`. Sem nenhum PDF, o comando lista o número de cada manual. As páginas convertidas ficam em `.sites-runtime/pages`, cifradas com a chave local, e não entram no build.

Nada disso vai para produção: o código de `lib/local` só roda em desenvolvimento, e na versão publicada uma falha continua negando o acesso.

## Guia público na Vercel
A Vercel publica somente o guia, como páginas HTML prontas. `vercel.json` já define tudo: ao importar o repositório, mantenha as opções padrão. O painel, a API e os manuais não vão para lá.

`npm run guia` gera a mesma versão na pasta `guia-estatico`. O conteúdo vem de app/guia/textos.ts; o endereço da central, de scripts/gerar-guia.mjs. A estrutura das páginas está em dois lugares, app/guia/page.tsx e scripts/gerar-guia.mjs: se mudar uma, mude a outra.

## O que revisar
- app/portal.tsx decide a tela de cada pessoa. app/visitor.tsx tem o pedido de acesso; app/admin.tsx, o painel; app/library.tsx e app/reader.tsx, os manuais. app/demo.tsx oferece uma simulação independente.
- app/api/central.ts controla pedidos, sessões, permissões e auditoria. db/schema.ts e drizzle/ contêm a estrutura vazia.
- app/mail.ts contém o modelo de integração com Google Apps Script. Os destinos foram substituídos por endereços inválidos. O envio automático ainda requer autorização do titular no Google.
- O guia público fica em /guia, sem login. Os textos, em três idiomas, estão em app/guia/textos.ts; as fotos e o PDF para baixar, em public/guia-publico. Se o PDF mudar, atualize os dois.
- O login administrativo depende da identidade fornecida pela hospedagem. No desenvolvimento, valide os papéis com o teste local. Não exponha o servidor local à internet.
- A cópia não inclui manuais, banco real, chaves, histórico Git ou permissão de publicação. Gere dados fictícios para os testes. Não compartilhe .dev.vars ou .wrangler.
- Prioridades para revisão com Jonatan: envio do código, retorno ao mesmo navegador no celular e aprovação pelo administrador. REFERENCIA.md documenta o ambiente base.
