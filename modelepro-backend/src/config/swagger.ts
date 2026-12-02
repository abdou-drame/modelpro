import swaggerJsdoc from 'swagger-jsdoc';

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: '3.0.3',
    info: {
      title: 'Naatalix API',
      version: '1.0.0',
      description: "API REST multi-tenant pour Naatalix (ERP/CRM SaaS - PME Afrique de l'Ouest) et ModelePro (place de marche artisans/clients). Monnaie : FCFA. Paiements : Wave / Orange Money / DexPay.",
      contact: {
        name: 'ATAABA',
        email: 'support@naatalix.com',
      },
    },
    servers: [
      { url: '/api/v1', description: 'Version courante' },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'JWT obtenu via POST /auth/login ou POST /companies/login. Duree : 7 jours.',
        },
      },
      schemas: {
        Error: {
          type: 'object',
          properties: {
            error: { type: 'string', example: "Message d'erreur" },
          },
        },
        Pagination: {
          type: 'object',
          properties: {
            total: { type: 'integer' },
            page: { type: 'integer' },
            limit: { type: 'integer' },
            totalPages: { type: 'integer' },
          },
        },
        LoginRequest: {
          type: 'object',
          required: ['telephone', 'password'],
          properties: {
            telephone: { type: 'string', example: '771234567' },
            password: { type: 'string', format: 'password' },
          },
        },
        LoginResponse: {
          type: 'object',
          properties: {
            token: { type: 'string' },
            user: { $ref: '#/components/schemas/User' },
          },
        },
        User: {
          type: 'object',
          properties: {
            id: { type: 'integer' },
            nom: { type: 'string' },
            prenom: { type: 'string' },
            telephone: { type: 'string' },
            email: { type: 'string', format: 'email' },
            role: { type: 'string', enum: ['client', 'artisan', 'admin', 'entreprise'] },
            companyId: { type: 'integer', nullable: true },
            companyRole: {
              type: 'string',
              nullable: true,
              enum: ['admin', 'manager', 'commercial', 'finance', 'stock', 'readonly'],
            },
          },
        },
        CompanyRegisterRequest: {
          type: 'object',
          required: ['companyNom', 'nom', 'prenom', 'telephone', 'password'],
          properties: {
            companyNom: { type: 'string', example: 'Atelier Dakar' },
            nom: { type: 'string' },
            prenom: { type: 'string' },
            telephone: { type: 'string' },
            password: { type: 'string', format: 'password' },
            email: { type: 'string', format: 'email' },
          },
        },
        Company: {
          type: 'object',
          properties: {
            id: { type: 'integer' },
            nom: { type: 'string' },
            telephone: { type: 'string' },
            email: { type: 'string', format: 'email' },
            adresse: { type: 'string', nullable: true },
            ninea: { type: 'string', nullable: true },
            rccm: { type: 'string', nullable: true },
          },
        },
        Customer: {
          type: 'object',
          properties: {
            id: { type: 'integer' },
            nom: { type: 'string' },
            telephone: { type: 'string', nullable: true },
            email: { type: 'string', nullable: true },
            type: { type: 'string', enum: ['particulier', 'entreprise'], nullable: true },
            companyId: { type: 'integer' },
          },
        },
        QuoteLine: {
          type: 'object',
          required: ['designation', 'quantite', 'prixUnitaire'],
          properties: {
            designation: { type: 'string' },
            quantite: { type: 'number' },
            prixUnitaire: { type: 'number' },
            tva: { type: 'number', default: 0 },
          },
        },
        Quote: {
          type: 'object',
          properties: {
            id: { type: 'integer' },
            reference: { type: 'string', example: 'DEV-2026-001' },
            statut: { type: 'string', enum: ['brouillon', 'envoye', 'accepte', 'refuse', 'expire'] },
            customerId: { type: 'integer' },
            siteId: { type: 'integer', nullable: true },
            totalHT: { type: 'number' },
            totalTVA: { type: 'number' },
            totalTTC: { type: 'number' },
            lines: { type: 'array', items: { $ref: '#/components/schemas/QuoteLine' } },
            createdAt: { type: 'string', format: 'date-time' },
          },
        },
        Invoice: {
          type: 'object',
          properties: {
            id: { type: 'integer' },
            reference: { type: 'string', example: 'FAC-2026-001' },
            statut: { type: 'string', enum: ['brouillon', 'envoyee', 'partiellement_payee', 'payee', 'annulee'] },
            customerId: { type: 'integer' },
            siteId: { type: 'integer', nullable: true },
            totalHT: { type: 'number' },
            totalTTC: { type: 'number' },
            montantPaye: { type: 'number' },
            solde: { type: 'number' },
          },
        },
        SubscriptionPlan: {
          type: 'object',
          properties: {
            id: { type: 'integer' },
            code: { type: 'string', enum: ['essentiel', 'pro', 'business', 'entreprise'] },
            nom: { type: 'string' },
            prixMensuel: { type: 'number', description: 'Prix en FCFA' },
            maxUtilisateurs: { type: 'integer', nullable: true },
            maxSites: { type: 'integer', nullable: true },
          },
        },
        FinancialHealthScore: {
          type: 'object',
          properties: {
            scoreGlobal: { type: 'number', minimum: 0, maximum: 100 },
            scoreRentabilite: { type: 'number' },
            scoreLiquidite: { type: 'number' },
            scoreCreances: { type: 'number' },
            scorePerformanceCa: { type: 'number' },
            scoreStocks: { type: 'number' },
            scoreDettes: { type: 'number' },
            appreciation: { type: 'string', enum: ['Excellente', 'Bonne', 'Satisfaisante', 'Fragile', 'Critique'] },
            periode: { type: 'string', example: '2026-11' },
          },
        },
        SupportTicket: {
          type: 'object',
          properties: {
            id: { type: 'integer' },
            sujet: { type: 'string' },
            statut: { type: 'string', enum: ['ouvert', 'en_cours', 'resolu', 'ferme'] },
            priorite: { type: 'string', enum: ['basse', 'normale', 'haute', 'urgente'] },
            companyId: { type: 'integer', nullable: true },
            createdAt: { type: 'string', format: 'date-time' },
          },
        },
      },
    },
    security: [{ bearerAuth: [] }],
    tags: [
      { name: 'Auth', description: 'Authentification (ModelePro & Naatalix)' },
      { name: 'Companies', description: 'Inscription et gestion des entreprises Naatalix' },
      { name: 'CRM — Clients', description: 'Clients, contacts, prospects' },
      { name: 'CRM — Pipeline', description: 'Opportunites commerciales' },
      { name: 'CRM — Devis', description: 'Devis et conversion en commande' },
      { name: 'CRM — Commandes', description: 'Commandes commerciales' },
      { name: 'CRM — Facturation', description: 'Factures, reglements, avoirs' },
      { name: 'CRM — Achats', description: 'Fournisseurs et commandes fournisseurs' },
      { name: 'CRM — Stocks', description: 'Inventaire, mouvements, alertes' },
      { name: 'CRM — Rentabilité', description: 'Simulations, marges, score de santé financière' },
      { name: 'CRM — Dashboard', description: 'Tableau de bord de pilotage' },
      { name: 'Abonnements', description: 'Plans, paiements DexPay, historique' },
      { name: 'Back-office', description: 'Staff ATAABA - gestion entreprises, audit, support' },
      { name: 'Support', description: "Tickets d'assistance" },
      { name: 'ModelePro — Artisans', description: 'Profil artisan, catalogue' },
      { name: 'ModelePro — Commandes', description: 'Commandes client/artisan' },
      { name: 'ModelePro — Paiements', description: 'Paiements Wave/Orange Money/PayTech' },
    ],
  },
  apis: ['./src/routes/*.ts', './src/controllers/*.ts'],
};

export const swaggerSpec = swaggerJsdoc(options);
