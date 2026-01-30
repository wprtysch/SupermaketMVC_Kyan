const nodemailer = require('nodemailer');

// Create a transporter using environment variables or a test account
const transporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST || 'smtp.gmail.com',
    port: process.env.EMAIL_PORT || 587,
    secure: process.env.EMAIL_SECURE === 'true' || false,
    auth: {
        user: process.env.EMAIL_USER || '',
        pass: process.env.EMAIL_PASSWORD || ''
    }
});

/**
 * Send an e-receipt to the customer
 * @param {string} email - Customer email address
 * @param {string} orderId - Order ID
 * @param {Array} items - Array of cart items {productName, quantity, price}
 * @param {number} subtotal - Subtotal amount
 * @param {number} tax - Tax amount
 * @param {number} total - Total amount
 */
async function sendEReceipt(email, orderId, items, subtotal, tax, total) {
    try {
        if (!process.env.EMAIL_USER) {
            console.warn('Email service not configured. Skipping receipt send.');
            return { success: false, message: 'Email service not configured' };
        }

        // Build HTML email body
        let itemsHtml = items.map(item => `
            <tr>
                <td style="padding: 10px; border-bottom: 1px solid #ddd;">${item.productName}</td>
                <td style="padding: 10px; border-bottom: 1px solid #ddd; text-align: center;">${item.quantity}</td>
                <td style="padding: 10px; border-bottom: 1px solid #ddd; text-align: right;">$${item.price.toFixed(2)}</td>
                <td style="padding: 10px; border-bottom: 1px solid #ddd; text-align: right;">$${(item.price * item.quantity).toFixed(2)}</td>
            </tr>
        `).join('');

        const htmlBody = `
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="UTF-8">
                <style>
                    body { font-family: Arial, sans-serif; color: #333; }
                    .container { max-width: 600px; margin: 0 auto; padding: 20px; background: #f9f9f9; border-radius: 8px; }
                    .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
                    .content { background: white; padding: 20px; border-radius: 0 0 8px 8px; }
                    .order-id { font-size: 1.2rem; font-weight: bold; color: #667eea; margin: 10px 0; }
                    .order-date { font-size: 0.9rem; color: #666; }
                    table { width: 100%; margin: 20px 0; border-collapse: collapse; }
                    th { background: #f0f0f0; padding: 10px; text-align: left; font-weight: bold; border-bottom: 2px solid #ddd; }
                    .summary { margin-top: 20px; border-top: 2px solid #ddd; padding-top: 10px; }
                    .summary-row { display: flex; justify-content: space-between; padding: 8px 0; }
                    .summary-row.total { font-size: 1.2rem; font-weight: bold; color: #28a745; }
                    .footer { margin-top: 20px; text-align: center; font-size: 0.9rem; color: #666; }
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="header">
                        <h1>Order Receipt</h1>
                    </div>
                    <div class="content">
                        <p>Thank you for your purchase!</p>
                        <div class="order-id">Order ID: ${orderId}</div>
                        <div class="order-date">Date: ${new Date().toLocaleString()}</div>
                        
                        <h3 style="margin-top: 20px;">Items</h3>
                        <table>
                            <thead>
                                <tr>
                                    <th>Product</th>
                                    <th style="text-align: center;">Qty</th>
                                    <th style="text-align: right;">Price</th>
                                    <th style="text-align: right;">Total</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${itemsHtml}
                            </tbody>
                        </table>

                        <div class="summary">
                            <div class="summary-row">
                                <span>Subtotal:</span>
                                <span>$${subtotal.toFixed(2)}</span>
                            </div>
                            <div class="summary-row">
                                <span>Tax (10%):</span>
                                <span>$${tax.toFixed(2)}</span>
                            </div>
                            <div class="summary-row total">
                                <span>Total Paid:</span>
                                <span>$${total.toFixed(2)}</span>
                            </div>
                        </div>

                        <div class="footer">
                            <p>We appreciate your business. Your order will be shipped soon.</p>
                            <p style="margin-top: 20px; font-size: 0.85rem;">If you have any questions, please contact our support team.</p>
                        </div>
                    </div>
                </div>
            </body>
            </html>
        `;

        // Send email
        const result = await transporter.sendMail({
            from: process.env.EMAIL_USER,
            to: email,
            subject: `Order Confirmation - ${orderId}`,
            html: htmlBody
        });

        console.log('E-receipt sent to:', email);
        return { success: true, message: 'E-receipt sent', result };
    } catch (error) {
        console.error('Error sending e-receipt:', error);
        return { success: false, message: 'Failed to send e-receipt', error };
    }
}

/**
 * Send refund notification to the customer
 * @param {string} email - Customer email address
 * @param {string} orderId - Order ID
 * @param {number} refundAmount - Refund amount
 * @param {string} reason - Reason for refund
 */
async function sendRefundNotification(email, orderId, refundAmount, reason) {
    try {
        if (!process.env.EMAIL_USER) {
            console.warn('Email service not configured. Skipping refund notification.');
            return { success: false, message: 'Email service not configured' };
        }

        const htmlBody = `
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="UTF-8">
                <style>
                    body { font-family: Arial, sans-serif; color: #333; }
                    .container { max-width: 600px; margin: 0 auto; padding: 20px; background: #f9f9f9; border-radius: 8px; }
                    .header { background: linear-gradient(135deg, #28a745 0%, #20c997 100%); color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
                    .content { background: white; padding: 20px; border-radius: 0 0 8px 8px; }
                    .order-id { font-size: 1.2rem; font-weight: bold; color: #28a745; margin: 10px 0; }
                    .refund-amount { font-size: 1.5rem; font-weight: bold; color: #28a745; margin: 15px 0; }
                    .info-box { background: #f8f9fa; padding: 15px; border-left: 4px solid #28a745; margin: 20px 0; }
                    .footer { margin-top: 20px; text-align: center; font-size: 0.9rem; color: #666; }
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="header">
                        <h1>✓ Refund Processed</h1>
                    </div>
                    <div class="content">
                        <p>We have processed a refund for your order.</p>
                        <div class="order-id">Order ID: ${orderId}</div>
                        <div class="refund-amount">Refund Amount: $${refundAmount.toFixed(2)}</div>
                        
                        <div class="info-box">
                            <h4 style="margin-top: 0;">Refund Details</h4>
                            <p><strong>Date:</strong> ${new Date().toLocaleString()}</p>
                            <p><strong>Reason:</strong> ${reason || 'N/A'}</p>
                            <p><strong>Processing Time:</strong> 5-10 business days</p>
                        </div>

                        <p style="margin-top: 20px;">
                            The refund will be credited back to your original payment method within 5-10 business days. 
                            The exact timing depends on your bank or card issuer.
                        </p>

                        <div class="footer">
                            <p>If you have any questions about this refund, please contact our support team.</p>
                            <p style="margin-top: 20px; font-size: 0.85rem;">Thank you for your patience and understanding.</p>
                        </div>
                    </div>
                </div>
            </body>
            </html>
        `;

        // Send email
        const result = await transporter.sendMail({
            from: process.env.EMAIL_USER,
            to: email,
            subject: `Refund Processed - Order ${orderId}`,
            html: htmlBody
        });

        console.log('Refund notification sent to:', email);
        return { success: true, message: 'Refund notification sent', result };
    } catch (error) {
        console.error('Error sending refund notification:', error);
        return { success: false, message: 'Failed to send refund notification', error };
    }
}

/**
 * Send gift card email
 * @param {string} recipientEmail - Recipient email address
 * @param {string} recipientName - Recipient name
 * @param {string} code - Gift card code
 * @param {number} amount - Gift card amount
 * @param {string} message - Personal message
 * @param {string} senderName - Sender's name
 */
async function sendGiftCard(recipientEmail, recipientName, code, amount, message, senderName) {
    try {
        if (!process.env.EMAIL_USER) {
            console.warn('Email service not configured. Skipping gift card send.');
            return { success: false, message: 'Email service not configured' };
        }

        const htmlBody = `
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="UTF-8">
                <style>
                    body { font-family: Arial, sans-serif; color: #333; }
                    .container { max-width: 600px; margin: 0 auto; padding: 20px; background: #f9f9f9; }
                    .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0; }
                    .gift-card { background: white; padding: 30px; margin: 0; border-radius: 0 0 8px 8px; text-align: center; }
                    .code { font-size: 2rem; font-weight: bold; color: #667eea; letter-spacing: 2px; padding: 20px; background: #f0f4ff; border-radius: 8px; margin: 20px 0; font-family: 'Courier New', monospace; }
                    .amount { font-size: 1.5rem; color: #28a745; font-weight: bold; margin: 15px 0; }
                    .message-box { background: #fff9e6; padding: 15px; border-left: 4px solid #ffc107; margin: 20px 0; text-align: left; }
                    .btn { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 12px 30px; text-decoration: none; border-radius: 8px; display: inline-block; margin-top: 20px; }
                    .footer { text-align: center; font-size: 0.9rem; color: #999; margin-top: 20px; padding: 20px; }
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="header">
                        <h1>🎁 You've Received a Gift Card!</h1>
                    </div>
                    <div class="gift-card">
                        <h2>Hi ${recipientName || 'there'}!</h2>
                        <p style="font-size: 1.1rem;">${senderName} has sent you a gift card worth</p>
                        <div class="amount">$${amount.toFixed(2)}</div>
                        ${message ? `<div class="message-box"><strong>Personal Message:</strong><br>${message}</div>` : ''}
                        <p style="margin-top: 30px;"><strong>Your Gift Card Code:</strong></p>
                        <div class="code">${code}</div>
                        <p style="color: #666; margin-top: 20px;">Use this code at checkout to redeem your gift card!</p>
                        <a href="${process.env.APP_URL || 'http://localhost:3000'}/giftcards/balance" class="btn">
                            Check Balance
                        </a>
                        <div class="footer">
                            This gift card will expire in 1 year from the date of purchase.<br>
                            For support, contact our customer service team.
                        </div>
                    </div>
                </div>
            </body>
            </html>
        `;

        const mailOptions = {
            from: `"Supermarket Gift Cards" <${process.env.EMAIL_USER}>`,
            to: recipientEmail,
            subject: `🎁 You've Received a $${amount.toFixed(2)} Gift Card!`,
            html: htmlBody
        };

        const info = await transporter.sendMail(mailOptions);
        console.log('Gift card email sent to:', recipientEmail);
        return { success: true, messageId: info.messageId };
    } catch (error) {
        console.error('Error sending gift card email:', error);
        throw error;
    }
}

// Verify transporter connectivity (returns a Promise)
function verifyTransporter() {
    return transporter.verify();
}

module.exports = { sendEReceipt, sendRefundNotification, sendGiftCard, verifyTransporter };
