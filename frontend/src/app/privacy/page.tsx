const SECTIONS = [
  {
    title: "1. Information we collect",
    body: "We collect account details, order and delivery information, and shopping activity such as product views, searches, wishlist activity and cart actions. If you choose to use AI virtual try-on, you provide a selfie and a full-body photo. If you choose Use my location, your device shares location coordinates for delivery estimates and nearby recommendations.",
  },
  {
    title: "2. How we use your data",
    body: "We use information to process orders and payments, estimate delivery, provide customer support, improve search, recommend products, protect accounts and understand aggregate shopping trends. Location analytics stores the resolved city; a precise delivery pin is attached to an order only when you choose to share it.",
  },
  {
    title: "3. Service providers",
    body: "Payment details are processed by the selected payment provider, including Stripe for hosted card checkout and M-Pesa for mobile money. AI try-on photos are sent to FASHN only after you consent. Unmatched support questions may be sent to Google Gemini when the AI assistant is enabled. Marketing pixels from Meta and TikTok load only after you grant marketing consent. These providers process data under their own privacy terms.",
  },
  {
    title: "4. AI virtual try-on",
    body: "The first try-on uses your selfie and full-body photo to create a reusable avatar, then generates a product preview. LarkTribe does not save the original uploaded photos in its application database. The generated avatar and preview are hosted by the AI provider and may expire after a limited period. Your avatar is reused for subsequent try-ons for up to two days.",
  },
  {
    title: "5. Location and delivery",
    body: "We do not request background location tracking. The website or app asks for location only after you tap Use my location. City-level analytics is used for nearby recommendations. If you attach a delivery pin to an order, the coordinates are stored with that order so the courier can fulfil it. You can continue shopping without sharing location by entering your address manually.",
  },
  {
    title: "6. Marketing and social links",
    body: "Meta and TikTok advertising pixels are activated only after you accept marketing cookies. You can change your choice at any time using Cookie settings in the footer. WhatsApp click-to-chat opens the WhatsApp app or website. Transactional order updates are sent only if you explicitly opt in at checkout; messages are processed by WhatsApp under its privacy terms.",
  },
  {
    title: "7. Your choices",
    body: "You can update your account details, manage notification preferences and marketing consent, and request account data deletion by contacting support. You may decline location access and still browse and place an order using a manually entered delivery address.",
  },
  {
    title: "8. Data security",
    body: "We use encryption in transit and restrict access to personal data on a need-to-know basis. No online platform can guarantee absolute security, so please use a strong, unique password.",
  },
  {
    title: "9. Changes to this policy",
    body: "We will update this page when our practices change materially. Significant changes will also be communicated through the storefront or app.",
  },
];

export default function PrivacyPage() {
  return (
    <main className="spatial-atelier page-shell py-12 lg:py-16 max-w-3xl">
      <h1 className="font-editorial text-4xl sm:text-5xl font-normal tracking-tight mb-3">Privacy policy</h1>
      <p className="text-sm text-neutral-500 mb-8">Last updated November 2026</p>

      <div className="space-y-6 text-sm leading-relaxed text-neutral-700">
        {SECTIONS.map((s) => (
          <section key={s.title}>
            <h2 className="font-editorial text-xl font-normal text-[var(--color-ink)] mb-2">{s.title}</h2>
            <p>{s.body}</p>
          </section>
        ))}
      </div>
    </main>
  );
}
