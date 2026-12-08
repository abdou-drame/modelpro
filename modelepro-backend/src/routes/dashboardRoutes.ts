import { Router } from 'express';
import { protect } from '../middlewares/authMiddleware';
import { requireCompany } from '../middlewares/tenantMiddleware';
import { getDashboard } from '../controllers/dashboardController';

const router = Router();

// Lecture ouverte à tout membre de l'entreprise (y compris readonly) — n'expose que des
// agrégats déjà accessibles individuellement via les modules CRM/ERP/Stocks/Rentabilité.
// Le tableau de bord "CA/ventes" de base est disponible dès l'Essentiel (cahier
// NAATALIX_Formules_Fonctionnalites.docx, 2026-09-24) ; les sections avancées et le reporting par
// utilisateur sont filtrés à l'intérieur de getDashboard selon le plan de l'entreprise.
/**
 * @openapi
 * /crm/dashboard:
 *   get:
 *     tags: [CRM — Dashboard]
 *     summary: Tableau de bord de pilotage (sections filtrées selon la formule)
 *     description: |
 *       Retourne les KPIs de l'entreprise. Les sections disponibles dépendent de la formule :
 *       - **Toutes** : CA, factures en attente, top clients, mouvements de trésorerie
 *       - **Pro+** : score de santé financière, trésorerie prévisionnelle, pipeline commercial
 *       - **Business** : reporting par site (`parSite`), consolidation multi-sites
 *     parameters:
 *       - in: query
 *         name: periode
 *         schema: { type: string, example: '2026-11' }
 *         description: Période YYYY-MM (défaut = mois en cours)
 *     responses:
 *       200:
 *         description: Tableau de bord
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 ca: { type: number, description: 'CA du mois en FCFA' }
 *                 facturesEnAttente: { type: integer }
 *                 soldeCreances: { type: number }
 *                 parSite:
 *                   type: array
 *                   nullable: true
 *                   description: 'null si formule < Business'
 *                   items:
 *                     type: object
 *                     properties:
 *                       site: { type: string }
 *                       ca: { type: number }
 *                 scoreFinancier:
 *                   nullable: true
 *                   allOf:
 *                     - { $ref: '#/components/schemas/FinancialHealthScore' }
 *                   description: 'null si formule < Pro'
 */
router.get('/', protect, requireCompany, getDashboard);

export default router;
