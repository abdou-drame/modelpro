import request from 'supertest';
import app from '../app';
import sequelize from '../config/database';

// Le role manager est le seul a avoir canWriteCommercial ET canWriteStock en meme temps.
// Ces tests verifient que ses permissions sont bien accordees sur les deux domaines,
// et que les operations reservees a l'admin lui sont bien refusees.

let adminToken: string;
let managerToken: string;
let financeToken: string;
let stockToken: string;
let readonlyToken: string;

let customerId: number;
let productId: number;
let siteId: number;
let quoteId: number;
let supplierId: number;

beforeAll(async () => {
  await sequelize.sync({ force: true });

  const reg = await request(app).post('/api/v1/companies/register').send({
    companyNom: 'Entreprise Manager Test',
    nom: 'Diallo', prenom: 'Admin', telephone: '790000001', password: 'password',
  });
  adminToken = reg.body.token;

  const members = [
    { nom: 'Ba',     prenom: 'Manager',  telephone: '790000002', password: 'password', companyRole: 'manager'  },
    { nom: 'Sow',    prenom: 'Finance',  telephone: '790000003', password: 'password', companyRole: 'finance'  },
    { nom: 'Fall',   prenom: 'Stock',    telephone: '790000004', password: 'password', companyRole: 'stock'    },
    { nom: 'Ndiaye', prenom: 'Readonly', telephone: '790000005', password: 'password', companyRole: 'readonly' },
  ];
  for (const m of members) {
    await request(app).post('/api/v1/companies/members')
      .set('Authorization', `Bearer ${adminToken}`).send(m);
  }

  const logins = await Promise.all([
    request(app).post('/api/v1/auth/login').send({ telephone: '790000002', password: 'password' }),
    request(app).post('/api/v1/auth/login').send({ telephone: '790000003', password: 'password' }),
    request(app).post('/api/v1/auth/login').send({ telephone: '790000004', password: 'password' }),
    request(app).post('/api/v1/auth/login').send({ telephone: '790000005', password: 'password' }),
  ]);
  managerToken  = logins[0].body.token;
  financeToken  = logins[1].body.token;
  stockToken    = logins[2].body.token;
  readonlyToken = logins[3].body.token;

  // Produit catalogue necessaire pour certains tests
  const prod = await request(app).post('/api/v1/crm/products')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ nom: 'Tissu bazin', reference: 'TIS-001', prixUnitaire: 5000, tauxTaxe: 18, categorie: 'Textile', statut: 'actif' });
  productId = prod.body.id;

  // Site necessaire pour les mouvements de stock
  const site = await request(app).post('/api/v1/crm/sites')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ nom: 'Entrepot Principal', adresse: 'Dakar' });
  siteId = site.body.id;
});

afterAll(async () => {
  await sequelize.close();
});

describe('Role manager — acces CRM (canWriteCommercial)', () => {
  it("manager peut creer un client/prospect", async () => {
    const res = await request(app)
      .post('/api/v1/crm/customers')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ nom: 'Client Test Manager', telephone: '770100001' });
    expect(res.status).toBe(201);
    customerId = res.body.customer.id;
  });

  it("manager peut modifier un client", async () => {
    const res = await request(app)
      .put(`/api/v1/crm/customers/${customerId}`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ segment: 'VIP', notes: 'Modifie par manager' });
    expect(res.status).toBe(200);
    expect(res.body.segment).toBe('VIP');
  });

  it("manager peut creer un devis", async () => {
    const res = await request(app)
      .post('/api/v1/crm/quotes')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ customerId, lines: [{ productId, quantite: 2 }] });
    expect(res.status).toBe(201);
    quoteId = res.body.id;
  });

  it("manager peut envoyer un devis (changer son statut)", async () => {
    const res = await request(app)
      .patch(`/api/v1/crm/quotes/${quoteId}/send`)
      .set('Authorization', `Bearer ${managerToken}`);
    expect(res.status).toBe(200);
    expect(res.body.statut).toBe('envoye');
  });

  it("role finance ne peut pas creer un devis (403)", async () => {
    const res = await request(app)
      .post('/api/v1/crm/quotes')
      .set('Authorization', `Bearer ${financeToken}`)
      .send({ customerId });
    expect(res.status).toBe(403);
  });

  it("role readonly ne peut pas creer un client (403)", async () => {
    const res = await request(app)
      .post('/api/v1/crm/customers')
      .set('Authorization', `Bearer ${readonlyToken}`)
      .send({ nom: 'Interdit', telephone: '770999999' });
    expect(res.status).toBe(403);
  });
});

describe('Role manager — acces Stock (canWriteStock)', () => {
  it("manager peut creer un fournisseur", async () => {
    const res = await request(app)
      .post('/api/v1/crm/suppliers')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ nom: 'Fournisseur Manager Test', telephone: '771100001' });
    expect(res.status).toBe(201);
    supplierId = res.body.id;
  });

  it("manager peut enregistrer un mouvement de stock (entree)", async () => {
    const res = await request(app)
      .post('/api/v1/crm/stock/movements')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ productId, siteId, type: 'entree', quantite: 50, motif: 'Approvisionnement manager' });
    expect(res.status).toBe(201);
    expect(res.body.movement.type).toBe('entree');
    expect(res.body.movement.quantite).toBe(50);
  });

  it("role commercial ne peut pas creer un fournisseur (403)", async () => {
    // On cree d'abord un membre commercial pour ce test isole
    await request(app).post('/api/v1/companies/members')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ nom: 'Sarr', prenom: 'Commercial', telephone: '790000006', password: 'password', companyRole: 'commercial' });
    const login = await request(app).post('/api/v1/auth/login').send({ telephone: '790000006', password: 'password' });
    const commercialToken = login.body.token;

    const res = await request(app)
      .post('/api/v1/crm/suppliers')
      .set('Authorization', `Bearer ${commercialToken}`)
      .send({ nom: 'Interdit', telephone: '771999999' });
    expect(res.status).toBe(403);
  });

  it("role stock peut creer un fournisseur mais pas un devis", async () => {
    const supplierRes = await request(app)
      .post('/api/v1/crm/suppliers')
      .set('Authorization', `Bearer ${stockToken}`)
      .send({ nom: 'Fournisseur Stock', telephone: '771200002' });
    expect(supplierRes.status).toBe(201);

    const quoteRes = await request(app)
      .post('/api/v1/crm/quotes')
      .set('Authorization', `Bearer ${stockToken}`)
      .send({ customerId });
    expect(quoteRes.status).toBe(403);
  });
});

describe('Role manager — acces refuse sur les actions admin', () => {
  it("manager ne peut pas inviter un nouveau membre (403)", async () => {
    const res = await request(app)
      .post('/api/v1/companies/members')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ nom: 'X', prenom: 'Y', telephone: '799999999', password: 'password', companyRole: 'readonly' });
    expect(res.status).toBe(403);
  });

  it("manager ne peut pas changer le role d'un membre (403)", async () => {
    const membersRes = await request(app)
      .get('/api/v1/companies/members')
      .set('Authorization', `Bearer ${adminToken}`);
    const someMemberId = membersRes.body.find((m: any) => m.companyRole === 'readonly')?.id;

    const res = await request(app)
      .patch(`/api/v1/companies/members/${someMemberId}/role`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ companyRole: 'admin' });
    expect(res.status).toBe(403);
  });

  it("manager ne peut pas modifier les parametres de l'entreprise (403)", async () => {
    const res = await request(app)
      .put('/api/v1/companies/me')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ nom: 'Hacked' });
    expect(res.status).toBe(403);
  });

  it("manager peut lire le journal d'activite (acces ouvert a tous les membres)", async () => {
    const res = await request(app)
      .get('/api/v1/companies/me/activity-log')
      .set('Authorization', `Bearer ${managerToken}`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('data');
  });

  it("manager peut consulter les informations de son entreprise en lecture", async () => {
    const res = await request(app)
      .get('/api/v1/companies/me')
      .set('Authorization', `Bearer ${managerToken}`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('nom');
  });
});
