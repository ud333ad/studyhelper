import { config } from '../config.js';
import { stripe, markPaid } from './ai.js';

export function stripeWebhook(req, res) {
  if (!stripe || !config.stripeWebhookSecret) return res.status(503).end();
  let event;
  try { event = stripe.webhooks.constructEvent(req.body, req.headers['stripe-signature'], config.stripeWebhookSecret); }
  catch (e) { return res.status(400).send(`Webhook error: ${e.message}`); }
  if (event.type === 'checkout.session.completed' && event.data.object.payment_status === 'paid') {
    markPaid(event.data.object.metadata?.job_id);
  }
  res.json({ received: true });
}
