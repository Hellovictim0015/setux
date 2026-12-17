/** Ready-made policy text, used until the admin writes their own in Admin › Settings › नीतियाँ.
 *  Format: "## Heading" lines, "- " bullet lines, everything else is a paragraph. */
export const SUPPORT_EMAIL = 'techbytexsoftware@gmail.com';
export const SUPPORT_PHONE = '+918827219873';

const contact = `If you have any questions, write to us at ${SUPPORT_EMAIL} or call/WhatsApp ${SUPPORT_PHONE}.`;

export const DEFAULT_POLICIES = {
  privacy: `SetuX ("we", "us") provides mock tests and previous-year question practice for government exams through our website and mobile app. This policy explains what information we collect and how we use it.
## Information we collect
- Your name and WhatsApp/mobile number, which you give us when you log in with an OTP.
- Your email address, if you share it with us or contact us.
- Your test activity: tests attempted, answers, scores and time taken, so that we can show your results and solutions.
- Basic device and app information (such as app version) that helps us fix problems.
- Payment details are entered on Razorpay's secure page. We do not see or store your card, UPI or bank details. We only receive the payment status, order id and payment id.
## How we use your information
- To log you in and keep your account secure.
- To give you access to the exams and tests you have bought and to show your results.
- To process payments, send payment confirmations and answer your support requests.
- To improve the app and to send important service messages (for example OTPs).
## Sharing
We do not sell your personal information. We share it only with service providers who help us run the service (for example Razorpay for payments and our SMS/WhatsApp provider for OTPs), and when the law requires us to.
## Data security and retention
We use reasonable technical measures to protect your data. We keep your information for as long as your account is active or as needed to provide the service and meet legal obligations.
## Your choices
You can delete your account and data yourself at any time from the page /delete-account on our website (mobile number + OTP), or ask us to correct your data by contacting us.
## Contact
${contact}`,

  terms: `By using SetuX (website and app) you agree to these terms.
## Use of the service
- You must log in with your own mobile number. Do not share your account with others.
- Tests, questions and solutions are for your personal use. Copying, reselling or publishing them without our permission is not allowed.
- Do not try to disturb the service, misuse offers or coupons, or access other users' data.
## Purchases
- Paid exams give you access to the tests and papers listed on the exam page. Prices are shown in Indian Rupees (INR) and may change from time to time; the price you pay is the price shown at checkout.
- Access is for the exam you bought and stays on your account. Please read our Payment Policy and Refund & Cancellation Policy before buying.
## Content
We try to keep questions and solutions accurate, but we do not guarantee that they are error-free or that they will match the real exam. Using SetuX does not guarantee success in any exam.
## Changes and suspension
We may update the content, prices, offers or these terms. We may suspend accounts that break these terms.
## Limitation of liability
To the extent allowed by law, SetuX is not liable for indirect or incidental losses arising from the use of the service.
## Contact
${contact}`,

  refund: `We want you to be happy with SetuX. Please read this policy before you buy an exam.
## Digital products
Exams on SetuX are digital products. As soon as you buy, tests and papers are unlocked on your account, so purchases are generally non-refundable and non-cancellable.
## When we refund
- Your payment was deducted but the exam was not unlocked on your account, and we cannot unlock it.
- You were charged more than once for the same exam (the extra amount is refunded).
- A technical problem on our side stopped you from using the paid content and we could not fix it within a reasonable time.
## How to ask for a refund
Write to ${SUPPORT_EMAIL} (or call ${SUPPORT_PHONE}) within 7 days of the payment with your registered mobile number, the exam name and the Razorpay payment id / screenshot. We reply within 2 working days.
## Refund timeline
Approved refunds are sent to the original payment method (card, UPI, net banking or wallet) through Razorpay. It usually takes 5–7 working days to show in your account, depending on your bank.
## Failed payments
If money was deducted for a failed payment, it is automatically returned by your bank/Razorpay, normally within 5–7 working days. If you do not get it, contact us.
## Contact
${contact}`,

  payment: `This policy explains how payments work on SetuX.
## Payment partner
All online payments are processed by Razorpay, a PCI-DSS compliant payment gateway. You can pay using UPI, debit/credit cards, net banking and wallets, as available on the Razorpay checkout page.
## Security
Your card, UPI and bank details are entered only on Razorpay's secure page. SetuX never sees or stores them. Payment confirmation is verified on our server before an exam is unlocked.
## Prices and currency
All prices are in Indian Rupees (INR). The final amount, including any coupon discount, is shown before you pay. No hidden charges are added by us; your bank or payment method may charge its own fees.
## Coupons
A coupon works only if it is active and valid for that exam and user. Each coupon can be used once per user unless stated otherwise. A discount cannot be exchanged for cash.
## After payment
When the payment succeeds, the exam is unlocked on your account right away and you get a confirmation in the app. If it is not unlocked, open the exam page again or contact us with your payment id.
## Failed or pending payments
If a payment fails, you are not charged. If the amount is deducted but the payment shows failed or pending, it is returned automatically by the bank/Razorpay in 5–7 working days. See our Refund & Cancellation Policy for refunds.
## Contact
${contact}`,
} as const;

export type PolicyKey = keyof typeof DEFAULT_POLICIES;
