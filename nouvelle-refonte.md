# Naatalix — Refonte des pages analytiques

> Objectif : rendre les pages Pipeline, Santé financière, Simulations et Analyse avancée
> modernes, épurées, responsives et cohérentes avec le design system Naatalix.

---

## Design system de référence

| Token | Valeur |
|-------|--------|
| Sidebar / dark surface | `#011916` |
| Accent principal | `#0d9488` (Teal 600) |
| Accent hover | `#0f766e` (Teal 700) |
| Background | `#f8fafc` |
| Surface (carte) | `#ffffff` |
| Border | `#e9edf5` |
| Text primaire | `#1e293b` |
| Text secondaire | `#64748b` |
| Text muted | `#94a3b8` |
| Danger | `#dc2626` |
| Warning | `#b45309` |
| Success | `#15803d` |
| Font | `var(--font-sans)` — Inter / system-ui |
| Icônes | `@phosphor-icons/react` — weight `bold` ou `fill` |

**Règles générales**
- Inline styles uniquement, classes CSS namespaced `np-*` pour les hover/focus
- Pas d'emoji — icônes SVG phosphor uniquement
- Border-radius : cartes 16px, chips 100px, boutons 10px, inputs 8px
- Ombre carte : `0 1px 3px rgba(0,0,0,.04)`
- Responsive : grille `auto-fill minmax(X,1fr)`, `flex-wrap`, `clamp()` pour les paddings
- Loading : skeleton ou spinner centré, jamais de contenu vide sans état
- Toujours lié au backend (TanStack Query) — pas de données mockées en prod

---

## 1. PipelinePage — CRM Pipeline

**Route** : `/crm/pipeline` · **Accès** : Pro+

### Layout cible
```
┌─ Header ──────────────────────────────────────────────────────┐
│  Pipeline CRM          [Résumé: N opps · X FCFA]  [+ Ajouter] │
└───────────────────────────────────────────────────────────────┘
┌─ KPI Bar (4 tiles) ──────────────────────────────────────────┐
│  Total pipeline │ Valeur pondérée │ Taux de conversion │ Wins  │
└──────────────────────────────────────────────────────────────┘
┌─ Kanban Board ────────────────────────────────────────────────┐
│  [Colonne stage 1]  [Colonne stage 2]  [Colonne stage 3] ...  │
│   • Card drag & drop                                          │
│   • En-tête colonne : nom + count + somme                     │
│   • Card : nom opp, client, valeur, probabilité, date         │
└───────────────────────────────────────────────────────────────┘
```

### KPI tiles
| Tile | Source | Format |
|------|--------|--------|
| Total pipeline | `SUM(valeur)` toutes opps actives | X FCFA |
| Valeur pondérée | `SUM(valeur * probabilite / 100)` | X FCFA |
| Nb opportunités | count | N opps |
| Taux de conversion | opps gagnées / total fermées | X % |

### Kanban card
- Badge probabilité coloré (rouge <40%, orange 40-70%, vert >70%)
- Chip client cliquable → `/crm/clients/:id`
- Drag & drop natif HTML5 (déjà implémenté, à styliser)
- Hover : élever la carte (box-shadow + translateY(-2px))

### Empty state
Illustration SVG inline + "Aucune opportunité dans ce stage" + bouton Ajouter

---

## 2. ProfitabilityPage — Santé financière

**Route** : `/profitability` · **Accès** : Pro+

### Layout cible
```
┌─ Header ──────────────────────────────────────────────────────┐
│  Santé financière          [Période: dropdown]  [Recalculer]  │
└───────────────────────────────────────────────────────────────┘
┌─ Score global (hero card) ───────────────────────────────────┐
│  Score ATAABA :  [Jauge circulaire 0-100]  Appreciation badge │
│  Calculé le : date · Période : X                             │
└──────────────────────────────────────────────────────────────┘
┌─ 6 Dimensions (grille 2×3) ──────────────────────────────────┐
│  [Rentabilité]  [Liquidité]  [Créances]                      │
│  [Perf. CA]     [Stocks]     [Dettes]                        │
│  Chaque carte : score /100 + barre de progression + label    │
└──────────────────────────────────────────────────────────────┘
┌─ KPIs financiers clés (grille 4 colonnes) ───────────────────┐
│  CA · Marge brute · EBITDA · Résultat net                    │
│  BFR · Trésorerie · Délai clients · Rotation stock           │
└──────────────────────────────────────────────────────────────┘
┌─ Recommandations ────────────────────────────────────────────┐
│  Liste des points d'amélioration générés par le moteur       │
└──────────────────────────────────────────────────────────────┘
```

### Jauge circulaire
- SVG natif, arc stroke-dasharray/offset
- Couleur dynamique : <40 rouge, 40-70 orange, 70-85 vert clair, >85 teal
- Chiffre centré en gros (48px bold)

### Dimension cards
- Barre de progression horizontale colorée selon le score
- Tooltip expliquant la dimension au survol
- Si score < 40 : fond légèrement rouge, icône warning

### Empty state
Bouton "Calculer la santé financière" proéminent avec description de la méthodologie ATAABA

---

## 3. SimulationsListPage — Liste des simulations

**Route** : `/profitability/simulations` · **Accès** : Pro+

### Layout cible
```
┌─ Header ──────────────────────────────────────────────────────┐
│  Simulations financières          [+ Nouvelle simulation]     │
└───────────────────────────────────────────────────────────────┘
┌─ Filtres ─────────────────────────────────────────────────────┐
│  [Actives] [Archivées]           Recherche par nom            │
└───────────────────────────────────────────────────────────────┘
┌─ Liste (cards, pas de table) ─────────────────────────────────┐
│  ┌────────────────────────────────────────────────────────┐   │
│  │ Nom simulation          Status badge   Date création   │   │
│  │ CA de base · Marge · Résultat prévu                    │   │
│  │                     [Analyser →]  [Archiver]           │   │
│  └────────────────────────────────────────────────────────┘   │
└───────────────────────────────────────────────────────────────┘
```

### Simulation card
- Chip de statut (active / archivée)
- 3 métriques inline : CA, marge brute, résultat
- Bouton primaire "Analyser →" → `/profitability/simulations/:id/analysis`
- Bouton ghost "Archiver" / "Restaurer" selon statut
- Hover : élever la carte

---

## 4. AdvancedAnalysisPage — Analyse avancée d'une simulation

**Route** : `/profitability/simulations/:id/analysis` · **Accès** : Pro+

### Layout cible
```
┌─ Header ──────────────────────────────────────────────────────┐
│  ← Retour    Nom de la simulation        Période couverte     │
└───────────────────────────────────────────────────────────────┘
┌─ Tabs ────────────────────────────────────────────────────────┐
│  [Scénarios]  [Sensibilité]  [Remises]  [Objectif profit]     │
└───────────────────────────────────────────────────────────────┘
```

#### Tab Scénarios
- 3 cartes côte à côte : Pessimiste / Base / Optimiste
- Chaque carte : delta prix %, delta coût %, CA prévu, marge, résultat net
- Colonne "Base" highlight (bordure teal)
- Comparatif visuel : barres horizontales relatives

#### Tab Sensibilité
- Tableau de sensibilité prix × coût
- En-tête : variation prix -20% → +20% (par pas de 5%)
- Lignes : variation coût -20% → +20%
- Cellules : résultat net coloré (rouge/vert selon valeur)
- Slider interactif pour ajuster delta prix et coût

#### Tab Remises
- Calculateur : entrer un % de remise → voir impact sur CA, marge, seuil de rentabilité
- Graphique simple (barres SVG inline) : CA brut vs CA après remise vs marge

#### Tab Objectif profit
- Input : objectif de résultat net cible
- Résultat : CA nécessaire, volume à atteindre, marge minimale requise
- Affichage clair avec icônes et mise en avant du chiffre cible

---

## Plan d'implémentation

| Priorité | Page | Effort | Backend OK ? |
|----------|------|--------|--------------|
| 1 | ProfitabilityPage | Moyen | Oui |
| 2 | SimulationsListPage | Faible | Oui |
| 3 | AdvancedAnalysisPage | Élevé | Oui |
| 4 | PipelinePage | Moyen | Oui |

### Checklist commune pour chaque page
- [ ] Header avec titre, sous-titre et actions à droite
- [ ] KPI bar / tiles avec icônes Phosphor
- [ ] Loading skeleton (placeholder gris animé)
- [ ] Empty state illustré (SVG inline + message + CTA)
- [ ] Error state (message rouge + bouton réessayer)
- [ ] Mobile responsive : grille repliée en colonne, paddings `clamp()`
- [ ] Hover states sur cartes et boutons
- [ ] Pas de console.log en prod
- [ ] Toutes les données viennent du backend (TanStack Query)
- [ ] Accès restreint par `usePermissions()` (isPro / isBusiness)

---

## Note sur les prix en base de données

Les prix dans la table `SubscriptionPlan` sont actuellement à l'ancienne valeur.
Exécuter en production :

```sql
UPDATE subscription_plans SET "prixMensuel" = 5000,  "prixAnnuel" = 50000  WHERE code = 'essentiel';
UPDATE subscription_plans SET "prixMensuel" = 10000, "prixAnnuel" = 100000 WHERE code = 'pro';
UPDATE subscription_plans SET "prixMensuel" = 20000, "prixAnnuel" = 200000 WHERE code = 'business';
```

Le frontend (SettingsPage PLANS array + LandingPage) est déjà corrigé.
