import nodemailer, { Transporter } from 'nodemailer';

export const isSmtpConfigured = (): boolean => Boolean(process.env.SMTP_HOST);

let transporter: Transporter | null = null;
const getTransporter = (): Transporter => {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 465,
      secure: Number(process.env.SMTP_PORT) !== 587,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD },
    });
  }
  return transporter;
};

export const sendEmail = async (
  to: string,
  subject: string,
  text: string,
  html?: string,
): Promise<void> => {
  if (!isSmtpConfigured() || process.env.NODE_ENV === 'test') {
    console.log(`[Email — SMTP non configuré] À : ${to} | Sujet : ${subject}\n${text}`);
    return;
  }

  await getTransporter().sendMail({
    from: process.env.SMTP_FROM || `Naatalix <${process.env.SMTP_USER}>`,
    to,
    subject,
    text,
    html,
  });
};
