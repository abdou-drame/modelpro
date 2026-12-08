import { Response } from 'express';
import { AuthenticatedRequest } from '../middlewares/authMiddleware';
import { User } from '../models/User';
import { Company } from '../models/Company';
import { sendEmailOtp, verifyEmailOtp } from '../services/emailOtpService';
import { generateTwoFactorSecret, generateQrCodeDataUrl, verifyTwoFactorCode } from '../services/twoFactorService';
import { isSmtpConfigured } from '../services/emailService';

const devCodeIfApplicable = (code: string): { devCode?: string } =>
  process.env.NODE_ENV === 'test' || (process.env.NODE_ENV !== 'production' && !isSmtpConfigured())
    ? { devCode: code } : {};

async function getCompanyEmail(user: User): Promise<string | null> {
  if (!user.companyId) return null;
  const company = await Company.findByPk(user.companyId, { attributes: ['email'] });
  return company?.email ?? null;
}

// ── Email OTP ─────────────────────────────────────────────────────────────────

// POST /companies/me/2fa/email/send-code
export const sendCompanyEmailOtp = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const user = await User.findByPk(req.user!.id);
    if (!user || user.role !== 'entreprise') { res.status(403).json({ error: 'Réservé aux comptes Naatalix.' }); return; }

    const companyEmail = await getCompanyEmail(user);
    const otpEmail = companyEmail || user.email;
    if (!otpEmail) {
      res.status(400).json({ error: "Configurez d'abord l'email de l'entreprise ou de votre compte dans les paramètres." });
      return;
    }

    const code = await sendEmailOtp(user, otpEmail);
    res.status(200).json({ message: `Code envoyé à ${otpEmail}.`, ...devCodeIfApplicable(code) });
  } catch (error) {
    console.error('Erreur sendCompanyEmailOtp :', error);
    res.status(500).json({ error: 'Une erreur est survenue.' });
  }
};

// POST /companies/me/2fa/email/enable
export const enableCompanyEmailTwoFactor = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const user = await User.findByPk(req.user!.id);
    if (!user || user.role !== 'entreprise') { res.status(403).json({ error: 'Réservé aux comptes Naatalix.' }); return; }

    const { code } = req.body;
    if (!code || !(await verifyEmailOtp(user, String(code)))) {
      res.status(400).json({ error: 'Code invalide ou expiré. Redemandez un code.' });
      return;
    }

    user.twoFactorEnabled = true;
    user.twoFactorMethod = 'email';
    user.twoFactorSecret = null;
    await user.save();

    res.status(200).json({ message: 'Vérification par email activée.', twoFactorEnabled: true, twoFactorMethod: 'email' });
  } catch (error) {
    console.error('Erreur enableCompanyEmailTwoFactor :', error);
    res.status(500).json({ error: 'Une erreur est survenue.' });
  }
};

// POST /companies/me/2fa/email/disable
export const disableCompanyEmailTwoFactor = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const user = await User.findByPk(req.user!.id);
    if (!user || user.role !== 'entreprise' || !user.twoFactorEnabled || user.twoFactorMethod !== 'email') {
      res.status(400).json({ error: "La vérification par email n'est pas activée sur ce compte." });
      return;
    }

    const { code } = req.body;
    if (!code || !(await verifyEmailOtp(user, String(code)))) {
      res.status(400).json({ error: 'Code invalide ou expiré. Redemandez un code.' });
      return;
    }

    user.twoFactorEnabled = false;
    user.twoFactorMethod = null;
    await user.save();

    res.status(200).json({ message: 'Vérification par email désactivée.', twoFactorEnabled: false, twoFactorMethod: null });
  } catch (error) {
    console.error('Erreur disableCompanyEmailTwoFactor :', error);
    res.status(500).json({ error: 'Une erreur est survenue.' });
  }
};

// ── Google Authenticator (TOTP) ───────────────────────────────────────────────

// POST /companies/me/2fa/totp/setup — génère le secret + QR code, stocke le secret en attente
export const setupCompanyTotp = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const user = await User.findByPk(req.user!.id);
    if (!user || user.role !== 'entreprise') { res.status(403).json({ error: 'Réservé aux comptes Naatalix.' }); return; }

    const label = user.email || user.telephone;
    const { secret, otpauthUrl } = generateTwoFactorSecret(label);
    const qrCode = await generateQrCodeDataUrl(otpauthUrl);

    user.twoFactorSecret = secret;
    user.twoFactorMethod = 'totp';
    await user.save();

    res.status(200).json({ qrCode, secret });
  } catch (error) {
    console.error('Erreur setupCompanyTotp :', error);
    res.status(500).json({ error: 'Une erreur est survenue.' });
  }
};

// POST /companies/me/2fa/totp/enable — valide le premier code TOTP et active la 2FA
export const enableCompanyTotp = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const user = await User.findByPk(req.user!.id);
    if (!user || user.role !== 'entreprise') { res.status(403).json({ error: 'Réservé aux comptes Naatalix.' }); return; }
    if (!user.twoFactorSecret || user.twoFactorMethod !== 'totp') {
      res.status(400).json({ error: "Lancez d'abord la configuration via /2fa/totp/setup." });
      return;
    }

    const { code } = req.body;
    if (!code || !verifyTwoFactorCode(user.twoFactorSecret, String(code))) {
      res.status(400).json({ error: 'Code invalide. Vérifiez votre application Authenticator.' });
      return;
    }

    user.twoFactorEnabled = true;
    await user.save();

    res.status(200).json({ message: 'Google Authenticator activé.', twoFactorEnabled: true, twoFactorMethod: 'totp' });
  } catch (error) {
    console.error('Erreur enableCompanyTotp :', error);
    res.status(500).json({ error: 'Une erreur est survenue.' });
  }
};

// POST /companies/me/2fa/totp/disable
export const disableCompanyTotp = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const user = await User.findByPk(req.user!.id);
    if (!user || user.role !== 'entreprise' || !user.twoFactorEnabled || user.twoFactorMethod !== 'totp') {
      res.status(400).json({ error: "Google Authenticator n'est pas activé sur ce compte." });
      return;
    }

    const { code } = req.body;
    if (!code || !verifyTwoFactorCode(user.twoFactorSecret!, String(code))) {
      res.status(400).json({ error: 'Code invalide. Vérifiez votre application Authenticator.' });
      return;
    }

    user.twoFactorEnabled = false;
    user.twoFactorMethod = null;
    user.twoFactorSecret = null;
    await user.save();

    res.status(200).json({ message: 'Google Authenticator désactivé.', twoFactorEnabled: false, twoFactorMethod: null });
  } catch (error) {
    console.error('Erreur disableCompanyTotp :', error);
    res.status(500).json({ error: 'Une erreur est survenue.' });
  }
};
