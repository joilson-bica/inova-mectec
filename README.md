# INOVA + MECTEC | Central de manuais • v13
**Entrega para revisão de Joilson • 20/12/2026**

Este projeto é independente. Publique em um segundo projeto Vercel usando esta pasta como raiz. Mantenha a configuração do guia público no projeto existente. A base é a Central v12. A interface é em português. Os três guias de operação têm abas PT, EN e ES. Os botões do WhatsApp abrem mensagens para envio manual.

## 1. Conferir sem credenciais

Use Node.js 24 e npm. Execute dentro da pasta extraída.

    npm ci --include=dev
    npm test
    npm run build

Os seis testes usam PGlite (PostgreSQL local em memória) e respostas simuladas do Supabase Auth. O build gera dist. A pasta dist sozinha não inclui a API. Não rode a Central pelo file://.

## 2. Preparar um Supabase de homologação

Use um projeto dedicado vazio. Em Authentication, crie o administrador com e-mail confirmado e senha forte. Desative o cadastro público de usuários do Auth. Copie o UUID do administrador. Visitantes usam sessão própria e aprovação manual. O e-mail do visitante é declaratório. Confirme o número remetente e a referência antes de aprovar.

Copie .env.example para .env.local. Preencha com os valores da homologação. Nunca envie esse arquivo ao GitHub ou por WhatsApp.

| Variável | Origem |
|---|---|
| SUPABASE_URL | URL do projeto no formato https://REF.supabase.co sem barra final |
| SUPABASE_PUBLISHABLE_KEY | Chave publicável do projeto. Não usar service_role |
| ADMIN_UID | UUID exato do administrador confirmado |
| MECTEC_WHATSAPP | Número internacional verificado, somente dígitos com 55 e DDD |
| APP_ORIGIN | Origem HTTPS exata da Central, sem caminho nem barra final. Pode omitir em Preview se usar o domínio automático VERCEL_URL |
| DATABASE_URL | URI do pooler transacional do Supabase na porta 6543. Troque postgres.REF por central_runtime.REF e use uma nova senha aleatória de pelo menos 32 caracteres |
| DB_CA | Opcional se o certificado já for confiável. Se necessário use o certificado CA do Supabase em PEM com quebras representadas por `\n`. A validação TLS fica ativa |

Acrescente **somente no .env.local** IMPORT_DATABASE_URL com a URI do proprietário postgres.REF, mesmo host e mesmo banco do pooler. Use senhas codificadas para URI e remova os parâmetros de consulta das duas URIs. Para gerar a senha exclusiva do papel restrito, use um gerenciador de senhas ou `node -p "require('node:crypto').randomBytes(32).toString('hex')"` em terminal privado.

Leia supabase/01.sql e rode uma única vez em ambiente novo.

    node --env-file=.env.local scripts/setup.mjs

O script cria o esquema, as políticas e o papel restrito, depois configura a senha. Se o papel existir, ele para sem trocar a senha. Para manutenção, revise o SQL no editor do Supabase. Não exponha o esquema central na Data API. A API usa pg e SQL parametrizado. O papel da Vercel pode ler páginas, mas não gravá-las. Os arquivos ficam em PostgreSQL como WebP, não em diretório público.

## 3. Importar os documentos

Separe os PDFs aprovados em uma pasta privada fora do projeto. O pacote não inclui documentos reais, chaves de produção nem cadastros. As páginas começam em 1 nos PDFs e em 0 no banco.

| Nome | Conteúdo | Páginas |
|---|---|---:|
| 1.pdf | Passo a passo da lavadora | 85 |
| 2.pdf | Passo a passo da secadora | 94 |
| 3.pdf | Bornes da lavadora | 15 |
| 4.pdf | Bornes da secadora | 15 |
| 5.pdf | Inversores | 1 |
| 6.pdf | Erros e diagnóstico | 13 |
| 7.pdf | Altus AD700 | 3 |
| 8.pdf | WEG CFW300 | 3 |
| 9.pdf | WEG CFW500 | 3 |
| 10.pdf | Operação da lavadora | 3 |
| 11.pdf | Operação da secadora | 3 |
| 12.pdf | Pagamento | 3 |

Para os itens 10 a 12, fornecer uma página por idioma, na ordem PT, EN, ES. Revise se os PDFs destinados aos operadores estão sem senhas ou instruções técnicas restritas. Os itens 13 e 14 são os guias de instalação em texto da v12. Confira ui/books.mjs antes de aceitar uma edição com contagem diferente. O conversor preserva links internos de página e URLs HTTPS. Confira visualmente as áreas clicáveis.

    node scripts/import.mjs "/caminho/absoluto/pdfs" --check
    node --env-file=.env.local scripts/import.mjs "/caminho/absoluto/pdfs" --apply
    node --env-file=.env.local scripts/check.mjs

No Windows use, por exemplo, "C:\\MECTEC\\pdfs". A importação substitui apenas os livros fornecidos, em uma transação por livro. Faça backup antes de reimportar. O último comando exige todos os 12 livros e o usuário restrito. Retire IMPORT_DATABASE_URL do arquivo local depois da carga.

## 4. Publicar e validar

1. Faça commit em repositório privado, sem .env.local, PDFs ou segredos. No Vercel importe a pasta como projeto separado, preset Other, Node 24. O vercel.json define instalação, build e saída. A função api/central.js roda no servidor.
2. Cadastre as variáveis da tabela no ambiente correspondente. Nunca configure IMPORT_DATABASE_URL na Vercel. Use bancos distintos para Preview e Production. Reimplante depois de definir APP_ORIGIN. A API só aceita a origem configurada. Para Preview, teste pela URL automática exata quando APP_ORIGIN estiver ausente.
3. Abra /?modo=admin e entre com o administrador. Em outro celular, abra /?modo=visitante. Faça um cadastro de teste, envie a mensagem, confirme referência e número e libere um perfil. Teste bloqueio, expiração, mudança de perfil, outro navegador e reuso do código. Verifique que o painel não abre como visitante. O código vence em até 15 minutos. O login administrativo exige nova entrada ao vencer a sessão.
4. Valide manual por manual. Operador abre 10–12. Cliente abre 10–14. Técnico abre 1–14. Confira o histórico. O registro confirma uma solicitação, não prova leitura nem entrega pelo WhatsApp. Os dados do painel não são paginados. Antes de escalar, revisar retenção, limites de tráfego e volume do banco.
5. Planeje a transição dos usuários. Não há migração automática de históricos, autorizações ou cookies do Sites. Para este pacote, faça novo cadastro e validação no domínio novo. Mantenha o anterior disponível até concluir a transferência ou providencie migração revisada antes da troca.

## 5. Preservar o QR impresso

Somente depois da homologação, no checkout de joilson-bica/inova-mectec, revise e aplique integracao/guia.patch usando git apply --check e git apply com o caminho do patch. Configure CENTRAL_URL no projeto do guia com a nova origem HTTPS e faça novo deploy. Sem essa variável, o botão continua apontando para o Sites.

O QR abre um PDF do Drive. O patch do guia, sozinho, não altera o PDF. Guarde uma cópia da revisão anterior. Troque os três links de “Acessar manuais” para a nova origem com /?modo=visitante. Atualize a versão do mesmo arquivo de ID 1s8zhI43x5Ju2Q0iHXVQNrHGAU68ZrLNA mantendo o compartilhamento. Teste pelo QR físico em iPhone e Android. Para voltar, restaure a revisão anterior do PDF e remova CENTRAL_URL no guia, seguido de novo deploy. Não apague os dados da homologação ou produção durante a reversão.

## Fontes técnicas para revisão

- https://supabase.com/docs/guides/database/connecting-to-postgres
- https://supabase.com/docs/guides/auth/passwords
- https://vercel.com/docs/functions/runtimes/node-js

O conversor adapta o tratamento de links de scripts/importar-manuais.mjs do projeto de Joilson. O pacote não altera os dois serviços atuais.
