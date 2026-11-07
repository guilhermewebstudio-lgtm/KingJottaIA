# KingJA

Plataforma web de registo e estatísticas descritivas de resultados (Bac Bo, Football Studio, Immersive Roulette) para utilizadores autorizados, com controlo de acessos e painel de administração.

> **Âmbito.** A KingJA mostra o histórico introduzido e estatísticas descritivas reais. **Não emite sinais nem previsões**: cada ronda é independente das anteriores e nenhum padrão passado torna um resultado futuro mais provável. O motor de sinais/estratégias do prompt original não foi implementado de propósito.

## O que está feito

- Registo (email, telemóvel com indicativo, password + confirmação, confirmação de 18+), emails e telefones únicos.
- Login por **email + password** ou **telemóvel + password**; limite de tentativas (5 falhas → 15 min).
- Passwords com bcrypt (custo 12); sessões em BD com token aleatório (só o hash fica guardado), cookie httpOnly.
- Recuperação de password por email (link de 30 min, uso único, termina sessões antigas).
- Estados **pendente / ativo / bloqueado** verificados **no servidor a cada pedido**; bloquear termina as sessões e corta o acesso de imediato.
- Painel admin: resumo, pesquisa/filtro de utilizadores, aprovar, bloquear, desbloquear, confirmar depósito (manual), quem alterou cada estado, **registo de auditoria**.
- Dashboard com 3 jogos; por jogo: catalogador manual (só admins), histórico, sequência atual/maior sequência, distribuição (com referência teórica quando aplicável), roleta com dúzias, colunas, cor e zero tratado à parte.
- Aviso de jogo responsável / 18+ / natureza aleatória em todas as páginas.
- Design dark + laranja/prata, animações, mobile-first. Logótipos SVG em `public/` (principal, símbolo, favicon, versões para fundo claro e escuro).
- Testes automatizados (`npm test`) para auth/estados/permissões e regras dos jogos.

## Como correr

```bash
npm install
cp .env.example .env.local   # preenche SETUP_TOKEN
npm run dev                  # http://localhost:3000
```

Requer Node 22.13+ (usa o SQLite incluído no Node, sem dependências nativas).

### Variáveis de ambiente

| Variável | Para quê |
|---|---|
| `DATABASE_PATH` | Ficheiro SQLite (em produção, num volume persistente) |
| `SETUP_TOKEN` | Segredo (≥16 chars) para criar o 1.º admin em `/setup` |
| `APP_URL` | URL público (links de recuperação de password) |
| `SMTP_URL` | Opcional. Sem isto, o link de recuperação aparece na consola do servidor |
| `MAIL_FROM` | Remetente dos emails |

### Primeiro administrador

1. Define `SETUP_TOKEN` (gera com `node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"`).
2. Abre `/setup`, mete o token e os dados do admin. A página deixa de existir assim que há um admin.

## Antes de publicar online

- Usar HTTPS (o cookie de sessão é `secure` em produção).
- Volume persistente para `DATABASE_PATH` e backups. Para várias instâncias ou escala, migrar para PostgreSQL.
- Configurar `SMTP_URL`.
- Rever os termos legais: promover casinos e restringir a maiores de 18 tem regras próprias (em Portugal, publicidade a jogo online é regulada pelo SRIJ). Convém validar isto antes de abrir a pessoas reais.

## Integração futura com API de resultados

Todos os resultados entram por `addResults()` em `src/lib/results.ts` (campo `source`). Uma API externa chama a mesma função com `source = "api:<nome>"`, sem mexer no resto. Hoje só existe introdução manual.

## Estrutura

- `src/lib/accounts.ts` – contas, sessões, auditoria (sem dependência do Next, testável)
- `src/lib/games.ts` – regras e estatísticas dos jogos
- `src/lib/results.ts` – catalogador
- `src/app/` – páginas (`admin/`, `(app)/` para a área autenticada)

## Deploy no Render

1. Põe este projeto num repositório GitHub (sem `node_modules`, `.next`, `data` nem `.env.local`).
2. No Render: **New → Blueprint**, escolhe o repositório. O `render.yaml` cria o serviço com um disco em `/var/data` (a base de dados fica lá).
3. Quando pedir, preenche `APP_URL` (o endereço `https://….onrender.com` do serviço; se ainda não souberes, põe qualquer coisa e corrige depois) e `BETMIND_WS_URL`.
4. Depois do deploy, em **Environment** copia o valor de `SETUP_TOKEN`, abre `https://o-teu-serviço.onrender.com/setup` e cria o primeiro administrador.
5. O serviço precisa de um plano pago: o plano grátis não tem disco persistente (perdias a base de dados) e adormece, o que corta a ligação à BetMind.
