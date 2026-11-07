import "server-only";
import nodemailer from "nodemailer";

/**
 * Envia email por SMTP se SMTP_URL estiver definido.
 * Sem SMTP (desenvolvimento), escreve o conteúdo na consola do servidor.
 */
export async function sendMail(to: string, subject: string, text: string) {
  const smtp = process.env.SMTP_URL;
  if (!smtp) {
    console.log(`\n[mail:dev] Para: ${to}\nAssunto: ${subject}\n${text}\n`);
    return;
  }
  const transport = nodemailer.createTransport(smtp);
  await transport.sendMail({
    from: process.env.MAIL_FROM || "KingJA <no-reply@kingja.local>",
    to,
    subject,
    text,
  });
}
