# Naatalix — Back-Office Administration ATAABA
## Spécification Technique v1.0

---

## 1. Vue d'ensemble

Le back-office ATAABA est une interface super-admin **séparée** de l'application Naatalix principale. Elle permet au personnel ATAABA autorisé de superviser la plateforme multi-tenant : entreprises, utilisateurs, abonnements, audit.

**URL d'accès :** `/admin/login` → `/admin/dashboard`
**Isolation totale :** token séparé (`naatalix_admin_token`), store séparé, routes séparées.

---

## 2. Authentification

### 2.1 Mécanisme

- **Endpoint :** `POST /auth/login` (même endpoint que l'app principale)
- **Payload :** `{ telephone, password }`
- **Validation côté frontend :** le JWT retourné doit avoir `role === 'ataaba_staff'`
- **Token stocké dans :** `localStorage.naatalix_admin_token` (jamais `naatalix_token`)
- **Redirect non-authentifié :** toute route `/admin/*` redirige vers `/admin/login`
- **Redirect post-login :** `/admin/dashboard`

### 2.2 Niveaux d'accès (platformRole)

| Role        | Accès                                                            |
|-------------|------------------------------------------------------------------|
| `superadmin` | Lecture + écriture totale (suspendre, réactiver, créer staff) |
| `support`    | Lecture + tickets + membres company                            |
| `readonly`   | Lecture seule (stats, liste companies, audit)                  |

### 2.3 Store Zustand (`adminAuthStore.ts`)

```ts
{
  token: string | null       // lu depuis localStorage
  platformRole: string | null // extrait du JWT au boot
  setToken(token: string): void
  clearToken(): void
}
```

---

## 3. Architecture Frontend

### 3.1 Arborescence

```
naatalix-web/src/
├── store/adminAuthStore.ts
├── lib/adminApi.ts
├── components/admin/AdminLayout.tsx
└── pages/admin/
    ├── AdminLoginPage.tsx
    ├── AdminDashboardPage.tsx
    └── AdminCompaniesPage.tsx
```

### 3.2 Routing (App.tsx)

```
/admin/login       → AdminLoginPage (public, sans layout)
/admin/*           → RequireAdminAuth → AdminLayout
  /admin/dashboard → AdminDashboardPage
  /admin/companies → AdminCompaniesPage
```

### 3.3 `RequireAdminAuth`

Vérifie `useAdminAuthStore().token`. Si absent → redirect `/admin/login`. Ne partage pas l'état avec `RequireAuth`.

---

## 4. API Back-Office (`adminApi.ts`)

Instance axios séparée : `Bearer naatalix_admin_token`, base URL identique.

### Endpoints utilisés

| Méthode | Route                              | Usage                       |
|---------|------------------------------------|-----------------------------|
| GET     | `/backoffice/stats`                | KPIs plateforme             |
| GET     | `/backoffice/companies`            | Liste entreprises (paginée) |
| GET     | `/backoffice/companies/:id`        | Détail entreprise           |
| PATCH   | `/backoffice/companies/:id/suspend`    | Suspendre (superadmin) |
| PATCH   | `/backoffice/companies/:id/reactivate` | Réactiver (superadmin) |

### Types principaux

```ts
PlatformStats {
  companies: { total, actives, suspendues, expirees, trials, nouveauCeMois }
  users: { total, actifs }
  mrr?: number
}

AdminCompany {
  id, nom, telephone, email?, adresse?
  plan?: string
  statut: 'actif' | 'suspendu' | 'expire' | 'trial' | 'inactif'
  membresCount: number
  createdAt: string
  subscription?: { planNom?, statut, dateExpiration? }
}
```

---

## 5. Palette Teal Reef

Choisie pour être **distincte** de la palette principale Dusty Grape (#5f5ba4).

| Token         | Valeur    | Usage                     |
|---------------|-----------|---------------------------|
| Sidebar bg    | `#011916` | Fond sidebar              |
| Sidebar hover | `#0f3330` | Item survolé              |
| Accent        | `#0d9488` | CTA, actif, liens         |
| Accent dark   | `#0a7c72` | Hover sur accent          |
| Accent light  | `#f0fdfa` | Fond section highlighted  |
| Text sidebar  | `#94a3b8` | Liens nav inactifs        |
| Text active   | `#5eead4` | Lien nav actif            |
| Page bg       | `#f8fafc` | Fond contenu principal    |
| Card bg       | `#ffffff` | Fond cartes               |
| Border        | `#e9edf5` | Séparateurs               |

---

## 6. Pages

### 6.1 AdminLoginPage (`/admin/login`)

**Layout :** Split-screen
- Gauche (42%) : panneau sombre `#011916` avec branding NAATALIX + 3 bullet points feature
- Droite (58%) : formulaire centré blanc
- Mobile : panneau gauche masqué, formulaire pleine largeur

**Champs :** Téléphone + Mot de passe + bouton "Connexion"

**Comportement :** Si token existant avec role ataaba_staff → redirect dashboard directement.

### 6.2 AdminDashboardPage (`/admin/dashboard`)

**Sections :**
1. 4 KPI cards : Entreprises actives / Utilisateurs totaux / Nouvelles ce mois / En trial
2. Barre de répartition : Actives / Suspendues / Expirées / Trials
3. Tableau "Dernières inscriptions" (10 dernières companies)

**Data source :** `GET /backoffice/stats` + `GET /backoffice/companies?limit=10&sort=createdAt`

### 6.3 AdminCompaniesPage (`/admin/companies`)

**Fonctionnalités :**
- Recherche full-text (nom, téléphone)
- Filtres : Statut (tous/actif/suspendu/expiré/trial) + Plan (tous/starter/pro/enterprise)
- Tableau paginé : Entreprise · Plan · Membres · Inscription · Statut · Actions
- Actions inline : Voir détail · Suspendre/Réactiver (superadmin uniquement)

---

## 7. Contraintes

- **Pas de Tailwind** : 100% inline styles + `<style>` tags CSS namespaced `al-*`, `ad-*`, `ac-*`
- **Pas d'emoji** : icones SVG uniquement
- **Responsive** : breakpoint mobile 768px (sidebar collapse, table scroll)
- **Accessibilité** : labels sur tous les inputs, contrastes 4.5:1 minimum
- **Sécurité** : actions destructives (suspend) affichent une confirmation modal

---

## 8. Évolutions prévues (hors scope v1)

- `/admin/users` — liste tous les utilisateurs cross-company
- `/admin/audit-logs` — journal d'audit complet
- `/admin/plans` — gestion des plans tarifaires
- `/admin/staff` — gestion du personnel back-office (superadmin)
- Tableau de bord avec graphiques MRR/ARR (Recharts)
- Export CSV des companies
