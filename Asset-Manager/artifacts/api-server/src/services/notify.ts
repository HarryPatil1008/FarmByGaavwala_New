import nodemailer from "nodemailer";
import twilio from "twilio";

function emailTransport() {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) return null;
  return nodemailer.createTransport({
    service: "gmail",
    auth: { user, pass },
  });
}

function twilioClient() {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  if (!sid || !token) return null;
  return twilio(sid, token);
}

export async function notifyNewContactMessage(opts: {
  name: string;
  email: string;
  phone: string | null;
  message: string;
  messageId: number;
}) {
  const { name, email, phone, message, messageId } = opts;
  const subject = `New contact message from ${name}`;
  const body = `${name} (${email}${phone ? ", " + phone : ""}) sent:\n\n"${message}"\n\nView at: ${process.env.STORE_URL ?? ""}/admin?tab=messages#m${messageId}`;
  const htmlBody = `
    <div style="font-family:sans-serif;max-width:520px;margin:auto;padding:24px;background:#f9fafb;border-radius:12px">
      <div style="background:#d97706;color:#fff;border-radius:8px;padding:14px 18px;margin-bottom:18px">
        <strong>✉️ New Contact Message</strong>
      </div>
      <p style="margin:0 0 8px"><strong>From:</strong> ${name}</p>
      <p style="margin:0 0 8px"><strong>Email:</strong> <a href="mailto:${email}">${email}</a></p>
      ${phone ? `<p style="margin:0 0 8px"><strong>Phone:</strong> ${phone}</p>` : ""}
      <div style="background:#fff;border:1px solid #e5e7eb;border-radius:8px;padding:14px;margin:12px 0;color:#374151">
        ${message.replace(/\n/g, "<br>")}
      </div>
      <a href="${process.env.STORE_URL ?? ""}/admin?tab=messages"
         style="display:inline-block;margin-top:12px;padding:10px 22px;background:#d97706;color:#fff;border-radius:8px;text-decoration:none;font-weight:600;font-size:14px">
        View in Admin Panel →
      </a>
    </div>`;

  const adminEmail = process.env.ADMIN_EMAIL;
  const adminWhatsApp = process.env.ADMIN_WHATSAPP;

  await Promise.allSettled([
    (async () => {
      if (!adminEmail) return;
      const transport = emailTransport();
      if (!transport) return;
      await transport.sendMail({
        from: `"Farm By Gaavwala" <${process.env.GMAIL_USER}>`,
        to: adminEmail,
        subject,
        text: body,
        html: htmlBody,
      });
    })(),
    (async () => {
      if (!adminWhatsApp) return;
      const client = twilioClient();
      if (!client) return;
      const from = process.env.TWILIO_WHATSAPP_FROM ?? "whatsapp:+14155238886";
      const to = adminWhatsApp.startsWith("whatsapp:") ? adminWhatsApp : `whatsapp:${adminWhatsApp}`;
      await client.messages.create({
        from,
        to,
        body: `🌿 *Farm By Gaavwala*\n\n✉️ *New Message* from *${name}*\n📧 ${email}${phone ? "\n📞 " + phone : ""}\n\n"${message.slice(0, 200)}${message.length > 200 ? "…" : ""}"\n\nReply in your admin panel.`,
      });
    })(),
  ]);
}

export async function notifyNewQuestion(opts: {
  customerName: string;
  question: string;
  productName: string | null;
  questionId: number;
}) {
  const { customerName, question, productName, questionId } = opts;
  const product = productName ?? "a product";
  const subject = `New customer question on ${product}`;
  const body = `${customerName} asked:\n\n"${question}"\n\nReply at: ${process.env.STORE_URL ?? ""}/admin?tab=questions#q${questionId}`;
  const htmlBody = `
    <div style="font-family:sans-serif;max-width:520px;margin:auto;padding:24px;background:#f9fafb;border-radius:12px">
      <div style="background:#16a34a;color:#fff;border-radius:8px;padding:14px 18px;margin-bottom:18px">
        <strong>💬 New Customer Question</strong>
      </div>
      <p style="margin:0 0 8px"><strong>Customer:</strong> ${customerName}</p>
      <p style="margin:0 0 8px"><strong>Product:</strong> ${product}</p>
      <div style="background:#fff;border:1px solid #e5e7eb;border-radius:8px;padding:14px;margin:12px 0;font-style:italic;color:#374151">
        "${question}"
      </div>
      <a href="${process.env.STORE_URL ?? ""}/admin?tab=questions"
         style="display:inline-block;margin-top:12px;padding:10px 22px;background:#16a34a;color:#fff;border-radius:8px;text-decoration:none;font-weight:600;font-size:14px">
        Answer in Admin Panel →
      </a>
    </div>`;

  const adminEmail = process.env.ADMIN_EMAIL;
  const adminWhatsApp = process.env.ADMIN_WHATSAPP;

  await Promise.allSettled([
    (async () => {
      if (!adminEmail) return;
      const transport = emailTransport();
      if (!transport) return;
      await transport.sendMail({
        from: `"Farm By Gaavwala" <${process.env.GMAIL_USER}>`,
        to: adminEmail,
        subject,
        text: body,
        html: htmlBody,
      });
    })(),

    (async () => {
      if (!adminWhatsApp) return;
      const client = twilioClient();
      if (!client) return;
      const from = process.env.TWILIO_WHATSAPP_FROM ?? "whatsapp:+14155238886";
      const to = adminWhatsApp.startsWith("whatsapp:") ? adminWhatsApp : `whatsapp:${adminWhatsApp}`;
      await client.messages.create({
        from,
        to,
        body: `🌿 *Farm By Gaavwala*\n\n💬 *New Question* on *${product}*\n\n_"${question}"_\n\n👤 from ${customerName}\n\nReply in your admin panel.`,
      });
    })(),
  ]);
}
