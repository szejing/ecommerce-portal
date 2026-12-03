# Staff-created appointments

Date — 2026-12-03

Status — Design for review. Product decisions agreed in conversation. Implementation pending design approval.

## Intent

Staff can book a customer on the spot from Appointments, using a flow familiar from New sale with an additional date and time selection. A successful booking creates a linked open Order and immediately reserves and confirms the Appointment. Staff can accept any payment amount from zero through the full outstanding amount.

## Agreed behavior

- Add New appointment to the Appointments page and open a dedicated creation page.
- Support customer lookup and manual entry. Require name and valid mobile with dial code. Email is optional.
- Select a service, its required variant, quantity, date, and available time. Use customer booking availability and recheck it on submission.
- Create an Appointment linked to an Order. Staff creation immediately claims the slot and confirms the Appointment, including when no money is collected or a payment link remains unpaid.
- Default the amount to the configured appointment deposit. Staff can edit the collection amount from zero to the full outstanding balance.
- Support actual Cash or Bank Transfer collection and an online payment link for the chosen positive amount.
- Show a QR code and Copy link for the generated payment link.
- Send the existing appointment confirmation email when the customer has an email address. Show actual received and outstanding amounts accurately.

## Approaches

The agreed approach uses a dedicated staff booking page patterned on New sale, backed by the existing Order and Appointment lifecycle. This preserves appointment history, balance collection, rescheduling, and completion rules while providing the staff-specific immediate confirmation rule.

Extending the Counter Sale operation would couple booking to full payment and immediate order completion. Counter Sale also rejects services today. Its customer lookup and visual patterns can be reused where their contracts fit.

Creating an isolated calendar appointment would require additional money and customer-history integration. The user selected a linked Order.

## Screen and interaction

Use the Portal's existing Nuxt UI components, semantic colors, icons, spacing, phone input, and programmatic catalogue/customer overlays. Use a compact responsive page with visible labels, inline errors, a clear Back action, and a primary action reachable on mobile without obscuring focused fields.

Proposed page sequence, chosen by the designer for review

1. Service and customer. Choose one bookable service and required variant, edit quantity, then find or enter the customer.
2. Date and time. Choose a date and available slot. Display the end time from the service duration. Changing the service or date clears an incompatible time selection.
3. Review and payment. Show service, customer, date/time, total price, configured deposit, amount to collect, and expected remaining balance. Explain that staff confirmation reserves the slot immediately.
4. Result. Show Confirmed, the appointment reference, linked Order, received amount, and outstanding balance. Positive online collection opens the QR flow with Copy link. Provide Open appointment and Open order actions.

At zero collection, use Create appointment. For a positive amount, offer Record payment or Generate payment link. The cash/bank action explicitly records money received. A generated link remains unpaid until the backend confirms receipt.

## Domain and lifecycle

A Staff-created Appointment is an appointment accepted on a customer's behalf by authorized merchant staff. Acceptance reserves its slot immediately and permits payment to remain outstanding.

This is an explicit exception to the customer booking deposit gate. Preserve the configured Agreed Appointment Deposit snapshot and the full agreed service price. The edited amount controls the receipt or Payment Request. It does not change the service price or fabricate received money.

Persist the staff origin and accepting actor so later lifecycle processing can recognize the authorized deposit exception. Validate that origin on the authenticated server path. Customer checkout cannot set it. Existing bookings retain their established behavior when the new origin is absent.

Example for a RM100 service with RM20 configured deposit

| Staff choice | Appointment | Received | Outstanding |
| --- | --- | --- | --- |
| Collect RM0 | Confirmed, slot claimed | RM0 | RM100 |
| Record RM10 received | Confirmed, slot claimed | RM10 | RM90 |
| Record RM100 received | Confirmed, slot claimed | RM100 | RM0 |
| Generate RM30 payment link | Confirmed, slot claimed | RM0 until receipt | RM100 until receipt |

Payment receipt against that RM30 request updates received to RM30 and outstanding to RM70. Successful service completion continues to require full payment under the existing appointment rules. Later payment events must preserve confirmation and avoid another confirmation email.

## Backend boundaries

Provide authenticated staff booking quote and create operations with merchant scope and existing merchant admin/staff authorization conventions. Derive prices, taxes, duration, deposit snapshot, and total on the server. Reuse existing cart pricing, Order Intake, payment recording, Payment Request, and slot-claim logic where their contracts permit.

Use one appointment and one service line per Order, with quantity permitted by the existing booking model. Quantity follows existing duration semantics. Staff assignment continues through its existing authorized workflow. These are implementation scope choices based on the current booking model.

Reuse the customer availability source and enforce the same applicable off-day and operating-hour constraints on submission. Current implementations split some schedule restrictions between storefront and server, so verify parity before treating the availability endpoint alone as sufficient. Preserve the existing merchant-wide scheduling scope.

Claim the slot and persist the Order/Appointment consistently under the existing scheduling lock. Reject a conflicting submission with a clear time-selection error. Refresh availability and preserve the other entered data. A failed claim must leave no recorded receipt or committed booking.

Use a stable submission identifier to make retries return the same booking and prevent duplicate receipts or claims. If an external payment-link operation fails after booking succeeds, retain the confirmed booking, show its reference, and allow link generation to retry against the same Order. Email delivery failure similarly permits retry against the saved booking.

## QR and notifications

Use the existing payment provider checkout URL preference and QR modal conventions. A payment request must represent the exact chosen amount and be validated by the existing backend payment path. For partial collection, detect settlement of that request rather than waiting for the whole Order's outstanding balance to reach zero. Stop polling on close, settlement, or the existing timeout. Closing the QR leaves the appointment confirmed.

Send appointment confirmation once after successful creation, using the existing template and customer Order link. Show accurately received money and remaining balance. Use existing notification gates and delivery conventions while ensuring the staff-confirmed event reaches the confirmation sender. Reuse existing bell and admin alert policies, which remain independent from customer confirmation.

## Verification

Exercise normal entry from Appointments through creation and opening the saved appointment. Cover manual and existing customers, required variants, valid/invalid phones, zero collection, below-deposit collection, deposit collection, full collection, and partial payment links.

Verify two submissions competing for one slot, retry after a lost response, payment-link failure after creation, and confirmation delivery failure. Verify callback replay does not duplicate payment or confirmation. Check existing customer deposit gating and Counter Sale behavior for regression.

Check mobile and desktop layouts, keyboard date/time selection, accessible labels and errors, loading and empty availability, light/dark themes, and QR close/timeout/settlement. Run repository checks appropriate to touched code during implementation.

## Implementation discretion and review

The proposed step grouping, route name, internal origin representation, submission identifier storage, and reuse boundaries are engineering choices. Prefer small changes and existing abstractions. Schema changes, if required, use explicit SQL migrations and the project's migration conventions.

This design supersedes the Appointments Day Ops design's exclusion of appointment creation. It adds a staff-specific exception to the original appointment deposit design's slot-claim timing. Record that exception in an ADR and add the resolved domain term to the glossary during implementation.
