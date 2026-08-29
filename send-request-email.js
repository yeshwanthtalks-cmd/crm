// api/send-request-email.js
// Vercel Serverless Function (ESM — matches "type": "module" in package.json).
// Credentials are read from environment variables only. Nothing secret
// ever reaches the browser: the frontend calls this endpoint with the
// request data, and this function does the actual SMTP send via Zoho.

import nodemailer from "nodemailer";

// Change to "smtp.zoho.in" or "smtp.zoho.eu" if your Zoho account's
// data center is India or Europe instead of the global/US one.
// (Zoho Mail > Settings > Mail Accounts shows your data center.)
const ZOHO_SMTP_HOST = process.env.ZOHO_SMTP_HOST || "smtp.zoho.com";

function escapeHtml(str) {
  return String(str ?? "").replace(/[&<>"']/g, (s) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[s]
  ));
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).json({ error: "Method not allowed" });
  }

  const {
    requestId,
    employeeName,
    department,
    requestType,
    items,
    dateTime,
    expectedDelivery,
    status,
  } = req.body || {};

  if (!requestId || !employeeName || !department || !requestType || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: "Missing or invalid required fields" });
  }

  if (!process.env.ZOHO_EMAIL_USER || !process.env.ZOHO_EMAIL_APP_PASSWORD) {
    console.error("Missing ZOHO_EMAIL_USER / ZOHO_EMAIL_APP_PASSWORD env vars");
    return res.status(500).json({ error: "Email service is not configured" });
  }

  try {
    const transporter = nodemailer.createTransport({
      host: ZOHO_SMTP_HOST,
      port: 465,
      secure: true, // SSL
      auth: {
        user: process.env.ZOHO_EMAIL_USER,
        pass: process.env.ZOHO_EMAIL_APP_PASSWORD, // Zoho app-specific password, NOT the account login password
      },
    });

    const itemRows = items
      .map(
        (i) => `<tr>
          <td style="padding:6px 10px;border-bottom:1px solid #e2e8f0;">${escapeHtml(i.name)}${i.description ? " — " + escapeHtml(i.description) : ""}</td>
          <td style="padding:6px 10px;border-bottom:1px solid #e2e8f0;text-align:center;">${escapeHtml(i.qty)}</td>
        </tr>`
      )
      .join("");

    const html = `
      <div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;color:#1B2735;">
        <h2 style="color:#16324F;margin-bottom:4px;">New Requirement Request</h2>
        <p style="color:#66727F;margin-top:0;font-size:13px;">Fintech Financial Solution — Internal Requirement &amp; Purchase Management</p>
        <table style="width:100%;border-collapse:collapse;margin:16px 0;">
          <tr><td style="padding:4px 10px;font-weight:bold;width:180px;">Request ID</td><td style="padding:4px 10px;">${escapeHtml(requestId)}</td></tr>
          <tr><td style="padding:4px 10px;font-weight:bold;">Employee Name</td><td style="padding:4px 10px;">${escapeHtml(employeeName)}</td></tr>
          <tr><td style="padding:4px 10px;font-weight:bold;">Department</td><td style="padding:4px 10px;">${escapeHtml(department)}</td></tr>
          <tr><td style="padding:4px 10px;font-weight:bold;">Request Type</td><td style="padding:4px 10px;">${escapeHtml(requestType)} Request</td></tr>
          <tr><td style="padding:4px 10px;font-weight:bold;">Date &amp; Time</td><td style="padding:4px 10px;">${escapeHtml(dateTime)}</td></tr>
          <tr><td style="padding:4px 10px;font-weight:bold;">Expected Delivery</td><td style="padding:4px 10px;">${escapeHtml(expectedDelivery)}</td></tr>
          <tr><td style="padding:4px 10px;font-weight:bold;">Current Status</td><td style="padding:4px 10px;">${escapeHtml(status || "Waiting")}</td></tr>
        </table>
        <h3 style="color:#16324F;margin-bottom:6px;">Requested Items</h3>
        <table style="width:100%;border-collapse:collapse;">
          <tr style="background:#f1f5f9;">
            <th style="padding:6px 10px;text-align:left;">Item</th>
            <th style="padding:6px 10px;text-align:center;">Qty</th>
          </tr>
          ${itemRows}
        </table>
      </div>
    `;

    await transporter.sendMail({
      from: `"Fintech Financial Solution CRM" <${process.env.ZOHO_EMAIL_USER}>`,
      to: process.env.RECEIVER_EMAIL || "yeshfinance@fintechfinancialsolution.com",
      subject: `New Requirement Request - ${requestId} - ${department} - ${requestType} Request`,
      html,
    });

    return res.status(200).json({ success: true });
  } catch (err) {
    console.error("Email send error:", err);
    return res.status(500).json({ error: "Failed to send email" });
  }
}
