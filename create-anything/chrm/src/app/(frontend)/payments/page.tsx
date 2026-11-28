"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import SiteShell from "../components/site/SiteShell";
import { Notice, PageIntro, Section } from "../components/site/primitives";
import { Button, ButtonLink, Field, Input } from "../components/ui";
import { ROUTES } from "../content/site";
import type { MembershipFormData } from "../types/member";
import GoogleAuthButton, { OrDivider } from "../components/GoogleAuthButton";


const EMPTY_FORM: MembershipFormData = {
  full_name: "",
  email: "",
  phone: "",
  password: "",
  graduation_year: "",
  course: "",
  country: "",
};

/**
 * Membership sign-up: name, email, phone and password only. Class year, course and country
 * are added later on the member's profile. The account is created at once; the member
 * confirms their email, then logs in.
 */
export default function RegistrationPage() {
  const [form, setForm] = useState<MembershipFormData>(EMPTY_FORM);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ text: string; accountExists?: boolean } | null>(null);
  const [done, setDone] = useState<{ email: string } | null>(null);

  const update = (key: keyof MembershipFormData) => (e: { target: { value: string } }) => {
    setForm((prev) => ({ ...prev, [key]: e.target.value }));
    if (error) setError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.full_name.trim() || !form.email.trim() || !form.password || !form.phone.trim()) {
      setError({ text: "Please fill in all required fields." });
      return;
    }
    if (form.password.length < 8) {
      setError({ text: "Password must be at least 8 characters." });
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ full_name: form.full_name, email: form.email, phone: form.phone, password: form.password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError({ text: data.error || "We couldn't create your account. Please try again.", accountExists: data.code === "account_exists" });
        return;
      }
      setDone({ email: form.email.trim().toLowerCase() });
      setForm(EMPTY_FORM);
    } catch {
      setError({ text: "We couldn't reach the server. Please check your connection and try again." });
    } finally {
      setLoading(false);
    }
  };

  if (done) {
    return (
      <SiteShell>
        <Section spacing="last" style={{ paddingTop: "var(--space-24)" }}>
          <div className="ot-panel ot-panel--lg ot-fade-in" style={{ maxWidth: 520, margin: "0 auto", alignItems: "center", textAlign: "center" }} aria-live="polite">
            <span className="ui-badge ui-badge--success">Almost done</span>
            <h1 className="ot-h2">Check your email</h1>
            <p className="ot-body">
              We&rsquo;ve sent a confirmation link to <strong>{done.email}</strong>. Click it to activate your membership, then log in and
              add your class year and country to your profile.
            </p>
            <p className="ot-dense ot-muted">Can&rsquo;t find it? Check your spam or promotions folder.</p>
            <ButtonLink href={ROUTES.login}>Go to log in</ButtonLink>
          </div>
        </Section>
      </SiteShell>
    );
  }

  return (
    <SiteShell>
      <PageIntro eyebrow="Membership" title="Join the Old Turians" lede="Become part of a distinguished community of Turi alumni worldwide." />

      <Section spacing="last">
        <form onSubmit={handleSubmit} className="ot-stack ot-rule-top" style={{ gap: "var(--space-6)", maxWidth: 640, paddingTop: "var(--space-8)" }} noValidate>
          <div className="ot-stack" style={{ gap: "var(--space-1)" }}>
            <h2 className="ot-h3">Your details</h2>
            <span className="ot-dense ot-muted">You can add your class year, course and country on your profile after you join.</span>
          </div>

          <GoogleAuthButton label="Sign up with Google" redirect={ROUTES.memberDashboard} />
          <OrDivider />

          {error && (
            <Notice tone="danger">
              {error.text}{" "}
              {error.accountExists && (
                <Link href={ROUTES.login} className="ot-underline">
                  Log in
                </Link>
              )}
            </Notice>
          )}

          <Field label="Full name" htmlFor="m-name" required>
            <Input id="m-name" autoComplete="name" required value={form.full_name} onChange={update("full_name")} />
          </Field>
          <Field label="Email address" htmlFor="m-email" required description="We'll send a link to confirm it.">
            <Input id="m-email" type="email" autoComplete="email" required value={form.email} onChange={update("email")} />
          </Field>
          <Field label="Phone number" htmlFor="m-phone" required>
            <Input id="m-phone" type="tel" autoComplete="tel" placeholder="0712 345 678" required value={form.phone} onChange={update("phone")} />
          </Field>
          <Field label="Password" htmlFor="m-pass" required description="At least 8 characters.">
            <Input
              id="m-pass"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              minLength={8}
              required
              value={form.password}
              onChange={update("password")}
              trailing={
                <button
                  type="button"
                  className="ot-dense"
                  style={{ background: "none", border: 0, padding: 0, cursor: "pointer", color: "var(--brand)", fontWeight: 600, fontFamily: "inherit" }}
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              }
            />
          </Field>

          <div className="ot-stack" style={{ gap: "var(--space-3)", alignItems: "flex-start" }}>
            <Button type="submit" size="lg" loading={loading}>
              {loading ? "Creating your account" : "Join the society"}
            </Button>
            <p className="ot-dense ot-muted" style={{ margin: 0 }}>
              Already a member?{" "}
              <Link href={ROUTES.login} className="ot-underline">
                Log in to your account
              </Link>
            </p>
          </div>
        </form>
      </Section>
    </SiteShell>
  );
}
