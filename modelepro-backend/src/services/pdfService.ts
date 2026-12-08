import PDFDocument from 'pdfkit';
import { Company } from '../models/Company';

// Service PDF partagé (ROADMAP_BACKEND.md §7.6, cahier des charges §12) — construit une fois que
// tous les documents ERP (devis, commande, facture, bon de commande fournisseur, reçu, relevé
// client) sont modélisés, plutôt qu'un rendu ad hoc par document comme cela avait été différé à
// chaque étape précédente. Fournit des primitives de dessin réutilisées par un générateur par
// type de document (en bas de ce fichier).

const PAGE_MARGIN = 40;
const PAGE_WIDTH = 595.28; // A4 portrait, points

const formatMontant = (n: number | null | undefined, devise = 'FCFA'): string => {
  const value = Math.round(n || 0);
  return `${value.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '/')} ${devise}`;
};

const formatDate = (d: Date | string | null | undefined): string => {
  if (!d) return '-';
  const date = new Date(d);
  if (isNaN(date.getTime())) return '-';
  return date.toLocaleDateString('fr-FR');
};

// Récupère le logo (URL Cloudinary) en mémoire pour l'embarquer dans le PDF — échec silencieux
// (logo simplement omis) : un logo indisponible ne doit jamais empêcher la génération du document.
const fetchLogoBuffer = async (url: string | null): Promise<Buffer | null> => {
  if (!url) return null;
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const arrayBuffer = await response.arrayBuffer();
    return Buffer.from(arrayBuffer);
  } catch {
    return null;
  }
};

export const createPdfDocument = (): { doc: PDFKit.PDFDocument; done: Promise<Buffer> } => {
  const doc = new PDFDocument({ margin: PAGE_MARGIN, size: 'A4' });
  const chunks: Buffer[] = [];
  doc.on('data', (chunk) => chunks.push(chunk));
  const done = new Promise<Buffer>((resolve) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
  });
  return { doc, done };
};

// En-tête commun : logo + identité de l'entreprise (critère principal "logo, identité et
// mentions de l'entreprise sont injectés"), puis titre/numéro/date du document.
export const drawHeader = async (
  doc: PDFKit.PDFDocument,
  company: Company,
  titre: string,
  numero: string,
  dateLabel: string,
  dateValue: Date | string | null
): Promise<number> => {
  let y = PAGE_MARGIN;
  const logoBuffer = await fetchLogoBuffer(company.logoUrl);
  if (logoBuffer) {
    try { doc.image(logoBuffer, PAGE_MARGIN, y, { width: 70, height: 70, fit: [70, 70] }); } catch { /* logo corrompu : ignoré */ }
  }

  const identityX = PAGE_WIDTH - PAGE_MARGIN - 220;
  doc.fontSize(12).font('Helvetica-Bold').text(company.nom, identityX, y, { width: 220, align: 'right' });
  doc.font('Helvetica').fontSize(8);
  let identityY = y + 16;
  const identityLines = [
    company.adresse,
    company.telephone ? `Tél : ${company.telephone}` : null,
    company.email,
    company.ninea ? `NINEA : ${company.ninea}` : null,
    company.rccm ? `RCCM : ${company.rccm}` : null,
  ].filter(Boolean) as string[];
  for (const line of identityLines) {
    doc.text(line, identityX, identityY, { width: 220, align: 'right' });
    identityY += 11;
  }

  y = Math.max(y + 80, identityY + 10);
  doc.moveTo(PAGE_MARGIN, y).lineTo(PAGE_WIDTH - PAGE_MARGIN, y).strokeColor('#cccccc').stroke();
  y += 15;

  doc.fillColor('#000000').fontSize(16).font('Helvetica-Bold').text(titre, PAGE_MARGIN, y);
  doc.fontSize(10).font('Helvetica').text(`N° ${numero}`, PAGE_MARGIN, y + 22);
  doc.text(`${dateLabel} : ${formatDate(dateValue)}`, PAGE_MARGIN, y + 36);

  return y + 60;
};

// Bloc destinataire (client ou fournisseur).
export const drawRecipientBlock = (
  doc: PDFKit.PDFDocument,
  y: number,
  label: string,
  recipient: { nom: string; adresse?: string | null; telephone?: string | null; email?: string | null }
): number => {
  const x = PAGE_WIDTH - PAGE_MARGIN - 220;
  doc.fontSize(9).font('Helvetica-Bold').text(label, x, y, { width: 220, align: 'right' });
  doc.font('Helvetica').fontSize(9).text(recipient.nom, x, y + 13, { width: 220, align: 'right' });
  let ry = y + 26;
  for (const line of [recipient.adresse, recipient.telephone, recipient.email].filter(Boolean) as string[]) {
    doc.text(line, x, ry, { width: 220, align: 'right' });
    ry += 12;
  }
  return Math.max(y + 60, ry + 10);
};

export interface PdfLine {
  designation: string;
  quantite: number;
  prixUnitaire: number;
  remisePct?: number;
  tauxTaxe?: number;
  totalLigneHT: number;
}

// Colonnes : designation(40→265), qte(267→307), pu(309→381), remise(383→425), taxe(427→467), total(469→555)
// PAGE_WIDTH - PAGE_MARGIN = 555.28 — aucune colonne ne dépasse cette limite.
const COL = { designation: PAGE_MARGIN, qte: 267, pu: 309, remise: 383, taxe: 427, total: 469 };
const COL_W = { designation: 220, qte: 38, pu: 70, remise: 40, taxe: 38, total: 86 };
const FOOTER_RESERVE = 90; // espace réservé pour le pied de page

const drawTableHeader = (doc: PDFKit.PDFDocument, y: number): number => {
  doc.fontSize(8).font('Helvetica-Bold');
  doc.text('Désignation', COL.designation, y, { width: COL_W.designation });
  doc.text('Qté', COL.qte, y, { width: COL_W.qte, align: 'right' });
  doc.text('P.U.', COL.pu, y, { width: COL_W.pu, align: 'right' });
  doc.text('Remise', COL.remise, y, { width: COL_W.remise, align: 'right' });
  doc.text('Taxe', COL.taxe, y, { width: COL_W.taxe, align: 'right' });
  doc.text('Total HT', COL.total, y, { width: COL_W.total, align: 'right' });
  y += 12;
  doc.moveTo(PAGE_MARGIN, y).lineTo(PAGE_WIDTH - PAGE_MARGIN, y).strokeColor('#000000').stroke();
  return y + 6;
};

// Tableau des lignes (devis/commande/facture) — retourne le y après le tableau.
// Gère les désignations longues (hauteur de ligne dynamique) et les sauts de page.
export const drawLinesTable = (doc: PDFKit.PDFDocument, y: number, lines: PdfLine[], devise: string): number => {
  y = drawTableHeader(doc, y);

  doc.font('Helvetica').fontSize(8);
  for (const line of lines) {
    const desigHeight = doc.heightOfString(line.designation, { width: COL_W.designation });
    const rowHeight = Math.max(16, Math.ceil(desigHeight) + 6);

    // Saut de page si plus assez de place (réserve footer)
    if (y + rowHeight > doc.page.height - FOOTER_RESERVE) {
      doc.addPage();
      y = PAGE_MARGIN;
      y = drawTableHeader(doc, y);
      doc.font('Helvetica').fontSize(8);
    }

    doc.text(line.designation, COL.designation, y, { width: COL_W.designation });
    doc.text(String(line.quantite), COL.qte, y, { width: COL_W.qte, align: 'right' });
    doc.text(formatMontant(line.prixUnitaire, devise), COL.pu, y, { width: COL_W.pu, align: 'right' });
    doc.text(`${line.remisePct || 0}%`, COL.remise, y, { width: COL_W.remise, align: 'right' });
    doc.text(`${line.tauxTaxe || 0}%`, COL.taxe, y, { width: COL_W.taxe, align: 'right' });
    doc.text(formatMontant(line.totalLigneHT, devise), COL.total, y, { width: COL_W.total, align: 'right' });
    y += rowHeight;
  }
  y += 4;
  doc.moveTo(PAGE_MARGIN, y).lineTo(PAGE_WIDTH - PAGE_MARGIN, y).strokeColor('#cccccc').stroke();
  return y + 10;
};

export interface PdfTotals {
  sousTotal: number;
  remiseGlobale?: number;
  totalTaxes: number;
  totalTTC: number;
  montantPaye?: number;
  soldeRestant?: number;
}

export const drawTotalsBlock = (doc: PDFKit.PDFDocument, y: number, totals: PdfTotals, devise: string): number => {
  // Saut de page si le bloc totaux ne tient pas avant le footer
  if (y + 100 > doc.page.height - FOOTER_RESERVE) {
    doc.addPage();
    y = PAGE_MARGIN + 10;
  }
  const x = 370;
  const width = PAGE_WIDTH - PAGE_MARGIN - x;
  doc.fontSize(9).font('Helvetica');

  const row = (label: string, value: string, bold = false) => {
    doc.font(bold ? 'Helvetica-Bold' : 'Helvetica');
    doc.text(label, x, y, { width: width - 90 });
    doc.text(value, x + width - 90, y, { width: 90, align: 'right' });
    y += 14;
  };

  row('Sous-total HT', formatMontant(totals.sousTotal, devise));
  if (totals.remiseGlobale) row('Remise globale', `- ${formatMontant(totals.remiseGlobale, devise)}`);
  row('Taxes', formatMontant(totals.totalTaxes, devise));
  row('Total TTC', formatMontant(totals.totalTTC, devise), true);
  if (totals.montantPaye !== undefined) row('Déjà réglé', formatMontant(totals.montantPaye, devise));
  if (totals.soldeRestant !== undefined) row('Solde restant', formatMontant(totals.soldeRestant, devise), true);

  return y + 10;
};

// Pied de page : mentions commerciales + coordonnées de paiement (cahier des charges §12).
export const drawFooter = (doc: PDFKit.PDFDocument, company: Company): void => {
  const y = doc.page.height - 70;
  doc.moveTo(PAGE_MARGIN, y).lineTo(PAGE_WIDTH - PAGE_MARGIN, y).strokeColor('#cccccc').stroke();
  doc.fontSize(7).font('Helvetica').fillColor('#555555');
  let footerY = y + 6;
  if (company.coordonneesPaiement) {
    doc.text(`Coordonnées de paiement : ${company.coordonneesPaiement}`, PAGE_MARGIN, footerY, { width: PAGE_WIDTH - 2 * PAGE_MARGIN, align: 'center' });
    footerY += 10;
  }
  if (company.mentionsCommerciales) {
    doc.text(company.mentionsCommerciales, PAGE_MARGIN, footerY, { width: PAGE_WIDTH - 2 * PAGE_MARGIN, align: 'center' });
  }
  doc.fillColor('#000000');
};

export { formatMontant, formatDate };
