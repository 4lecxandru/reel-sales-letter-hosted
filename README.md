# ReelSalesLetter Hosted

Aplicație SaaS Nuxt pentru magazine găzduite de platformă. Acesta este un director separat; nu depinde de Medusa, Shopify, WooCommerce sau portalul HACCP.

## Funcții incluse

- Înregistrare Better Auth cu parolă, verificare email, autentificare, resetare parolă și sesiuni cookie.
- Onboarding pentru un magazin per proprietar în UI; modelul de date permite mai multe magazine per utilizator.
- Produse, stoc de bază, imagini, reels MP4, poster și upload direct în object storage S3 cu formular semnat și limită de dimensiune.
- Feed public vertical, catalog, coș per magazin, checkout vizitator, livrare fixă/ridicare și comenzi.
- Checkout Stripe Connect pentru cumpărător și Stripe Billing separat pentru abonamentul SaaS.
- Dashboard comerciant și panou platform_admin cu verificare explicită a rolului și jurnal de audit.
- PostgreSQL/Drizzle, Docker Compose local, Dockerfile pentru Coolify și documentație de lansare.

## Pornire locală

Necesită Node.js 24 și Docker Compose. Creează `.env` din `.env.example`, apoi pornește serviciile:

```powershell
Copy-Item .env.example .env
docker compose up --build
```

Aplicația este la `http://localhost:3000`, MinIO la `http://localhost:9001`. Bucketul MinIO este privat, iar uploadurile browserului folosesc endpointul `S3_PUBLIC_ENDPOINT` și politica CORS din `docker/minio/cors.xml`.

Înainte de înregistrare, configurează `RESEND_API_KEY` și un expeditor verificat; aplicația nu afișează tokenuri de verificare în loguri. Pentru plăți reale configurează Stripe separat. Fără aceste valori, aplicația pornește, însă verificarea emailului și checkout-ul rămân dezactivate.

Pentru dezvoltare fără Docker, pornește PostgreSQL și storage S3 compatibil, exportă variabilele din `.env`, apoi:

```powershell
npm ci
npm run db:migrate
npm run db:seed
npm run dev
```

`db:migrate` rulează cu `MIGRATIONS_DATABASE_URL`; aplicația folosește `DATABASE_URL`. În Compose, `reelsales_owner` este rolul de migrare, iar `rsl_app` este rolul aplicației, fără privilegii de superuser.

## Verificări

```powershell
npm run typecheck
npm test
npm run build
```

Testele locale acoperă politica de apartenență și rolurile. Testele de integrare cu PostgreSQL, storage și Stripe trebuie rulate în mediul de test conectat; checklistul din `docs/launch-checklist.md` separă verificările automate rulate de cele externe.

## Documentație

- [Arhitectură și permisiuni](docs/architecture.md)
- [Deployment Coolify](docs/deployment-coolify.md)
- [Checklist de lansare](docs/launch-checklist.md)

## Limitări de pilot

Un singur șablon de storefront, România/RON, checkout cu card Stripe, fără transcoding, domenii personalizate, retururi automatizate sau integrarea altor motoare comerciale. Eligibilitatea Connect și procesarea reală depind de aprobarea și configurarea contului Stripe al platformei.
