/* Policy templates — to be reviewed by the business owner / legal advisor before launch. */

import { RETURN_POLICY } from "@/constants/site";

type Section = { heading: string; body: string[] };

export const privacyPolicy: Section[] = [
  { heading: "Who we are", body: ["Vetrillai Clothing (“we”, “us”) operates this website to sell apparel in India. This policy explains what personal information we collect, why we collect it and the choices you have."] },
  { heading: "Information we collect", body: ["Information you give us: name, email, phone number, shipping address and order details when you create an account, place an order, subscribe to our newsletter or contact us.", "Information collected automatically: device and browser information, pages viewed and items added to your bag, collected through cookies and similar technologies to keep the site working and improve it."] },
  { heading: "How we use it", body: ["To process and deliver orders, provide customer support, send order updates, personalise your experience, prevent fraud, and — only with your consent — send marketing about new collections."] },
  { heading: "Payments", body: ["Online payments are processed by Razorpay. Card, UPI and bank details are entered directly with Razorpay and are never stored on our servers."] },
  { heading: "Sharing", body: ["We share information only with service providers who help us run the store (hosting, payments, courier partners, email delivery) and only as needed to provide their service, or when required by law. We never sell your personal data."] },
  { heading: "Your rights", body: ["You can access, correct or delete your personal information from your account or by writing to us. You can unsubscribe from marketing at any time using the link in our emails."] },
  { heading: "Data retention & security", body: ["We keep order records as required by Indian tax law and other data only as long as needed. We use industry-standard safeguards including encrypted connections."] },
  { heading: "Contact", body: ["For privacy questions, email hello@vetrillai.in."] },
];

export const terms: Section[] = [
  { heading: "Using this site", body: ["By accessing or purchasing from this website you agree to these terms. Please read them along with our Privacy Policy, Shipping Policy and exchange and return policy."] },
  { heading: "Products & colours", body: ["We photograph our pieces in natural light to show them as accurately as possible. Slight variations in colour, print placement and texture are natural for handloom and hand-block printed fabrics and are not defects."] },
  { heading: "Pricing", body: ["All prices are in Indian Rupees and include applicable taxes unless stated otherwise. We reserve the right to correct pricing errors and to cancel orders placed at an incorrect price, with a full refund."] },
  { heading: "Orders", body: ["An order is confirmed once payment is received (or, for Cash on Delivery, once confirmed by our team). We may decline or cancel orders in case of stock unavailability, suspected fraud or delivery restrictions."] },
  { heading: "Exchanges & returns", body: [`${RETURN_POLICY}. Damaged or incorrect items are covered on our exchange and return policy page.`] },
  { heading: "Intellectual property", body: ["All content on this site — including the Vetrillai name, logo, photography and text — belongs to Vetrillai Clothing and may not be used without written permission."] },
  { heading: "Limitation of liability", body: ["To the extent permitted by law, our liability for any claim relating to a product is limited to the amount paid for that product."] },
  { heading: "Governing law", body: ["These terms are governed by the laws of India, with courts in Tamil Nadu having jurisdiction."] },
];

export const shippingPolicy: Section[] = [
  { heading: "Dispatch time", body: ["Our pieces are made in small batches. Orders are dispatched within 10–12 days of confirmation. Priority dispatch moves your order to the front of the current batch."] },
  { heading: "Delivery time", body: ["After dispatch, delivery typically takes 3–5 working days within Tamil Nadu and metro cities, and 5–8 working days elsewhere in India."] },
  { heading: "Shipping charges", body: ["Complimentary shipping on orders above ₹1,999. A flat ₹99 applies to orders below that. Cash on Delivery orders carry a ₹49 handling fee."] },
  { heading: "Tracking", body: ["You'll receive a tracking link by SMS / WhatsApp and email once your order ships. You can also track it from My Account → Orders."] },
  { heading: "Delivery issues", body: ["If your parcel is delayed beyond the estimated window or shows as delivered but hasn't reached you, contact us within 48 hours and we'll raise it with the courier."] },
  { heading: "Exchanges & returns", body: [`${RETURN_POLICY}. Please check your size and address before you order.`] },
];

export const returnPolicy: Section[] = [
  { heading: RETURN_POLICY, body: ["As each piece is made in a limited batch, we do not accept exchanges or returns, including for size, fit, colour or a change of mind. Please check the size guide carefully — we're happy to help with sizing over WhatsApp or Instagram before you order."] },
  { heading: "Damaged or incorrect items", body: ["If your parcel arrives damaged, defective or with the wrong item, email us within 48 hours of delivery with your order number and a continuous unboxing video. Once verified, we'll offer a replacement or a full refund."] },
  { heading: "Condition", body: ["For a damage claim, items must be unworn and unwashed, with their original tags and packaging."] },
  { heading: "Refunds", body: ["Approved refunds are issued to the original payment method within 5–7 working days. For Cash on Delivery orders, refunds are made by bank transfer or UPI."] },
  { heading: "Cancellations", body: ["Orders can be cancelled within 24 hours of placement, before production begins, for a full refund."] },
];
