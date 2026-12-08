/**
 * Seed script — données fictives pour le compte de Sophie (tel: 777877654)
 * Usage : npx ts-node scripts/seed-sophie.ts
 */

import '../src/models/index'
import sequelize from '../src/config/database'
import { Op } from 'sequelize'
import { User } from '../src/models/User'
import { Company } from '../src/models/Company'
import { Customer } from '../src/models/Customer'
import { Supplier } from '../src/models/Supplier'
import { Product } from '../src/models/Product'
import { Site } from '../src/models/Site'
import { StockItem } from '../src/models/StockItem'
import { Quote } from '../src/models/Quote'
import { QuoteLine } from '../src/models/QuoteLine'
import { Invoice } from '../src/models/Invoice'
import { InvoiceLine } from '../src/models/InvoiceLine'
import { InvoicePayment } from '../src/models/InvoicePayment'
import { PipelineStage } from '../src/models/PipelineStage'
import { Opportunity } from '../src/models/Opportunity'
import { ProfitabilitySimulation } from '../src/models/ProfitabilitySimulation'
import { ProfitabilityCost } from '../src/models/ProfitabilityCost'

// ─── helpers ────────────────────────────────────────────────────────────────

function daysAgo(n: number): Date {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return d
}

function daysFromNow(n: number): Date {
  const d = new Date()
  d.setDate(d.getDate() + n)
  return d
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]
}

function calcInvoiceTotals(lines: Array<{ prixUnitaire: number; quantite: number; remisePct: number; tauxTaxe: number }>) {
  let sousTotal = 0
  let totalTaxes = 0
  for (const l of lines) {
    const ht = l.prixUnitaire * l.quantite * (1 - l.remisePct / 100)
    const tax = ht * (l.tauxTaxe / 100)
    sousTotal += ht
    totalTaxes += tax
  }
  return { sousTotal, remiseGlobale: 0, totalTaxes, totalTTC: sousTotal + totalTaxes }
}

// ─── main ────────────────────────────────────────────────────────────────────

async function main() {
  await sequelize.authenticate()
  console.log('DB connectée')

  // 1. Trouver Sophie
  const user = await User.findOne({
    where: {
      [Op.or]: [
        { telephone: { [Op.like]: '%777877654%' } },
        { telephone: { [Op.like]: '%777877777%' } },
        { prenom: { [Op.iLike]: 'sophie' } },
      ]
    }
  })
  if (!user) throw new Error('Utilisateur introuvable (cherché: Sophie / 777877654)')
  if (!user.companyId) throw new Error('Sophie n\'est pas rattachée à une Company')

  const companyId = user.companyId
  const company = await Company.findByPk(companyId)
  console.log(`Entreprise trouvée : ${company?.nom} (id=${companyId})`)

  // 2. Site principal
  let site = await Site.findOne({ where: { companyId, estPrincipal: true } })
  if (!site) {
    site = await Site.create({
      companyId,
      nom: 'Site principal',
      adresse: 'Dakar, Sénégal',
      estPrincipal: true,
      statut: 'actif',
    })
    console.log('Site principal créé')
  }
  const siteId = site.id

  // ── 3. Clients ────────────────────────────────────────────────────────────
  const clientsData = [
    { nom: 'Amadou Diallo', type: 'particulier' as const, statut: 'client' as const, telephone: '771234567', email: 'amadou.diallo@gmail.com', segment: 'Premium', adresse: 'Plateau, Dakar' },
    { nom: 'Fatou Ndiaye Textiles', type: 'entreprise' as const, statut: 'client' as const, telephone: '778901234', email: 'contact@fatoundiaye.sn', segment: 'Standard', adresse: 'Sandaga, Dakar' },
    { nom: 'Ibrahima Sow & Fils', type: 'entreprise' as const, statut: 'client' as const, telephone: '776543210', email: 'isow@ibfsow.sn', segment: 'VIP', adresse: 'Thies, Sénégal' },
    { nom: 'Mariama Bâ Distribution', type: 'entreprise' as const, statut: 'client' as const, telephone: '775432109', email: 'mariama@mbdistrib.sn', segment: 'Standard', adresse: 'Rufisque, Dakar' },
    { nom: 'Cheikh Tidiane Mbaye', type: 'particulier' as const, statut: 'client' as const, telephone: '774321098', email: 'ctmbaye@outlook.com', segment: 'Premium', adresse: 'Almadies, Dakar' },
    { nom: 'SN Groupe Industries', type: 'entreprise' as const, statut: 'client' as const, telephone: '773210987', email: 'achat@sngi.sn', segment: 'VIP', adresse: 'Zone Industrielle, Dakar' },
    { nom: 'Aïssatou Fall Conseil', type: 'entreprise' as const, statut: 'prospect' as const, telephone: '772109876', email: 'afall@conseilsn.sn', segment: 'Standard', adresse: 'Mermoz, Dakar' },
    { nom: 'Modou Lô Import Export', type: 'entreprise' as const, statut: 'prospect' as const, telephone: '771098765', email: 'mlo@importexport.sn', segment: 'Standard', adresse: 'Port, Dakar' },
  ]

  const clients: Customer[] = []
  for (const c of clientsData) {
    const existing = await Customer.findOne({ where: { companyId, email: c.email } })
    if (!existing) {
      const created = await Customer.create({ companyId, ...c })
      clients.push(created)
    } else {
      clients.push(existing)
    }
  }
  console.log(`${clients.length} clients prêts`)

  // ── 4. Fournisseurs ────────────────────────────────────────────────────────
  const suppliersData = [
    { nom: 'Dakar Fournitures Pro', email: 'commandes@dkfpro.sn', telephone: '338001234', adresse: 'Zone Industrielle, Dakar', conditionsPaiement: '30 jours', statut: 'actif' as const },
    { nom: 'Sahel Import SARL', email: 'ventes@sahelimport.sn', telephone: '338002345', adresse: 'Thies, Sénégal', conditionsPaiement: '15 jours', statut: 'actif' as const },
    { nom: 'West Africa Supplies', email: 'info@wasupplies.sn', telephone: '338003456', adresse: 'Plateau, Dakar', conditionsPaiement: 'Comptant', statut: 'actif' as const },
    { nom: 'Touba Marché Gros', email: 'tmg@toubagros.sn', telephone: '338004567', adresse: 'Touba, Sénégal', conditionsPaiement: '7 jours', statut: 'actif' as const },
    { nom: 'SN Matériaux Construction', email: 'devis@snmateriaux.sn', telephone: '338005678', adresse: 'Pikine, Dakar', conditionsPaiement: '45 jours', statut: 'actif' as const },
  ]

  const suppliers: Supplier[] = []
  for (const s of suppliersData) {
    const existing = await Supplier.findOne({ where: { companyId, email: s.email } })
    if (!existing) {
      const created = await Supplier.create({ companyId, ...s })
      suppliers.push(created)
    } else {
      suppliers.push(existing)
    }
  }
  console.log(`${suppliers.length} fournisseurs prêts`)

  // ── 5. Produits ────────────────────────────────────────────────────────────
  const productsData = [
    { nom: 'Tissu Wax Premium 6 yards', reference: 'TW-001', type: 'produit' as const, categorie: 'Textile', prixUnitaire: 18500, tauxTaxe: 18, unite: 'pièce' },
    { nom: 'Tissu Bazin Riche 5m', reference: 'TB-002', type: 'produit' as const, categorie: 'Textile', prixUnitaire: 32000, tauxTaxe: 18, unite: 'rouleau' },
    { nom: 'Coton Blanc 10m', reference: 'CC-003', type: 'produit' as const, categorie: 'Textile', prixUnitaire: 9500, tauxTaxe: 18, unite: 'rouleau' },
    { nom: 'Boubou Homme Brodé', reference: 'BH-004', type: 'produit' as const, categorie: 'Prêt-à-porter', prixUnitaire: 45000, tauxTaxe: 18, unite: 'pièce' },
    { nom: 'Tenue Femme Complète', reference: 'TF-005', type: 'produit' as const, categorie: 'Prêt-à-porter', prixUnitaire: 65000, tauxTaxe: 18, unite: 'pièce' },
    { nom: 'Couture Sur Mesure Homme', reference: 'CSH-006', type: 'service' as const, categorie: 'Couture', prixUnitaire: 35000, tauxTaxe: 0, unite: 'prestation' },
    { nom: 'Couture Sur Mesure Femme', reference: 'CSF-007', type: 'service' as const, categorie: 'Couture', prixUnitaire: 50000, tauxTaxe: 0, unite: 'prestation' },
    { nom: 'Broderie Personnalisée', reference: 'BP-008', type: 'service' as const, categorie: 'Couture', prixUnitaire: 15000, tauxTaxe: 0, unite: 'prestation' },
    { nom: 'Accessoires Couture Pack', reference: 'AC-009', type: 'produit' as const, categorie: 'Accessoires', prixUnitaire: 7500, tauxTaxe: 18, unite: 'pack' },
    { nom: 'Fil Soie 500m', reference: 'FS-010', type: 'produit' as const, categorie: 'Accessoires', prixUnitaire: 4200, tauxTaxe: 18, unite: 'bobine' },
  ]

  const products: Product[] = []
  for (const p of productsData) {
    const existing = await Product.findOne({ where: { companyId, reference: p.reference } })
    if (!existing) {
      const created = await Product.create({ companyId, ...p, statut: 'actif', disponible: true })
      products.push(created)
    } else {
      products.push(existing)
    }
  }
  console.log(`${products.length} produits prêts`)

  // ── 6. Stock ───────────────────────────────────────────────────────────────
  const stockData = [
    { idx: 0, quantite: 48, seuilAlerte: 10, coutMoyenPondere: 11000 },
    { idx: 1, quantite: 22, seuilAlerte: 5,  coutMoyenPondere: 20000 },
    { idx: 2, quantite: 60, seuilAlerte: 15, coutMoyenPondere: 6000 },
    { idx: 3, quantite: 15, seuilAlerte: 3,  coutMoyenPondere: 28000 },
    { idx: 4, quantite: 8,  seuilAlerte: 2,  coutMoyenPondere: 40000 },
    { idx: 8, quantite: 30, seuilAlerte: 8,  coutMoyenPondere: 4500 },
    { idx: 9, quantite: 50, seuilAlerte: 10, coutMoyenPondere: 2500 },
  ]
  for (const s of stockData) {
    const product = products[s.idx]
    const existing = await StockItem.findOne({ where: { productId: product.id, siteId } })
    if (!existing) {
      await StockItem.create({
        companyId,
        productId: product.id,
        siteId,
        quantite: s.quantite,
        seuilAlerte: s.seuilAlerte,
        coutMoyenPondere: s.coutMoyenPondere,
      })
    }
  }
  console.log('Stock initialisé')

  // ── 7. Devis ───────────────────────────────────────────────────────────────
  const quoteDefs = [
    { customerId: clients[0].id, statut: 'accepte' as const, daysAgoN: 45, validDays: 30, lines: [
      { productId: products[0].id, designation: products[0].nom, quantite: 10, prixUnitaire: 18500, remisePct: 0, tauxTaxe: 18, ordre: 1 },
      { productId: products[8].id, designation: products[8].nom, quantite: 2,  prixUnitaire: 7500,  remisePct: 0, tauxTaxe: 18, ordre: 2 },
    ]},
    { customerId: clients[1].id, statut: 'accepte' as const, daysAgoN: 35, validDays: 30, lines: [
      { productId: products[1].id, designation: products[1].nom, quantite: 5, prixUnitaire: 32000, remisePct: 5, tauxTaxe: 18, ordre: 1 },
      { productId: products[5].id, designation: products[5].nom, quantite: 3, prixUnitaire: 35000, remisePct: 0, tauxTaxe: 0,  ordre: 2 },
    ]},
    { customerId: clients[2].id, statut: 'envoye' as const, daysAgoN: 15, validDays: 30, lines: [
      { productId: products[3].id, designation: products[3].nom, quantite: 4, prixUnitaire: 45000, remisePct: 10, tauxTaxe: 18, ordre: 1 },
      { productId: products[7].id, designation: products[7].nom, quantite: 4, prixUnitaire: 15000, remisePct: 0,  tauxTaxe: 0,  ordre: 2 },
    ]},
    { customerId: clients[3].id, statut: 'brouillon' as const, daysAgoN: 5, validDays: 30, lines: [
      { productId: products[4].id, designation: products[4].nom, quantite: 2, prixUnitaire: 65000, remisePct: 0, tauxTaxe: 18, ordre: 1 },
      { productId: products[6].id, designation: products[6].nom, quantite: 2, prixUnitaire: 50000, remisePct: 0, tauxTaxe: 0,  ordre: 2 },
    ]},
    { customerId: clients[4].id, statut: 'refuse' as const, daysAgoN: 60, validDays: 15, lines: [
      { productId: products[2].id, designation: products[2].nom, quantite: 20, prixUnitaire: 9500, remisePct: 0, tauxTaxe: 18, ordre: 1 },
    ]},
    { customerId: clients[5].id, statut: 'accepte' as const, daysAgoN: 20, validDays: 30, lines: [
      { productId: products[3].id, designation: products[3].nom, quantite: 10, prixUnitaire: 45000, remisePct: 15, tauxTaxe: 18, ordre: 1 },
      { productId: products[4].id, designation: products[4].nom, quantite: 5,  prixUnitaire: 65000, remisePct: 10, tauxTaxe: 18, ordre: 2 },
      { productId: products[7].id, designation: products[7].nom, quantite: 10, prixUnitaire: 15000, remisePct: 0,  tauxTaxe: 0,  ordre: 3 },
    ]},
  ]

  const quotes: Quote[] = []
  for (let i = 0; i < quoteDefs.length; i++) {
    const def = quoteDefs[i]
    const numero = `DEV-2026-${String(i + 1).padStart(3, '0')}`
    const existing = await Quote.findOne({ where: { companyId, numero } })
    if (!existing) {
      const totals = calcInvoiceTotals(def.lines)
      const q = await Quote.create({
        companyId,
        numero,
        customerId: def.customerId,
        statut: def.statut,
        dateValidite: daysFromNow(def.validDays - def.daysAgoN),
        createdByUserId: user.id,
        ...totals,
        createdAt: daysAgo(def.daysAgoN),
        updatedAt: daysAgo(def.daysAgoN),
      })
      for (const l of def.lines) {
        await QuoteLine.create({ quoteId: q.id, ...l })
      }
      quotes.push(q)
    } else {
      quotes.push(existing)
    }
  }
  console.log(`${quotes.length} devis prêts`)

  // ── 8. Factures ────────────────────────────────────────────────────────────
  const invoiceDefs = [
    {
      customerId: clients[0].id, statut: 'envoyee' as const, paymentStatus: 'payee' as const,
      daysAgoN: 40, echDays: 30, montantPaye: 1,
      lines: [
        { productId: products[0].id, designation: products[0].nom, quantite: 10, prixUnitaire: 18500, remisePct: 0, tauxTaxe: 18, ordre: 1 },
        { productId: products[8].id, designation: products[8].nom, quantite: 2,  prixUnitaire: 7500,  remisePct: 0, tauxTaxe: 18, ordre: 2 },
      ],
    },
    {
      customerId: clients[1].id, statut: 'envoyee' as const, paymentStatus: 'partiellement_payee' as const,
      daysAgoN: 30, echDays: 30, montantPaye: 0.5,
      lines: [
        { productId: products[1].id, designation: products[1].nom, quantite: 5, prixUnitaire: 32000, remisePct: 5, tauxTaxe: 18, ordre: 1 },
        { productId: products[5].id, designation: products[5].nom, quantite: 3, prixUnitaire: 35000, remisePct: 0, tauxTaxe: 0,  ordre: 2 },
      ],
    },
    {
      customerId: clients[2].id, statut: 'envoyee' as const, paymentStatus: 'impayee' as const,
      daysAgoN: 50, echDays: 15, montantPaye: 0,
      lines: [
        { productId: products[3].id, designation: products[3].nom, quantite: 2, prixUnitaire: 45000, remisePct: 0, tauxTaxe: 18, ordre: 1 },
      ],
    },
    {
      customerId: clients[5].id, statut: 'envoyee' as const, paymentStatus: 'payee' as const,
      daysAgoN: 18, echDays: 20, montantPaye: 1,
      lines: [
        { productId: products[3].id, designation: products[3].nom, quantite: 10, prixUnitaire: 45000, remisePct: 15, tauxTaxe: 18, ordre: 1 },
        { productId: products[4].id, designation: products[4].nom, quantite: 5,  prixUnitaire: 65000, remisePct: 10, tauxTaxe: 18, ordre: 2 },
        { productId: products[7].id, designation: products[7].nom, quantite: 10, prixUnitaire: 15000, remisePct: 0,  tauxTaxe: 0,  ordre: 3 },
      ],
    },
    {
      customerId: clients[4].id, statut: 'envoyee' as const, paymentStatus: 'impayee' as const,
      daysAgoN: 65, echDays: 30, montantPaye: 0,
      lines: [
        { productId: products[2].id, designation: products[2].nom, quantite: 20, prixUnitaire: 9500, remisePct: 0, tauxTaxe: 18, ordre: 1 },
        { productId: products[9].id, designation: products[9].nom, quantite: 10, prixUnitaire: 4200, remisePct: 0, tauxTaxe: 18, ordre: 2 },
      ],
    },
    {
      customerId: clients[0].id, statut: 'envoyee' as const, paymentStatus: 'payee' as const,
      daysAgoN: 90, echDays: 30, montantPaye: 1,
      lines: [
        { productId: products[5].id, designation: products[5].nom, quantite: 2, prixUnitaire: 35000, remisePct: 0, tauxTaxe: 0, ordre: 1 },
      ],
    },
    {
      customerId: clients[3].id, statut: 'brouillon' as const, paymentStatus: 'impayee' as const,
      daysAgoN: 3, echDays: 30, montantPaye: 0,
      lines: [
        { productId: products[4].id, designation: products[4].nom, quantite: 2, prixUnitaire: 65000, remisePct: 0, tauxTaxe: 18, ordre: 1 },
        { productId: products[6].id, designation: products[6].nom, quantite: 2, prixUnitaire: 50000, remisePct: 0, tauxTaxe: 0,  ordre: 2 },
      ],
    },
  ]

  for (let i = 0; i < invoiceDefs.length; i++) {
    const def = invoiceDefs[i]
    const numero = `FAC-2026-${String(i + 1).padStart(3, '0')}`
    const existing = await Invoice.findOne({ where: { companyId, numero } })
    if (existing) continue

    const totals = calcInvoiceTotals(def.lines)
    const montantPaye = Math.round(totals.totalTTC * def.montantPaye)
    const soldeRestant = totals.totalTTC - montantPaye

    const inv = await Invoice.create({
      companyId,
      numero,
      customerId: def.customerId,
      type: 'facture',
      statut: def.statut,
      paymentStatus: def.paymentStatus,
      dateEmission: daysAgo(def.daysAgoN),
      dateEcheance: daysAgo(def.daysAgoN - def.echDays),
      createdByUserId: user.id,
      ...totals,
      montantPaye,
      soldeRestant,
      rappelEcheanceEnvoye: false,
      alerteRetardEnvoyee: false,
      createdAt: daysAgo(def.daysAgoN),
      updatedAt: daysAgo(def.daysAgoN),
    })

    for (const l of def.lines) {
      await InvoiceLine.create({ invoiceId: inv.id, ...l })
    }

    // Paiements partiels ou complets
    if (montantPaye > 0) {
      await InvoicePayment.create({
        invoiceId: inv.id,
        companyId,
        montant: montantPaye,
        datePaiement: daysAgo(def.daysAgoN - def.echDays + 2),
        moyen: pick(['mobile_money', 'virement', 'especes', 'cheque']),
        notes: 'Paiement enregistré',
        createdByUserId: user.id,
      })
    }
  }
  console.log(`${invoiceDefs.length} factures prêtes`)

  // ── 9. Pipeline — opportunités ─────────────────────────────────────────────
  const stages = await PipelineStage.findAll({ where: { companyId }, order: [['ordre', 'ASC']] })
  if (stages.length > 0) {
    const oppDefs = [
      { customerId: clients[6].id, nom: 'Contrat annuel — Aïssatou Fall', valeur: 1200000, probabilite: 60, stageIdx: Math.min(1, stages.length - 1), statut: 'ouverte' as const },
      { customerId: clients[7].id, nom: 'Fourniture uniformes 2027',      valeur: 850000,  probabilite: 40, stageIdx: Math.min(0, stages.length - 1), statut: 'ouverte' as const },
      { customerId: clients[2].id, nom: 'Extension contrat Ibrahima Sow', valeur: 500000,  probabilite: 75, stageIdx: Math.min(2, stages.length - 1), statut: 'ouverte' as const },
      { customerId: clients[5].id, nom: 'SN Groupe — tenues corporate',   valeur: 3500000, probabilite: 85, stageIdx: Math.min(3, stages.length - 1), statut: 'ouverte' as const },
    ]
    for (const o of oppDefs) {
      const ex = await Opportunity.findOne({ where: { companyId, nom: o.nom } })
      if (!ex) {
        await Opportunity.create({
          companyId,
          customerId: o.customerId,
          stageId: stages[o.stageIdx].id,
          nom: o.nom,
          valeur: o.valeur,
          probabilite: o.probabilite,
          statut: o.statut,
          assignedToUserId: user.id,
        })
      }
    }
    console.log(`${oppDefs.length} opportunités prêtes`)
  }

  // ── 10. Simulations de rentabilité ─────────────────────────────────────────
  const simDefs = [
    {
      nom: 'Boubou Homme — Haute saison', prixEnvisage: 60000, quantitePrevue: 50,
      couts: [
        { libelle: "Prix d'achat tissu", categorie: 'achat_production'    as const, type: 'variable' as const, montant: 32000 },
        { libelle: 'Transport livraison', categorie: 'transport_logistique' as const, type: 'variable' as const, montant: 1500 },
        { libelle: 'Loyer atelier',       categorie: 'autre'               as const, type: 'fixe'     as const, montant: 150000 },
        { libelle: 'Salaires couturiers', categorie: 'rh_fiscal'           as const, type: 'fixe'     as const, montant: 350000 },
      ],
    },
    {
      nom: 'Tenue Femme — Prêt-à-porter', prixEnvisage: 80000, quantitePrevue: 30,
      couts: [
        { libelle: "Prix d'achat tissu", categorie: 'achat_production'     as const, type: 'variable' as const, montant: 42000 },
        { libelle: 'Transport livraison', categorie: 'transport_logistique' as const, type: 'variable' as const, montant: 2000 },
        { libelle: 'Loyer atelier',       categorie: 'autre'                as const, type: 'fixe'     as const, montant: 150000 },
        { libelle: 'Salaires couturiers', categorie: 'rh_fiscal'            as const, type: 'fixe'     as const, montant: 350000 },
      ],
    },
    {
      nom: 'Couture Sur Mesure — Base', prixEnvisage: 45000, quantitePrevue: 80,
      couts: [
        { libelle: 'Tissu client apporté', categorie: 'achat_production'    as const, type: 'variable' as const, montant: 5000 },
        { libelle: 'Accessoires couture',  categorie: 'autre'               as const, type: 'variable' as const, montant: 1200 },
        { libelle: 'Loyer atelier',        categorie: 'autre'               as const, type: 'fixe'     as const, montant: 150000 },
        { libelle: 'Salaires couturiers',  categorie: 'rh_fiscal'           as const, type: 'fixe'     as const, montant: 350000 },
      ],
    },
  ]

  for (const s of simDefs) {
    const ex = await ProfitabilitySimulation.findOne({ where: { companyId, nom: s.nom } })
    if (!ex) {
      const sim = await ProfitabilitySimulation.create({
        companyId,
        nom: s.nom,
        nature: 'produit',
        devise: 'XOF',
        periode: 'mois',
        quantitePrevue: s.quantitePrevue,
        prixEnvisage: s.prixEnvisage,
        margeCibleType: 'marge',
        margeCiblePct: 20,
        margePremiumBonusPct: 10,
        statut: 'active',
        createdByUserId: user.id,
        coutVariableUnitaire: 0,
        chargesFixesTotales: 0,
        coutCompletUnitaire: 0,
        beneficeUnitaire: 0,
        tauxMarge: 0,
        tauxMarque: 0,
        coutMaximalAcceptable: 0,
        prixPlancher: 0,
        prixMinimumRecommande: 0,
        prixPremium: 0,
        statutRentabilite: 'orange',
      })
      for (const c of s.couts) {
        await ProfitabilityCost.create({ simulationId: sim.id, ...c })
      }
    }
  }
  console.log(`${simDefs.length} simulations de rentabilité prêtes`)

  console.log('\n✓ Seed terminé avec succès pour', company?.nom)
  await sequelize.close()
}

main().catch((err) => {
  console.error('Erreur seed :', err)
  process.exit(1)
})
