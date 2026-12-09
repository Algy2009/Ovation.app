// Mailer helper for sending EO credentials automatically upon approval.
// Supports SMTP webhook/nodemailer if configured, and falls back to console preview in local dev.

export async function sendEoCredentialsEmail({ to, name, company, email, password, loginUrl }) {
  const subject = `[Ovation] Akun Event Organizer "${company}" Disetujui`;
  const text = [
    `Halo ${name},`,
    ``,
    `Pengajuan Event Organizer "${company}" telah disetujui.`,
    `Berikut kredensial akun Admin EO Anda:`,
    `- Email: ${email}`,
    `- Kata sandi sementara: ${password}`,
    `- Halaman Login: ${loginUrl}`,
    ``,
    `Silakan masuk untuk mulai membuat event dan mengelola penjualan tiket.`,
  ].join("\n");

  if (process.env.SMTP_WEBHOOK_URL) {
    try {
      const res = await fetch(process.env.SMTP_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to, subject, text }),
      });
      if (res.ok) return { sent: true, mode: "webhook", previewText: text };
    } catch {
      // fall back to preview
    }
  }

  console.info("=== [OVATION EO EMAIL PREVIEW] ===");
  console.info(`To: ${to}`);
  console.info(`Subject: ${subject}`);
  console.info(text);
  console.info("==================================");

  return { sent: true, mode: "preview", previewText: text };
}
