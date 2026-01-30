# NETS Payment Integration - Implementation Guide

## Overview
Successfully integrated NETS QR payment system into SupermarketAppMVC_CA1. Users can now pay for their cart items using NETS QR code scanning.

## Files Created/Modified

### New Files Created:
1. **services/nets.js** - NETS QR code generation service
2. **views/netsQr.ejs** - QR code display page with real-time payment polling
3. **views/netsTxnSuccessStatus.ejs** - Payment success page
4. **views/netsTxnFailStatus.ejs** - Payment failure page
5. **public/images/netsQrInfo.png** - NETS payment information image (copied from NETSDemo)

### Modified Files:
1. **app.js** - Added:
   - NETS service import
   - axios import for SSE polling
   - `/generateNETSQR` POST route - generates QR code
   - `/nets-qr/success` GET route - handles successful payments and creates orders
   - `/nets-qr/fail` GET route - handles failed payments
   - `/sse/payment-status/:txnRetrievalRef` GET route - Server-Sent Events endpoint for real-time payment status

2. **views/cart.ejs** - Added:
   - "Pay with NETS QR" button
   - Payment method selection section
   - Hidden input for cart total to be sent to NETS

3. **.env** - Added:
   - `NETS_API_KEY` - NETS API key from OPENAPIPAAS
   - `NETS_PROJECT_ID` - NETS Project ID from OPENAPIPAAS

4. **package.json** - Added dependencies:
   - axios (for API calls)
   - uuid (for unique identifiers)

## How It Works

### Payment Flow:
1. **Cart Page**: User views cart and clicks "Pay with NETS QR"
2. **QR Generation**: System sends cart total to NETS API and receives QR code
3. **QR Display**: User sees QR code with 5-minute countdown timer
4. **Real-time Polling**: Frontend connects to SSE endpoint, which polls NETS API every 5 seconds
5. **Payment Status**:
   - If successful: Order is created in database, stock is deducted, user redirected to success page
   - If failed/timeout: User redirected to failure page with option to retry
6. **Order Completion**: On success, order is saved to `orders` and `order_items` tables

### Key Features:
- ✅ Real-time payment status updates via Server-Sent Events (SSE)
- ✅ 5-minute countdown timer for QR code validity
- ✅ Transaction-based stock deduction (with rollback on failure)
- ✅ Automatic order creation after successful payment
- ✅ Payment method tracking (stored as 'NETS' in session)
- ✅ Beautiful, responsive UI with animations
- ✅ Error handling and user-friendly messages

## Environment Configuration

Add these to your `.env` file:
```env
NETS_API_KEY=your_nets_api_key_here
NETS_PROJECT_ID=your_nets_project_id_here
```

Current sandbox credentials are already configured:
- API Key: `m0P78Js0tGaMZCqP2lsH`
- Project ID: `793662d4-4612-48c6-8c1a-90cfdf34a6bf`

## Testing the Integration

1. **Start the server**:
   ```bash
   cd SupermarketAppMVC_CA1
   npm start
   ```

2. **Add items to cart** and navigate to `/cart`

3. **Click "Pay with NETS QR"** button

4. **Test Payment**:
   - Use NETS bank simulator app to scan the QR code
   - Or wait for timeout (5 minutes) to test failure handling

## Technical Details

### SSE Polling Mechanism:
- Polls NETS query API every 5 seconds
- Maximum 60 polls (5 minutes total)
- Automatically closes connection on success/failure
- Handles network errors gracefully

### Order Creation on Success:
- Validates stock availability
- Uses MySQL transactions for atomic updates
- Creates order record with unique Order ID
- Saves order items with product details
- Updates product inventory
- Clears shopping cart
- Stores payment reference for tracking

### Security Considerations:
- Authentication required for all payment routes
- Session-based cart validation
- Stock quantity validation before order completion
- Transaction rollback on any failure
- API keys stored in environment variables

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/generateNETSQR` | Generate NETS QR code for payment |
| GET | `/nets-qr/success` | Handle successful payment |
| GET | `/nets-qr/fail` | Handle failed payment |
| GET | `/sse/payment-status/:txnRetrievalRef` | SSE endpoint for payment polling |

## Dependencies Installed
```json
{
  "axios": "^1.7.9",
  "uuid": "^13.0.0"
}
```

## Next Steps (Optional Enhancements)
- [ ] Add payment history tracking in database
- [ ] Send payment confirmation email
- [ ] Add payment method filter in order history
- [ ] Implement refund functionality
- [ ] Add webhook for backend payment notifications
- [ ] Support multiple payment gateways

## Support
For NETS API documentation and sandbox access:
- Visit: https://sandbox.nets.openapipaas.com/
- Documentation: NETS Developer Portal
