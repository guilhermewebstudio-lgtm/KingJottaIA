# KING JOTTA I.A (servidor com login real)

App web com registo (nome, email, password), login, logout, redefinição de password por email e o dashboard (análise de gráficos por IA, banca e histórico).

- Passwords guardadas com bcrypt (nunca em texto), sessões em cookie `HttpOnly`, proteção CSRF, limite de tentativas.
- "Esqueci a password": envia um email com o teu template e um link de uso único que expira em 60 minutos. Ao redefinir, todas as sessões antigas terminam.
- O primeiro utilizador a registar-se fica `admin` (ou o email em `ADMIN_EMAIL`).

## Correr no teu computador

```bash
npm install
npm start
# abre http://localhost:3000
```

Sem configurar email, o "esqueci a password" escreve o email no terminal e em `data/outbox/` (modo desenvolvimento), por isso consegues testar o fluxo todo sem enviar nada.

## Variáveis de ambiente

| Variável | Para quê |
|---|---|
| `BASE_URL` | O endereço público (ex: `https://kingjotta.up.railway.app`). Usado nos links dos emails. **Define sempre em produção.** |
| `NODE_ENV=production` | Cookies `Secure` e HSTS |
| `DATA_DIR` | Pasta da base de dados (no Railway: `/data`, com um Volume) |
| `ADMIN_EMAIL` | Email que fica sempre admin |
| `ANTHROPIC_API_KEY` | Liga a análise por IA (sem isto a app funciona, mas o botão Analisar avisa que falta a chave) |
| `ANTHROPIC_MODEL` | Opcional. Por defeito `claude-sonnet-5-5` |
| **Email, escolhe UM:** | |
| `RESEND_API_KEY` + `MAIL_FROM` | Resend (recomendado). `MAIL_FROM` tipo `KING JOTTA I.A <no-reply@teudominio.com>` com o domínio verificado no Resend |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | SMTP normal. Com Gmail: `smtp.gmail.com`, porta `587`, e uma "password de app" (não a password normal). Nota: o Gmail mostra o remetente como a tua conta |

## Pôr no Railway

1. Põe esta pasta num repositório GitHub (o `.gitignore` já deixa de fora `node_modules` e `data`).
2. No Railway: **New Project → Deploy from GitHub repo**.
3. Em **Settings → Volumes**, cria um volume montado em `/data` (sem isto a base de dados apaga-se a cada deploy).
4. Em **Variables**, define: `NODE_ENV=production`, `DATA_DIR=/data`, `BASE_URL=https://<o teu domínio>`, `ADMIN_EMAIL`, `ANTHROPIC_API_KEY` e as variáveis de email.
5. Em **Settings → Networking**, gera o domínio público e copia-o para `BASE_URL`.

Healthcheck: `/health`.

## Notas

- A análise por IA gasta créditos da tua conta Anthropic (cada análise é uma chamada com imagem). Há um limite de 40 análises por hora por IP.
- A base de dados é SQLite num ficheiro (`kj.db`). Faz backup do volume de vez em quando.
- Análise gerada por IA não garante resultados nem é aconselhamento financeiro.
