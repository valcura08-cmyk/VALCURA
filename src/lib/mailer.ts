import nodemailer from 'nodemailer';
import { Order } from './db';

interface RestockLead {
  email: string;
  phone?: string;
  product?: string;
  name?: string;
  source?: string;
}

function escapeHtml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getSmtpTransporter() {
  const smtpUser = (process.env.SMTP_USER || process.env.GMAIL_USER || 'valcura08@gmail.com').trim();
  const smtpPass = (process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD || '').trim();

  if (!smtpPass) return null;

  return {
    smtpUser,
    transporter: nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    }),
  };
}

/**
 * Send order confirmation email to customer and admin alert when payment is verified
 */
export async function sendOrderConfirmationEmail(order: Order): Promise<{ success: boolean; method: string }> {
  const smtp = getSmtpTransporter();
  if (!smtp) {
    console.log(`[ORDER CONFIRMED - EMAIL LOG]: ${order.id} for ${order.customer.email} (₹${order.amountPaidToday})`);
    return { success: false, method: 'not-configured' };
  }

  const adminEmail = (process.env.ADMIN_EMAIL || 'valcura08@gmail.com').trim();
  const customerEmail = order.customer.email.trim().toLowerCase();
  const itemLines = order.items
    .map(
      (i) =>
        `<tr>
          <td style="padding:8px 0;border-bottom:1px solid #E8DFD3;">${escapeHtml(i.productName)} (${escapeHtml(i.category)}) × ${i.quantity}</td>
          <td style="padding:8px 0;border-bottom:1px solid #E8DFD3;text-align:right;font-weight:bold;">₹${i.paidToday}</td>
        </tr>`
    )
    .join('');

  const itemsSubtotal = order.items.reduce(
    (sum, item) => sum + Number(item.totalItemValue || item.paidToday || 0),
    0
  );
  const discountAmount =
    Number(order.discountAmount) ||
    Math.max(0, itemsSubtotal - Number(order.amountPaidToday || 0));
  const discountRow =
    discountAmount > 0
      ? `<tr>
          <td style="padding:8px 0;border-bottom:1px solid #E8DFD3;color:#15803d;">Promo Discount${order.promoCode ? ` (${escapeHtml(order.promoCode)})` : ''}</td>
          <td style="padding:8px 0;border-bottom:1px solid #E8DFD3;text-align:right;font-weight:bold;color:#15803d;">-₹${discountAmount}</td>
        </tr>`
      : '';

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;border:1px solid #E8DFD3;border-radius:12px;background:#FAF7F2;color:#110D09;">
      <div style="border-bottom:2px solid #8C6D42;padding-bottom:12px;margin-bottom:20px;">
        <h2 style="margin:0;font-size:20px;letter-spacing:2px;text-transform:uppercase;">VALCURA • Order Confirmed</h2>
        <p style="margin:4px 0 0;color:#8C6D42;font-size:13px;">Order Reference: <strong>${escapeHtml(order.id)}</strong></p>
      </div>
      <p style="font-size:14px;line-height:1.6;">
        Dear <strong>${escapeHtml(order.customer.fullName)}</strong>,<br/>
        Thank you for your order. Your Razorpay payment of <strong>₹${order.amountPaidToday}</strong> has been verified and your fragrance is scheduled for dispatch.
      </p>
      <table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:13px;">
        ${itemLines}
        ${discountRow}
        <tr>
          <td style="padding:10px 0;font-weight:bold;">Total Paid (${escapeHtml(order.paymentMethod)})</td>
          <td style="padding:10px 0;text-align:right;font-weight:bold;color:#15803d;">₹${order.amountPaidToday}</td>
        </tr>
      </table>
      <div style="background:#FFFFFF;border:1px solid #E8DFD3;border-radius:8px;padding:14px;font-size:12px;line-height:1.6;">
        <strong>Delivery Address:</strong><br/>
        ${escapeHtml(order.customer.addressLine1 || order.customer.address)}<br/>
        ${escapeHtml(order.customer.city)}, ${escapeHtml(order.customer.state)} - ${escapeHtml(order.customer.pincode)}<br/>
        Mobile: +91 ${escapeHtml(order.customer.phone)}
      </div>
      <p style="margin-top:20px;font-size:11px;color:#554D45;text-align:center;">
        Need help? Reply to this email or contact ${escapeHtml(adminEmail)}.
      </p>
    </div>
  `;

  try {
    await Promise.allSettled([
      smtp.transporter.sendMail({
        from: `"VALCURA" <${smtp.smtpUser}>`,
        to: customerEmail,
        replyTo: adminEmail,
        subject: `Order Confirmed: #${order.id} — VALCURA`,
        html,
      }),
      smtp.transporter.sendMail({
        from: `"VALCURA Orders" <${smtp.smtpUser}>`,
        to: adminEmail,
        replyTo: customerEmail,
        subject: `New Paid Order #${order.id} (₹${order.amountPaidToday}) — ${order.customer.fullName}`,
        html,
      }),
    ]);
    return { success: true, method: 'smtp' };
  } catch (err: any) {
    console.error('Order confirmation email error:', err?.message || err);
    return { success: false, method: 'smtp-error' };
  }
}

/**
 * Send tracking update email to customer when Admin assigns courier AWB
 */
export async function sendOrderDispatchEmail(order: Order): Promise<{ success: boolean; method: string }> {
  const smtp = getSmtpTransporter();
  if (!smtp || !order.trackingNumber) {
    return { success: false, method: 'skipped' };
  }

  const adminEmail = (process.env.ADMIN_EMAIL || 'valcura08@gmail.com').trim();
  const customerEmail = order.customer.email.trim().toLowerCase();

  try {
    await smtp.transporter.sendMail({
      from: `"VALCURA" <${smtp.smtpUser}>`,
      to: customerEmail,
      replyTo: adminEmail,
      subject: `Dispatched: Order #${order.id} Tracking Details — VALCURA`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;border:1px solid #E8DFD3;border-radius:12px;background:#FAF7F2;color:#110D09;">
          <h2 style="margin:0 0 8px;font-size:20px;text-transform:uppercase;">Your VALCURA Order is Dispatched</h2>
          <p style="font-size:14px;line-height:1.6;">
            Dear <strong>${escapeHtml(order.customer.fullName)}</strong>,<br/>
            Your order <strong>#${escapeHtml(order.id)}</strong> has been dispatched.
          </p>
          <div style="background:#FFFFFF;border:1px solid #E8DFD3;border-radius:8px;padding:14px;font-size:13px;line-height:1.8;">
            <div><strong>Courier Partner:</strong> ${escapeHtml(order.trackingPartner || 'Express Courier')}</div>
            <div><strong>AWB / Tracking Number:</strong> ${escapeHtml(order.trackingNumber)}</div>
          </div>
        </div>
      `,
    });
    return { success: true, method: 'smtp' };
  } catch (err: any) {
    console.error('Dispatch email error:', err?.message || err);
    return { success: false, method: 'smtp-error' };
  }
}

/**
 * Send an email notification to valcura08@gmail.com whenever someone
 * enters their email to get notified of the next slot.
 */
export async function sendRestockNotification(lead: RestockLead): Promise<{ success: boolean; method: string; error?: string }> {
  const recipient = (process.env.ADMIN_EMAIL || 'valcura08@gmail.com').trim();
  const timestamp = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
  const productName = lead.product || 'Cacao Citrine (50 ML Eau De Parfum)';
  const customerEmail = lead.email.trim().toLowerCase();
  const customerPhone = lead.phone?.trim() || 'Not provided';
  const customerName = lead.name?.trim() || 'Interested Customer';

  const subject = `New Restock Slot Lead: ${customerEmail} for ${productName}`;
  const textContent = `
NEW RESTOCK / NEXT SLOT NOTIFICATION REQUEST
--------------------------------------------
Product: ${productName}
Customer Email: ${customerEmail}
Customer Phone: ${customerPhone}
Customer Name: ${customerName}
Source: ${lead.source || 'Website Product Page'}
Time: ${timestamp} IST
  `.trim();

  const htmlContent = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #E8DFD3; border-radius: 12px; background-color: #FAF7F2; color: #110D09;">
      <div style="border-bottom: 2px solid #8C6D42; padding-bottom: 12px; margin-bottom: 20px;">
        <h2 style="margin: 0; color: #110D09; font-size: 20px; text-transform: uppercase; letter-spacing: 1px;">VALCURA Restock Alert</h2>
        <p style="margin: 4px 0 0; color: #8C6D42; font-size: 13px; font-weight: bold;">New customer joined the Priority Waitlist</p>
      </div>
      <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
        <tr>
          <td style="padding: 10px 0; border-bottom: 1px solid #E8DFD3; font-weight: bold; width: 140px; color: #554D45;">Product:</td>
          <td style="padding: 10px 0; border-bottom: 1px solid #E8DFD3; color: #110D09; font-weight: bold;">${escapeHtml(productName)}</td>
        </tr>
        <tr>
          <td style="padding: 10px 0; border-bottom: 1px solid #E8DFD3; font-weight: bold; color: #554D45;">Customer Email:</td>
          <td style="padding: 10px 0; border-bottom: 1px solid #E8DFD3; color: #110D09; font-weight: bold;">${escapeHtml(customerEmail)}</td>
        </tr>
        <tr>
          <td style="padding: 10px 0; border-bottom: 1px solid #E8DFD3; font-weight: bold; color: #554D45;">Customer Mobile:</td>
          <td style="padding: 10px 0; border-bottom: 1px solid #E8DFD3; color: #110D09;">${escapeHtml(customerPhone)}</td>
        </tr>
        <tr>
          <td style="padding: 10px 0; border-bottom: 1px solid #E8DFD3; font-weight: bold; color: #554D45;">Received At:</td>
          <td style="padding: 10px 0; border-bottom: 1px solid #E8DFD3; color: #554D45;">${escapeHtml(timestamp)} IST</td>
        </tr>
      </table>
    </div>
  `;

  const smtp = getSmtpTransporter();
  if (smtp) {
    try {
      await smtp.transporter.sendMail({
        from: `"VALCURA" <${smtp.smtpUser}>`,
        to: recipient,
        replyTo: customerEmail,
        subject,
        text: textContent,
        html: htmlContent,
      });
      return { success: true, method: 'smtp' };
    } catch (err: any) {
      console.error('SMTP email error:', err?.message || err);
    }
  }

  if (process.env.WEB3FORMS_ACCESS_KEY) {
    try {
      const res = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          access_key: process.env.WEB3FORMS_ACCESS_KEY,
          to: recipient,
          subject,
          message: textContent,
          from_name: 'VALCURA Restock Alert',
          customer_email: customerEmail,
          customer_phone: customerPhone,
        }),
      });
      if (res.ok) {
        return { success: true, method: 'web3forms' };
      }
    } catch {
      // Fall through to db-sync
    }
  }

  console.log(`[RESTOCK ALERT SAVED FOR ${recipient}]: Lead ${customerEmail} (Phone: ${customerPhone})`);
  return { success: true, method: 'db-sync' };
}
