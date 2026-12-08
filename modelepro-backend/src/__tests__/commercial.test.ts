import request from 'supertest';
import app from '../app';
import sequelize from '../config/database';

// Le role commercial peut ecrire sur tout le CRM (clients, devis, commandes, factures)
// mais n'a PAS acces au stock, aux fournisseurs, ni aux actions admin.

let adminToken: string;
let commercialToken: string;
let stockToken: string;
let readonlyToken: string;

let customerId: number;
let productId: number;
let quoteId: number;
let orderId: number;
let invoiceId: number;

beforeAll(async () => {
  await sequelize.sync({ force: true });

  const reg = await request(app).post('/api/v1/companies/register').send({
    companyNom: 'Entreprise Commercial Test',
    nom: 'Diop', prenom: 'Admin', telephone: '792000001', password: 'password',
  });
  adminToken = reg.body.token;

  const membres = [
    { nom: 'Sarr',   prenom: 'Commercial', telephone: '792000002', password: 'password', companyRole: 'commercial' },
    { nom: 'Fall',   prenom: 'Stock',      telephone: '792000003', password: 'password', companyRole: 'stock'      },
    { nom: 'Ndiaye', prenom: 'Readonly',   telephone: '792000004', password: 'password', companyRole: 'readonly'   },
  ];
  for (const m of membres) {
    await request(app).post('/api/v1/companies/members')
      .set('Authorization', `Bearer ${adminToken}`).send(m);
  }

  const logins = await Promise.all([
    request(app).post('/api/v1/auth/login').send({ telephone: '792000002', password: 'password' }),
    request(app).post('/api/v1/auth/login').send({ telephone: '792000003', password: 'password' }),
    request(app).post('/api/v1/auth/login').send({ telephone: '792000004', password: 'password' }),
  ]);
  commercialToken = logins[0].body.token;
  stockToken      = logins[1].body.token;
  readonlyToken   = logins[2].body.token;

  // Produit catalogue (cree par admin)
  const prod = await request(app).post('/api/v1/crm/products')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ nom: 'Boubou brodé', reference: 'BOU-001', prixUnitaire: 15000, tauxTaxe: 18, categorie: 'Vetements', statut: 'actif' });
  productId = prod.body.id;
});

afterAll(async () => {
  await sequelize.close();
});

describe('Role commercial — acces CRM complet', () => {
  it("commercial peut creer un prospect", async () => {
    const res = await request(app)
      .post('/api/v1/crm/customers')
      .set('Authorization', `Bearer ${commercialToken}`)
      .send({ nom: 'Boutique Dakar Mode', telephone: '770500001', email: 'contact@dakarmode.sn' });
    expect(res.status).toBe(201);
    expect(res.body.customer.statut).toBe('prospect');
    customerId = res.body.customer.id;
  });

  it("commercial peut creer un devis pour ce prospect", async () => {
    const res = await request(app)
      .post('/api/v1/crm/quotes')
      .set('Authorization', `Bearer ${commercialToken}`)
      .send({ customerId, lines: [{ productId, quantite: 3 }] });
    expect(res.status).toBe(201);
    expect(res.body.lignes).toHaveLength(1);
    quoteId = res.body.id;
  });

  it("commercial peut envoyer le devis au client", async () => {
    const res = await request(app)
      .patch(`/api/v1/crm/quotes/${quoteId}/send`)
      .set('Authorization', `Bearer ${commercialToken}`);
    expect(res.status).toBe(200);
    expect(res.body.statut).toBe('envoye');
  });

  it("commercial peut accepter le devis (simuler accord client)", async () => {
    const res = await request(app)
      .patch(`/api/v1/crm/quotes/${quoteId}/accept`)
      .set('Authorization', `Bearer ${commercialToken}`);
    expect(res.status).toBe(200);
    expect(res.body.statut).toBe('accepte');
  });

  it("commercial peut convertir le devis accepte en commande (confirmee directement)", async () => {
    const res = await request(app)
      .post(`/api/v1/crm/quotes/${quoteId}/convert-to-order`)
      .set('Authorization', `Bearer ${commercialToken}`);
    expect(res.status).toBe(201);
    expect(res.body.statut).toBe('confirmee');
    orderId = res.body.id;
  });

  it("commercial peut convertir la commande confirmee en facture (envoyee directement)", async () => {
    const res = await request(app)
      .post(`/api/v1/crm/orders/${orderId}/convert-to-invoice`)
      .set('Authorization', `Bearer ${commercialToken}`);
    expect(res.status).toBe(201);
    expect(res.body.statut).toBe('envoyee');
    invoiceId = res.body.id;
  });

  it("commercial peut enregistrer un paiement sur la facture", async () => {
    const invoice = await request(app)
      .get(`/api/v1/crm/invoices/${invoiceId}`)
      .set('Authorization', `Bearer ${commercialToken}`);
    const montant = invoice.body.totalTTC;

    const res = await request(app)
      .post(`/api/v1/crm/invoices/${invoiceId}/payments`)
      .set('Authorization', `Bearer ${commercialToken}`)
      .send({ montant, moyen: 'especes', datePaiement: new Date().toISOString().split('T')[0] });
    expect(res.status).toBe(201);
    expect(res.body.payment.montant).toBe(montant);
  });
});

describe('Role commercial — acces refuse sur le stock et les fournisseurs', () => {
  it("commercial ne peut pas creer un fournisseur (403)", async () => {
    const res = await request(app)
      .post('/api/v1/crm/suppliers')
      .set('Authorization', `Bearer ${commercialToken}`)
      .send({ nom: 'Fournisseur Interdit', telephone: '771000001' });
    expect(res.status).toBe(403);
  });

  it("commercial ne peut pas enregistrer un mouvement de stock (403)", async () => {
    const site = await request(app).post('/api/v1/crm/sites')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ nom: 'Entrepot', adresse: 'Dakar' });

    const res = await request(app)
      .post('/api/v1/crm/stock/movements')
      .set('Authorization', `Bearer ${commercialToken}`)
      .send({ productId, siteId: site.body.id, type: 'entree', quantite: 10 });
    expect(res.status).toBe(403);
  });

  it("role stock ne peut pas creer un devis (403)", async () => {
    const res = await request(app)
      .post('/api/v1/crm/quotes')
      .set('Authorization', `Bearer ${stockToken}`)
      .send({ customerId });
    expect(res.status).toBe(403);
  });

  it("role readonly peut lire les devis mais pas en creer (403)", async () => {
    const listRes = await request(app)
      .get('/api/v1/crm/quotes')
      .set('Authorization', `Bearer ${readonlyToken}`);
    expect(listRes.status).toBe(200);

    const createRes = await request(app)
      .post('/api/v1/crm/quotes')
      .set('Authorization', `Bearer ${readonlyToken}`)
      .send({ customerId });
    expect(createRes.status).toBe(403);
  });
});

describe('Role commercial — acces refuse sur les actions admin', () => {
  it("commercial ne peut pas inviter un membre (403)", async () => {
    const res = await request(app)
      .post('/api/v1/companies/members')
      .set('Authorization', `Bearer ${commercialToken}`)
      .send({ nom: 'X', prenom: 'Y', telephone: '799000001', password: 'password', companyRole: 'readonly' });
    expect(res.status).toBe(403);
  });

  it("commercial ne peut pas modifier les parametres entreprise (403)", async () => {
    const res = await request(app)
      .put('/api/v1/companies/me')
      .set('Authorization', `Bearer ${commercialToken}`)
      .send({ nom: 'Hacked' });
    expect(res.status).toBe(403);
  });

  it("commercial peut lire les infos entreprise et le journal d'activite", async () => {
    const meRes = await request(app)
      .get('/api/v1/companies/me')
      .set('Authorization', `Bearer ${commercialToken}`);
    expect(meRes.status).toBe(200);

    const logRes = await request(app)
      .get('/api/v1/companies/me/activity-log')
      .set('Authorization', `Bearer ${commercialToken}`);
    expect(logRes.status).toBe(200);
  });
});
