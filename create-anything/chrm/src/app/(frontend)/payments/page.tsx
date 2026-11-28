"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import SiteShell from "../components/site/SiteShell";
import { AutoGrid, Notice, PageIntro, Section } from "../components/site/primitives";
import { Button, ButtonLink, Field, Input, NativeSelect } from "../components/ui";
import { COUNTRIES, ROUTES } from "../content/site";
import type { MembershipFormData } from "../types/member";

const FORM_ID = "membership-form";

const EMPTY_FORM: MembershipFormData = {
  full_name: "",
  email: "",
  phone: "",
  password: "",
  graduation_year: "",
  course: "",
  country: "",
};

/** Numbered form block: "01 Personal details" on the left, fields on the right. */
function FormStep({ index, title, children }: { index: string; title: string; children: ReactNode }) {
  return (
    <AutoGrid min={200} gap="var(--space-6)" className="ot-rule-top">
      <div className="ot-stack" style={{ gap: "var(--space-1)" }}>
        <span className="ot-caption">{index}</span>
        <h2 className="ot-h3">{title}</h2>
      </div>
      <div className="ot-stack ot-span-2" style={{ gap: "var(--space-4)", minWidth: 0 }}>
        {children}
      </div>
    </AutoGrid>
  );
}

/** Free membership sign-up. The account is created at once; the member confirms their email, then logs in. */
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
    if (!form.full_name.trim() || !form.email.trim() || !form.password || !form.phone.trim() || !form.graduation_year || !form.country) {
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
        body: JSON.stringify({ ...form, graduation_year: Number(form.graduation_year) }),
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
              We&rsquo;ve sent a confirmation link to <strong>{done.email}</strong>. Click it to activate your membership, then log in.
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
      <PageIntro eyebrow="Membership" title="Join the Old Turians" lede="Membership is free for every former pupil of St Andrew's School, Turi." />

      <Section spacing="last">
        <AutoGrid min={340} gap="var(--space-12)" style={{ alignItems: "start" }}>
          <form id={FORM_ID} onSubmit={handleSubmit} className="ot-stack ot-span-2" style={{ gap: "var(--space-12)", minWidth: 0 }} noValidate>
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

            <FormStep index="01" title="Personal details">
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
            </FormStep>

            <FormStep index="02" title="Turi and today">
              <AutoGrid min={180} gap="var(--space-4)">
                <Field label="Graduation year" htmlFor="m-year" required>
                  <Input id="m-year" inputMode="numeric" placeholder="e.g. 2004" required pattern="\d{4}" maxLength={4} value={form.graduation_year} onChange={update("graduation_year")} />
                </Field>
                <Field label="Course (optional)" htmlFor="m-course">
                  <Input id="m-course" value={form.course} onChange={update("course")} />
                </Field>
              </AutoGrid>
              <Field label="Country of residence" htmlFor="m-country" required>
                <NativeSelect id="m-country" options={COUNTRIES} placeholder="Select country" required value={form.country} onChange={update("country")} />
              </Field>
            </FormStep>
          </form>

          <aside className="ot-panel ot-panel--lg ot-sticky">
            <div className="ot-stack" style={{ gap: "var(--space-2)" }}>
              <span className="ot-caption">Membership</span>
              <span className="ot-stat">Free</span>
              <span className="ot-dense" style={{ color: "var(--ink-2)" }}>
                For life, for every Old Turian
              </span>
            </div>
            <Button type="submit" form={FORM_ID} size="lg" block loading={loading}>
              {loading ? "Creating your account" : "Join the society"}
            </Button>
            <p className="ot-dense ot-muted">
              Already a member?{" "}
              <Link href={ROUTES.login} className="ot-underline">
                Log in to your account
              </Link>
            </p>
          </aside>
        </AutoGrid>
      </Section>
    </SiteShell>
  );
}
