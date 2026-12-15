// Envio de email. Ordem: Resend (API) -> SMTP (nodemailer) -> modo consola (desenvolvimento).
const fs = require('fs');
const path = require('path');
const nodemailer = require('nodemailer');

const FROM = process.env.MAIL_FROM || 'KING JOTTA I.A <no-reply@localhost>';
let smtp = null;

function getSmtp() {
  if (smtp || !process.env.SMTP_HOST) return smtp;
  smtp = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: +(process.env.SMTP_PORT || 587),
    secure: String(process.env.SMTP_SECURE || '').toLowerCase() === 'true' || +(process.env.SMTP_PORT || 587) === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  });
  return smtp;
}

async function sendMail({ to, subject, html, text }) {
  if (process.env.RESEND_API_KEY) {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + process.env.RESEND_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: FROM, to: [to], subject, html, text }),
    });
    if (!r.ok) throw new Error('Resend ' + r.status + ' ' + (await r.text()).slice(0, 200));
    return 'resend';
  }
  const t = getSmtp();
  if (t) {
    await t.sendMail({ from: FROM, to, subject, html, text });
    return 'smtp';
  }
  // modo consola: não envia nada, guarda e mostra no terminal
  const dir = path.join(process.env.DATA_DIR || path.join(__dirname, 'data'), 'outbox');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, Date.now() + '.txt');
  fs.writeFileSync(file, `PARA: ${to}\nASSUNTO: ${subject}\n\n${text}\n`);
  console.log('[email em modo consola] ' + to + ' -> ' + subject + '\n' + text);
  return 'console';
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Template personalizado do email de redefinição de password
function resetEmail({ name, link, minutes }) {
  const n = esc(name);
  const l = esc(link);
  const subject = 'Redefinir a tua password · KING JOTTA I.A';
  const text =
    `Olá, ${name}!\n\nRecebemos um pedido para redefinir a password da tua conta KING JOTTA I.A.\n` +
    `Abre este link (válido durante ${minutes} minutos):\n${link}\n\n` +
    `Se não foste tu, ignora este email: a tua password continua a mesma.\n\nKING JOTTA I.A · Trading Vision`;
  const html = `<!doctype html><html lang="pt-PT"><body style="margin:0;padding:0;background:#0B0E14;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0B0E14;padding:32px 12px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#131722;border:1px solid #212a3b;border-radius:20px;overflow:hidden;font-family:Inter,Segoe UI,Arial,sans-serif;color:#f2f5fa;">
<tr><td style="height:4px;background:linear-gradient(90deg,#00E676,#4f8cff,#FF3B69);font-size:0;line-height:0;">&nbsp;</td></tr>
<tr><td align="center" style="padding:30px 28px 6px;">
<div style="font-size:34px;line-height:1;">&#128081;</div>
<div style="font-size:18px;font-weight:900;letter-spacing:.08em;margin-top:10px;">KING JOTTA <span style="color:#00E676;">I.A</span></div>
<div style="font-size:11px;letter-spacing:.25em;color:#8a95a8;margin-top:4px;">TRADING VISION</div>
</td></tr>
<tr><td style="padding:22px 32px 4px;">
<div style="font-size:22px;font-weight:800;">Olá, ${n}!</div>
<p style="font-size:15px;line-height:1.6;color:#c7d0df;margin:12px 0 0;">Recebemos um pedido para redefinir a password da tua conta. Toca no botão para escolheres uma nova.</p>
</td></tr>
<tr><td align="center" style="padding:24px 32px;">
<a href="${l}" style="display:inline-block;background:#00E676;color:#03130a;text-decoration:none;font-weight:800;font-size:15px;letter-spacing:.04em;padding:15px 30px;border-radius:14px;">REDEFINIR PASSWORD</a>
</td></tr>
<tr><td style="padding:0 32px 8px;">
<p style="font-size:13px;line-height:1.6;color:#8a95a8;margin:0;">Este link é válido durante <b style="color:#f2f5fa;">${minutes} minutos</b> e só pode ser usado uma vez.</p>
<p style="font-size:13px;line-height:1.6;color:#8a95a8;margin:12px 0 0;">Se o botão não abrir, copia este endereço para o navegador:</p>
<p style="font-size:12px;line-height:1.5;color:#4f8cff;word-break:break-all;margin:6px 0 0;">${l}</p>
</td></tr>
<tr><td style="padding:22px 32px 30px;">
<div style="border-top:1px solid #212a3b;padding-top:16px;font-size:12px;line-height:1.6;color:#8a95a8;">Não foste tu? Podes ignorar este email em segurança: a tua password não muda enquanto não abrires o link.</div>
</td></tr>
</table>
<div style="font-family:Inter,Arial,sans-serif;font-size:11px;color:#5d687a;margin-top:16px;">KING JOTTA I.A · Análise gerada por IA, não é aconselhamento financeiro.</div>
</td></tr></table></body></html>`;
  return { subject, html, text };
}

module.exports = { sendMail, resetEmail };
