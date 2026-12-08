import crypto from 'crypto';
import { User } from '../models/User';
import { sendEmail } from './emailService';

// OTP par e-mail (Phase 5) — alternative à la 2FA par application (twoFactorService.ts, réservée
// au personnel ATAABA) pour les comptes Naatalix (role = 'entreprise') : pas de secret permanent,
// un code à 6 chiffres généré à chaque usage (connexion, activation, désactivation), valable 10
// minutes, à usage unique. Seul le hash du code est stocké (User.emailOtpCodeHash), jamais le code
// en clair.
const CODE_TTL_MS = 10 * 60 * 1000;
const hashCode = (code: string): string => crypto.createHash('sha256').update(code).digest('hex');

// Génère le code, l'enregistre (hashé, avec expiration) et l'envoie par e-mail — puis retourne le
// code en clair. Ce retour n'est jamais renvoyé dans une réponse HTTP en production (les
// contrôleurs l'ignorent) ; il existe pour que les tests puissent appeler cette fonction
// directement plutôt que d'intercepter un vrai envoi d'e-mail (même principe que twoFactor.test.ts
// qui génère un code TOTP via otplib.authenticator plutôt que de lire un QR code).
export const sendEmailOtp = async (user: User, toEmail?: string): Promise<string> => {
  const email = toEmail || user.email;
  if (!email) throw new Error("Aucune adresse e-mail disponible pour envoyer le code.");

  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
  user.emailOtpCodeHash = hashCode(code);
  user.emailOtpExpiresAt = new Date(Date.now() + CODE_TTL_MS);
  await user.save();

  const html = `<!DOCTYPE html>
<html lang="fr">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:Inter,Segoe UI,Arial,sans-serif">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:40px 16px">
    <tr><td align="center">
      <table width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 2px 12px rgba(0,0,0,.08)">
        <tr><td style="background:#011916;padding:28px 36px;text-align:center">
          <span style="font-size:22px;font-weight:800;color:#fff;letter-spacing:-0.5px">Naatalix</span>
        </td></tr>
        <tr><td style="padding:36px 36px 28px">
          <p style="margin:0 0 8px;font-size:14px;color:#64748b">Bonjour,</p>
          <h1 style="margin:0 0 20px;font-size:20px;font-weight:800;color:#1e293b">Votre code de vérification</h1>
          <p style="margin:0 0 24px;font-size:14px;color:#64748b;line-height:1.6">
            Utilisez ce code pour confirmer votre action sur Naatalix. Il est valable <strong>10 minutes</strong>.
          </p>
          <div style="text-align:center;margin:0 0 24px">
            <span style="display:inline-block;padding:16px 36px;border-radius:12px;background:#f1f5f9;border:2px solid #e2e8f0;font-size:32px;font-weight:800;letter-spacing:0.25em;color:#0d9488;font-family:monospace">
              ${code}
            </span>
          </div>
          <p style="margin:0;font-size:12px;color:#94a3b8;line-height:1.6">
            Ne partagez jamais ce code. Si vous n'êtes pas à l'origine de cette demande, ignorez cet email.
          </p>
        </td></tr>
        <tr><td style="background:#f8fafc;padding:16px 36px;border-top:1px solid #e9edf5;text-align:center">
          <p style="margin:0;font-size:11px;color:#94a3b8">&copy; ${new Date().getFullYear()} Naatalix — ATAABA · naatalix.com</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  await sendEmail(
    email,
    'Votre code de vérification Naatalix',
    `Votre code de vérification est : ${code}\nIl expire dans 10 minutes. Ne le partagez avec personne.`,
    html,
  );
  return code;
};

// Usage unique : que le code soit valide ou non, un essai le consomme dès qu'il correspond —
// jamais deux vérifications réussies avec le même code.
export const verifyEmailOtp = async (user: User, code: string): Promise<boolean> => {
  if (!user.emailOtpCodeHash || !user.emailOtpExpiresAt) return false;
  if (new Date(user.emailOtpExpiresAt) < new Date()) return false;

  const valid = user.emailOtpCodeHash === hashCode(code);
  if (valid) {
    user.emailOtpCodeHash = null;
    user.emailOtpExpiresAt = null;
    await user.save();
  }
  return valid;
};
