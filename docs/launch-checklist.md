# Checklist de lansare pilot

## Automatizări în repository

- Politica de tenant și rolurile owner/member: `npm test`.
- Tipuri, migrații și build: `npm run typecheck`, `npm run db:generate`, `npm run build`.
- Integrarea PostgreSQL, email, storage și Stripe necesită servicii și chei de test, care nu sunt incluse în repository.

## Scenarii de acceptanță

| # | Scenariu | Situație în cod | Verificare rămasă |
| --- | --- | --- | --- |
| 1 | Cont nou, verificare email, magazin | Pagini, Better Auth și onboarding implementate | Necesită Resend + PostgreSQL end-to-end |
| 2 | Produs și reel publicat în storefront | API, upload semnat, player și CTA implementate | Necesită S3 compatibil și browser |
| 3 | Cumpărător, webhook semnat, comandă plătită | Stripe Checkout direct + webhook implementate | Necesită Connect aprobat și chei de test |
| 4 | Magazinul vede doar datele sale | Rutele dashboard sunt scoped prin apartenența sesiunii | Test de integrare cu două magazine |
| 5 | Schimbare ID/body/query/header între magazine | Tenantul vine din user → membership; body strict și foreign keys compuse | Test HTTP multi-tenant cu PostgreSQL |
| 6 | Administrator explicit și audit | Rol separat, toate rutele admin auditate | Test HTTP cu user admin și non-admin |
| 7 | Abonament SaaS separat de cumpărător | Mode Checkout, metadata și processor labels separate | Test Stripe în sandbox |
| 8 | Webhook duplicat | Cheie unică eveniment + tranzacție DB | Test webhook duplicat în sandbox |
| 9 | Nicio dată privată expusă public | Proiecții publice separate | Test de răspuns API cu fixture-uri |
| 10 | Pornire de la bază goală și Coolify | Dockerfile, Compose local, SQL migration și ghid incluse | Test efectiv de deployment în mediu cu Docker/PostgreSQL |

## Dependențe externe pentru pilot

- Cont Resend activ și domeniu expeditor verificat.
- PostgreSQL persistent și backupuri.
- Bucket S3 compatibil, endpoint public de semnare/read și CORS configurat.
- Aprobarea Connect pentru contul platformei Stripe din România și verificarea că onboardingul conturilor comercianților RO permite card payments și payouts.
- Stripe Billing Price, portal configurat, webhooks semnate și chei distincte test/live.
- Termeni, confidențialitate, politici de livrare/rambursare și verificarea obligațiilor comerciale înainte de acceptarea comenzilor reale.

Checkout-ul public se activează doar când Stripe raportează atât `charges_enabled`, cât și `payouts_enabled`. Aplicația nu marchează plata ca finalizată pe baza redirectului browserului.
