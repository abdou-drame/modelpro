import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { JWT_SECRET } from '../config/database';

export const hashPassword = async (password: string): Promise<string> => {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
};

export const comparePassword = async (password: string, hashed: string): Promise<boolean> => {
  return bcrypt.compare(password, hashed);
};

// `sessionVersion` (claim `sv`) est requis explicitement (pas de valeur par défaut) : chaque appel
// doit lire la valeur actuelle sur l'utilisateur concerné (0 pour un compte tout juste créé, sinon
// `user.sessionVersion`) — voir authMiddleware.protect, qui compare ce claim à la valeur en base à
// chaque requête pour permettre une déconnexion serveur (`POST /auth/logout`).
export const generateToken = (
  userId: number,
  role: string,
  sessionVersion: number,
  companyContext?: { companyId?: number | null; companyRole?: string | null; platformRole?: string | null }
): string => {
  return jwt.sign(
    { id: userId, role, sv: sessionVersion, ...(companyContext ?? {}) },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
};

// Jeton temporaire émis à la place du jeton normal quand un compte staff a la 2FA activée
// (login()) : volontairement dépourvu de `role`/`platformRole` et rejeté explicitement par
// authMiddleware.protect (`purpose: '2fa_pending'`) — inutilisable comme jeton d'accès, seule
// verifyTwoFactor() sait l'échanger contre le vrai jeton après vérification du code TOTP.
export const generateTwoFactorPendingToken = (userId: number): string => {
  return jwt.sign({ id: userId, purpose: '2fa_pending' }, JWT_SECRET, { expiresIn: '5m' });
};

export const verifyTwoFactorPendingToken = (token: string): number | null => {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { id: number; purpose?: string };
    return decoded.purpose === '2fa_pending' ? decoded.id : null;
  } catch {
    return null;
  }
};

export interface ImpersonationTarget {
  id: number;
  role: string;
  sessionVersion: number;
  companyId?: number | null;
  companyRole?: string | null;
}

// Mécanisme d'assistance contrôlé (cahier des charges §14 "back-office ATAABA... mécanismes
// contrôlés d'assistance/impersonation uniquement si nécessaire, avec traçabilité renforcée").
// Jeton COURT (30 min, bien plus court que les 7 jours normaux) portant l'identité de
// l'utilisateur ciblé, plus `impersonatedBy` (id du membre du staff ATAABA à l'origine) et
// `purpose: 'impersonation'` — lus par authMiddleware.protect pour journaliser CHAQUE requête
// faite avec ce jeton (traçabilité renforcée), pas seulement l'octroi initial.
export const generateImpersonationToken = (target: ImpersonationTarget, impersonatedByStaffId: number): string => {
  return jwt.sign(
    {
      id: target.id,
      role: target.role,
      sv: target.sessionVersion,
      companyId: target.companyId ?? null,
      companyRole: target.companyRole ?? null,
      purpose: 'impersonation',
      impersonatedBy: impersonatedByStaffId,
    },
    JWT_SECRET,
    { expiresIn: '30m' }
  );
};