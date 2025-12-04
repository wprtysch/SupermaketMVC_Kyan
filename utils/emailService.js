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

// Verify transporter connectivity (returns a Promise)
function verifyTransporter() {
    return transporter.verify();
}

module.exports = { sendEReceipt, verifyTransporter };
