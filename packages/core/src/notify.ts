import nodemailer from "nodemailer";
import { config } from "./config";

export async function notifyAdmin(subject: string, text: string): Promise<void> {
  if (!config.SMTP_URL || !config.ADMIN_ALERT_EMAIL) {
    console.log(`[admin alert] ${subject}: ${text}`);
    return;
  }

  const transporter = nodemailer.createTransport(config.SMTP_URL);
  await transporter.sendMail({
    from: config.ADMIN_ALERT_EMAIL,
    to: config.ADMIN_ALERT_EMAIL,
    subject,
    text,
  });
}