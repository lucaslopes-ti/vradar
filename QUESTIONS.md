# QUESTIONS.md — Code Review & Technical Questions

> Revisão completa do repositório VRadar por Claude (Tech Lead / Code Reviewer).
> Cada pergunta é independente. Responda diretamente abaixo de cada uma.

---

## 1. SEGURANÇA

### Q1.1 — JWT fallback secret em produção
Em `lib/auth.ts:4`:
```ts
const JWT_SECRET = process.env.JWT_SECRET || 'fallback-secret-change-in-production';
```
Se `JWT_SECRET` não estiver definido em produção, o fallback será usado — qualquer pessoa que leia o código-fonte pode forjar tokens JWT válidos. **Isso é intencional para dev ou já está configurado em produção?** Devo remover o fallback e lançar erro se a variável não existir?

**Resposta:**

Sim

### Q1.2 — Admin auth com cookie estático "authenticated"
Em `app/api/admin/login/route.ts:43`:
```ts
const token = 'authenticated';
```
O admin é autenticado com um cookie cujo valor é literalmente a string `"authenticated"`. Qualquer pessoa que inspecione o código pode setar esse cookie manualmente e acessar o painel admin. **Devo implementar um JWT ou token assinado para o admin?**

**Resposta:**

---

### Q1.3 — CORS `Access-Control-Allow-Origin: *` nas APIs
Em `vercel.json:14`:
```json
"value": "*"
```
Todas as rotas `/api/*` aceitam requisições de qualquer origem. Isso permite que qualquer site externo faça chamadas para suas APIs (ex: criar contas, enviar emails, logar). **Isso é intencional? Devo restringir para `https://vradar.com.br`?**

**Resposta:**

Sim

### Q1.4 — XSS via `dangerouslySetInnerHTML` no tutorial
Em `app/[locale]/tutorial/page.tsx:61`:
```tsx
<li key={i} dangerouslySetInnerHTML={{ __html: item }} />
```
O conteúdo vem dos arquivos de tradução (JSON estático), então não é user-input direto. Mas se no futuro as traduções vierem de um CMS ou banco de dados, isso se torna um vetor de XSS. **As traduções sempre serão estáticas em JSON ou há planos de usar um CMS?**

**Resposta:**

INFO - serao sempre estaticas

### Q1.5 — Rate limiting inexistente nas APIs
Não há rate limiting em nenhuma rota. As rotas mais críticas:
- `/api/register` — um atacante pode criar milhares de contas
- `/api/login` — brute force de senhas
- `/api/forgot-password` — spam de emails de recuperação
- `/api/resend-code` — spam de emails de verificação
- `/api/send` — spam de emails de contato

**Devo implementar rate limiting? Se sim, qual estratégia (Vercel Edge Middleware, Upstash Redis, etc)?**

**Resposta:**

Sim

### Q1.6 — Validação de email fraca
Em `app/api/register/route.ts`, o email é aceito sem validação de formato — apenas `if (!email)`. Alguém pode cadastrar `"not-an-email"` como email. **Devo adicionar validação de formato de email no backend?**

**Resposta:**

Sim

### Q1.7 — `parseInt(userId)` no webhook sem validação
Em `app/api/webhook/route.ts:50`:
```ts
WHERE id = ${parseInt(userId)}
```
Se `userId` no metadata do Stripe for um valor inesperado, `parseInt` pode retornar `NaN`. **Devo adicionar validação mais robusta do `userId` vindo do metadata do Stripe?**

**Resposta:**

Sim

### Q1.8 — Nenhuma proteção CSRF
As rotas POST não verificam tokens CSRF. Como os cookies são `sameSite: 'lax'`, GET requests de outros sites não enviam cookies, mas POST requests de forms em outros sites podem. **Isso é uma preocupação real para o projeto ou o SameSite lax é suficiente?**

**Resposta:**

Sim

## 2. ARQUITETURA & ESTRUTURA

### Q2.1 — `download/page.tsx` renderiza `TutorialPage` ao invés de redirecionar
Em `app/[locale]/download/page.tsx`:
```tsx
import TutorialPage from '../tutorial/page';
export default function DownloadPage() {
  return <TutorialPage />;
}
```
Há um import de `redirect` não utilizado e o componente renderiza a página inteira do tutorial ao invés de fazer redirect. Isso duplica o conteúdo para SEO (duas URLs, mesmo conteúdo). **Devo transformar em um redirect real (`redirect('/tutorial')`) ou manter a renderização direta?**

**Resposta:**

Sim

### Q2.2 — `TutorialPage` usa hooks de client (`useTranslations`) mas não tem `'use client'`
Em `app/[locale]/tutorial/page.tsx`, o componente usa `useTranslations` e `useLocale` (client hooks) mas não tem a diretiva `'use client'` no topo. Também exporta `generateMetadata` (server function) no mesmo arquivo. **Isso funciona corretamente? Não deveria haver separação entre a parte server (metadata) e a parte client?**

**Resposta:**

Sim

### Q2.3 — Duplicação do `getStripe()` em 3 arquivos
A função `getStripe()` é definida identicamente em:
- `app/api/checkout/route.ts`
- `app/api/webhook/route.ts`
- `app/api/verify-payment/route.ts`

**Devo extrair para um `lib/stripe.ts` compartilhado?**

**Resposta:**

Sim

### Q2.4 — Duplicação do `generateCode()` em 2 arquivos
A função `generateCode()` está em:
- `app/api/register/route.ts`
- `app/api/resend-code/route.ts`

**Devo extrair para um util compartilhado?**

**Resposta:**

Sim

### Q2.5 — Duplicação de `new Resend()` em cada rota
Cada rota de email cria `new Resend(process.env.RESEND_API_KEY)` separadamente (register, resend-code, forgot-password, webhook, send). **Devo centralizar em um `lib/email.ts`?**

**Resposta:**

Sim

### Q2.6 — `analytics.tsx` não é utilizado
O arquivo `app/analytics.tsx` exporta um componente `AnalyticsProvider`, mas ele nunca é importado. O `<Analytics />` é usado diretamente no `app/layout.tsx`. **Posso deletar `app/analytics.tsx`?**

**Resposta:**

Sim

### Q2.7 — Schema do banco de dados inconsistente com `setup-db.js`
O script `scripts/setup-db.js` cria a tabela `users` com apenas `id, email, password_hash, paid, created_at`. Mas o código em produção espera colunas adicionais: `name`, `email_verified`, `verification_code`, `verification_expires`, `reset_token`, `reset_token_expires`, `stripe_customer_id`, `stripe_session_id`. **O script de setup está desatualizado? Devo atualizá-lo com todas as colunas?**

**Resposta:**

Sim

### Q2.8 — `download-count/route.ts` faz `CREATE TABLE IF NOT EXISTS` em cada request
Em `app/api/download-count/route.ts:5-13`, a função `ensureTable()` é chamada em cada GET e POST, executando `CREATE TABLE IF NOT EXISTS` toda vez. **Isso é um overhead desnecessário? Devo criar a tabela no script de setup e remover o `ensureTable()`?**

**Resposta:**

Nao

### Q2.9 — `download-count` POST não valida autenticação
A rota `POST /api/download-count` aceita qualquer requisição sem verificar se o usuário está logado. Qualquer pessoa pode inflar o contador de downloads enviando POSTs arbitrários. **Devo proteger essa rota com verificação de JWT?**

**Resposta:**

Nao

### Q2.10 — `download/route.ts` redireciona para URL do Blob diretamente
Em `app/api/download/route.ts:46`:
```ts
return NextResponse.redirect(DOWNLOAD_FILE_URL);
```
Isso expõe a URL pública do Vercel Blob. Qualquer um que obtenha essa URL pode baixar o arquivo sem autenticação. **Isso é aceitável ou devo proxy o download pela API para manter a URL privada?**

**Resposta:**

Nao, fazer o proxy

## 3. CONSISTÊNCIA & CÓDIGO

### Q3.1 — Mistura de idiomas na API de login
A rota `/api/login` usa campos em português (`senha`, `status: 'negado'`, `mensagem`) enquanto todas as outras APIs usam inglês (`password`, `status: 'error'`, `message`). **Devo padronizar tudo em inglês para consistência?**

**Resposta:**

Sim

### Q3.2 — Dois `from` diferentes para envio de email
No registro (resend de código): `from: 'VRadar <noreply@vradar.com.br>'`
No registro (novo usuário): `from: 'VRadar <onboarding@resend.dev>'`
No webhook: `from: 'VRadar <onboarding@resend.dev>'`

O `onboarding@resend.dev` é o domínio de teste do Resend. **Isso é intencional (domínio ainda não verificado) ou um bug que deveria ser `noreply@vradar.com.br` em todos?**

**Resposta:**

Sim

### Q3.3 — Hard-coded locale `'pt'` na rota de download
Em `app/api/download/route.ts:13`:
```ts
return `${url.origin}/pt/login`;
```
A URL de redirect para login é hard-coded com locale `pt`. Se um usuário EN acessar, será redirecionado para a versão PT. **Devo detectar o locale do usuário (via cookie, header Accept-Language ou referer)?**

**Resposta:**

Sim

### Q3.4 — Hard-coded locale `'pt'` na rota de download (redirect pós-pagamento)
Em `app/api/download/route.ts:42`:
```ts
return NextResponse.redirect(`${url.origin}/pt#pricing`);
```
Mesmo problema que Q3.3. **Devo corrigir?**

**Resposta:**

Sim

### Q3.5 — Hard-coded locale no link de reset de senha
Em `app/api/forgot-password/route.ts:44`:
```ts
const resetLink = `${origin}/pt/redefinir-senha?token=${token}`;
```
O link de redefinição de senha sempre aponta para `/pt/`. **Devo detectar o locale do usuário e gerar o link adequado?**

**Resposta:**

Sim

### Q3.6 — Header.tsx tem textos hard-coded fora do i18n
Em `components/Header.tsx:107`:
```tsx
Guia de Instalação
```
E na linha 160:
```tsx
Tutorial TabMem
```
Esses textos não usam o sistema de tradução. **Devo movê-los para os arquivos i18n?**

**Resposta:**

Sim

### Q3.7 — Admin page totalmente hard-coded em português
Todo o `app/[locale]/admin/page.tsx` e `admin/login/page.tsx` têm textos em português sem usar i18n ("Painel Admin", "Usuários", "Pagos", "Verificados", etc.). **Devo internacionalizar o painel admin ou ele será sempre PT-only?**

**Resposta:**

Sim

### Q3.8 — Admin logout não é via API
Em `app/[locale]/admin/page.tsx:47`:
```ts
document.cookie = 'vradar_admin_token=; expires=...';
```
O logout do admin manipula cookies via `document.cookie` ao invés de chamar uma API. Isso funciona mas não limpa o cookie `httpOnly` (que é setado na API). **Isso é um bug — o cookie httpOnly não pode ser deletado via JS?**

**Resposta:**

Sim

### Q3.9 — `eslint-disable` para o tipo `any` em `lib/db.ts`
O `_sql` é tipado como `any`. **Devo tipar corretamente usando o tipo retornado por `neon()`?**

**Resposta:**

Sim

## 4. PERFORMANCE

### Q4.1 — VLibras carrega script externo de 1MB+ para todos os visitantes
Em `components/VLibras.tsx`, o script do VLibras (tradução para Libras) é carregado para todos os visitantes, mesmo os que não precisam. O script é pesado (~1-2MB). **Devo fazer lazy loading condicionado a um botão de ativação, ou manter carregando sempre por acessibilidade?**

**Resposta:**

Sim

### Q4.2 — Imagem do logo com espaço no nome do arquivo
Referenciado em todo o projeto: `"/images/logo-vradar.png"`. Espaços em nomes de arquivo podem causar problemas em URLs e builds. **Devo renomear para algo como `logo-vradar.png`?**

**Resposta:**

Sim

### Q4.3 — Hero faz fetch de `/api/download-count` em toda visita à landing page
Cada visitante da landing page (mesmo não logado) faz uma request GET ao banco de dados para buscar o download count. Com muitas visitas, isso pode gerar carga desnecessária. **Devo cachear essa resposta (ISR, cache-control headers, ou SWR no client)?**

**Resposta:**

Nao

### Q4.4 — Testimonials usa `<img>` ao invés de `<Image>` do Next.js
Em `components/Testimonials.tsx:77`:
```tsx
<img src={`https://img.youtube.com/vi/${video.id}/maxresdefault.jpg`} />
```
O componente usa `<img>` nativo ao invés de `next/image`, perdendo otimizações automáticas (lazy loading, formatos modernos, sizing). **Devo trocar por `<Image>`?**

**Resposta:**

Nao

### Q4.5 — Nenhuma strategy de caching nas API routes
Nenhuma rota define `Cache-Control` headers. Rotas como `/api/version` e `/api/download-count` (GET) poderiam ser cacheadas. **Devo adicionar caching headers?**

**Resposta:**

Sim

## 5. SEO & METADATA

### Q5.1 — Structured data com `aggregateRating` falso
Em `app/[locale]/layout.tsx:114-118`:
```json
"aggregateRating": {
    "ratingValue": "4.9",
    "ratingCount": "5000"
}
```
Esses dados são fabricados (o projeto é de mestrado com poucos usuários). Isso pode causar penalização do Google por Rich Snippet spam. **Devo remover o `aggregateRating` ou substituir por dados reais?**

**Resposta:**

Sim
### Q5.2 — `metadataBase` inconsistente
- `app/layout.tsx:13`: `new URL('https://vradar.com.br')` (sem www)
- `app/[locale]/layout.tsx:23`: `new URL('https://www.vradar.com.br')` (com www)

**Qual é o domínio canônico? Devo unificar?**

**Resposta:**

Sim

### Q5.3 — Sitemap inclui rotas que não existem
Em `app/sitemap.ts:12`:
```ts
'/esqueci-senha',
```
A rota real é `/recuperar-senha`, não `/esqueci-senha`. Isso gera um 404 no sitemap. **Devo corrigir?**

**Resposta:**

Sim


### Q5.4 — Sitemap não inclui a rota `/download`
A rota `/download` (que redireciona para tutorial) não está no sitemap. **Devo adicioná-la ou está corretamente omitida?**

**Resposta:**

Sim

### Q5.5 — `robots.ts` referencia sitemap sem www
Em `app/robots.ts:10`:
```ts
sitemap: 'https://vradar.com.br/sitemap.xml',
```
Se o domínio canônico for com www, isso precisa ser atualizado. **Qual é o correto?**

**Resposta:**

https://vradar.com.br/sitemap.xml

## 6. i18n & TRADUÇÕES

### Q6.1 — Texto do Hero diz "5.000 gamers em 50+ países"
Em `messages/pt.json:16`:
```json
"highlight": "Usado por mais de 5.000 gamers em 50+ países"
```
Esses números são reais? Para um projeto de mestrado, isso pode ser visto como desonesto. O CTA já foi atualizado para "dezenas". **Devo remover/atualizar o `highlight` também?**

**Resposta:**

Remova o highlight

### Q6.2 — Hero stats com "Usuários Ativos", "Países", "Avaliação" nunca são renderizados
Em `messages/pt.json:20-23`:
```json
"stats": { "users": "Usuários Ativos", "countries": "Países", "rating": "Avaliação" }
```
Essas chaves existem mas não são usadas em nenhum componente. **São dead code? Posso remover?**

**Resposta:**

Sim

### Q6.3 — Tutorial menciona "AudioRadar" ao invés de "VRadar"
Em `messages/pt.json:452`:
```json
"title": "Guia de Instalação Passo a Passo – AudioRadar"
```
E na `step6`:
```json
"title": "Instalar o AudioRadar (VRadar)"
```
**"AudioRadar" é um nome antigo/interno do produto? Devo unificar tudo para "VRadar"?**

**Resposta:**

Sim

### Q6.4 — Copyright "© 2026" hard-coded
Em `messages/pt.json:151`:
```json
"copyright": "© 2026 VRadar. Todos os direitos reservados."
```
O ano está hard-coded. **Devo gerar dinamicamente?**

**Resposta:**

Sim

## 7. UX & FUNCIONALIDADE

### Q7.1 — Não há indicação de password strength no registro
O formulário de registro aceita qualquer senha com 6+ caracteres. **Devo adicionar um indicador de força da senha ou validação adicional (maiúscula, número, etc)?**

**Resposta:**

Sim

### Q7.2 — Checkout success verifica pagamento mas não trata falha
Em `app/[locale]/checkout/sucesso/page.tsx:22-28`:
```ts
await fetch('/api/verify-payment', { ... });
// Não verifica a resposta
```
A resposta do `verify-payment` é ignorada. Se o pagamento falhou, o usuário ainda vê a tela de "sucesso". **Devo verificar o resultado e mostrar erro se o pagamento não foi confirmado?**

**Resposta:**

Sim

### Q7.3 — Nenhuma rota de "alterar senha" para usuários logados
Existe "recuperar senha" (via email), mas não há opção para um usuário logado alterar sua senha diretamente. **Devo implementar?**

**Resposta:**

Sim

### Q7.4 — Nenhuma rota de "deletar conta"
A LGPD exige que o usuário possa solicitar a exclusão dos seus dados. Não existe funcionalidade para isso. **Devo implementar uma rota de exclusão de conta?**

**Resposta:**

Nao

### Q7.5 — Login não redireciona de volta após redirect por proteção
Se o middleware redireciona para `/login` por falta de auth, após o login o usuário vai para `/member`. Mas se ele estava tentando acessar `/checkout/sucesso`, deveria voltar para lá. **Devo implementar redirect-back com `?redirect=` query param?**

**Resposta:**

Sim

### Q7.6 — Botão "Pay Now" hard-coded com preço "R$ 79"
Em `messages/pt.json:248`:
```json
"payNow": "Pagar Agora — R$ 79"
```
Se o preço mudar, precisa atualizar em 3 lugares (Pricing component, member page, e o checkout route). **Devo centralizar o preço em uma config?**

**Resposta:**

Sim

### Q7.7 — Não há feedback visual quando o download count é atualizado
No member page, ao clicar no botão de download, o POST para `/api/download-count` acontece no background. Se falhar, o usuário não sabe. **Isso é aceitável ou devo adicionar algum feedback?**

**Resposta:**

Nao

## 8. TESTES & QUALIDADE

### Q8.1 — Zero testes
Não há nenhum teste (unit, integration ou e2e) no projeto. **Devo implementar testes? Se sim, qual framework prefere (Jest, Vitest, Playwright)?**

**Resposta:**

Sim, jest

### Q8.2 — Nenhum schema validation (Zod, etc)
As APIs fazem validação manual (`if (!email)`) sem schema validation. Isso é propenso a erros. **Devo implementar Zod ou similar para validar inputs das APIs?**

**Resposta:**

Sim

### Q8.3 — Sem TypeScript strict para API responses
As respostas das APIs não têm tipos definidos — cada rota retorna um formato ligeiramente diferente. **Devo criar tipos compartilhados para API responses?**

**Resposta:**

Sim

## 9. INFRAESTRUTURA & DEPLOY

### Q9.1 — Vercel region `gru1` apenas
Em `vercel.json:4-6`:
```json
"regions": ["gru1"]
```
Apenas a região de São Paulo está configurada. Se houver usuários internacionais (o site tem versão EN), eles terão latência alta. **Devo adicionar outras regiões ou manter apenas GRU1?**

**Resposta:**

Manter apenas GRU1

### Q9.2 — Sem environment variable validation na inicialização
Se variáveis críticas como `DATABASE_URL`, `STRIPE_SECRET_KEY`, `RESEND_API_KEY` não estiverem definidas, o erro só aparece no momento do request. **Devo validar variáveis de ambiente no build/startup?**

**Resposta:**

sim

### Q9.3 — Sem migration system para o banco de dados
As tabelas são criadas via script (`setup-db.js`) ou inline (`ensureTable` em download-count). Não há sistema de migrations. **Devo implementar um (Drizzle, Prisma, ou migrations manuais)?**

**Resposta:**

Nao

## 10. FREEMIUM MODEL

### Q10.1 — O que é "free" no modelo freemium?
O site menciona "freemium" mas o fluxo atual é: registrar gratuitamente → pagar R$79 → baixar. O que o usuário gratuito ganha? **Qual é a proposta de valor para o tier gratuito?**

**Resposta:**

Remova, nao tem gratuito por enquanto

### Q10.2 — Não há trial ou demo
Não existe versão trial, demo limitada ou vídeo interativo que permita ao usuário experimentar o VRadar antes de comprar. **Há planos para implementar algum tipo de trial?**

**Resposta:**

Sim, no futuro

### Q10.3 — Download count pode ser enganoso
O download count inclui re-downloads do mesmo usuário. **Devo contar apenas downloads únicos (por email)?**

**Resposta:**

Nao
