import nodemailer from "nodemailer";
import { config } from "./config";

export async function sendEmail(to: string, subject: string, text: string): Promise<void> {
  if (!config.SMTP_URL) {
    if (config.DEBUG_LLM_LOGS) console.log(`[email] to=${to} subject=${subject}: ${text}`);
    return;
  }

  const transporter = nodemailer.createTransport(config.SMTP_URL);
  await transporter.sendMail({ from: config.ADMIN_ALERT_EMAIL ?? to, to, subject, text });
}

export async function notifyAdmin(subject: string, text: string): Promise<void> {
  if (!config.ADMIN_ALERT_EMAIL) {
    if (config.DEBUG_LLM_LOGS) console.log(`[admin alert] ${subject}: ${text}`);
    return;
  }
  await sendEmail(config.ADMIN_ALERT_EMAIL, subject, text);
}