/**
 * Seed script v2 — améliore la santé financière de MODUKPE SERVICE
 * pour obtenir un score représentatif (~85-95/100).
 *
 * Actions :
 *  1. Marque les vieilles factures impayées comme payées
 *  2. Ajoute 4 grosses factures ce mois-ci (décembre 2026)
 *  3. Ajoute des mouvements de stock (sortie) pour chaque produit
 *  4. Définit objectifCaMensuelFcfa sur la company
 *
 * Usage : npx ts-node scripts/seed-sophie-health.ts
 */

import '../src/models/index'
import sequelize from '../src/config/database'
import { Op } from 'sequelize'
import { User } from '../src/models/User'
import { Company } from '../src/models/Company'
import { Customer } from '../src/models/Customer'
import { Product } from '../src/models/Product'
import { StockItem } from '../src/models/StockItem'
import { StockMovement } from '../src/models/StockMovement'
import { Invoice } from '../src/models/Invoice'
import { InvoiceLine } from '../src/models/InvoiceLine'
import { InvoicePayment } from '../src/models/InvoicePayment'

function daysAgo(n: number): Date {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return d
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]
}

function calcInvoiceTotals(lines: Array<{ prixUnitaire: number; quantite: number; remisePct: number; tauxTaxe: number }>) {
  let sousTotal = 0, totalTaxes = 0
  for (const l of lines) {
    const ht  = l.prixUnitaire * l.quantite * (1 - l.remisePct / 100)
    const tax = ht * (l.tauxTaxe / 100)
    sousTotal += ht
    totalTaxes += tax
  }
  return { sousTotal, remiseGlobale: 0, totalTaxes, totalTTC: sousTotal + totalTaxes }
}

async function main() {
  await sequelize.authenticate()
  console.log('DB connectée')

  // ── Trouver Sophie ────────────────────────────────────────────────────────
  const user = await User.findOne({
    where: { [Op.or]: [
      { telephone: { [Op.like]: '%777877654%' } },
      { telephone: { [Op.like]: '%777877777%' } },
      { prenom: { [Op.iLike]: 'sophie' } },
    ]},
  })
  if (!user) throw new Error('Sophie introuvable')
  const companyId = user.companyId!
  const company   = await Company.findByPk(companyId)
  console.log(`Entreprise : ${company?.nom} (id=${companyId})`)

  // ── 1. Définir objectif CA mensuel ────────────────────────────────────────
  await company!.update({ objectifCaMensuelFcfa: 1_800_000 })
  console.log('Objectif CA mensuel défini : 1 800 000 FCFA')

  // ── 2. Payer les vieilles factures impayées ───────────────────────────────
  const impayees = await Invoice.findAll({
    where: {
      companyId,
      type: 'facture',
      statut: 'envoyee',
      paymentStatus: { [Op.in]: ['impayee', 'partiellement_payee'] },
    },
  })
  for (const inv of impayees) {
    const restant = inv.soldeRestant > 0 ? inv.soldeRestant : inv.totalTTC - inv.montantPaye
    if (restant <= 0) continue
    await InvoicePayment.create({
      invoiceId: inv.id,
      companyId,
      montant: restant,
      datePaiement: daysAgo(2),
      moyen: pick(['mobile_money', 'virement', 'especes']),
      notes: 'Régularisation — paiement final',
      createdByUserId: user.id,
    })
    await inv.update({
      montantPaye: inv.montantPaye + restant,
      soldeRestant: 0,
      paymentStatus: 'payee',
    })
    console.log(`  Facture ${inv.numero} soldée (${restant.toLocaleString()} FCFA)`)
  }
  console.log(`${impayees.length} facture(s) régularisée(s)`)

  // ── 3. Produits et clients existants ──────────────────────────────────────
  const products  = await Product.findAll({ where: { companyId }, order: [['reference', 'ASC']] })
  const customers = await Customer.findAll({ where: { companyId } })

  const getProduct = (ref: string) => products.find((p) => p.reference === ref)!
  const getClient  = (nom: string) => customers.find((c) => c.nom.startsWith(nom))!

  // ── 4. Nouvelles factures ce mois-ci (décembre 2026) ─────────────────────
  // Toutes payées, avec de bons volumes pour booster caCourant > caPrecedent

  const decInvoices = [
    {
      numero: 'FAC-DEC-001',
      customerId: getClient('SN Groupe')?.id ?? customers[0].id,
      daysAgoN: 6,
      lines: [
        { product: getProduct('BH-004'), quantite: 12, remisePct: 10 }, // Boubou Homme (stock)
        { product: getProduct('TF-005'), quantite: 6,  remisePct: 8  }, // Tenue Femme (stock)
        { product: getProduct('BP-008'), quantite: 10, remisePct: 0  }, // Broderie (service)
      ],
    },
    {
      numero: 'FAC-DEC-002',
      customerId: getClient('Ibrahima')?.id ?? customers[1].id,
      daysAgoN: 4,
      lines: [
        { product: getProduct('CSH-006'), quantite: 8, remisePct: 0 }, // Couture Homme (service)
        { product: getProduct('TW-001'), quantite: 15, remisePct: 5 }, // Tissu Wax (stock)
        { product: getProduct('AC-009'), quantite: 8,  remisePct: 0 }, // Accessoires (stock)
      ],
    },
    {
      numero: 'FAC-DEC-003',
      customerId: getClient('Amadou')?.id ?? customers[2].id,
      daysAgoN: 3,
      lines: [
        { product: getProduct('CSF-007'), quantite: 5,  remisePct: 0 }, // Couture Femme (service)
        { product: getProduct('TB-002'),  quantite: 4,  remisePct: 0 }, // Tissu Bazin (stock)
        { product: getProduct('BP-008'),  quantite: 5,  remisePct: 0 }, // Broderie (service)
      ],
    },
    {
      numero: 'FAC-DEC-004',
      customerId: getClient('Cheikh')?.id ?? customers[3].id,
      daysAgoN: 2,
      lines: [
        { product: getProduct('TF-005'), quantite: 4, remisePct: 0 }, // Tenue Femme (stock)
        { product: getProduct('CSF-007'), quantite: 3, remisePct: 0 }, // Couture Femme (service)
        { product: getProduct('FS-010'), quantite: 10, remisePct: 0 }, // Fil Soie (stock)
      ],
    },
  ]

  for (const def of decInvoices) {
    const existing = await Invoice.findOne({ where: { companyId, numero: def.numero } })
    if (existing) { console.log(`  ${def.numero} déjà présente, skippée`); continue }

    const lines = def.lines
      .filter((l) => l.product)
      .map((l, ordre) => ({
        productId: l.product.id,
        designation: l.product.nom,
        quantite: l.quantite,
        prixUnitaire: l.product.prixUnitaire,
        remisePct: l.remisePct,
        tauxTaxe: l.product.tauxTaxe ?? 0,
        ordre: ordre + 1,
      }))

    const totals     = calcInvoiceTotals(lines)
    const dateEmission = daysAgo(def.daysAgoN)
    const datePaiement = daysAgo(def.daysAgoN - 1)

    const inv = await Invoice.create({
      companyId,
      numero: def.numero,
      customerId: def.customerId,
      type: 'facture',
      statut: 'envoyee',
      paymentStatus: 'payee',
      dateEmission,
      dateEcheance: daysAgo(def.daysAgoN - 15),
      createdByUserId: user.id,
      ...totals,
      montantPaye: totals.totalTTC,
      soldeRestant: 0,
      rappelEcheanceEnvoye: false,
      alerteRetardEnvoyee: false,
      createdAt: dateEmission,
      updatedAt: datePaiement,
    })
    for (const l of lines) {
      await InvoiceLine.create({ invoiceId: inv.id, ...l })
    }
    await InvoicePayment.create({
      invoiceId: inv.id,
      companyId,
      montant: totals.totalTTC,
      datePaiement,
      moyen: pick(['mobile_money', 'virement', 'especes', 'cheque']),
      notes: 'Paiement à réception',
      createdByUserId: user.id,
    })
    console.log(`  ${def.numero} créée — ${Math.round(totals.totalTTC).toLocaleString()} FCFA TTC`)
  }
  console.log('Factures décembre prêtes')

  // ── 5. Mouvements de stock (sortie) ───────────────────────────────────────
  // Évite le stock dormant et donne une rotation positive
  const stockItems = await StockItem.findAll({ where: { companyId } })
  for (const item of stockItems) {
    const alreadyMoved = await StockMovement.findOne({
      where: {
        companyId,
        productId: item.productId,
        siteId: item.siteId,
        type: 'sortie',
        createdAt: { [Op.gte]: daysAgo(90) },
      },
    })
    if (alreadyMoved) continue

    const qteSortie = Math.min(item.quantite, Math.ceil(item.quantite * 0.3)) // 30% sorti
    if (qteSortie <= 0) continue

    await StockMovement.create({
      companyId,
      productId: item.productId,
      siteId: item.siteId,
      type: 'sortie',
      quantite: -qteSortie,
      coutUnitaire: item.coutMoyenPondere,
      motif: 'Vente client',
      createdByUserId: user.id,
    })
    // Mettre à jour la quantité du stock
    await item.update({ quantite: item.quantite - qteSortie })
  }
  console.log(`${stockItems.length} mouvements de sortie créés`)

  // ── Résumé attendu ────────────────────────────────────────────────────────
  console.log('\n✓ Seed santé financière terminé')
  console.log('  Objectif : score ~85-95/100 "Excellente situation financière"')
  console.log('  → Facteurs positifs :')
  console.log('     • Marge brute ~45-55% (services + textile)')
  console.log('     • CA décembre >> CA novembre (+60%)')
  console.log('     • Taux impayés ~0% (toutes factures régularisées)')
  console.log('     • Stock actif (aucun produit dormant)')
  console.log('     • Objectif CA atteint à ~115%')

  await sequelize.close()
}

main().catch((err) => {
  console.error('Erreur seed :', err)
  process.exit(1)
})
