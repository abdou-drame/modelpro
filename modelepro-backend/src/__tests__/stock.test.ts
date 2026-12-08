import request from 'supertest';
import app from '../app';
import sequelize from '../config/database';

// Le role stock peut ecrire sur tout ce qui concerne les achats/fournisseurs/stocks (canWriteStock).
// Il NE PEUT PAS ecrire sur le CRM commercial (clients, devis, factures).
// Il NE PEUT PAS faire d'actions admin.

let adminToken: string;
let stockToken: string;
let commercialToken: string;
let financeToken: string;

let productId: number;
let siteId: number;
let supplierId: number;
let customerId: number;

beforeAll(async () => {
  await sequelize.sync({ force: true });

  const reg = await request(app).post('/api/v1/companies/register').send({
    companyNom: 'Entreprise Stock Test',
    nom: 'Fall', prenom: 'Admin', telephone: '794000001', password: 'password',
  });
  adminToken = reg.body.token;

  const membres = [
    { nom: 'Diallo', prenom: 'Stock',      telephone: '794000002', password: 'password', companyRole: 'stock'      },
    { nom: 'Sarr',   prenom: 'Commercial', telephone: '794000003', password: 'password', companyRole: 'commercial' },
    { nom: 'Ndiaye', prenom: 'Finance',    telephone: '794000004', password: 'password', companyRole: 'finance'    },
  ];
  for (const m of membres) {
    await request(app).post('/api/v1/companies/members')
      .set('Authorization', `Bearer ${adminToken}`).send(m);
  }

  const logins = await Promise.all([
    request(app).post('/api/v1/auth/login').send({ telephone: '794000002', password: 'password' }),
    request(app).post('/api/v1/auth/login').send({ telephone: '794000003', password: 'password' }),
    request(app).post('/api/v1/auth/login').send({ telephone: '794000004', password: 'password' }),
  ]);
  stockToken      = logins[0].body.token;
  commercialToken = logins[1].body.token;
  financeToken    = logins[2].body.token;

  // Produit catalogue (admin)
  const prod = await request(app).post('/api/v1/crm/products')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ nom: 'Toile de jute', reference: 'TOI-001', prixUnitaire: 2000, tauxTaxe: 18, categorie: 'Textile', statut: 'actif' });
  productId = prod.body.id;

  // Client cree par admin (pour tester que stock ne peut pas creer de devis)
  const cust = await request(app).post('/api/v1/crm/customers')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ nom: 'Client pour test stock', telephone: '770700001' });
  customerId = cust.body.customer.id;
});

afterAll(async () => {
  await sequelize.close();
});

describe('Role stock — acces Stock (canWriteStock)', () => {
  it("stock peut creer un site de stockage", async () => {
    const res = await request(app)
      .post('/api/v1/crm/sites')
      .set('Authorization', `Bearer ${stockToken}`)
      .send({ nom: 'Entrepot Central', adresse: 'Dakar Plateau' });
    expect(res.status).toBe(201);
    siteId = res.body.id;
  });

  it("stock peut creer un fournisseur", async () => {
    const res = await request(app)
      .post('/api/v1/crm/suppliers')
      .set('Authorization', `Bearer ${stockToken}`)
      .send({ nom: 'Fournisseur BTP', telephone: '771400001', email: 'btp@fournisseur.sn' });
    expect(res.status).toBe(201);
    supplierId = res.body.id;
  });

  it("stock peut enregistrer une entree de stock", async () => {
    const res = await request(app)
      .post('/api/v1/crm/stock/movements')
      .set('Authorization', `Bearer ${stockToken}`)
      .send({ productId, siteId, type: 'entree', quantite: 100, motif: 'Approvisionnement initial' });
    expect(res.status).toBe(201);
    expect(res.body.movement.type).toBe('entree');
    expect(res.body.movement.quantite).toBe(100);
  });

  it("stock peut enregistrer une sortie de stock", async () => {
    const res = await request(app)
      .post('/api/v1/crm/stock/movements')
      .set('Authorization', `Bearer ${stockToken}`)
      .send({ productId, siteId, type: 'sortie', quantite: 20, motif: 'Vente directe' });
    expect(res.status).toBe(201);
    expect(res.body.movement.type).toBe('sortie');
  });

  it("stock peut lire les mouvements de stock", async () => {
    const res = await request(app)
      .get('/api/v1/crm/stock/movements')
      .set('Authorization', `Bearer ${stockToken}`);
    expect(res.status).toBe(200);
  });

  it("stock peut lire la liste des sites", async () => {
    const res = await request(app)
      .get('/api/v1/crm/sites')
      .set('Authorization', `Bearer ${stockToken}`);
    expect(res.status).toBe(200);
  });
});

describe('Role stock — acces CRM commercial refuse (403)', () => {
  it("stock ne peut pas creer un client (403)", async () => {
    const res = await request(app)
      .post('/api/v1/crm/customers')
      .set('Authorization', `Bearer ${stockToken}`)
      .send({ nom: 'Client Interdit', telephone: '770999002' });
    expect(res.status).toBe(403);
  });

  it("stock ne peut pas creer un devis (403)", async () => {
    const res = await request(app)
      .post('/api/v1/crm/quotes')
      .set('Authorization', `Bearer ${stockToken}`)
      .send({ customerId, lines: [{ productId, quantite: 1 }] });
    expect(res.status).toBe(403);
  });

  it("stock ne peut pas creer une facture directe (403)", async () => {
    const res = await request(app)
      .post('/api/v1/crm/invoices')
      .set('Authorization', `Bearer ${stockToken}`)
      .send({ customerId, lines: [{ productId, quantite: 1 }] });
    expect(res.status).toBe(403);
  });

  it("commercial ne peut pas creer un fournisseur (403)", async () => {
    const res = await request(app)
      .post('/api/v1/crm/suppliers')
      .set('Authorization', `Bearer ${commercialToken}`)
      .send({ nom: 'Fournisseur Interdit Commercial', telephone: '771999002' });
    expect(res.status).toBe(403);
  });

  it("finance ne peut pas creer un site de stockage (403)", async () => {
    const res = await request(app)
      .post('/api/v1/crm/sites')
      .set('Authorization', `Bearer ${financeToken}`)
      .send({ nom: 'Site Interdit Finance', adresse: 'Thies' });
    expect(res.status).toBe(403);
  });
});

describe('Role stock — actions admin refusees (403)', () => {
  it("stock ne peut pas inviter un membre (403)", async () => {
    const res = await request(app)
      .post('/api/v1/companies/members')
      .set('Authorization', `Bearer ${stockToken}`)
      .send({ nom: 'X', prenom: 'Y', telephone: '799000003', password: 'password', companyRole: 'readonly' });
    expect(res.status).toBe(403);
  });

  it("stock ne peut pas modifier les parametres entreprise (403)", async () => {
    const res = await request(app)
      .put('/api/v1/companies/me')
      .set('Authorization', `Bearer ${stockToken}`)
      .send({ nom: 'Hacked' });
    expect(res.status).toBe(403);
  });

  it("stock peut lire les infos entreprise et le journal d'activite", async () => {
    const meRes = await request(app)
      .get('/api/v1/companies/me')
      .set('Authorization', `Bearer ${stockToken}`);
    expect(meRes.status).toBe(200);

    const logRes = await request(app)
      .get('/api/v1/companies/me/activity-log')
      .set('Authorization', `Bearer ${stockToken}`);
    expect(logRes.status).toBe(200);
  });
});
