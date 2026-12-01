# Dreamworth — site do sorteio

Site estático (`index.html` + `assets/`) com funções de servidor em `api/` para o pagamento pela Stripe. Feito para hospedar na **Vercel**.

```
index.html                    ← o site inteiro
assets/                       ← logo, vídeo e fotos
api/create-payment-intent.js  ← cobra os pacotes de entradas (pagamento único)
api/create-subscription.js    ← cria as assinaturas mensais
api/_catalog.js               ← preços e entradas (o servidor cobra sempre por aqui)
api/_lib.js                   ← validações comuns (18+, postcode UK, limite de £500)
package.json                  ← dependência da Stripe
```

## Colocar no ar

1. Suba esta pasta para um repositório no GitHub (o `index.html` na raiz).
2. Na Vercel: **Add New → Project → Import** o repositório. Não precisa mudar nenhuma configuração.
3. Em **Settings → Environment Variables**, crie:
   - `STRIPE_SECRET_KEY` = a chave secreta da Stripe (`sk_live_...` ou `sk_test_...`)
4. No `index.html`, procure `STRIPE_PUBLISHABLE_KEY=""` e coloque a chave publicável (`pk_live_...` ou `pk_test_...`) entre as aspas.
5. Faça um novo deploy (Deployments → Redeploy).

**Nunca** coloque a chave `sk_` no `index.html` nem em nenhum arquivo do GitHub.

Sem a chave `pk_`, o checkout funciona em modo de demonstração (não cobra nada).

## Stripe

- Apple Pay e Google Pay: no painel da Stripe, em **Settings → Payment methods**, ative os dois. Para o Apple Pay, registre o domínio do site em **Settings → Payment method domains**.
- PayPal: ative em **Settings → Payment methods** (precisa de uma conta PayPal Business ligada).
- As assinaturas criam sozinhas os produtos e preços mensais na Stripe na primeira venda de cada plano.
- Cada pagamento guarda no painel da Stripe a referência do pedido, as entradas, o nome, a data de nascimento, o telefone e o endereço do participante (em "Metadata").

## Mudar preços

Altere em **dois lugares**: `api/_catalog.js` e as listas `BUNDLES` / `SUBS` no `index.html`. Se mudar o preço de uma assinatura, desative o preço antigo na Stripe para o servidor criar o novo.
