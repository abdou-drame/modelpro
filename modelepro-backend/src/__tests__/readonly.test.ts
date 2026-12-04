import request from 'supertest';
import app from '../app';
import sequelize from '../config/database';

// Le role readonly peut uniquement LIRE les donnees (GET).
// Il ne peut ecrire nulle part : ni CRM, ni stock, ni fournisseurs, ni admin.

let adminToken: string;
let readonlyToken: string;

let customerId: number;
let productId: number;
let quoteId: number;
let orderId: number;
let invoiceId: number;
let siteId: number;
let supplierId: number;

beforeAll(async () => {
  await sequelize.sync({ force: true });

  const reg = await request(app).post('/api/v1/companies/register').send({
    companyNom: 'Entreprise Readonly Test',
    nom: 'Sow', prenom: 'Admin', telephone: '795000001', password: 'password',
  });
  adminToken = reg.body.token;

  await request(app).post('/api/v1/companies/members')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ nom: 'Ba', prenom: 'Readonly', telephone: '795000002', password: 'password', companyRole: 'readonly' });

  const login = await request(app).post('/api/v1/auth/login')
    .send({ telephone: '795000002', password: 'password' });
  readonlyToken = login.body.token;

  // Produit
  const prod = await request(app).post('/api/v1/crm/products')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ nom: 'Coton brut', reference: 'COT-001', prixUnitaire: 500, tauxTaxe: 0, categorie: 'Matieres', statut: 'actif' });
  productId = prod.body.id;

  // Donnees CRM completes creees par admin
  const cust = await request(app).post('/api/v1/crm/customers')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ nom: 'Client Readonly Test', telephone: '770800001' });
  customerId = cust.body.customer.id;

  const quote = await request(app).post('/api/v1/crm/quotes')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ customerId, lines: [{ productId, quantite: 5 }] });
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

  // Site et fournisseur
  const site = await request(app).post('/api/v1/crm/sites')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ nom: 'Entrepot Readonly Test', adresse: 'Dakar' });
  siteId = site.body.id;

  const sup = await request(app).post('/api/v1/crm/suppliers')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ nom: 'Fournisseur Readonly Test', telephone: '771500001' });
  supplierId = sup.body.id;
});

afterAll(async () => {
  await sequelize.close();
});

describe('Role readonly — lecture autorisee sur tout le CRM', () => {
  it("readonly peut lire la liste des clients", async () => {
    const res = await request(app)
      .get('/api/v1/crm/customers')
      .set('Authorization', `Bearer ${readonlyToken}`);
    expect(res.status).toBe(200);
  });

  it("readonly peut lire un devis specifique", async () => {
    const res = await request(app)
      .get(`/api/v1/crm/quotes/${quoteId}`)
      .set('Authorization', `Bearer ${readonlyToken}`);
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(quoteId);
  });

  it("readonly peut lire la liste des factures et les reglements", async () => {
    const listRes = await request(app)
      .get('/api/v1/crm/invoices')
      .set('Authorization', `Bearer ${readonlyToken}`);
    expect(listRes.status).toBe(200);

    const payRes = await request(app)
      .get(`/api/v1/crm/invoices/${invoiceId}/payments`)
      .set('Authorization', `Bearer ${readonlyToken}`);
    expect(payRes.status).toBe(200);
  });

  it("readonly peut lire les fournisseurs et les commandes fournisseur", async () => {
    const supRes = await request(app)
      .get('/api/v1/crm/suppliers')
      .set('Authorization', `Bearer ${readonlyToken}`);
    expect(supRes.status).toBe(200);

    const poRes = await request(app)
      .get('/api/v1/crm/purchase-orders')
      .set('Authorization', `Bearer ${readonlyToken}`);
    expect(poRes.status).toBe(200);
  });

  it("readonly peut lire le stock et les sites", async () => {
    const stockRes = await request(app)
      .get('/api/v1/crm/stock')
      .set('Authorization', `Bearer ${readonlyToken}`);
    expect(stockRes.status).toBe(200);

    const sitesRes = await request(app)
      .get('/api/v1/crm/sites')
      .set('Authorization', `Bearer ${readonlyToken}`);
    expect(sitesRes.status).toBe(200);
  });

  it("readonly peut lire le tableau de bord", async () => {
    const res = await request(app)
      .get('/api/v1/crm/dashboard')
      .set('Authorization', `Bearer ${readonlyToken}`);
    expect(res.status).toBe(200);
  });
});

describe('Role readonly — toute ecriture CRM refusee (403)', () => {
  it("readonly ne peut pas creer un client (403)", async () => {
    const res = await request(app)
      .post('/api/v1/crm/customers')
      .set('Authorization', `Bearer ${readonlyToken}`)
      .send({ nom: 'Client Interdit', telephone: '770999003' });
    expect(res.status).toBe(403);
  });

  it("readonly ne peut pas creer un devis (403)", async () => {
    const res = await request(app)
      .post('/api/v1/crm/quotes')
      .set('Authorization', `Bearer ${readonlyToken}`)
      .send({ customerId, lines: [{ productId, quantite: 1 }] });
    expect(res.status).toBe(403);
  });

  it("readonly ne peut pas modifier un client (403)", async () => {
    const res = await request(app)
      .put(`/api/v1/crm/customers/${customerId}`)
      .set('Authorization', `Bearer ${readonlyToken}`)
      .send({ notes: 'Note interdite' });
    expect(res.status).toBe(403);
  });

  it("readonly ne peut pas enregistrer un paiement (403)", async () => {
    const res = await request(app)
      .post(`/api/v1/crm/invoices/${invoiceId}/payments`)
      .set('Authorization', `Bearer ${readonlyToken}`)
      .send({ montant: 500, moyen: 'especes', datePaiement: new Date().toISOString().split('T')[0] });
    expect(res.status).toBe(403);
  });

  it("readonly ne peut pas creer un fournisseur (403)", async () => {
    const res = await request(app)
      .post('/api/v1/crm/suppliers')
      .set('Authorization', `Bearer ${readonlyToken}`)
      .send({ nom: 'Fournisseur Interdit', telephone: '771999003' });
    expect(res.status).toBe(403);
  });

  it("readonly ne peut pas enregistrer un mouvement de stock (403)", async () => {
    const res = await request(app)
      .post('/api/v1/crm/stock/movements')
      .set('Authorization', `Bearer ${readonlyToken}`)
      .send({ productId, siteId, type: 'entree', quantite: 1 });
    expect(res.status).toBe(403);
  });
});

describe('Role readonly — actions admin refusees (403)', () => {
  it("readonly ne peut pas inviter un membre (403)", async () => {
    const res = await request(app)
      .post('/api/v1/companies/members')
      .set('Authorization', `Bearer ${readonlyToken}`)
      .send({ nom: 'X', prenom: 'Y', telephone: '799000004', password: 'password', companyRole: 'stock' });
    expect(res.status).toBe(403);
  });

  it("readonly ne peut pas modifier les parametres entreprise (403)", async () => {
    const res = await request(app)
      .put('/api/v1/companies/me')
      .set('Authorization', `Bearer ${readonlyToken}`)
      .send({ nom: 'Hacked' });
    expect(res.status).toBe(403);
  });

  it("readonly peut lire les infos entreprise et le journal d'activite", async () => {
    const meRes = await request(app)
      .get('/api/v1/companies/me')
      .set('Authorization', `Bearer ${readonlyToken}`);
    expect(meRes.status).toBe(200);

    const logRes = await request(app)
      .get('/api/v1/companies/me/activity-log')
      .set('Authorization', `Bearer ${readonlyToken}`);
    expect(logRes.status).toBe(200);
  });
});
