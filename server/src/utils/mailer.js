import nodemailer from "nodemailer";
import { env } from "../config/env.js";

let cachedTransporter = null;
let testTransporter = null;

export function setMailTransportForTest(transport) {
  testTransporter = transport;
}

export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getTransporter() {
  if (testTransporter) return testTransporter;
  if (env.nodeEnv === "test" || !env.smtpHost) return null;

  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpSecure,
      ...(env.smtpUser
        ? { auth: { user: env.smtpUser, pass: env.smtpPass } }
        : {}),
    });
  }
  return cachedTransporter;
}

function renderEmailLayout({ heading, bodyHtml, ctaLabel, ctaUrl }) {
  const safeHeading = escapeHtml(heading);
  const safeUrl = escapeHtml(ctaUrl);
  const safeCta = escapeHtml(ctaLabel);

  return `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background:#F4F1EA; padding:32px 16px; color:#1E1C18;">
      <div style="max-width:520px; margin:0 auto; background:#FFFDF8; border:1px solid #DCD6C7; border-radius:12px; padding:28px;">
        <p style="margin:0 0 12px; font-size:12px; font-weight:600; color:#2B6B5E; letter-spacing:0.04em;">CollabBoard</p>
        <h1 style="margin:0 0 12px; font-size:22px; font-weight:600; line-height:1.25;">${safeHeading}</h1>
        <div style="font-size:14px; line-height:1.55; color:#4A453C;">${bodyHtml}</div>
        ${
          ctaUrl && ctaLabel
            ? `<div style="margin-top:22px;">
                 <a href="${safeUrl}" style="display:inline-block; background:#2B6B5E; color:#FFFFFF; text-decoration:none; padding:10px 18px; border-radius:8px; font-size:14px; font-weight:500;">${safeCta}</a>
               </div>`
            : ""
        }
      </div>
    </div>
  `;
}

export async function sendMail({ to, subject, text, html }) {
  const transporter = getTransporter();
  if (!transporter || !to) {
    return { skipped: true };
  }

  return transporter.sendMail({
    from: env.smtpFrom,
    to,
    subject,
    text,
    html,
  });
}

export async function sendWorkspaceInviteEmail({
  to,
  inviterName,
  workspaceName,
  role,
  inviteUrl,
  isPendingSignup = false,
}) {
  const safeInviter = escapeHtml(inviterName);
  const safeWorkspace = escapeHtml(workspaceName);
  const safeRole = escapeHtml(role);
  const targetUrl = inviteUrl || env.clientUrl;

  const subject = `${inviterName} invited you to ${workspaceName} on CollabBoard`;
  const text = isPendingSignup
    ? `${inviterName} invited you to join "${workspaceName}" as ${role}. Accept your invite here: ${targetUrl}`
    : `${inviterName} added you to "${workspaceName}" as ${role}. Open CollabBoard: ${targetUrl}`;

  const bodyHtml = isPendingSignup
    ? `<p><strong>${safeInviter}</strong> invited you to collaborate in <strong>${safeWorkspace}</strong> as <strong>${safeRole}</strong>.</p><p>Create your account or sign in using this link within 7 days to join automatically.</p>`
    : `<p><strong>${safeInviter}</strong> added you to <strong>${safeWorkspace}</strong> as <strong>${safeRole}</strong>.</p>`;

  return sendMail({
    to,
    subject,
    text,
    html: renderEmailLayout({
      heading: `Join ${workspaceName}`,
      bodyHtml,
      ctaLabel: isPendingSignup ? "Accept invitation" : "Open workspace",
      ctaUrl: targetUrl,
    }),
  });
}

export async function sendDueReminderEmail({
  to,
  recipientName,
  cardTitle,
  boardTitle,
  dueDate,
  cardUrl,
}) {
  const safeName = escapeHtml(recipientName);
  const safeCard = escapeHtml(cardTitle);
  const safeBoard = escapeHtml(boardTitle);
  const formattedDue = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  }).format(new Date(dueDate));

  return sendMail({
    to,
    subject: `Due soon: ${cardTitle}`,
    text: `Hi ${recipientName}, "${cardTitle}" on ${boardTitle} is due ${formattedDue} UTC. View card: ${cardUrl}`,
    html: renderEmailLayout({
      heading: "Card due soon",
      bodyHtml: `<p>Hi ${safeName},</p><p><strong>${safeCard}</strong> on <strong>${safeBoard}</strong> is due on <strong>${escapeHtml(formattedDue)} UTC</strong>.</p>`,
      ctaLabel: "Open card",
      ctaUrl: cardUrl,
    }),
  });
}

export async function sendPasswordResetEmail({ to, recipientName, resetUrl }) {
  const safeName = escapeHtml(recipientName);
  return sendMail({
    to,
    subject: "Reset your CollabBoard password",
    text: `Hi ${recipientName}, reset your password using this link (valid for 30 minutes): ${resetUrl}`,
    html: renderEmailLayout({
      heading: "Reset your password",
      bodyHtml: `<p>Hi ${safeName},</p><p>We received a request to reset your CollabBoard password. This link expires in 30 minutes.</p><p>If you didn't ask for this, you can safely ignore this email.</p>`,
      ctaLabel: "Reset password",
      ctaUrl: resetUrl,
    }),
  });
}
