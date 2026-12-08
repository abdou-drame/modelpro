/**
 * Seeder back-office ATAABA — données de test pour naatalix-admin
 *
 * Crée :
 *   • 3 comptes staff ATAABA  (superadmin + support + readonly)
 *   • 8 entreprises avec statuts variés (actif, trial, expire, suspendu)
 *   • Membres par entreprise avec tous les companyRoles
 *   • Plans d'abonnement (starter / pro / enterprise)
 *
 * Usage :
 *   npm run seed:backoffice
 *   npm run seed:backoffice -- --reset   ← réinitialise toute la base d'abord
 */

import bcrypt from 'bcryptjs';
import sequelize from './config/database';
import './models/index';

import { User }                from './models/User';
import { Company }             from './models/Company';
import { CompanySubscription } from './models/CompanySubscription';
import { SubscriptionPlan }    from './models/SubscriptionPlan';

const hash = (p: string) => bcrypt.hashSync(p, 10);

let memberTelCounter = 7799000;

// ── Helpers ──────────────────────────────────────────────────────────────────

async function findOrCreateStaff(
  telephone: string,
  nom: string,
  prenom: string,
  password: string,
  platformRole: 'superadmin' | 'support' | 'readonly',
) {
  const existing = await User.findOne({ where: { telephone } });
  if (existing) {
    console.log(`  [skip] Staff ${prenom} ${nom} existe déjà (tél: ${telephone}).`);
    return existing;
  }
  const staff = await User.create({
    nom, prenom, telephone,
    password: hash(password),
    role: 'ataaba_staff',
    statut: 'actif',
    platformRole,
    companyId: null,
    companyRole: null,
  });
  console.log(`  [+] Staff ${prenom} ${nom} créé — tél: ${telephone}, role: ${platformRole}`);
  return staff;
}

async function ensurePlan(code: string, nom: string, prixMensuel: number, prixAnnuel: number, maxUsers: number | null) {
  const [plan] = await SubscriptionPlan.findOrCreate({
    where: { code },
    defaults: {
      code, nom, prixMensuel, prixAnnuel,
      maxUtilisateurs: maxUsers,
      maxSites: maxUsers === null ? null : 3,
      essaiJours: 14,
      actif: true,
      features: JSON.stringify([]),
    },
  });
  return plan;
}

async function createCompanyWithMembers(opts: {
  nom: string;
  telephone: string;
  email?: string;
  adresse?: string;
  plan: InstanceType<typeof SubscriptionPlan>;
  subscriptionStatut: 'actif' | 'essai' | 'expire' | 'suspendu';
  membersCount: number;
  adminTel: string;
  adminPass: string;
}) {
  const existing = await Company.findOne({ where: { telephone: opts.telephone } });
  if (existing) {
    console.log(`  [skip] Entreprise "${opts.nom}" existe déjà.`);
    return existing;
  }

  const company = await Company.create({
    nom: opts.nom,
    telephone: opts.telephone,
    email: opts.email ?? null,
    adresse: opts.adresse ?? null,
    statut: (opts.subscriptionStatut === 'suspendu' ? 'suspendu' : 'actif') as 'actif' | 'suspendu',
  });

  // Subscription
  const now = new Date();
  const thirtyDaysAgo   = new Date(now.getTime() - 30 * 86400_000);
  const thirtyDaysAhead = new Date(now.getTime() + 30 * 86400_000);
  const yesterday       = new Date(now.getTime() - 86400_000);

  let dateDebut: Date;
  let dateFinPeriode: Date;
  let dateFinEssai: Date | null = null;

  switch (opts.subscriptionStatut) {
    case 'essai':
      dateDebut      = now;
      dateFinEssai   = thirtyDaysAhead;
      dateFinPeriode = thirtyDaysAhead;
      break;
    case 'expire':
      dateDebut      = thirtyDaysAgo;
      dateFinPeriode = yesterday;
      break;
    case 'suspendu':
      dateDebut      = thirtyDaysAgo;
      dateFinPeriode = thirtyDaysAhead;
      break;
    default: // actif
      dateDebut      = thirtyDaysAgo;
      dateFinPeriode = thirtyDaysAhead;
  }

  await CompanySubscription.create({
    companyId:      company.id,
    planId:         opts.plan.id,
    statut:         opts.subscriptionStatut,
    cycle:          'mensuel',
    dateDebut,
    dateFinEssai,
    dateFinPeriode,
  });

  // Admin user
  await User.create({
    nom:         opts.nom.split(' ')[0],
    prenom:      'Admin',
    telephone:   opts.adminTel,
    email:       opts.email ?? null,
    password:    hash(opts.adminPass),
    role:        'entreprise',
    statut:      'actif',
    companyId:   company.id,
    companyRole: 'admin',
  });

  // Additional members
  const roles = ['manager', 'commercial', 'finance', 'stock', 'readonly'] as const;
  for (let i = 0; i < Math.min(opts.membersCount - 1, roles.length); i++) {
    const r = roles[i];
    await User.create({
      nom:         r.charAt(0).toUpperCase() + r.slice(1),
      prenom:      opts.nom.split(' ')[0],
      telephone:   String(++memberTelCounter),
      password:    hash('Test@2026!'),
      role:        'entreprise',
      statut:      'actif',
      companyId:   company.id,
      companyRole: r,
    });
  }

  console.log(`  [+] "${opts.nom}" — plan ${opts.plan.nom}, statut ${opts.subscriptionStatut}, ${opts.membersCount} membre(s)`);
  return company;
}

// ── Main ─────────────────────────────────────────────────────────────────────

async function run() {
  const reset = process.argv.includes('--reset');
  if (reset) {
    await sequelize.sync({ force: true });
    console.log('Base réinitialisée.');
  } else {
    await sequelize.sync();
  }

  // ── 1. Plans ────────────────────────────────────────────────────────────────
  console.log('\n── Plans ───────────────────────────────');
  const starter    = await ensurePlan('starter',    'Starter',    15_000,  150_000, 3);
  const pro        = await ensurePlan('pro',         'Pro',        35_000,  350_000, 10);
  const enterprise = await ensurePlan('enterprise',  'Enterprise', 75_000,  750_000, null);
  console.log('  Plans starter / pro / enterprise OK');

  // ── 2. Staff ATAABA ─────────────────────────────────────────────────────────
  console.log('\n── Staff ATAABA ────────────────────────');
  await findOrCreateStaff('771000000', 'ATAABA',  'Admin',   'ataaba2025!',   'superadmin');
  await findOrCreateStaff('771000001', 'Support', 'Marie',   'Support@2026!', 'support');
  await findOrCreateStaff('771000002', 'Reader',  'Jean',    'Readonly@2026!','readonly');

  // ── 3. Entreprises ──────────────────────────────────────────────────────────
  console.log('\n── Entreprises ─────────────────────────');

  await createCompanyWithMembers({
    nom: 'TechnoSn SARL',
    telephone: '338100001', email: 'contact@technosn.sn',
    adresse: 'Almadies, Dakar',
    plan: pro, subscriptionStatut: 'actif', membersCount: 5,
    adminTel: '771100001', adminPass: 'TechnoSn@2026!',
  });

  await createCompanyWithMembers({
    nom: 'BTP Dakar Construction',
    telephone: '338100002', email: 'direction@btpdakar.sn',
    adresse: 'Thiaroye, Dakar',
    plan: enterprise, subscriptionStatut: 'actif', membersCount: 6,
    adminTel: '771100002', adminPass: 'BTPDakar@2026!',
  });

  await createCompanyWithMembers({
    nom: 'Distribo Commerce',
    telephone: '338100003', email: 'info@distribo.sn',
    adresse: 'Plateau, Dakar',
    plan: starter, subscriptionStatut: 'actif', membersCount: 3,
    adminTel: '771100003', adminPass: 'Distribo@2026!',
  });

  await createCompanyWithMembers({
    nom: 'AgroSn Import',
    telephone: '338100004', email: 'agrosn@gmail.com',
    adresse: 'Rufisque, Dakar',
    plan: starter, subscriptionStatut: 'essai', membersCount: 2,
    adminTel: '771100004', adminPass: 'AgroSn@2026!',
  });

  await createCompanyWithMembers({
    nom: 'Pharma Lac Rose',
    telephone: '338100005', email: 'pharmacie@lacrose.sn',
    plan: pro, subscriptionStatut: 'essai', membersCount: 3,
    adminTel: '771100005', adminPass: 'Pharma@2026!',
  });

  await createCompanyWithMembers({
    nom: 'École Al Nour',
    telephone: '338100006', email: 'direction@alnour.edu.sn',
    adresse: 'Mermoz, Dakar',
    plan: starter, subscriptionStatut: 'expire', membersCount: 2,
    adminTel: '771100006', adminPass: 'AlNour@2026!',
  });

  await createCompanyWithMembers({
    nom: 'Transport Mané & Fils',
    telephone: '338100007', email: 'mane@transport.sn',
    plan: starter, subscriptionStatut: 'expire', membersCount: 2,
    adminTel: '771100007', adminPass: 'Mane@2026!',
  });

  await createCompanyWithMembers({
    nom: 'LogiSn Freight',
    telephone: '338100008', email: 'logisn@freight.sn',
    adresse: 'Port de Dakar',
    plan: pro, subscriptionStatut: 'suspendu', membersCount: 4,
    adminTel: '771100008', adminPass: 'LogiSn@2026!',
  });

  // ── Résumé ──────────────────────────────────────────────────────────────────
  console.log('\n════════════════════════════════════════');
  console.log('Seed back-office terminé !');
  console.log('────────────────────────────────────────');
  console.log('Staff ATAABA (tél / mot de passe / rôle)');
  console.log('  771000000  ataaba2025!    superadmin');
  console.log('  771000001  Support@2026!  support');
  console.log('  771000002  Readonly@2026! readonly');
  console.log('────────────────────────────────────────');
  console.log('Entreprises créées :');
  console.log('  2 actives Pro/Enterprise   (TechnoSn, BTP Dakar)');
  console.log('  1 active  Starter          (Distribo)');
  console.log('  2 en essai                 (AgroSn, Pharma)');
  console.log('  2 expirées                 (École Al Nour, Mané)');
  console.log('  1 suspendue                (LogiSn)');
  console.log('════════════════════════════════════════\n');

  await sequelize.close();
}

run().catch(err => { console.error(err); process.exit(1); });
