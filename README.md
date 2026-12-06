# VRadar

Site institucional e área de membros do **VRadar**, um radar visual para
jogadores surdos: cada som do jogo vira um alerta na tela. O site apresenta o
produto, vende a licença vitalícia e também hospeda o **Valorant Cup**, um
campeonato com inscrição paga online.

## O que tem no site

- Landing em português e inglês (`next-intl`), com SEO por locale.
- Checkout da licença via Stripe e checkout da inscrição no campeonato via
  Mercado Pago, cada um com webhook próprio.
- Cadastro/login com JWT em cookie, verificação de e-mail e reset de senha
  (Resend), área de membro e download do instalador.
- Painel administrativo do campeonato: times, jogadores, vídeos, partidas e
  chaveamento.
- Rotinas de cron (Vercel) para limpar vídeos expirados e enviar o resumo
  diário ao admin.

## Stack

- Next.js 16 (App Router) + React 19 + TypeScript
- next-intl 4 (pt/en)
- Postgres via `@neondatabase/serverless` ou `postgres` (fallback local)
- Stripe, Mercado Pago e Resend
- Jest (unitários) e Selenium (E2E)
- ESLint 9

## Requisitos

- Node.js 20.9+ (testado com Node 24)
- npm 10+ (o projeto usa `package-lock.json`)

## Como rodar localmente

```bash
npm ci
cp .env.example .env.local   # Windows: copy .env.example .env.local
npm run dev
```

Abra http://localhost:3000: a raiz `/` serve o português e o inglês fica em
`/en` (o prefixo `/pt` também funciona). As páginas públicas sobem sem variáveis
de ambiente; login, checkout, downloads, e-mails e admin só funcionam com as
chaves preenchidas.

## Variáveis de ambiente

Todas estão listadas em [`.env.example`](.env.example). As principais:

| Variável | Para quê |
| --- | --- |
| `DATABASE_URL` | Postgres do app (Neon ou compatível) |
| `JWT_SECRET` | Assinatura da sessão |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Compra da licença |
| `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_MODE`, `MERCADOPAGO_WEBHOOK_SECRET` | Inscrição no campeonato (`sandbox` por padrão) |
| `RESEND_API_KEY` | E-mails transacionais |
| `ADMIN_EMAILS`, `ADMIN_PASSWORD` | Acesso administrativo |
| `CRON_SECRET` | Autorização dos endpoints `/api/cron/*` |
| `APP_URL`, `NEXT_PUBLIC_APP_URL` | URLs públicas usadas em links e metadados |
| `VRADAR_DOWNLOAD_URL` | Instalador entregue após a compra |

Nunca commite `.env.local` nem chaves reais.

## Scripts

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento em `:3000` |
| `npm run build` | Build de produção |
| `npm start` | Sobe o build de produção |
| `npm run lint` | ESLint |
| `npm test` | Testes unitários (Jest) |
| `npm run test:e2e` | E2E com Selenium (precisa de banco isolado; veja `e2e/README.md`) |
| `npm run test:e2e:headed` | E2E com navegador visível |

## Estrutura

```
app/[locale]/      páginas (landing, tutorial, checkout, member, admin, campeonato)
app/api/           rotas de API (auth, pagamentos, webhooks, cron)
components/        componentes de UI
lib/               banco, autenticação, e-mails, pagamentos, regras do campeonato
messages/          traduções pt.json e en.json
e2e/               testes ponta a ponta
__tests__/         testes unitários
```

## Deploy

Produção roda na Vercel (`vercel.json` define a região `gru1` e os crons). O
build não precisa de segredos, mas o runtime precisa de todas as variáveis
obrigatórias acima.
