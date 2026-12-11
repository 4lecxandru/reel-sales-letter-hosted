# Arhitectură și permisiuni

## Aplicație

- Nuxt 4/Nitro găzduiește pagini, server routes și servicii în același deploy.
- Better Auth gestionează credentialele, sesiunea, verificarea emailului și resetarea parolei; PostgreSQL este adapterul Drizzle.
- Drizzle ORM definește migrațiile și accesul la PostgreSQL.
- AWS SDK S3 semnează uploadurile directe prin POST cu politică de dimensiune/tip; serverul verifică `HEAD` și semnătura binară a fișierului. Media este păstrată într-un bucket privat și redată prin URL-uri GET semnate temporar. Nu există transcoding.
- Resend livrează emailurile transactionale.
- Stripe are flux separat pentru billing-ul platformei și conturile conectate ale magazinelor.

Surse oficiale pentru integrarea folosită: [Nuxt 4](https://nuxt.com/docs/4.x/community/roadmap), [Better Auth în Nuxt](https://better-auth.com/docs/integrations/nuxt), [Stripe Connect](https://docs.stripe.com/connect), [disponibilitatea Stripe pe țări](https://stripe.com/global).

## Tenant și permisiuni

Magazinul este tenantul. Rutele private nu citesc `tenant_id`, `x-tenant-id` ori `storeId` din browser ca dovadă de acces. Ele cer o sesiune verificată, caută apartenența după ID-ul utilizatorului din sesiune, apoi derivează tenantul din apartenența găsită. ID-urile de resurse din URL sunt filtrate împreună cu `store_id` al contextului server-side.

`store_membership` are rolurile `store_owner` și `store_member`; permisiunile de proprietar sunt cerute pentru plăți, facturare și setări. `platform_admin` este într-un tabel separat. Fiecare rută administrativă verifică rolul și înregistrează vizualizarea/modificarea în `audit_log`. Nu există rută publică de creare administrator și nu există impersonare.

Relațiile produs/reel/coș/comandă folosesc foreign keys compuse cu `store_id`, împiedicând asocierea accidentală a unui produs din alt magazin. Storefrontul public selectează doar magazinul publicat și câmpurile necesare; nu returnează emailuri cumpărători sau comenzi.

PostgreSQL RLS nu este activat în acest MVP. Aplicația folosește explicit filtrarea tenantului în fiecare server route și rolul `rsl_app` fără privilegii de superuser. Migrările se execută cu rolul separat `reelsales_owner`. Accesul cross-tenant al administratorilor este autorizat și auditat în server routes.

## Plăți

### Abonament ReelSalesLetter

Checkout în mod `subscription` este creat pe contul platformei. `customer.subscription.*` și `invoice.payment_failed` actualizează abonamentul tenantului. Planurile, limitele și prețurile sunt în `saas_plan`; limitele se verifică server-side.

### Cumpărătorul magazinului

Comerciantul pornește onboardingul Stripe Express. După `account.updated`, checkout-ul public este activ numai dacă Stripe confirmă `charges_enabled` și `payouts_enabled`. Checkout-ul de cumpărător este creat în contextul contului conectat, ca plată directă. Aplicația nu colectează sau redistribuie manual fonduri și nu stochează date de card.

Stripe Webhook validează semnătura pe body-ul brut. `webhook_event` are cheie unică `(processor,event_id)`, iar evenimentul, plata și actualizarea comenzii sunt procesate idempotent în aceeași tranzacție. Stocul este rezervat înainte de checkout și eliberat la expirarea/eșecul sesiunii. Confirmarea emailului este o sarcină persistentă care poate fi reîncercată la livrarea webhookului duplicat.

### Dependență externă

Disponibilitatea Stripe pentru conturi obișnuite în România nu confirmă automat aprobarea Connect ori capabilitățile platformei. Contul platformei trebuie aprobat pentru Connect și trebuie să permită onboardingul conturilor comercianților din țara vizată. Până atunci, codul nu simulează conturi conectate: apelul Stripe poate eșua și checkout-ul rămâne dezactivat.
