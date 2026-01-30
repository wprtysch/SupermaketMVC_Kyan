# 🎁 Gift Cards Feature - Setup Guide

## Overview
The gift cards feature allows users to purchase digital gift cards, send them via email, check balances, and redeem them at checkout. Gift cards can be used for full or partial payments.

---

## 📋 Setup Instructions

### Step 1: Run Database Migration
First, create the necessary database tables:

```bash
node scripts/createGiftCardsTable.js
```

This will create two tables:
- `gift_cards` - Stores gift card information
- `gift_card_transactions` - Tracks all gift card transactions

### Step 2: Configure Environment Variables
Update your `.env` file with email configuration (if you want email delivery feature):

```env
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your-email@gmail.com
EMAIL_PASSWORD=your-app-password
APP_URL=http://localhost:3000
```

**Note:** For Gmail, you'll need to create an [App Password](https://support.google.com/accounts/answer/185833).

### Step 3: Restart Your Application
```bash
npm start
```

---

## 🎯 Features Implemented

### 1. **Purchase Gift Cards** (`/giftcards/purchase`)
- Choose from preset amounts or enter custom amount ($10 - $1000)
- Option to email directly to recipient
- Add personal message
- Instant generation of unique gift card code
- Beautiful gift card preview

### 2. **Check Balance** (`/giftcards/balance`)
- Public page - no login required
- Enter gift card code to view balance
- See expiry date
- Check if card is expired or fully redeemed

### 3. **My Gift Cards** (`/giftcards/my-cards`)
- View all purchased gift cards
- See current balance, original amount
- Quick copy code button
- Status indicators (Active, Redeemed, Expired)
- Track recipient information

### 4. **Email Delivery**
- Professional HTML email template
- Displays gift card code prominently
- Includes personal message
- Link to check balance
- Sender information

### 5. **Redemption at Checkout**
- Apply gift card code on payment page
- Validates code and checks balance
- Shows available balance
- Can be used with other payment methods
- Partial redemption supported

---

## 🔧 Technical Details

### Database Schema

#### `gift_cards` Table
```sql
- id (INT, Primary Key)
- code (VARCHAR(20), Unique) - Format: GCXXXXXXXXXXXXXXXX
- initialAmount (DECIMAL)
- currentBalance (DECIMAL)
- purchasedBy (INT) - Foreign key to users
- recipientEmail (VARCHAR)
- recipientName (VARCHAR)
- message (TEXT)
- status (ENUM: active, redeemed, expired)
- expiryDate (DATETIME) - 1 year from purchase
- createdAt (TIMESTAMP)
- redeemedAt (DATETIME)
- redeemedBy (INT)
```

#### `gift_card_transactions` Table
```sql
- id (INT, Primary Key)
- giftCardId (INT)
- transactionType (ENUM: purchase, redemption, partial_use)
- amount (DECIMAL)
- balanceBefore (DECIMAL)
- balanceAfter (DECIMAL)
- orderId (VARCHAR)
- userId (INT)
- createdAt (TIMESTAMP)
```

### Code Structure

```
models/
  └── GiftCard.js         # Gift card business logic

controllers/
  └── GiftCardController.js  # Request handlers

views/
  └── giftcard/
      ├── purchase.ejs    # Purchase page
      ├── success.ejs     # Success confirmation
      ├── balance.ejs     # Balance checker
      └── myGiftCards.ejs # User's gift cards

utils/
  └── emailService.js     # Email sending (updated)

scripts/
  └── createGiftCardsTable.js  # Database migration
```

---

## 🚀 Usage Examples

### Purchasing a Gift Card
1. Navigate to `/giftcards/purchase`
2. Select amount or enter custom amount
3. Choose delivery method:
   - **Self**: You'll receive the code immediately
   - **Email**: Recipient gets email with code
4. Fill in recipient details (if emailing)
5. Add optional personal message
6. Click "Purchase Gift Card"
7. Code is displayed on success page

### Checking Balance
1. Go to `/giftcards/balance`
2. Enter gift card code
3. View current balance and expiry date

### Using at Checkout
1. Add items to cart
2. Proceed to payment
3. Enter gift card code in "Have a Gift Card?" section
4. Click "Apply"
5. Gift card balance is validated
6. Complete payment with remaining amount (if any)

---

## 🎨 Customization

### Change Gift Card Code Format
In `models/GiftCard.js`:
```javascript
static generateCode() {
  const prefix = 'GC';  // Change prefix here
  const randomPart = crypto.randomBytes(8).toString('hex').toUpperCase();
  return `${prefix}${randomPart}`;
}
```

### Change Expiry Period
In `models/GiftCard.js`, in the `create()` method:
```javascript
const expiryDate = new Date();
expiryDate.setFullYear(expiryDate.getFullYear() + 1); // Change to 2 for 2 years
```

### Change Min/Max Amounts
In `views/giftcard/purchase.ejs`:
```html
<input type="number" name="amount" min="10" max="1000" ...>
```

---

## 🔐 Security Features

- ✅ Unique, randomly generated codes (16 characters)
- ✅ Code validation before redemption
- ✅ Balance verification
- ✅ Expiry date checking
- ✅ Transaction logging
- ✅ Status tracking (active/redeemed/expired)
- ✅ User authentication required for purchase
- ✅ Public balance checking (no login needed)

---

## 🧪 Testing

### Test Scenarios

1. **Purchase Flow**
   ```
   - Purchase gift card with $50
   - Verify code is generated
   - Check if code appears in "My Gift Cards"
   ```

2. **Email Delivery**
   ```
   - Purchase with email option
   - Verify recipient receives email
   - Check if personal message is included
   ```

3. **Balance Check**
   ```
   - Check balance of new card
   - Should show full amount
   - Verify expiry date is 1 year ahead
   ```

4. **Redemption**
   ```
   - Add items to cart ($30 total)
   - Apply $50 gift card
   - Should pay with gift card only
   - Remaining balance: $20
   ```

5. **Partial Use**
   ```
   - Cart total: $70
   - Gift card balance: $50
   - Pay $50 with gift card
   - Pay remaining $20 with another method
   - Gift card should be fully redeemed
   ```

---

## 📱 Navigation

The gift card feature is accessible from:
- **Main Navigation** (for logged-in users): "Gift Cards" menu item
- **Direct URLs**:
  - `/giftcards/purchase` - Purchase page
  - `/giftcards/balance` - Balance checker
  - `/giftcards/my-cards` - My gift cards
- **Payment Page**: Gift card input field

---

## 🐛 Troubleshooting

### Database Errors
**Error:** "Table 'gift_cards' doesn't exist"
**Solution:** Run the migration script:
```bash
node scripts/createGiftCardsTable.js
```

### Email Not Sending
**Error:** "Email service not configured"
**Solution:** 
1. Check `.env` file has EMAIL_USER and EMAIL_PASSWORD
2. For Gmail, create an App Password
3. Verify SMTP settings are correct

### Gift Card Not Validating
**Issue:** "Invalid or expired gift card"
**Check:**
1. Code is entered correctly (case-insensitive)
2. Gift card hasn't expired
3. Balance is greater than 0
4. Status is 'active'

---

## 🎁 Integration with Payment Methods

To integrate gift card redemption with your payment methods:

1. **In your payment processing route**, add:
```javascript
const giftCardCode = req.body.giftCardCode || req.session.giftCardCode;

if (giftCardCode) {
  const giftCardResult = await processGiftCardPayment(
    giftCardCode, 
    total, 
    userId, 
    orderId
  );
  
  if (giftCardResult.used) {
    total -= giftCardResult.amount;
    // Update order with gift card info
  }
}
```

2. **Helper function is already added** in `app.js`:
```javascript
async function processGiftCardPayment(giftCardCode, amount, userId, orderId)
```

---

## 📊 Admin Features (Future Enhancement)

Consider adding:
- View all gift cards
- Search by code or recipient
- Deactivate/expire gift cards manually
- Generate bulk gift cards
- Gift card sales reports
- Most popular amounts analytics

---

## 🎉 You're All Set!

Your gift card feature is now fully implemented. Users can:
- 🎁 Purchase gift cards
- 📧 Send them via email
- 💰 Check balances
- 🛒 Use them at checkout
- 📱 Manage their cards

For support or questions, refer to the code documentation in:
- `models/GiftCard.js`
- `controllers/GiftCardController.js`

---

## 📝 License & Credits

This gift card feature was implemented as part of the Supermarket App MVC CA2 project.
