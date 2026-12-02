# Naatalix by ATAABA

**Naatalix** est un ERP/CRM SaaS multi-tenant pour les TPE/PME d'Afrique de l'Ouest, construit sur le même backend que **ModèlePro** (place de marché artisans/clients). Contexte sénégalais : monnaie FCFA, paiements Wave / Orange Money / Free Money / DexPay.

- Référence complète des endpoints Naatalix : [`modelepro-backend/API_NAATALIX.md`](modelepro-backend/API_NAATALIX.md)
- Historique des décisions de conception : [`JOURNAL.md`](JOURNAL.md)
- Roadmap et méthodologie : [`ROADMAP_BACKEND.md`](ROADMAP_BACKEND.md)

---

## Structure du projet

```
modelpro/
├── modelepro-backend/   # API REST Node.js / Express / TypeScript (Naatalix + ModèlePro)
└── modelpro-mobile/     # Application mobile React Native / Expo (ModèlePro)
```

---

## Backend (`modelepro-backend`)

| Couche | Choix |
|---|---|
| Runtime | Node.js 20 LTS |
| Framework | Express 5.x + TypeScript 5.4 |
| ORM | Sequelize 6 + sequelize-typescript |
| Base de données | PostgreSQL (prod) / SQLite in-memory (tests) |
| Auth | JWT 7 jours + bcrypt + 2FA (TOTP staff / OTP e-mail entreprises) |
| Fichiers | Multer — stockage local (`/uploads/`) + Cloudinary (photos marketplace) |
| Tests | Jest 29 + Supertest — **467/469 passants** |
| CI | GitHub Actions (`.github/workflows/nodejs-ci.yml`) |
| API Docs | Swagger UI — `GET /api/docs` (dev) · `GET /api/docs.json` |
| Déploiement cible | VPS (Nginx + PM2) |

### Lancer le backend

```bash
cd modelepro-backend
cp .env.example .env   # renseigner les variables requises ci-dessous
npm install
npm run dev            # http://localhost:5000/api/v1
```

### Variables d'environnement requises

```env
NODE_ENV=development
PORT=5000

# Base de données PostgreSQL
DB_HOST=localhost
DB_PORT=5432
DB_NAME=modelpro
DB_USER=postgres
DB_PASSWORD=<mot_de_passe>

# Sécurité — obligatoire, le serveur refuse de démarrer sans elles hors test
JWT_SECRET=<clé_secrète_longue>
APP_BASE_URL=http://localhost:5000

# Optionnel en développement
SMTP_HOST=         # e-mail OTP / alertes métier (journalise en console si absent)
SMTP_PORT=587
SMTP_USER=
SMTP_PASSWORD=
SMTP_FROM=

# Optionnel — DexPay (paiement abonnements Naatalix)
DEXPAY_PUBLIC_KEY=
DEXPAY_SECRET_KEY=
DEXPAY_BASE_URL=https://api.sandbox.dexpay.africa/v1
# DEXPAY_PRODUCT_* : générés par `npm run dexpay:setup-products`

# Optionnel — Cloudinary (photos marketplace ModèlePro)
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=

# Production uniquement
CORS_ORIGINS=https://app.naatalix.com,https://admin.naatalix.com
```

### Tests

```bash
npm test          # suite complète (Jest + Supertest, SQLite in-memory)
npm run build     # vérification TypeScript
npx tsc --noEmit  # vérification des types uniquement
```

---

## Modules Naatalix (ERP/CRM)

| Module | Statut | Formule minimale |
|---|---|---|
| Organisations / Multi-tenant | ✅ Complet | Toutes |
| CRM (clients, prospects, contacts) | ✅ Complet | Toutes |
| Pipeline commercial (opportunités) | ✅ Complet | Pro+ |
| Tâches / Rendez-vous CRM | ✅ Complet | Pro+ |
| Catalogue produits/services | ✅ Complet | Toutes |
| Devis | ✅ Complet | Toutes |
| Commandes commerciales | ✅ Complet | Toutes |
| Facturation & règlements | ✅ Complet | Toutes |
| Avoirs | ✅ Complet | Pro+ |
| Fournisseurs & achats | ✅ Complet | Toutes |
| Stocks (mouvements, inventaire, alertes) | ✅ Complet | Toutes (alertes/valorisation Pro+) |
| Reporting multisite | ✅ Complet | Business |
| Génération PDF (devis, facture, BL, reçu…) | ✅ Complet | Toutes |
| Export CSV | ✅ Complet | Toutes |
| Module rentabilité (simulations, marges) | ✅ Complet | Toutes (avancé Pro+) |
| Score de santé financière /100 | ✅ Complet | Pro+ |
| Prévisionnel vs réel | ✅ Complet | Pro+ |
| Trésorerie prévisionnelle | ✅ Complet | Pro+ |
| Dashboard de pilotage | ✅ Complet | Toutes (sections par formule) |
| Abonnements SaaS (Essentiel/Pro/Business) | ✅ Complet | — |
| Paiement abonnements via DexPay | ✅ Complet | — |
| Back-office ATAABA (staff, audit) | ✅ Complet | — |
| Support (tickets) | ✅ Complet | — |
| 2FA TOTP (staff) + OTP e-mail (entreprises) | ✅ Complet | — |
| Notifications e-mail (alertes métier) | ✅ Complet | — |
| Journal d'activité équipe | ✅ Complet | Toutes |
| Déconnexion serveur (invalidation JWT) | ✅ Complet | — |

### Formules d'abonnement

| Formule | Prix/mois | Utilisateurs | Sites | Périmètre |
|---|---|---|---|---|
| Essentiel | 5 000 FCFA | 2 | 1 | Gestion commerciale de base |
| Pro | 10 000 FCFA | 5 | 2 | + stock, rentabilité avancée, pipeline |
| Business | 20 000 FCFA | 15 | 5 | + multisite, consolidation, reporting avancé |
| Entreprise | Sur devis | Illimité | Illimité | Négocié au cas par cas |

---

## ModèlePro (Marketplace artisans)

Le même backend sert aussi **ModèlePro**, la place de marché mobile artisans/clients.

### Fonctionnalités ModèlePro

**Espace Client** : catalogue artisans, prise de commande, suivi de fabrication (7 étapes), rendez-vous, messagerie, paiements (Wave/OM/Free Money/Espèces), avis 5 critères, réclamations.

**Espace Artisan** : dashboard statistiques, gestion catalogue, réception/traitement des commandes, agenda, profil + photos d'atelier, abonnement (Essentiel/Pro/Business).

**Paiements** : Wave, Orange Money, Free Money, Espèces — paiements réels via PayTech (IPN signé, idempotent).

### Application mobile ModèlePro

```bash
cd modelpro-mobile
cp .env.local.example .env.local   # EXPO_PUBLIC_API_URL=http://<IP>:5000/api/v1
npm install --legacy-peer-deps
npx expo run:android
```

| Couche | Choix |
|---|---|
| Framework | React Native 0.86 + Expo SDK 53 |
| Navigation | expo-router v4 (file-based) |
| État | Zustand + TanStack Query |
| UI | NativeWind + expo-blur + react-native-reanimated v4 |
| Formulaires | React Hook Form + Zod |

---

## Points de vigilance intégration front

| Point | Spec/frontend | Backend réel |
|---|---|---|
| Profil artisan | `GET /artisans/me` | `GET /artisans/profile` |
| Liste artisans publique | `GET /artisans` | `GET /artisans/search` |
| Messagerie temps réel | WebSocket | REST polling uniquement (V1) |
