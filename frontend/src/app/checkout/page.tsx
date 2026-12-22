"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useCart } from "@/lib/cart-context";
import { api, apiErrorMessage, mediaUrl } from "@/lib/api";
import { useLocalization } from "@/lib/localization-context";
import { auth, isLoggedIn } from "@/lib/auth";
import CouponField from "@/components/CouponField";
import VariantBadge from "@/components/VariantBadge";
import { features } from "@/lib/features-api";
import { Smartphone, CreditCard, Banknote, Lock } from "lucide-react";
import { DEFAULT_PRODUCT_IMAGE } from "@/lib/default-images";

const MEMBER_DISCOUNT_PERCENT = 5;

export default function CheckoutPage() {
  const router = useRouter();
  const { cart, isLoading: cartLoading, refresh: refreshCart } = useCart();
  const { formatPrice } = useLocalization();

  const [step, setStep] = useState<"auth" | "delivery">("auth");
  const [mode, setMode] = useState<"guest" | "member">("guest");
  const [memberTab, setMemberTab] = useState<"login" | "register">("login");

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [newAccount, setNewAccount] = useState({ first_name: "", last_name: "", username: "", email: "", password: "" });
  const [email, setEmail] = useState("");

  const [savedAddresses, setSavedAddresses] = useState<any[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<number | null>(null);

  const [form, setForm] = useState({
    shipping_name: "",
    shipping_phone: "",
    shipping_address: "",
    shipping_city: "",
    payment_method: "mpesa",
  });
  const [mpesaPhone, setMpesaPhone] = useState("");
  const [whatsappUpdates, setWhatsappUpdates] = useState(false);

  const [deliveryCoords, setDeliveryCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [deliveryFee, setDeliveryFee] = useState<number | null>(null);
  const [locationMessage, setLocationMessage] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [discount, setDiscount] = useState(0);
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState("");
  const [authError, setAuthError] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [cardEnabled, setCardEnabled] = useState(false);
  const [mpesaEnabled, setMpesaEnabled] = useState(false);
  const [codEnabled, setCodEnabled] = useState(true);
  const [cardProviders, setCardProviders] = useState<string[]>([]);
  const checkoutTracked = useRef(false);
  const checkoutFinished = useRef(false);

  useEffect(() => {
    features.publicConfig().then((config) => {
      const providers = config.payments.card_providers || [];
      const mpesaAvailable = Boolean(config.payments.mpesa);
      const codAvailable = Boolean(config.payments.cod);
      setCardProviders(providers);
      setCardEnabled(providers.length > 0);
      setMpesaEnabled(mpesaAvailable);
      setCodEnabled(codAvailable);
      setForm((current) => {
        const available = [
          ...(mpesaAvailable ? ["mpesa"] : []),
          ...(providers.length > 0 ? ["card"] : []),
          ...(codAvailable ? ["cod"] : []),
        ];
        return { ...current, payment_method: available.includes(current.payment_method) ? current.payment_method : (available[0] || "") };
      });
    }).catch(() => {
      setCardEnabled(false);
      setMpesaEnabled(false);
      setCodEnabled(false);
      setCardProviders([]);
      setForm((current) => ({ ...current, payment_method: "" }));
    });
    if (isLoggedIn()) {
      setMode("member");
      setStep("delivery");
      auth.me().then(u => {
        setForm(f => ({ ...f, shipping_name: `${u.first_name || ""} ${u.last_name || ""}`.trim(), shipping_phone: u.phone || "" }));
      }).catch(() => {});
      api.addresses().then(r => setSavedAddresses(Array.isArray(r) ? r : r.results || [])).catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (!cart?.items?.length || checkoutTracked.current) return;
    checkoutTracked.current = true;
    api.track("checkout_start", {
      metadata: {
        item_count: cart.items.reduce((sum, item) => sum + item.quantity, 0),
        subtotal: cart.total,
      },
    });
    const abandon = () => {
      if (!checkoutFinished.current) api.track("checkout_abandon");
    };
    window.addEventListener("pagehide", abandon);
    return () => {
      window.removeEventListener("pagehide", abandon);
      abandon();
    };
  }, [cart]);

  if (cartLoading) {
    return <main className="stitch-page flex min-h-[60vh] items-center justify-center bg-white"><p className="text-sm text-[var(--color-stone)]">Loading your bag…</p></main>;
  }

  if (!cart || cart.items.length === 0) {
    return (
      <main className="stitch-page flex min-h-[60vh] items-center justify-center bg-white">
        <div className="text-center">
          <h1 className="mb-2 font-serif text-3xl">Your bag is empty</h1>
          <Link href="/shop" className="text-[11px] uppercase tracking-widest underline">Continue Shopping</Link>
        </div>
      </main>
    );
  }

  const subtotal = parseFloat(cart.total) || 0;
  const memberDiscount = mode === "member" ? Math.round(subtotal * MEMBER_DISCOUNT_PERCENT / 100) : 0;
  const shippingFee = deliveryFee ?? (subtotal > 5000 ? 0 : 250);
  const total = Math.max(0, subtotal - discount - memberDiscount + shippingFee);
  const itemCount = cart.items.reduce((s, i) => s + i.quantity, 0);

  async function handleIdentifyContinue() {
    setAuthError(""); setAuthBusy(true);
    try {
      if (mode === "member") {
        if (memberTab === "login") {
          await auth.login(username, password);
        } else {
          await auth.register(newAccount);
          await auth.login(newAccount.username, newAccount.password);
        }
        setStep("delivery");
        const u = await auth.me();
        setForm(f => ({ ...f, shipping_name: `${u.first_name || ""} ${u.last_name || ""}`.trim(), shipping_phone: u.phone || "" }));
        try { await refreshCart(); } catch {}   // pick up the guest bag merged into the account
        const addr = await api.addresses();
        setSavedAddresses(Array.isArray(addr) ? addr : addr.results || []);
      } else {
        if (!email) { setAuthError("Enter your email"); setAuthBusy(false); return; }
        setStep("delivery");
      }
    } catch (e: any) {
      setAuthError(apiErrorMessage(e, "Authentication failed."));
    } finally {
      setAuthBusy(false);
    }
  }

  function captureDeliveryLocation() {
    setLocationMessage("");
    if (!navigator.geolocation) {
      setLocationMessage("Location is not available in this browser. You can still enter your address manually.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        setDeliveryCoords({ lat, lng });
        features.locationPing(lat, lng).catch(() => {});
        features.deliveryEstimate(lat, lng, subtotal)
          .then((quote) => {
            setDeliveryFee(quote.fee);
            setLocationMessage(`Delivery estimate updated · ${quote.eta}`);
          })
          .catch(() => setLocationMessage("Location saved. Delivery estimate will be confirmed at checkout."));
      },
      () => setLocationMessage("We couldn't access your location. Allow location access or enter your address manually."),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }

  function applyAddress(a: any) {
    setSelectedAddressId(a.id);
    setForm(f => ({ ...f, shipping_name: a.full_name, shipping_phone: a.phone, shipping_address: a.address_line, shipping_city: a.city }));
  }

  async function handlePlaceOrder() {
    setError("");
    if (!form.shipping_name || !form.shipping_phone || !form.shipping_address) {
      setError("Please fill in all delivery fields."); return;
    }
    if (form.payment_method === "mpesa" && !(mpesaPhone || form.shipping_phone).trim()) {
      setError("Enter the M-Pesa number to pay with."); return;
    }
    setPlacing(true);
    try {
      const payload: any = {
        shipping_name: form.shipping_name,
        shipping_phone: form.shipping_phone,
        whatsapp_updates_opt_in: whatsappUpdates,
        shipping_address: form.shipping_address,
        shipping_city: form.shipping_city,
        ...(deliveryCoords ? { shipping_lat: Number(deliveryCoords.lat.toFixed(6)), shipping_lng: Number(deliveryCoords.lng.toFixed(6)) } : {}),
        payment_method: form.payment_method,
        ...(form.payment_method === "mpesa" ? { mpesa_phone: mpesaPhone || form.shipping_phone } : {}),
        coupon_code: couponCode || undefined,
      };
      if (mode === "guest") payload.guest_email = email;
      const order = await api.checkout(payload);
      checkoutFinished.current = true;
      // The order is already committed on the server; a failed cart refresh
      // must not make the shopper think checkout failed and submit twice.
      try { await refreshCart(); } catch {}
      if (form.payment_method === "card") {
        const redirectUrl = order.payment?.redirect_url;
        if (!redirectUrl) throw new Error("The secure card payment page could not be opened. Please try again.");
        window.location.assign(redirectUrl);
        return;
      }
      router.push(`/orders/${order.order_number}`);
    } catch (e: any) {
      setError(apiErrorMessage(e, "Could not place order."));
    } finally {
      setPlacing(false);
    }
  }

  const inputClass = "w-full bg-white border border-[#DCD9D5] px-4 py-3 text-sm outline-none focus:border-black transition placeholder:text-[#747878]";

  return (
    <main className="stitch-page lt-checkout min-h-screen bg-white text-[#1C1B1B]">
      <div className="lt-container py-9 lg:py-14">
        <div className="mb-9 flex items-center justify-between gap-4 border-b border-[#DCD9D5] pb-5">
          <div>
            <p className="mb-2 flex items-center gap-2 text-[10px] uppercase tracking-[.2em] text-[#747878]"><Lock size={12} strokeWidth={1.5} /> Secure Checkout</p>
            <h1 className="font-serif text-3xl sm:text-4xl">Checkout</h1>
          </div>
          <Link href="/cart" className="text-[10px] uppercase tracking-[.16em] underline underline-offset-4">Back to Bag</Link>
        </div>
        <ol aria-label="Checkout progress" className="mb-10 grid grid-cols-3 gap-x-3 gap-y-5 md:grid-cols-6">
          {["Customer", "Address", "Delivery", "Payment", "Review", "Confirmation"].map((label, index) => {
            const activeStep = step === "auth" ? 0 : 1;
            const complete = index < activeStep;
            const active = index === activeStep;
            return (
              <li key={label} className={active || complete ? "border-t-2 border-black pt-3 text-black" : "border-t-2 border-[#DCD9D5] pt-3 text-[#747878]"}>
                <span className="block text-[9px] uppercase tracking-[.16em]">{String(index + 1).padStart(2, "0")}</span>
                <span className="mt-1 block text-[10px] uppercase tracking-[.12em]">{label}</span>
              </li>
            );
          })}
        </ol>
        <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Left — form */}
          <div className="lg:col-span-7">
            {step === "auth" ? (
              <>
                <p className="mb-2 text-[10px] uppercase tracking-[.2em] text-[#747878]">Step 1 of 6</p>
                <h2 className="mb-8 font-serif text-4xl sm:text-5xl">Customer Information</h2>
                <div className="flex gap-6 mb-6 text-sm">
                  <button onClick={() => setMode("guest")} className={`pb-1 border-b-2 ${mode === "guest" ? "border-[#0B0B0B] font-medium" : "border-transparent text-[var(--color-stone)]"}`}>Guest</button>
                  <button onClick={() => setMode("member")} className={`pb-1 border-b-2 ${mode === "member" ? "border-[#0B0B0B] font-medium" : "border-transparent text-[var(--color-stone)]"}`}>Member</button>
                </div>

                {mode === "member" ? (
                  <div className="space-y-3">
                    <div className="flex gap-4 text-sm mb-2">
                      <button onClick={() => setMemberTab("login")} className={memberTab === "login" ? "font-medium" : "text-[var(--color-stone)]"}>Sign In</button>
                      <button onClick={() => setMemberTab("register")} className={memberTab === "register" ? "font-medium" : "text-[var(--color-stone)]"}>Create Account</button>
                    </div>
                    {memberTab === "login" ? (
                      <>
                        <input value={username} onChange={e => setUsername(e.target.value)} placeholder="Username" className={inputClass} />
                        <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Password" className={inputClass} />
                      </>
                    ) : (
                      <>
                        <div className="grid grid-cols-2 gap-3">
                          <input value={newAccount.first_name} onChange={e => setNewAccount({ ...newAccount, first_name: e.target.value })} placeholder="First name" className={inputClass} />
                          <input value={newAccount.last_name} onChange={e => setNewAccount({ ...newAccount, last_name: e.target.value })} placeholder="Last name" className={inputClass} />
                        </div>
                        <input value={newAccount.username} onChange={e => setNewAccount({ ...newAccount, username: e.target.value })} placeholder="Username" className={inputClass} />
                        <input type="email" value={newAccount.email} onChange={e => setNewAccount({ ...newAccount, email: e.target.value })} placeholder="Email" className={inputClass} />
                        <input type="password" value={newAccount.password} onChange={e => setNewAccount({ ...newAccount, password: e.target.value })} placeholder="Password" className={inputClass} />
                        <p className="text-xs text-[var(--color-stone)]">{MEMBER_DISCOUNT_PERCENT}% member discount applied automatically.</p>
                      </>
                    )}
                  </div>
                ) : (
                  <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="Email address" className={inputClass} />
                )}

                {authError && <p className="text-sm text-red-700 mt-3">{authError}</p>}
                <button onClick={handleIdentifyContinue} disabled={authBusy} className="hb hb-primary w-full mt-6">
                  {authBusy ? "Please wait…" : "Continue"}
                </button>
              </>
            ) : (
              <>
                <p className="mb-2 text-[10px] uppercase tracking-[.2em] text-[#747878]">Step 2 of 6</p>
                <h2 className="mb-8 font-serif text-4xl sm:text-5xl">Delivery Address</h2>
                <h2 className="mb-4 border-b border-[#DCD9D5] pb-3 text-[11px] font-medium uppercase tracking-[.16em]">Delivery Address</h2>

                {mode === "member" && savedAddresses.length > 0 && (
                  <div className="mb-6 space-y-2">
                    <p className="text-[11px] uppercase tracking-widest text-[var(--color-stone)] font-medium">Saved Addresses</p>
                    {savedAddresses.map(a => (
                      <button key={a.id} onClick={() => applyAddress(a)} className={`w-full text-left border px-4 py-3 text-sm transition ${selectedAddressId === a.id ? "border-[#0B0B0B] bg-[var(--color-gallery)]" : "border-[#E5E5E5]"}`}>
                        <span className="text-[10px] uppercase tracking-wider text-[var(--color-stone)] mr-2">{a.label}</span>
                        {a.full_name} — {a.address_line}, {a.city}
                      </button>
                    ))}
                  </div>
                )}

                <div className="space-y-3">
                  <input placeholder="Full name" value={form.shipping_name} onChange={e => setForm({ ...form, shipping_name: e.target.value })} className={inputClass} />
                  <input placeholder="Phone number" value={form.shipping_phone} onChange={e => setForm({ ...form, shipping_phone: e.target.value })} className={inputClass} />
                  <label className="flex items-start gap-2 text-xs leading-relaxed text-stone-500">
                    <input type="checkbox" checked={whatsappUpdates} onChange={e => setWhatsappUpdates(e.target.checked)} className="mt-0.5" />
                    <span>Send my order updates on WhatsApp.</span>
                  </label>
                  <input placeholder="Delivery address" value={form.shipping_address} onChange={e => setForm({ ...form, shipping_address: e.target.value })} className={inputClass} />
                  <input placeholder="Town / City" value={form.shipping_city} onChange={e => setForm({ ...form, shipping_city: e.target.value })} className={inputClass} />
                  <div className="flex flex-wrap items-center gap-3">
                    <button type="button" onClick={captureDeliveryLocation} className="border border-[#E5E5E5] rounded-none px-4 py-2 text-xs font-medium hover:border-[#0B0B0B] transition">
                      {deliveryCoords ? "Delivery pin saved" : "Use my location for delivery"}
                    </button>
                    <span className="text-xs text-[var(--color-stone)]">{locationMessage || "Optional — improves live map accuracy."}</span>
                  </div>
                  <CouponField subtotal={subtotal} onApplied={(code, d) => { setCouponCode(code); setDiscount(d); }} />
                </div>

                <div className="mt-8">
                  <p className="text-[11px] uppercase tracking-widest text-[var(--color-stone)] font-medium mb-3">Payment</p>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { value: "mpesa", label: "M-Pesa", icon: Smartphone, disabled: !mpesaEnabled },
                      { value: "card", label: "Visa / Mastercard", icon: CreditCard, disabled: !cardEnabled },
                      { value: "cod", label: "Cash on delivery", icon: Banknote, disabled: !codEnabled },
                    ].map(opt => {
                      const Icon = opt.icon;
                      const active = form.payment_method === opt.value;
                      return (
                        <button key={opt.value} type="button" disabled={opt.disabled} onClick={() => !opt.disabled && setForm({ ...form, payment_method: opt.value })} className={`flex flex-col items-center gap-1.5 border py-3 text-[11px] font-medium uppercase tracking-wide transition ${active ? "border-[#0B0B0B] bg-[#0B0B0B] text-white" : "border-[#E5E5E5]"} ${opt.disabled ? "cursor-not-allowed opacity-45" : "hover:border-stone-400"}`}>
                          {opt.value === "mpesa" ? (
                            <img src="https://safaricom-staging.scanad.com/corporate-upgrade/images/lifeimages/M-PESA-logo-2.png" alt="M-PESA" width={66} height={34} className="h-[30px] w-auto object-contain" />
                          ) : (
                            <Icon size={18} strokeWidth={1.5} />
                          )}
                          {opt.label}
                          {opt.disabled && <span className="text-[9px] normal-case tracking-normal">Currently unavailable</span>}
                          {opt.value === "card" && !opt.disabled && <span className="text-[9px] normal-case tracking-normal">{cardProviders.includes("stripe") ? "Securely via Stripe" : "Securely via Paystack"}</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
                {form.payment_method === "mpesa" ? (
                  <div className="mt-4 space-y-2">
                    <input
                      placeholder="M-Pesa number (defaults to your phone number)"
                      value={mpesaPhone}
                      onChange={e => setMpesaPhone(e.target.value)}
                      inputMode="tel"
                      className={inputClass}
                    />
                    <p className="text-xs text-[var(--color-stone)]">We&apos;ll send an M-Pesa STK Push to this number when you place the order. Check your phone and enter your M-Pesa PIN to complete payment.</p>
                  </div>
                ) : form.payment_method === "card" ? (
                  <p className="mt-3 text-xs text-[var(--color-stone)]">Pay securely with your Visa or Mastercard. {cardProviders.includes("stripe") ? "Checkout is powered by Stripe." : "Checkout is powered by Paystack."} Your card details are entered on the secure payment provider page, not stored by LarkTribe.</p>
                ) : (
                  <p className="mt-3 text-xs text-[var(--color-stone)]">Pay in cash when your order arrives.</p>
                )}

                {!mpesaEnabled && !cardEnabled && !codEnabled && <p className="text-sm text-red-700 mt-4">Checkout is temporarily unavailable. Please contact support.</p>}
                {error && <p className="text-sm text-red-700 mt-4">{error}</p>}

                <button onClick={handlePlaceOrder} disabled={placing || !form.payment_method || (!mpesaEnabled && !cardEnabled && !codEnabled) || !form.shipping_name || !form.shipping_phone || !form.shipping_address} className="hb hb-primary w-full mt-8">
                  {placing ? "Processing…" : form.payment_method === "mpesa" ? `Pay with M-Pesa — ${formatPrice(total)}` : form.payment_method === "card" ? `Pay by card — ${formatPrice(total)}` : `Place Order — ${formatPrice(total)}`}
                </button>
              </>
            )}
          </div>

          {/* Right — summary */}
          <div className="lg:col-span-5">
            <div className="bg-[var(--color-gallery)] border border-[#E5E5E5] p-6 lg:sticky lg:top-24">
              <div className="mb-5 flex items-center justify-between border-b border-[#DCD9D5] pb-4">
                <h2 className="font-serif text-2xl">Order Summary</h2>
                <span className="text-xs text-[var(--color-stone)]">{itemCount} Item{itemCount !== 1 ? "s" : ""}</span>
              </div>
              <div className="space-y-4 max-h-80 overflow-y-auto pr-1">
                {cart.items.map(item => (
                  <div key={item.id} className="flex items-center gap-3">
                    <div className="relative h-16 w-14 shrink-0 overflow-hidden bg-[#F5F3F0]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={mediaUrl(item.image || item.product.image_url || item.product.image) || DEFAULT_PRODUCT_IMAGE} onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = DEFAULT_PRODUCT_IMAGE; }} alt={item.product.name} className="h-full w-full object-contain p-1" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{item.product.name}</p>
                      {item.variant && <VariantBadge color={item.variant.color} size={item.variant.size} />}
                      <p className="text-xs text-[var(--color-stone)]">Qty {item.quantity}</p>
                    </div>
                    <span className="text-sm shrink-0">{formatPrice(item.subtotal)}</span>
                  </div>
                ))}
              </div>
              <div className="mt-6 space-y-2 border-t border-[#DCD9D5] pt-5 text-sm">
                <div className="flex justify-between text-[var(--color-stone)]"><span>Subtotal</span><span>{formatPrice(cart.total)}</span></div>
                {discount > 0 && <div className="flex justify-between text-[var(--color-stone)]"><span>Coupon</span><span>-{formatPrice(discount)}</span></div>}
                {memberDiscount > 0 && <div className="flex justify-between text-[var(--color-stone)]"><span>Member Discount</span><span>-{formatPrice(memberDiscount)}</span></div>}
                <div className="flex justify-between text-[var(--color-stone)]"><span>Delivery</span><span>{shippingFee === 0 ? "Complimentary" : formatPrice(shippingFee)}</span></div>
                <div className="flex justify-between items-baseline pt-3 border-t border-[#E5E5E5] font-medium text-lg">
                  <span className="font-editorial">Total</span>
                  <span className="font-editorial">{formatPrice(total)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}