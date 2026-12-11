# Deployment în Coolify

## Servicii

Rulează imaginea construită din `Dockerfile` în Coolify. Configurează PostgreSQL administrat și un bucket S3 compatibil privat. `docker-compose.yml` este destinat dezvoltării locale; pentru producție, folosește domenii publice/TLS pentru aplicație și endpointul object storage accesibil browserului.

Configurează:

1. Domeniu pentru aplicație și HTTPS activ în Coolify; `NUXT_APP_BASE_URL` trebuie să fie originea HTTPS exactă.
2. PostgreSQL cu două roluri: `reelsales_owner` (migrator) și `rsl_app` (runtime), care trebuie să fie utilizator fără superuser. Migrează schema cu `MIGRATIONS_DATABASE_URL` dintr-un job controlat. Migrarea revocă explicit drepturile de scriere ale rolului aplicației pe `platform_admin`.
3. Bucket S3 privat, endpoint server-side `NUXT_S3_ENDPOINT`, endpoint browser `NUXT_S3_PUBLIC_ENDPOINT`, bucket, regiune și chei separate pentru aplicație. Permite CORS pentru originea aplicației și metoda `POST` (presigned POST), `GET`, `HEAD`; permite header-ele browserului necesare și expune `ETag`.
4. Resend: verifică domeniul expeditorului și configurează `NUXT_RESEND_API_KEY` / `NUXT_EMAIL_FROM`.
5. Stripe: configurează contul platformei, aprobarea Connect, portalul de facturare și un preț recurent lunar. Stochează `NUXT_STRIPE_SECRET_KEY`, `NUXT_STRIPE_WEBHOOK_SECRET` și `NUXT_STRIPE_SAAS_PRICE_MONTHLY` în variabilele Coolify, niciodată în Git.

## Variabile

| Variabilă | Rol |
| --- | --- |
| `NUXT_APP_BASE_URL` | Origine publică HTTPS, folosită pentru trusted origins și return URLs |
| `NUXT_DATABASE_URL` | Rolul aplicației PostgreSQL, fără superuser |
| `MIGRATIONS_DATABASE_URL` | Rolul separat pentru `npm run db:migrate`, `db:seed`, `admin:invite` |
| `NUXT_AUTH_SECRET` | Secret aleatoriu de cel puțin 32 de caractere, comun tuturor replicilor |
| `NUXT_RESEND_API_KEY`, `NUXT_EMAIL_FROM` | Email de verificare, resetare și confirmări de comandă |
| `NUXT_STRIPE_SECRET_KEY` | Stripe secret al platformei |
| `NUXT_STRIPE_WEBHOOK_SECRET` | Secretul endpointului webhook Stripe |
| `NUXT_STRIPE_SAAS_PRICE_MONTHLY` | Stripe Price ID al planului SaaS plătit |
| `NUXT_S3_ENDPOINT`, `NUXT_S3_PUBLIC_ENDPOINT`, `NUXT_S3_REGION`, `NUXT_S3_BUCKET`, `NUXT_S3_ACCESS_KEY_ID`, `NUXT_S3_SECRET_ACCESS_KEY` | Uploaduri directe și URL-uri temporare pentru media |

`APP_BASE_URL`, `DATABASE_URL` și celelalte forme fără prefix sunt folosite la `npm run dev` din `.env`. Coolify trebuie să seteze variantele `NUXT_*` pentru runtime-ul Nuxt.

## Migrations și administrator inițial

1. Rulează `npm run db:migrate` o singură dată pentru release, cu `MIGRATIONS_DATABASE_URL`.
2. Rulează `npm run db:seed` pentru planurile implicite. Configurarea Stripe Price ID și prețul în bani sunt explicate în `.env.example`.
3. Înregistrează un cont normal, verifică emailul și obține acces la rolul de migrator.
4. Setează temporar `INITIAL_ADMIN_EMAIL` la emailul verificat și `INITIAL_ADMIN_SEED_CONFIRM=SEED_INITIAL_PLATFORM_ADMIN`; rulează `npm run admin:invite` cu rolul migrator.
5. Elimină imediat ambele variabile. Scriptul refuză să creeze un administrator dacă există deja unul.
6. Configurează endpointul Stripe `https://<domeniu>/api/webhooks/stripe` pentru evenimentele Connected accounts și platformă: `account.updated`, `checkout.session.completed`, `checkout.session.expired`, `checkout.session.async_payment_failed`, `payment_intent.payment_failed`, `charge.refunded`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.payment_failed`.

Webhookurile de test trebuie să aibă propriul secret de test. Secretul endpointului din production este diferit.

## Pornire și verificare

Imaginea răspunde la `GET /api/health`, care verifică PostgreSQL. Păstrează volumele bazei și object storage în servicii persistente. Setează backupuri PostgreSQL și lifecycle/backup pentru media înainte de pilot. Nu modifica deployment-ul existent pentru alte aplicații; această imagine este izolată în `reel-sales-letter-hosted/`.
