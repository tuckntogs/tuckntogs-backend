/*
  This code runs on Render's secure server. 
  It hides your sensitive Cashfree Secret Keys from the public.
*/

const express = require('express');
const cors = require('cors');
const axios = require('axios');

const app = express();

// Enables your HTML storefront to securely communicate with this backend
app.use(cors());
app.use(express.json());

// Load keys securely from Render Environment Variables
const APP_ID = process.env.CASHFREE_APP_ID;
const SECRET_KEY = process.env.CASHFREE_SECRET_KEY;
const ENVIRONMENT = process.env.CASHFREE_ENV || 'SANDBOX'; // 'PRODUCTION' for real money, 'SANDBOX' for testing

const BASE_URL = ENVIRONMENT === 'PRODUCTION' 
    ? 'https://api.cashfree.com/pg' 
    : 'https://sandbox.cashfree.com/pg';

// Secure endpoint called by your storefront when checkout is clicked
app.post('/create-order', async (req, res) => {
    try {
        const { orderId, amount, phone, name } = req.body;

        if (!APP_ID || !SECRET_KEY) {
            return res.status(500).json({ error: "Missing Cashfree API keys on backend. Please configure environment variables." });
        }

        const requestData = {
            order_id: orderId,
            order_amount: amount,
            order_currency: "INR",
            customer_details: {
                customer_id: phone.replace(/[^0-9]/g, '') || "customer_" + Date.now(),
                customer_phone: phone,
                customer_name: name || "Customer"
            },
            order_meta: {
                // Return URL required by Cashfree (we handle verification directly inside the app, but this must be set)
                return_url: "https://your-website.com/payment-success?order_id={order_id}"
            }
        };

        const response = await axios.post(`${BASE_URL}/orders`, requestData, {
            headers: {
                'x-api-version': '2023-08-01',
                'x-client-id': APP_ID,
                'x-client-secret': SECRET_KEY,
                'Content-Type': 'application/json'
            }
        });

        // Send the secure payment session token back to your storefront
        res.json({ payment_session_id: response.data.payment_session_id });

    } catch (error) {
        console.error("Cashfree API Error:", error.response ? error.response.data : error.message);
        res.status(500).json({ error: "Failed to create payment session" });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Secure Cashfree backend running on port ${PORT}`));
