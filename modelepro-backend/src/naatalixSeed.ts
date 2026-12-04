/**
 * Seeder Naatalix — données de démonstration B2B
 * Usage : ts-node --transpile-only src/naatalixSeed.ts
 * Usage (reset) : ts-node --transpile-only src/naatalixSeed.ts --reset
 *
 * Crée une entreprise "Distribo Dakar" avec plan Pro, 5 utilisateurs,
 * clients, devis, factures, fournisseurs, stock et tâches CRM réalistes.
 */

import bcrypt from 'bcryptjs';
import sequelize from './config/database';
import './models/index';

import { User }                from './models/User';
import { Company }             from './models/Company';
import { CompanySubscription } from './models/CompanySubscription';
import { SubscriptionPlan }    from './models/SubscriptionPlan';
import { Customer }            from './models/Customer';
import { Site }                from './models/Site';
import { Product }             from './models/Product';
import { Quote }               from './models/Quote';
import { QuoteLine }           from './models/QuoteLine';
import { Invoice }             from './models/Invoice';
import { InvoiceLine }         from './models/InvoiceLine';
import { Supplier }            from './models/Supplier';
import { PurchaseOrder }       from './models/PurchaseOrder';
import { PurchaseOrderLine }   from './models/PurchaseOrderLine';
import { StockItem }           from './models/StockItem';
import { StockMovement }       from './models/StockMovement';
import { CrmTask }             from './models/CrmTask';
import { SalesOrder }          from './models/SalesOrder';
import { SalesOrderLine }      from './models/SalesOrderLine';

const hash = (p: string) => bcrypt.hashSync(p, 10);

async function naatalixSeed() {
  const reset = process.argv.includes('--reset');
  if (reset) {
    await sequelize.sync({ force: true });
    console.log('Base réinitialisée (--reset).');
  } else {
    await sequelize.sync();
    console.log('Base synchronisée.');
  }

  // ── 1. Plans d'abonnement ──────────────────────────────────────────────────
  const [planEssentiel] = await SubscriptionPlan.findOrCreate({
    where: { code: 'essentiel' },
    defaults: {
      code: 'essentiel',
      nom: 'Essentiel',
      prixMensuel: 15000,
      prixAnnuel: 150000,
      maxUtilisateurs: 3,
      maxSites: 1,
      essaiJours: 14,
      actif: true,
      features: JSON.stringify([]),
    },
  });

  const [planPro] = await SubscriptionPlan.findOrCreate({
    where: { code: 'pro' },
    defaults: {
      code: 'pro',
      nom: 'Pro',
      prixMensuel: 35000,
      prixAnnuel: 350000,
      maxUtilisateurs: 10,
      maxSites: 3,
      essaiJours: 14,
      actif: true,
      features: JSON.stringify([
        'crm_pipeline',
        'stock_alertes',
        'stock_valorisation',
        'rentabilite_avancee',
      ]),
    },
  });

  await SubscriptionPlan.findOrCreate({
    where: { code: 'business' },
    defaults: {
      code: 'business',
      nom: 'Business',
      prixMensuel: 75000,
      prixAnnuel: 750000,
      maxUtilisateurs: null,
      maxSites: null,
      essaiJours: 14,
      actif: true,
      features: JSON.stringify([
        'crm_pipeline',
        'stock_alertes',
        'stock_valorisation',
        'rentabilite_avancee',
        'multisite',
        'api_access',
      ]),
    },
  });

  console.log('Plans créés/trouvés.');

  // ── 2. Entreprise ──────────────────────────────────────────────────────────
  // Cherche une company existante (celle créée via le formulaire d'inscription).
  // Si plusieurs, prend la première. Si aucune, crée "Distribo Dakar" de démo.
  let company = await Company.findOne({ order: [['id', 'ASC']] });
  let companyWasCreated = false;

  if (!company) {
    company = await Company.create({
      nom:            'Distribo Dakar SARL',
      ninea:          'SN-2024-00123',
      rccm:           'RCCM-DK-2024-B-456',
      adresse:        'Quartier Almadies, Rue 7 — Dakar, Sénégal',
      telephone:      '338201234',
      email:          'contact@distribo-dakar.sn',
      coordonneesPaiement: 'Virement Wave : 77 XXX XX XX\nOrange Money : 77 YYY YY YY\nIBAN : SN19 0901 0100 0000 1234 56',
      mentionsCommerciales: 'TVA non applicable — art. 282 du Code Général des Impôts du Sénégal.',
      paytrackActif:  false,
      objectifCaMensuelFcfa: 5000000,
      statut:         'actif',
    });
    companyWasCreated = true;
    console.log(`Nouvelle entreprise "${company.nom}" créée.`);
  } else {
    console.log(`Entreprise existante trouvée : "${company.nom}" (id=${company.id}). Seed dans cette company.`);
  }

  // Vérifier si des données CRM existent déjà pour cette company
  const existingCustomers = await Customer.count({ where: { companyId: company.id } });
  if (existingCustomers > 0 && !reset) {
    console.log(`La company "${company.nom}" a déjà ${existingCustomers} client(s). Lancez avec --reset pour tout recréer.`);
    await sequelize.close();
    return;
  }

  // Abonnement Pro — crée seulement si aucun abonnement n'existe
  const existingSub = await CompanySubscription.findOne({ where: { companyId: company.id } });
  if (!existingSub) {
    const dateDebut  = new Date();
    const dateFinPer = new Date(Date.now() + 30 * 24 * 3600 * 1000);
    await CompanySubscription.create({
      companyId:      company.id,
      planId:         planPro.id,
      statut:         'actif',
      cycle:          'mensuel',
      dateDebut,
      dateFinEssai:   null,
      dateFinPeriode: dateFinPer,
    });
    console.log('Abonnement Pro créé pour cette company.');
  } else {
    console.log(`Abonnement existant conservé (plan id=${existingSub.planId}, statut=${existingSub.statut}).`);
  }
  console.log(`Entreprise : "${company.nom}" (id=${company.id})`);

  // ── 3. Utilisateurs ────────────────────────────────────────────────────────
  // Récupère l'admin existant de la company, ou crée un nouveau si aucun
  let admin = await User.findOne({ where: { companyId: company.id, companyRole: 'admin' } });
  if (!admin) {
    admin = await User.create({
      nom: 'Diallo', prenom: 'Mamadou',
      telephone: '771234567', email: 'admin@distribo-dakar.sn',
      password: hash('Admin@2026'),
      role: 'entreprise', statut: 'actif',
      companyId: company.id, companyRole: 'admin',
    });
    console.log('Admin créé (771234567 / Admin@2026).');
  } else {
    console.log(`Admin existant conservé : ${admin.prenom} ${admin.nom} (tél: ${admin.telephone}).`);
  }

  // Membres additionnels — crée seulement s'ils n'existent pas encore
  const ensureUser = async (nom: string, prenom: string, tel: string, email: string, pass: string, role: string) => {
    const existing = await User.findOne({ where: { companyId: company!.id, companyRole: role } });
    if (existing) return existing;
    return User.create({
      nom, prenom, telephone: tel, email,
      password: hash(pass),
      role: 'entreprise', statut: 'actif',
      companyId: company!.id, companyRole: role as any,
    });
  };

  const manager    = await ensureUser('Sow',    'Fatou',    '772345678', 'manager@naatalix.sn',    'Manager@2026',    'manager');
  const commercial = await ensureUser('Ndiaye', 'Ibrahima', '773456789', 'commercial@naatalix.sn', 'Commercial@2026', 'commercial');
  const finance    = await ensureUser('Fall',   'Aissatou', '774567890', 'finance@naatalix.sn',    'Finance@2026',    'finance');
  const stock      = await ensureUser('Ba',     'Moussa',   '775678901', 'stock@naatalix.sn',      'Stock@2026',      'stock');

  console.log('Membres créés/trouvés (manager, commercial, finance, stock).');

  // ── 4. Site ────────────────────────────────────────────────────────────────
  const site = await Site.create({
    companyId: company.id,
    nom: 'Entrepôt Principal — Almadies',
    adresse: 'Rue 7, Almadies, Dakar',
    estPrincipal: true,
    statut: 'actif',
  });
  console.log('Site créé.');

  // ── 5. Clients / Prospects ─────────────────────────────────────────────────
  const customerDefs = [
    { nom: 'TechnoSn SARL',          type: 'entreprise', statut: 'client',   telephone: '338101010', email: 'achat@technosn.sn',         segment: 'Informatique' },
    { nom: 'BTP Dakar Construction',  type: 'entreprise', statut: 'client',   telephone: '338202020', email: 'direction@btpdakar.sn',      segment: 'BTP' },
    { nom: 'Fatou Koné',              type: 'particulier', statut: 'client',  telephone: '774001001', email: 'fatou.kone@gmail.com',       segment: null },
    { nom: 'Maison Wax Import',       type: 'entreprise', statut: 'client',   telephone: '338303030', email: 'info@maisonwax.sn',          segment: 'Textile' },
    { nom: 'Resto Le Baobab',         type: 'entreprise', statut: 'client',   telephone: '338404040', email: 'commandes@lebaobab.sn',      segment: 'Restauration' },
    { nom: 'Aminata Diop',            type: 'particulier', statut: 'prospect', telephone: '775002002', email: null,                        segment: null },
    { nom: 'Agro Distribution SN',    type: 'entreprise', statut: 'prospect', telephone: '338505050', email: 'contact@agrodistrib.sn',    segment: 'Agroalimentaire' },
    { nom: 'Transport Mané & Fils',   type: 'entreprise', statut: 'prospect', telephone: '338606060', email: 'mane.transport@hotmail.com', segment: 'Logistique' },
    { nom: 'École Privée Al Nour',    type: 'entreprise', statut: 'client',   telephone: '338707070', email: 'direction@alnour.edu.sn',    segment: 'Éducation' },
    { nom: 'Pharma Lac Rose',         type: 'entreprise', statut: 'prospect', telephone: '338808080', email: 'pharmacie@lacrose.sn',       segment: 'Santé' },
  ];

  const customers: Customer[] = [];
  for (const d of customerDefs) {
    const c = await Customer.create({
      companyId:          company.id,
      nom:                d.nom,
      type:               d.type as any,
      statut:             d.statut as any,
      telephone:          d.telephone,
      email:              d.email ?? null,
      adresse:            null,
      segment:            d.segment ?? null,
      notes:              null,
      assignedToUserId:   d.statut === 'prospect' ? commercial.id : manager.id,
      convertedAt:        d.statut === 'client' ? new Date('2026-09-01') : null,
    });
    customers.push(c);
  }
  console.log(`${customers.length} clients/prospects créés.`);

  // ── 6. Produits ────────────────────────────────────────────────────────────
  const productDefs = [
    { ref: 'CONS-001', nom: 'Câble réseau Cat6 (100 m)',         type: 'produit',  cat: 'Consommables',    prix: 25000,  taxe: 18, unite: 'rouleau' },
    { ref: 'CONS-002', nom: 'Ramette papier A4 (500 feuilles)',  type: 'produit',  cat: 'Consommables',    prix: 4500,   taxe: 18, unite: 'ramette' },
    { ref: 'INFO-001', nom: 'Switch réseau 24 ports',            type: 'produit',  cat: 'Informatique',    prix: 185000, taxe: 18, unite: 'unité' },
    { ref: 'INFO-002', nom: 'Onduleur 1000 VA',                  type: 'produit',  cat: 'Informatique',    prix: 75000,  taxe: 18, unite: 'unité' },
    { ref: 'SRV-001',  nom: 'Installation réseau & configuration', type: 'service', cat: 'Services IT',    prix: 50000,  taxe: 0,  unite: 'forfait' },
    { ref: 'BTP-001',  nom: 'Ciment CPA 325 (sac 50 kg)',        type: 'produit',  cat: 'BTP',             prix: 7500,   taxe: 18, unite: 'sac' },
    { ref: 'BTP-002',  nom: 'Fer à béton 10 mm (barre 12 m)',   type: 'produit',  cat: 'BTP',             prix: 12000,  taxe: 18, unite: 'barre' },
    { ref: 'SRV-002',  nom: 'Maintenance préventive mensuelle',  type: 'service',  cat: 'Services IT',     prix: 80000,  taxe: 0,  unite: 'mois' },
  ];

  const products: Product[] = [];
  for (const d of productDefs) {
    const p = await Product.create({
      companyId:    company.id,
      reference:    d.ref,
      nom:          d.nom,
      type:         d.type as any,
      categorie:    d.cat,
      prixUnitaire: d.prix,
      tauxTaxe:     d.taxe,
      unite:        d.unite,
      statut:       'actif',
      disponible:   true,
    });
    products.push(p);
  }
  console.log(`${products.length} produits créés.`);

  // ── 7. Devis ───────────────────────────────────────────────────────────────
  const quoteDefs = [
    {
      num: 'DEV-2026-001', customerId: customers[0].id, statut: 'accepte',
      lines: [
        { productId: products[2].id, designation: 'Switch réseau 24 ports', quantite: 2, prix: 185000, taxe: 18 },
        { productId: products[0].id, designation: 'Câble réseau Cat6',       quantite: 5, prix: 25000,  taxe: 18 },
      ],
    },
    {
      num: 'DEV-2026-002', customerId: customers[1].id, statut: 'envoye',
      lines: [
        { productId: products[5].id, designation: 'Ciment CPA 325 (sac)',   quantite: 100, prix: 7500,   taxe: 18 },
        { productId: products[6].id, designation: 'Fer à béton 10 mm',      quantite: 50,  prix: 12000,  taxe: 18 },
      ],
    },
    {
      num: 'DEV-2026-003', customerId: customers[3].id, statut: 'brouillon',
      lines: [
        { productId: products[1].id, designation: 'Ramette papier A4',      quantite: 20,  prix: 4500,   taxe: 18 },
      ],
    },
    {
      num: 'DEV-2026-004', customerId: customers[8].id, statut: 'refuse',
      lines: [
        { productId: products[7].id, designation: 'Maintenance mensuelle',  quantite: 6,   prix: 80000,  taxe: 0 },
      ],
    },
    {
      num: 'DEV-2026-005', customerId: customers[4].id, statut: 'expire',
      lines: [
        { productId: products[3].id, designation: 'Onduleur 1000 VA',       quantite: 3,   prix: 75000,  taxe: 18 },
        { productId: products[4].id, designation: 'Installation réseau',    quantite: 1,   prix: 50000,  taxe: 0 },
      ],
    },
  ];

  for (const d of quoteDefs) {
    let sousTotal = 0;
    let totalTaxes = 0;
    for (const l of d.lines) {
      const ht = l.quantite * l.prix;
      sousTotal   += ht;
      totalTaxes  += ht * (l.taxe / 100);
    }
    const totalTTC = sousTotal + totalTaxes;

    const quote = await Quote.create({
      companyId:          company.id,
      numero:             d.num,
      customerId:         d.customerId,
      statut:             d.statut,
      sousTotal,
      remiseGlobale:      0,
      totalTaxes,
      totalTTC,
      dateValidite:       new Date('2026-12-31'),
      createdByUserId:    commercial.id,
    });

    for (let i = 0; i < d.lines.length; i++) {
      const l = d.lines[i];
      await QuoteLine.create({
        quoteId:        quote.id,
        productId:      l.productId,
        designation:    l.designation,
        quantite:       l.quantite,
        prixUnitaire:   l.prix,
        remisePct:      0,
        tauxTaxe:       l.taxe,
        ordre:          i + 1,
      });
    }
  }
  console.log(`${quoteDefs.length} devis créés.`);

  // ── 8. Factures ────────────────────────────────────────────────────────────
  const invoiceDefs = [
    {
      num: 'FAC-2026-001', customerId: customers[0].id, statut: 'envoyee', payStatus: 'payee',
      montantPaye: 541700,
      lines: [
        { productId: products[2].id, designation: 'Switch réseau 24 ports', quantite: 2, prix: 185000, taxe: 18 },
        { productId: products[0].id, designation: 'Câble réseau Cat6',       quantite: 5, prix: 25000,  taxe: 18 },
      ],
    },
    {
      num: 'FAC-2026-002', customerId: customers[1].id, statut: 'envoyee', payStatus: 'partiellement_payee',
      montantPaye: 400000,
      lines: [
        { productId: products[5].id, designation: 'Ciment CPA 325',         quantite: 50, prix: 7500,  taxe: 18 },
        { productId: products[6].id, designation: 'Fer à béton 10 mm',      quantite: 30, prix: 12000, taxe: 18 },
      ],
    },
    {
      num: 'FAC-2026-003', customerId: customers[8].id, statut: 'envoyee', payStatus: 'impayee',
      montantPaye: 0,
      lines: [
        { productId: products[7].id, designation: 'Maintenance mensuelle',  quantite: 3, prix: 80000, taxe: 0 },
      ],
    },
    {
      num: 'FAC-2026-004', customerId: customers[4].id, statut: 'envoyee', payStatus: 'payee',
      montantPaye: 265000,
      lines: [
        { productId: products[3].id, designation: 'Onduleur 1000 VA',       quantite: 2, prix: 75000, taxe: 18 },
        { productId: products[4].id, designation: 'Installation réseau',    quantite: 1, prix: 50000, taxe: 0 },
      ],
    },
    {
      num: 'FAC-2026-005', customerId: customers[2].id, statut: 'brouillon', payStatus: 'impayee',
      montantPaye: 0,
      lines: [
        { productId: products[1].id, designation: 'Ramette papier A4',      quantite: 10, prix: 4500, taxe: 18 },
      ],
    },
  ];

  for (const d of invoiceDefs) {
    let sousTotal = 0;
    let totalTaxes = 0;
    for (const l of d.lines) {
      const ht = l.quantite * l.prix;
      sousTotal  += ht;
      totalTaxes += ht * (l.taxe / 100);
    }
    const totalTTC     = sousTotal + totalTaxes;
    const soldeRestant = Math.max(0, totalTTC - d.montantPaye);

    const invoice = await Invoice.create({
      companyId:              company.id,
      numero:                 d.num,
      customerId:             d.customerId,
      type:                   'facture',
      statut:                 d.statut,
      paymentStatus:          d.payStatus,
      dateEmission:           new Date('2026-11-01'),
      dateEcheance:           new Date('2026-12-01'),
      sousTotal,
      remiseGlobale:          0,
      totalTaxes,
      totalTTC,
      montantPaye:            d.montantPaye,
      soldeRestant,
      createdByUserId:        commercial.id,
      rappelEcheanceEnvoye:   false,
      alerteRetardEnvoyee:    false,
    });

    for (let i = 0; i < d.lines.length; i++) {
      const l = d.lines[i];
      await InvoiceLine.create({
        invoiceId:      invoice.id,
        productId:      l.productId,
        designation:    l.designation,
        quantite:       l.quantite,
        prixUnitaire:   l.prix,
        remisePct:      0,
        tauxTaxe:       l.taxe,
        ordre:          i + 1,
      });
    }
  }
  console.log(`${invoiceDefs.length} factures créées.`);

  // ── 9. Fournisseurs ────────────────────────────────────────────────────────
  const supplierDefs = [
    { nom: 'GlobalTech Import Dakar', telephone: '338901011', email: 'achats@globaltech.sn',      adresse: 'Zone Industrielle, Dakar', cond: '30 jours net' },
    { nom: 'BTP Fournitures SARL',    telephone: '338902022', email: 'info@btpfournitures.sn',    adresse: 'Thiaroye, Dakar Banlieue', cond: 'Paiement à la livraison' },
    { nom: 'PaperSn Distribution',    telephone: '338903033', email: 'orders@papersn.sn',         adresse: 'Plateau, Dakar',           cond: '15 jours net' },
  ];

  const suppliers: Supplier[] = [];
  for (const d of supplierDefs) {
    const s = await Supplier.create({
      companyId:          company.id,
      nom:                d.nom,
      telephone:          d.telephone,
      email:              d.email,
      adresse:            d.adresse,
      conditionsPaiement: d.cond,
      notes:              null,
      statut:             'actif',
    });
    suppliers.push(s);
  }
  console.log(`${suppliers.length} fournisseurs créés.`);

  // ── 10. Bons de commande ───────────────────────────────────────────────────
  const poDefs = [
    {
      num: 'BC-2026-001', supplierId: suppliers[0].id, statut: 'recue', montantPaye: 500000,
      lines: [
        { productId: products[2].id, designation: 'Switch réseau 24 ports', quantite: 5,  prix: 155000, taxe: 18 },
        { productId: products[3].id, designation: 'Onduleur 1000 VA',       quantite: 3,  prix: 60000,  taxe: 18 },
      ],
    },
    {
      num: 'BC-2026-002', supplierId: suppliers[1].id, statut: 'confirmee', montantPaye: 0,
      lines: [
        { productId: products[5].id, designation: 'Ciment CPA 325 (sac)',   quantite: 200, prix: 6500,  taxe: 18 },
        { productId: products[6].id, designation: 'Fer à béton 10 mm',      quantite: 100, prix: 10000, taxe: 18 },
      ],
    },
    {
      num: 'BC-2026-003', supplierId: suppliers[2].id, statut: 'envoyee', montantPaye: 0,
      lines: [
        { productId: products[1].id, designation: 'Ramette papier A4',      quantite: 50,  prix: 3500,  taxe: 18 },
        { productId: products[0].id, designation: 'Câble réseau Cat6',       quantite: 10,  prix: 20000, taxe: 18 },
      ],
    },
  ];

  for (const d of poDefs) {
    let sousTotal = 0;
    let totalTaxes = 0;
    for (const l of d.lines) {
      const ht = l.quantite * l.prix;
      sousTotal  += ht;
      totalTaxes += ht * (l.taxe / 100);
    }
    const totalTTC     = sousTotal + totalTaxes;
    const soldeRestant = Math.max(0, totalTTC - d.montantPaye);

    const po = await PurchaseOrder.create({
      companyId:          company.id,
      numero:             d.num,
      supplierId:         d.supplierId,
      siteId:             site.id,
      statut:             d.statut,
      dateCommande:       new Date('2026-11-01'),
      dateEcheance:       new Date('2026-12-15'),
      sousTotal,
      remiseGlobale:      0,
      totalTaxes,
      totalTTC,
      montantPaye:        d.montantPaye,
      soldeRestant,
      createdByUserId:    admin.id,
    });

    for (let i = 0; i < d.lines.length; i++) {
      const l = d.lines[i];
      await PurchaseOrderLine.create({
        purchaseOrderId: po.id,
        productId:       l.productId,
        designation:     l.designation,
        quantite:        l.quantite,
        prixUnitaire:    l.prix,
        remisePct:       0,
        tauxTaxe:        l.taxe,
        ordre:           i + 1,
      });
    }
  }
  console.log(`${poDefs.length} bons de commande créés.`);

  // ── 11. Stock ──────────────────────────────────────────────────────────────
  const stockDefs = [
    { productId: products[0].id, quantite: 15,  cmp: 20000, seuil: 5 },
    { productId: products[1].id, quantite: 120, cmp: 3500,  seuil: 20 },
    { productId: products[2].id, quantite: 8,   cmp: 155000, seuil: 2 },
    { productId: products[3].id, quantite: 5,   cmp: 60000,  seuil: 1 },
    { productId: products[5].id, quantite: 350, cmp: 6500,   seuil: 50 },
    { productId: products[6].id, quantite: 180, cmp: 10000,  seuil: 30 },
  ];

  for (const d of stockDefs) {
    await StockItem.create({
      companyId:          company.id,
      productId:          d.productId,
      siteId:             site.id,
      quantite:           d.quantite,
      seuilAlerte:        d.seuil,
      coutMoyenPondere:   d.cmp,
    });

    await StockMovement.create({
      companyId:          company.id,
      productId:          d.productId,
      siteId:             site.id,
      type:               'entree',
      quantite:           d.quantite,
      coutUnitaire:       d.cmp,
      motif:              'Stock initial — seeder',
      createdByUserId:    stock.id,
    });
  }
  console.log(`${stockDefs.length} articles en stock créés.`);

  // ── 12. Commandes clients (SalesOrder) ─────────────────────────────────────
  const soLine1 = { productId: products[2].id, designation: 'Switch réseau 24 ports', quantite: 1, prix: 185000, taxe: 18 };
  const soLine2 = { productId: products[4].id, designation: 'Installation réseau',    quantite: 1, prix: 50000,  taxe: 0 };
  const soHT    = soLine1.quantite * soLine1.prix + soLine2.quantite * soLine2.prix;
  const soTaxes = soLine1.quantite * soLine1.prix * soLine1.taxe / 100;
  const soTTC   = soHT + soTaxes;

  const salesOrder = await SalesOrder.create({
    companyId:          company.id,
    numero:             'CMD-2026-001',
    customerId:         customers[0].id,
    statut:             'livree',
    dateCommande:       new Date('2026-10-15'),
    sousTotal:          soHT,
    remiseGlobale:      0,
    totalTaxes:         soTaxes,
    totalTTC:           soTTC,
    createdByUserId:    commercial.id,
  });

  await SalesOrderLine.create({
    salesOrderId:  salesOrder.id,
    productId:     soLine1.productId,
    designation:   soLine1.designation,
    quantite:      soLine1.quantite,
    prixUnitaire:  soLine1.prix,
    remisePct:     0,
    tauxTaxe:      soLine1.taxe,
    ordre:         1,
  });
  await SalesOrderLine.create({
    salesOrderId:  salesOrder.id,
    productId:     soLine2.productId,
    designation:   soLine2.designation,
    quantite:      soLine2.quantite,
    prixUnitaire:  soLine2.prix,
    remisePct:     0,
    tauxTaxe:      soLine2.taxe,
    ordre:         2,
  });
  console.log('1 commande client créée.');

  // ── 13. Tâches CRM ─────────────────────────────────────────────────────────
  const taskDefs = [
    {
      type: 'rappel', titre: 'Relancer BTP Dakar pour devis DEV-2026-002',
      customerId: customers[1].id, assignedToUserId: commercial.id,
      dateEcheance: new Date('2026-12-10'), statut: 'a_faire', rappelActif: true,
    },
    {
      type: 'rendez_vous', titre: 'RDV commercial chez TechnoSn SARL',
      customerId: customers[0].id, assignedToUserId: commercial.id,
      lieu: '8 Rue Lobatt Fall, Dakar', dateEcheance: new Date('2026-12-15'),
      statut: 'a_faire', rappelActif: true,
    },
    {
      type: 'tache', titre: 'Envoyer devis actualisé à Pharma Lac Rose',
      customerId: customers[9].id, assignedToUserId: commercial.id,
      dateEcheance: new Date('2026-12-08'), statut: 'a_faire', rappelActif: false,
    },
    {
      type: 'rappel', titre: 'Vérifier paiement FAC-2026-002 (BTP Dakar)',
      customerId: customers[1].id, assignedToUserId: finance.id,
      dateEcheance: new Date('2026-12-05'), statut: 'a_faire', rappelActif: true,
    },
    {
      type: 'tache', titre: 'Préparer présentation offre annuelle École Al Nour',
      customerId: customers[8].id, assignedToUserId: manager.id,
      dateEcheance: new Date('2026-12-20'), statut: 'a_faire', rappelActif: false,
    },
  ];

  for (const d of taskDefs) {
    await CrmTask.create({
      companyId:              company.id,
      type:                   d.type as any,
      titre:                  d.titre,
      description:            null,
      customerId:             d.customerId,
      opportunityId:          null,
      assignedToUserId:       d.assignedToUserId,
      lieu:                   (d as any).lieu ?? null,
      dateEcheanceInitiale:   d.dateEcheance,
      dateEcheance:           d.dateEcheance,
      statut:                 d.statut as any,
      rappelActif:            d.rappelActif,
    });
  }
  console.log(`${taskDefs.length} tâches CRM créées.`);

  // ── Résumé ─────────────────────────────────────────────────────────────────
  console.log('\n✅ Seed Naatalix terminé !');
  console.log('────────────────────────────────────────');
  console.log('Comptes de connexion (par téléphone) :');
  console.log('  Admin       : 771234567 / Admin@2026');
  console.log('  Manager     : 772345678 / Manager@2026');
  console.log('  Commercial  : 773456789 / Commercial@2026');
  console.log('  Finance     : 774567890 / Finance@2026');
  console.log('  Stock       : 775678901 / Stock@2026');
  console.log('────────────────────────────────────────');
  console.log(`Entreprise : ${company.nom} (plan Pro)`);
  console.log(`Site       : ${site.nom}`);
  console.log('────────────────────────────────────────');

  await sequelize.close();
}

naatalixSeed().catch((err) => {
  console.error('Erreur seed Naatalix :', err);
  process.exit(1);
});
