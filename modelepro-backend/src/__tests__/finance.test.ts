import request from 'supertest';
import app from '../app';
import sequelize from '../config/database';

// Le role finance est un role de lecture seule sur toutes les donnees de l'entreprise.
// Il peut lire CRM, stock, fournisseurs, et le journal d'activite.
// Il NE PEUT PAS ecrire (clients, devis, factures, paiements, stock, fournisseurs).
// Il NE PEUT PAS faire d'actions admin (inviter, changer les roles, modifier l'entreprise).

let adminToken: string;
let financeToken: string;
let commercialToken: string;
let stockToken: string;

let customerId: number;
let productId: number;
let quoteId: number;
let orderId: number;
let invoiceId: number;
let supplierId: number;

beforeAll(async () => {
  await sequelize.sync({ force: true });

  const reg = await request(app).post('/api/v1/companies/register').send({
    companyNom: 'Entreprise Finance Test',
    nom: 'Ndiaye', prenom: 'Admin', telephone: '793000001', password: 'password',
  });
  adminToken = reg.body.token;

  const membres = [
    { nom: 'Diop',  prenom: 'Finance',    telephone: '793000002', password: 'password', companyRole: 'finance'    },
    { nom: 'Sarr',  prenom: 'Commercial', telephone: '793000003', password: 'password', companyRole: 'commercial' },
    { nom: 'Fall',  prenom: 'Stock',      telephone: '793000004', password: 'password', companyRole: 'stock'      },
  ];
  for (const m of membres) {
    await request(app).post('/api/v1/companies/members')
      .set('Authorization', `Bearer ${adminToken}`).send(m);
  }

  const logins = await Promise.all([
    request(app).post('/api/v1/auth/login').send({ telephone: '793000002', password: 'password' }),
    request(app).post('/api/v1/auth/login').send({ telephone: '793000003', password: 'password' }),
    request(app).post('/api/v1/auth/login').send({ telephone: '793000004', password: 'password' }),
  ]);
  financeToken    = logins[0].body.token;
  commercialToken = logins[1].body.token;
  stockToken      = logins[2].body.token;

  // Produit catalogue
  const prod = await request(app).post('/api/v1/crm/products')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ nom: 'Pagne wax', reference: 'PAG-001', prixUnitaire: 8000, tauxTaxe: 18, categorie: 'Tissus', statut: 'actif' });
  productId = prod.body.id;

  // Client + devis + commande + facture crees par admin pour que finance puisse les lire
  const cust = await request(app).post('/api/v1/crm/customers')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ nom: 'Boutique Laye', telephone: '770600001' });
  customerId = cust.body.customer.id;

  const quote = await request(app).post('/api/v1/crm/quotes')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ customerId, lines: [{ productId, quantite: 2 }] });
  quoteId = quote.body.id;

  await request(app).patch(`/api/v1/crm/quotes/${quoteId}/send`)
    .set('Authorization', `Bearer ${adminToken}`);
  await request(app).patch(`/api/v1/crm/quotes/${quoteId}/accept`)
    .set('Authorization', `Bearer ${adminToken}`);

  const order = await request(app).post(`/api/v1/crm/quotes/${quoteId}/convert-to-order`)
    .set('Authorization', `Bearer ${adminToken}`);
  orderId = order.body.id;

  const invoice = await request(app).post(`/api/v1/crm/orders/${orderId}/convert-to-invoice`)
    .set('Authorization', `Bearer ${adminToken}`);
  invoiceId = invoice.body.id;

  // Fournisseur cree par admin
  const sup = await request(app).post('/api/v1/crm/suppliers')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ nom: 'Fournisseur Test', telephone: '771300001' });
  supplierId = sup.body.id;
});

afterAll(async () => {
  await sequelize.close();
});

describe('Role finance â€” lecture de toutes les donnees CRM', () => {
  it("finance peut lire la liste des clients", async () => {
    const res = await request(app)
      .get('/api/v1/crm/customers')
      .set('Authorization', `Bearer ${financeToken}`);
    expect(res.status).toBe(200);
  });

  it("finance peut lire la liste des devis", async () => {
    const res = await request(app)
      .get('/api/v1/crm/quotes')
      .set('Authorization', `Bearer ${financeToken}`);
    expect(res.status).toBe(200);
  });

  it("finance peut lire la liste des factures", async () => {
    const res = await request(app)
      .get('/api/v1/crm/invoices')
      .set('Authorization', `Bearer ${financeToken}`);
    expect(res.status).toBe(200);
  });

  it("finance peut lire une facture specifique et ses reglements", async () => {
    const invRes = await request(app)
      .get(`/api/v1/crm/invoices/${invoiceId}`)
      .set('Authorization', `Bearer ${financeToken}`);
    expect(invRes.status).toBe(200);

    const payRes = await request(app)
      .get(`/api/v1/crm/invoices/${invoiceId}/payments`)
      .set('Authorization', `Bearer ${financeToken}`);
    expect(payRes.status).toBe(200);
  });

  it("finance peut lire le releve client", async () => {
    const res = await request(app)
      .get(`/api/v1/crm/customers/${customerId}/statement`)
      .set('Authorization', `Bearer ${financeToken}`);
    expect(res.status).toBe(200);
  });

  it("finance peut lire la liste des fournisseurs", async () => {
    const res = await request(app)
      .get('/api/v1/crm/suppliers')
      .set('Authorization', `Bearer ${financeToken}`);
    expect(res.status).toBe(200);
  });

  it("finance peut lire les mouvements de stock", async () => {
    const res = await request(app)
      .get('/api/v1/crm/stock/movements')
      .set('Authorization', `Bearer ${financeToken}`);
    expect(res.status).toBe(200);
  });

  it("finance peut lire le tableau de bord", async () => {
    const res = await request(app)
      .get('/api/v1/crm/dashboard')
      .set('Authorization', `Bearer ${financeToken}`);
    expect(res.status).toBe(200);
  });
});

describe('Role finance â€” ecriture CRM refusee (403)', () => {
  it("finance ne peut pas creer un client (403)", async () => {
    const res = await request(app)
      .post('/api/v1/crm/customers')
      .set('Authorization', `Bearer ${financeToken}`)
      .send({ nom: 'Interdit Finance', telephone: '770999001' });
    expect(res.status).toBe(403);
  });

  it("finance ne peut pas creer un devis (403)", async () => {
    const res = await request(app)
      .post('/api/v1/crm/quotes')
      .set('Authorization', `Bearer ${financeToken}`)
      .send({ customerId, lines: [{ productId, quantite: 1 }] });
    expect(res.status).toBe(403);
  });

  it("finance ne peut pas enregistrer un paiement sur une facture (403)", async () => {
    const res = await request(app)
      .post(`/api/v1/crm/invoices/${invoiceId}/payments`)
      .set('Authorization', `Bearer ${financeToken}`)
      .send({ montant: 1000, moyen: 'especes', datePaiement: new Date().toISOString().split('T')[0] });
    expect(res.status).toBe(403);
  });

  it("finance ne peut pas creer un fournisseur (403)", async () => {
    const res = await request(app)
      .post('/api/v1/crm/suppliers')
      .set('Authorization', `Bearer ${financeToken}`)
      .send({ nom: 'Fournisseur Interdit', telephone: '771999001' });
    expect(res.status).toBe(403);
  });

  it("finance ne peut pas enregistrer un mouvement de stock (403)", async () => {
    const site = await request(app).post('/api/v1/crm/sites')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ nom: 'Entrepot Finance Test', adresse: 'Dakar' });

    const res = await request(app)
      .post('/api/v1/crm/stock/movements')
      .set('Authorization', `Bearer ${financeToken}`)
      .send({ productId, siteId: site.body.id, type: 'entree', quantite: 5 });
    expect(res.status).toBe(403);
  });
});

describe('Role finance â€” actions admin refusees (403)', () => {
  it("finance ne peut pas inviter un membre (403)", async () => {
    const res = await request(app)
      .post('/api/v1/companies/members')
      .set('Authorization', `Bearer ${financeToken}`)
      .send({ nom: 'X', prenom: 'Y', telephone: '799000002', password: 'password', companyRole: 'readonly' });
    expect(res.status).toBe(403);
  });

  it("finance ne peut pas modifier les parametres entreprise (403)", async () => {
    const res = await request(app)
      .put('/api/v1/companies/me')
      .set('Authorization', `Bearer ${financeToken}`)
      .send({ nom: 'Hacked' });
    expect(res.status).toBe(403);
  });

  it("finance peut lire les infos entreprise et le journal d'activite", async () => {
    const meRes = await request(app)
      .get('/api/v1/companies/me')
      .set('Authorization', `Bearer ${financeToken}`);
    expect(meRes.status).toBe(200);

    const logRes = await request(app)
      .get('/api/v1/companies/me/activity-log')
      .set('Authorization', `Bearer ${financeToken}`);
    expect(logRes.status).toBe(200);
  });
});

