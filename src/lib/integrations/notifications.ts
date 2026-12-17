import { getConnection } from "./credentials";

export async function sendNotification(params: {
  subject: string;
  markdownBody: string;
}): Promise<{ sentChannels: string[] }> {
  const sentChannels: string[] = [];

  // 1. Official Resend Email API
  const resendConn = await getConnection("email_resend");
  const resendKey = resendConn?.credentials.apiKey || process.env.RESEND_API_KEY;
  const emailTo = resendConn?.credentials.toEmail || process.env.ALERT_EMAIL_TO;
  if (resendKey && emailTo) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${resendKey}`,
        },
        body: JSON.stringify({
          from: "BookPilot AI <notifications@resend.dev>",
          to: [emailTo],
          subject: params.subject,
          text: params.markdownBody,
        }),
      });
      if (res.ok) sentChannels.push("email");
    } catch {
      // Non-fatal notification failure
    }
  }

  // 2. Official Telegram Bot API
  const tgConn = await getConnection("telegram");
  const botToken = tgConn?.credentials.botToken || process.env.TELEGRAM_BOT_TOKEN;
  const chatId = tgConn?.credentials.chatId || process.env.TELEGRAM_CHAT_ID;
  if (botToken && chatId) {
    try {
      const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text: `*${params.subject}*\n\n${params.markdownBody.slice(0, 3500)}`,
          parse_mode: "Markdown",
        }),
      });
      if (res.ok) sentChannels.push("telegram");
    } catch {
      // Non-fatal
    }
  }

  return { sentChannels };
}
