const MAILPIT_API = "http://127.0.0.1:54324/api/v1";

interface MailpitMessageSummary {
  ID: string;
  Subject: string;
  To: Array<{ Address: string }>;
}

export async function clearMailpit(): Promise<void> {
  await fetch(`${MAILPIT_API}/messages`, { method: "DELETE" }).catch(() => undefined);
}

export async function waitForOtpEmail(
  recipientEmail: string,
  bookingRef: string,
  timeoutMs = 10_000,
): Promise<string | null> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const res = await fetch(`${MAILPIT_API}/messages`).catch(() => null);
    if (res?.ok) {
      const json = (await res.json()) as { messages?: MailpitMessageSummary[] };
      const match = (json.messages ?? []).find(
        (m) =>
          m.Subject.includes(bookingRef) &&
          m.To.some((t) => t.Address.toLowerCase() === recipientEmail.toLowerCase()),
      );
      if (match) {
        const detailRes = await fetch(`${MAILPIT_API}/message/${match.ID}`);
        if (detailRes.ok) {
          const detail = (await detailRes.json()) as { Text?: string; HTML?: string };
          const body = `${detail.Text ?? ""} ${detail.HTML ?? ""}`;
          const codeMatch = body.match(/\b(\d{6})\b/);
          if (codeMatch?.[1]) return codeMatch[1];
        }
      }
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  return null;
}
