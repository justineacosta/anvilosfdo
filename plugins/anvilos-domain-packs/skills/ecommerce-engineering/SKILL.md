---
name: ecommerce-engineering
description: >-
  Builds commerce flows correctly: catalogue and pricing, cart, checkout, payments through hosted provider fields,
  server-side money, tax and inventory logic, an explicit order state machine, idempotent payment webhooks, refunds and
  fulfilment. Use for e-commerce product and platform development.
---

# E-commerce Engineering

## Purpose
Take orders and money correctly: the right price, the right stock, exactly one charge per order, and every order traceable from cart to delivery or refund.

## When to use
- Building or changing catalogue, pricing, cart, checkout, payments, orders, refunds or fulfilment.
- Integrating a payment, tax or shipping provider.
- Fixing double charges, overselling or wrong totals.
- Not for e-commerce SEO: use `anvilos-seo:seo-ecommerce`. Not for general provider client mechanics: use `anvilos-integrations:external-service-integration`.

## Method
1. **Model money exactly:** integer minor units (cents) or a decimal type with currency on every amount; never floating point.
2. **Compute prices server-side:** the cart shows prices, but the server recalculates totals, discounts, tax and shipping at checkout from its own data.
3. **Define the order state machine:** for example pending → payment authorised → paid → fulfilled → delivered, with cancelled and refunded branches; transitions are explicit and logged.
4. **Take payments through the provider's hosted fields or checkout,** so card data never touches your servers; create a payment intent with an idempotency key per order attempt.
5. **Trust webhooks plus verification:** mark orders paid from a verified, deduplicated provider webhook (or a confirmed API lookup), never from the browser's redirect alone.
6. **Protect inventory:** reserve stock at checkout with a timeout, decrement in a transaction or with an atomic update, and handle the race when two buyers take the last item.
7. **Handle the unhappy paths:** declined and abandoned payments, partial fulfilment, refunds (full and partial), chargebacks, and price changes between cart and checkout.
8. **Test with the provider's test mode** and published test cards, including 3-D Secure and decline scenarios.

## Decision rules
- **One order attempt, one idempotency key:** retries never create a second charge.
- **The browser is never trusted** for prices, discounts or payment status.
- **PCI scope stays minimal:** hosted fields or checkout, no card numbers in logs or databases.
- **Tax rules come from a tax service or the user's accountant,** not guesses.
- **Refunds go through the provider and the order state machine together.**

## Checklist
- [ ] Money stored exactly, with currency.
- [ ] Totals recomputed on the server.
- [ ] Order state machine explicit and logged.
- [ ] Hosted payment fields; idempotent payment creation.
- [ ] Orders marked paid from verified, deduplicated webhooks.
- [ ] Inventory reservation and race handling.
- [ ] Declines, abandonment, refunds and chargebacks handled and tested in test mode.

## Anti-patterns
- **`price * 1.2` in floating point.**
- **Marking an order paid on the success redirect.**
- **Sending the total from the browser** and charging it.
- **Decrementing stock with read-then-write** outside a transaction.
- **Logging full payment payloads.**

## Verification and evidence
- Test checkout, webhooks, refunds and concurrency via `anvilos-core:delivery-orchestrator`: `evidence run --task <id> --kind test -- <command>`, using provider test mode and test cards.
- Record a concurrency test (two buyers, one item) and a duplicate-webhook test as evidence.
- Live payment configuration and real charges need the user's explicit approval (`approve --op financial --target production --statement "<user's words>"`).

## Example
Checkout for a shop with limited stock: the server recalculates the cart total in cents, reserves stock for 15 minutes, and creates a payment intent with key `order-8812-attempt-1`. The order becomes paid only when the verified `payment_succeeded` webhook arrives; a duplicate webhook is ignored by event ID. A test runs two checkouts for the last item at once: one succeeds, the other gets "out of stock" before payment. Partial refunds update both the provider and the order's refunded amount.

## Handoffs
- Payment webhooks → `anvilos-integrations:webhook-engineering`.
- Schema and transactions → `anvilos-engineering:database-engineering`.
- Security of the payment path → `anvilos-quality:security-engineering`.
- Commerce architecture review → `anvilos-domain-packs:ecommerce-architect`.
