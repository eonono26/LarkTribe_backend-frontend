"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { auth, isLoggedIn, type AuthUser } from "@/lib/auth";
import AccountNav from "@/components/AccountNav";
import MeasurementsCard from "@/components/MeasurementsCard";
import Image from "next/image";
import { api } from "@/lib/api";

export default function AccountProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [form, setForm] = useState({ 
    first_name: "", 
    last_name: "", 
    email: "", 
    phone: "",
    preferred_currency: "KES",
    preferred_language: "en",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [profilePicture, setProfilePicture] = useState<File | null>(null);
  const [profilePicturePreview, setProfilePicturePreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [counts, setCounts] = useState<{ orders: number | null; saved: number | null }>({ orders: null, saved: null });

  useEffect(() => {
    if (!isLoggedIn()) {
      router.push("/login");
      return;
    }
    auth
      .me()
      .then((u) => {
        setUser(u);
        setForm({ 
          first_name: u.first_name || "", 
          last_name: u.last_name || "", 
          email: u.email || "", 
          phone: u.phone || "",
          preferred_currency: u.preferred_currency || "KES",
          preferred_language: u.preferred_language || "en",
        });
        if (u.profile_picture_url) {
          setProfilePicturePreview(u.profile_picture_url);
        }
      })
      .catch(() => setError("Couldn't load your profile."))
      .finally(() => setLoading(false));
  }, [router]);

  useEffect(() => {
    if (!isLoggedIn()) return;
    const len = (r: unknown): number | null =>
      Array.isArray(r) ? r.length : r && typeof r === "object" && "count" in r ? Number((r as { count: number }).count) : null;
    api.myOrders().then((r) => setCounts((c) => ({ ...c, orders: len(r) }))).catch(() => {});
    api.wishlist().then((r) => setCounts((c) => ({ ...c, saved: len(r) }))).catch(() => {});
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setError("");
    
    try {
      let updated;
      
      // If there's a new profile picture, use FormData
      if (profilePicture) {
        const formData = new FormData();
        formData.append('profile_picture', profilePicture);
        formData.append('first_name', form.first_name);
        formData.append('last_name', form.last_name);
        formData.append('email', form.email);
        formData.append('phone', form.phone);
        formData.append('preferred_currency', form.preferred_currency);
        formData.append('preferred_language', form.preferred_language);
        
        updated = await auth.updateMe(formData);
      } else {
        // Otherwise use JSON
        updated = await auth.updateMe(form);
      }
      
      setUser(updated);
      if (updated.profile_picture_url) {
        setProfilePicturePreview(updated.profile_picture_url);
      }
      setProfilePicture(null);
      setSaved(true);
    } catch (err) {
      setError("Couldn't save your changes. Please try again.");
      console.error(err);
    } finally {
      setSaving(false);
    }
  }

  function handleLogout() {
    auth.logout();
    router.push("/");
  }

  function handleProfilePictureChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      setProfilePicture(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setProfilePicturePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  }

  function handleRemoveProfilePicture() {
    setProfilePicture(null);
    setProfilePicturePreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function handleDeleteProfilePicture() {
    if (!confirm("Are you sure you want to remove your profile picture?")) return;
    
    try {
      const updated = await auth.deleteProfilePicture();
      setUser(updated);
      setProfilePicturePreview(null);
      setProfilePicture(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      setSaved(true);
    } catch (err) {
      setError("Couldn't remove profile picture. Please try again.");
      console.error(err);
    }
  }

  return (
    <main className="spatial-atelier min-h-screen bg-white text-[var(--color-ink)]">
      <div className="account-page">
      <p className="t-label-sm text-[var(--color-stone)] mb-6">Private client</p>
      <div className="flex items-center gap-5 mb-8">
        <div className="relative w-16 h-16 rounded-full bg-[var(--color-ink)] text-white overflow-hidden flex items-center justify-center t-title !text-[1.5rem] uppercase shrink-0">
          {user?.profile_picture_url ? <img key={user.profile_picture_url} src={user.profile_picture_url} alt="Profile picture" className="absolute inset-0 h-full w-full object-cover" /> : <span>{(user?.first_name?.[0] || user?.username?.[0] || "?")}{user?.last_name?.[0] || ""}</span>}
        </div>
        <div className="min-w-0">
          <h1 className="t-headline truncate">{user ? `${user.first_name || user.username} ${user.last_name || ""}`.trim() : "My account"}</h1>
          <p className="t-label text-[var(--color-stone)] mt-1">{user ? `@${user.username}` : "\u00A0"}</p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 mb-10">
        <Link href="/account/orders" className="border hair p-5 hover:border-[var(--color-ink)] transition-colors">
          <p className="t-headline">{counts.orders ?? "—"}</p>
          <p className="t-label-sm text-[var(--color-stone)] mt-1">Orders</p>
        </Link>
        <Link href="/account/wishlist" className="border hair p-5 hover:border-[var(--color-ink)] transition-colors">
          <p className="t-headline">{counts.saved ?? "—"}</p>
          <p className="t-label-sm text-[var(--color-stone)] mt-1">Saved</p>
        </Link>
      </div>
      <AccountNav />
      <MeasurementsCard />

      {loading ? (
        <p className="text-stone-400">Loading…</p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5 bg-white border hair p-4 sm:p-8">
          {/* Profile Picture Section */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-5 bg-stone-50 border border-stone-200 rounded-xl">
            <div className="relative w-20 h-20 rounded-full overflow-hidden bg-stone-200 flex-shrink-0">
              {profilePicturePreview ? (
                <Image
                  src={profilePicturePreview}
                  alt="Profile"
                  fill
                  unoptimized
                  className="object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center font-editorial text-2xl text-stone-400">
                  {user?.first_name?.[0] || user?.username?.[0] || "?"}
                </div>
              )}
            </div>
            <div className="flex flex-col gap-2 flex-1">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-xs uppercase tracking-wider bg-white px-4 py-1.5 rounded-full border border-stone-300 hover:border-espresso transition"
                >
                  Upload
                </button>
                {profilePicturePreview && (
                  <>
                    <button
                      type="button"
                      onClick={handleRemoveProfilePicture}
                      className="text-xs uppercase tracking-wider text-stone-500 px-4 py-1.5 rounded-full border border-stone-300 hover:border-espresso transition"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleDeleteProfilePicture}
                      className="text-xs uppercase tracking-wider text-terracotta px-4 py-1.5 rounded-full border border-terracotta/40 hover:bg-terracotta/5 transition"
                    >
                      Remove
                    </button>
                  </>
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleProfilePictureChange}
                className="hidden"
              />
              <p className="text-xs text-stone-400">
                {profilePicture ? "New photo selected" : "JPG, PNG or WEBP, max 5MB"}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              placeholder="First name"
              value={form.first_name}
              onChange={(e) => setForm({ ...form, first_name: e.target.value })}
              className="w-full min-w-0 bg-stone-50 border border-stone-200 rounded-lg px-4 py-3 outline-none focus:bg-white focus:ring-1 focus:ring-espresso text-sm transition"
            />
            <input
              placeholder="Last name"
              value={form.last_name}
              onChange={(e) => setForm({ ...form, last_name: e.target.value })}
              className="w-full bg-stone-100 rounded-none px-4 py-3 outline-none focus:bg-stone-50 focus:ring-1 focus:ring-espresso text-sm"
            />
          </div>
          <input
            type="email"
            placeholder="Email address"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="w-full bg-stone-100 rounded-none px-4 py-3 outline-none focus:bg-stone-50 focus:ring-1 focus:ring-espresso text-sm"
          />
          <input
            placeholder="Phone number"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="w-full bg-stone-100 rounded-none px-4 py-3 outline-none focus:bg-stone-50 focus:ring-1 focus:ring-espresso text-sm"
          />

          {/* Preferences */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <div>
              <label className="text-[11px] uppercase tracking-widest text-stone-500 block mb-1">Currency</label>
              <select
                value={form.preferred_currency}
                onChange={(e) => setForm({ ...form, preferred_currency: e.target.value })}
                className="w-full min-w-0 bg-stone-50 border border-stone-200 rounded-lg px-4 py-3 outline-none focus:ring-1 focus:ring-espresso text-sm"
              >
                <option value="KES">KES - Kenyan Shilling</option>
                {/* <option value="USD">USD - US Dollar</option>
                <option value="EUR">EUR - Euro</option>
                <option value="GBP">GBP - British Pound</option> */}
              </select>
            </div>
            <div>
              <label className="text-[11px] uppercase tracking-widest text-stone-500 block mb-1">Language</label>
              <select
                value={form.preferred_language}
                onChange={(e) => setForm({ ...form, preferred_language: e.target.value })}
                className="w-full bg-stone-100 rounded-none px-4 py-3 outline-none text-sm"
              >
                <option value="en">English</option>
                <option value="sw">Swahili</option>
              </select>
            </div>
          </div>

          {error && <p className="text-sm text-terracotta">{error}</p>}
          {saved && <p className="text-sm text-emerald-700">Saved.</p>}

          <div className="flex flex-col-reverse items-stretch gap-4 pt-3 sm:flex-row sm:items-center">
            <button
              disabled={saving}
              className="px-8 py-3.5 bg-espresso text-stone-50 hover:bg-stone-900 disabled:opacity-40 text-xs uppercase tracking-widest font-semibold transition sm:w-auto"
            >
              {saving ? "Saving…" : "Save Changes"}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="self-center text-xs uppercase tracking-widest text-stone-500 hover:text-terracotta transition sm:self-auto"
            >
              Log Out
            </button>
          </div>
        </form>
      )}
      </div>
    </main>
  );
}