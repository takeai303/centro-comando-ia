// Central de e-mails: Gmail (IMAP/SMTP com senha de app) + Outlook (Microsoft Graph OAuth)
import { ImapFlow } from "imapflow";
import nodemailer from "nodemailer";
import { simpleParser } from "mailparser";
import { getConfig, requireKeys, type Config } from "./settings";
import { microsoftAccessToken } from "./oauth";

/* eslint-disable @typescript-eslint/no-explicit-any */

export type Account = "gmail" | "outlook";
export type Folder = "inbox" | "sent";

export type EmailItem = {
  id: string;
  account: Account;
  folder: Folder;
  from: string;
  fromEmail: string;
  to: string;
  subject: string;
  date: string;
  preview: string;
  unread: boolean;
};

export type EmailFull = EmailItem & { html?: string; text: string; messageId?: string };

const encId = (s: string) => Buffer.from(s).toString("base64url");
const decId = (s: string) => Buffer.from(s, "base64url").toString("utf8");

export async function configuredAccounts(cfg?: Config): Promise<Account[]> {
  const c = cfg ?? (await getConfig());
  const out: Account[] = [];
  if (c.GMAIL_USER && c.GMAIL_APP_PASSWORD) out.push("gmail");
  if (c.MS_CLIENT_ID && c.MS_REFRESH_TOKEN) out.push("outlook");
  return out;
}

// ---------- Gmail ----------
function imapClient(cfg: Config) {
  requireKeys(cfg, ["GMAIL_USER", "GMAIL_APP_PASSWORD"], "Gmail");
  return new ImapFlow({
    host: "imap.gmail.com",
    port: 993,
    secure: true,
    auth: { user: cfg.GMAIL_USER, pass: cfg.GMAIL_APP_PASSWORD.replace(/\s/g, "") },
    logger: false,
  });
}

async function gmailFolderPath(client: ImapFlow, folder: Folder) {
  if (folder === "inbox") return "INBOX";
  const list = await client.list();
  return list.find((m) => m.specialUse === "\\Sent")?.path ?? "[Gmail]/Sent Mail";
}

async function gmailList(cfg: Config, folder: Folder, limit: number): Promise<EmailItem[]> {
  const client = imapClient(cfg);
  await client.connect();
  try {
    const path = await gmailFolderPath(client, folder);
    const lock = await client.getMailboxLock(path);
    try {
      const mb = client.mailbox;
      const total = mb && typeof mb === "object" ? mb.exists : 0;
      if (!total) return [];
      const items: EmailItem[] = [];
      for await (const m of client.fetch(`${Math.max(1, total - limit + 1)}:*`, { envelope: true, uid: true, flags: true, internalDate: true })) {
        const env = m.envelope;
        const from = env?.from?.[0];
        items.push({
          id: encId(`gmail|${path}|${m.uid}`),
          account: "gmail",
          folder,
          from: from?.name || from?.address || "",
          fromEmail: from?.address || "",
          to: (env?.to ?? []).map((t) => t.address).join(", "),
          subject: env?.subject || "(sem assunto)",
          date: (env?.date || m.internalDate || new Date()).toString(),
          preview: "",
          unread: !m.flags?.has("\\Seen"),
        });
      }
      return items.reverse();
    } finally {
      lock.release();
    }
  } finally {
    await client.logout().catch(() => {});
  }
}

async function gmailGet(cfg: Config, path: string, uid: string, folder: Folder): Promise<EmailFull> {
  const client = imapClient(cfg);
  await client.connect();
  try {
    const lock = await client.getMailboxLock(path);
    try {
      const msg = await client.fetchOne(uid, { source: true, flags: true }, { uid: true });
      if (!msg || !msg.source) throw new Error("E-mail não encontrado.");
      const parsed = await simpleParser(msg.source);
      await client.messageFlagsAdd(uid, ["\\Seen"], { uid: true }).catch(() => {});
      const from = parsed.from?.value?.[0];
      const to = Array.isArray(parsed.to) ? parsed.to.map((t) => t.text).join(", ") : parsed.to?.text ?? "";
      return {
        id: encId(`gmail|${path}|${uid}`),
        account: "gmail",
        folder,
        from: from?.name || from?.address || "",
        fromEmail: from?.address || "",
        to,
        subject: parsed.subject || "(sem assunto)",
        date: (parsed.date ?? new Date()).toISOString(),
        preview: (parsed.text ?? "").slice(0, 200),
        unread: false,
        html: typeof parsed.html === "string" ? parsed.html : undefined,
        text: parsed.text ?? "",
        messageId: parsed.messageId,
      };
    } finally {
      lock.release();
    }
  } finally {
    await client.logout().catch(() => {});
  }
}

// ---------- Outlook (Graph) ----------
async function graph(path: string, init: { method?: string; body?: unknown } = {}) {
  const token = await microsoftAccessToken();
  const res = await fetch(`https://graph.microsoft.com/v1.0${path}`, {
    method: init.method ?? "GET",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: init.body ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
  });
  if (res.status === 202 || res.status === 204) return {};
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Outlook: ${data.error?.message || res.statusText}`);
  return data;
}

function mapGraph(m: any, folder: Folder): EmailItem {
  const from = m.from?.emailAddress ?? {};
  return {
    id: encId(`outlook|${folder}|${m.id}`),
    account: "outlook",
    folder,
    from: from.name || from.address || "",
    fromEmail: from.address || "",
    to: (m.toRecipients ?? []).map((r: any) => r.emailAddress?.address).join(", "),
    subject: m.subject || "(sem assunto)",
    date: m.receivedDateTime || m.sentDateTime,
    preview: m.bodyPreview || "",
    unread: m.isRead === false,
  };
}

async function outlookList(folder: Folder, limit: number) {
  const f = folder === "inbox" ? "inbox" : "sentitems";
  const d = await graph(`/me/mailFolders/${f}/messages?$top=${limit}&$orderby=receivedDateTime desc&$select=id,subject,from,toRecipients,receivedDateTime,sentDateTime,bodyPreview,isRead`);
  return (d.value ?? []).map((m: any) => mapGraph(m, folder));
}

async function outlookGet(id: string, folder: Folder): Promise<EmailFull> {
  const m = await graph(`/me/messages/${id}?$select=id,subject,from,toRecipients,receivedDateTime,sentDateTime,body,bodyPreview,isRead,internetMessageId`);
  if (m.isRead === false) await graph(`/me/messages/${id}`, { method: "PATCH", body: { isRead: true } }).catch(() => {});
  const base = mapGraph(m, folder);
  const isHtml = m.body?.contentType === "html";
  return { ...base, unread: false, html: isHtml ? m.body.content : undefined, text: isHtml ? stripHtml(m.body.content) : m.body?.content ?? "", messageId: m.internetMessageId };
}

export function stripHtml(html: string) {
  return html.replace(/<style[\s\S]*?<\/style>/gi, "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}

// ---------- API unificada ----------
export async function listEmails(folder: Folder, account?: Account, limit = 25) {
  const cfg = await getConfig();
  const accounts = account ? [account] : await configuredAccounts(cfg);
  const results: EmailItem[] = [];
  const errors: string[] = [];
  await Promise.all(
    accounts.map(async (a) => {
      try {
        results.push(...(a === "gmail" ? await gmailList(cfg, folder, limit) : await outlookList(folder, limit)));
      } catch (e) {
        errors.push(e instanceof Error ? e.message : String(e));
      }
    })
  );
  results.sort((x, y) => Date.parse(y.date) - Date.parse(x.date));
  return { items: results, errors, accounts };
}

export async function getEmail(id: string): Promise<EmailFull> {
  const [account, a, b] = decId(id).split("|");
  if (account === "gmail") return gmailGet(await getConfig(), a, b, a === "INBOX" ? "inbox" : "sent");
  return outlookGet(b, a as Folder);
}

export type SendInput = { to: string; subject: string; html?: string; text?: string; account?: Account; inReplyTo?: string };

export async function sendEmail(input: SendInput) {
  const cfg = await getConfig();
  const available = await configuredAccounts(cfg);
  const account = input.account || (available.includes(cfg.EMAIL_DEFAULT_ACCOUNT as Account) ? (cfg.EMAIL_DEFAULT_ACCOUNT as Account) : available[0]);
  if (!account) throw new Error("E-mail: configure Gmail ou Outlook em Configurações.");
  const html = input.html ?? `<div style="font-family:Arial,sans-serif;white-space:pre-wrap">${escapeHtml(input.text ?? "")}</div>`;
  if (account === "gmail") {
    const transport = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: { user: cfg.GMAIL_USER, pass: cfg.GMAIL_APP_PASSWORD.replace(/\s/g, "") },
    });
    const info = await transport.sendMail({
      from: cfg.BUSINESS_NAME ? `"${cfg.BUSINESS_NAME}" <${cfg.GMAIL_USER}>` : cfg.GMAIL_USER,
      to: input.to,
      subject: input.subject,
      html,
      text: input.text,
      ...(input.inReplyTo ? { inReplyTo: input.inReplyTo, references: input.inReplyTo } : {}),
    });
    return { account, messageId: info.messageId };
  }
  await graph(`/me/sendMail`, {
    method: "POST",
    body: {
      message: { subject: input.subject, body: { contentType: "HTML", content: html }, toRecipients: input.to.split(",").map((a) => ({ emailAddress: { address: a.trim() } })) },
      saveToSentItems: true,
    },
  });
  return { account };
}

export async function testEmail(account: Account) {
  const cfg = await getConfig();
  if (account === "gmail") {
    const client = imapClient(cfg);
    await client.connect();
    await client.logout();
    return `Gmail conectado (${cfg.GMAIL_USER})`;
  }
  const me = await graph(`/me?$select=displayName,mail,userPrincipalName`);
  return `Outlook conectado (${me.mail || me.userPrincipalName})`;
}

export function escapeHtml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
