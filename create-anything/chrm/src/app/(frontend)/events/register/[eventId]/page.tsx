"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useAuth } from "../../../../(backend)/context/auth";
import SiteShell from "../../../components/site/SiteShell";
import { AutoGrid, ImageFrame, Notice, Section } from "../../../components/site/primitives";
import { Button, ButtonLink, Empty, Field, Input, Spinner } from "../../../components/ui";
import { ROUTES } from "../../../content/site";
import type { AlumniEvent } from "../../../types/event";

type Step = "form" | "success";

const longDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

export default function EventRegistrationPage() {
  const params = useParams<{ eventId: string }>();
  const eventId = params?.eventId;
  const { user } = useAuth();

  const [event, setEvent] = useState<AlumniEvent | null>(null);
  const [loading, setLoading] = useState(true);
  const [step, setStep] = useState<Step>("form");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ name: "", email: "", phone: "" });

  useEffect(() => {
    if (user) setForm((prev) => ({ ...prev, name: prev.name || user.user_metadata?.full_name || "", email: prev.email || user.email || "" }));
  }, [user]);

  useEffect(() => {
    if (!eventId) return;
    fetch(`/api/events/${eventId}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setEvent(data && data.id ? { ...data, id: String(data.id) } : null))
      .catch(() => setEvent(null))
      .finally(() => setLoading(false));
  }, [eventId]);

  const update = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((p) => ({ ...p, [key]: e.target.value }));

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    if (!event) return;
    setSubmitting(true);
    setError("");
    const attendee = { attendee_name: form.name, attendee_email: form.email, attendee_phone: form.phone };

    try {
      // Every event is free: RSVP directly.
      const res = await fetch("/api/events/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event_id: event.id, ...attendee }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Your RSVP didn't go through. Please try again.");
      setStep("success");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  /* ── Loading / not found ── */
  if (loading) {
    return (
      <SiteShell>
        <Section spacing="last" style={{ paddingTop: "var(--space-24)", display: "flex", justifyContent: "center", color: "var(--brand)" }}>
          <Spinner size={32} label="Loading event" />
        </Section>
      </SiteShell>
    );
  }
  if (!event) {
    return (
      <SiteShell>
        <Section spacing="last" style={{ paddingTop: "var(--space-16)" }}>
          <Empty title="Event not found" description="It may have ended or been removed." actions={<ButtonLink href={ROUTES.events}>See all events</ButtonLink>} />
        </Section>
      </SiteShell>
    );
  }

  const isFull = !!event.max_attendees && event.current_attendees >= event.max_attendees;
  const isPast = new Date(event.event_date) < new Date(new Date().toDateString());

  /* ── Result / payment screens ── */
  if (step === "success") {
    return (
      <SiteShell>
        <Section spacing="last" style={{ paddingTop: "var(--space-24)" }}>
          <div className="ot-stack ot-fade-in" style={{ maxWidth: 560, margin: "0 auto", alignItems: "center", textAlign: "center", gap: "var(--space-4)" }}>
            <span className="ui-badge ui-badge--success">RSVP confirmed</span>
            <h1 className="ot-display-sm">See you at {event.name}</h1>
            <p className="ot-body">
              {longDate(event.event_date)}
              {event.location ? `, ${event.location}` : ""}. A confirmation email is on its way to {form.email}.
            </p>
            <div style={{ display: "flex", gap: "var(--space-3)", flexWrap: "wrap", justifyContent: "center" }}>
              <ButtonLink href={ROUTES.events} size="lg">
                More events
              </ButtonLink>
              {user && (
                <ButtonLink href={`${ROUTES.memberDashboard}?tab=events`} size="lg" variant="outline">
                  My dashboard
                </ButtonLink>
              )}
            </div>
          </div>
        </Section>
      </SiteShell>
    );
  }

  /* ── Form ── */
  return (
    <SiteShell>
      <Section spacing="intro" style={{ paddingTop: "var(--space-10)" }}>
        <nav className="ot-breadcrumb" aria-label="Breadcrumb" style={{ marginBottom: "var(--space-6)" }}>
          <Link href={ROUTES.events}>Events</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{event.name}</span>
        </nav>
        <AutoGrid min={320} className="ot-intro">
          <div className="ot-stack" style={{ gap: "var(--space-3)" }}>
            <span className="ot-caption">RSVP</span>
            <h1 className="ot-hero">{event.name}</h1>
          </div>
          <dl className="ot-dl" style={{ gridTemplateColumns: "1fr" }}>
            <div>
              <dt>When</dt>
              <dd>{longDate(event.event_date)}</dd>
            </div>
            {event.location && (
              <div>
                <dt>Where</dt>
                <dd>{event.location}</dd>
              </div>
            )}
            {event.max_attendees ? (
              <div>
                <dt>Places</dt>
                <dd>
                  {event.current_attendees} of {event.max_attendees} taken
                </dd>
              </div>
            ) : null}
          </dl>
        </AutoGrid>
      </Section>

      <Section spacing="last">
        <AutoGrid min={340} gap="var(--space-12)" style={{ alignItems: "start" }}>
          <div className="ot-stack ot-span-2" style={{ gap: "var(--space-10)", minWidth: 0 }}>
            {event.image_url && <ImageFrame aspect="wide" src={event.image_url} alt={event.name} />}
            {event.description && (
              <div className="ot-stack" style={{ gap: "var(--space-3)" }}>
                <h2 className="ot-h3">About this event</h2>
                <p className="ot-body-relaxed" style={{ whiteSpace: "pre-line" }}>
                  {event.description}
                </p>
              </div>
            )}

            {isPast || isFull ? (
              <Notice tone="info">{isPast ? "This event has already taken place." : "This event is fully booked."}</Notice>
            ) : (
              <form id="event-form" onSubmit={handleRegister} className="ot-stack ot-rule-top" style={{ gap: "var(--space-6)" }}>
                <h2 className="ot-h3">Your details</h2>
                {error && <Notice tone="danger">{error}</Notice>}
                <AutoGrid min={220} gap="var(--space-4)">
                  <Field label="Full name" htmlFor="ev-name" required>
                    <Input id="ev-name" autoComplete="name" required value={form.name} onChange={update("name")} />
                  </Field>
                  <Field label="Email address" htmlFor="ev-email" required>
                    <Input id="ev-email" type="email" autoComplete="email" required value={form.email} onChange={update("email")} />
                  </Field>
                </AutoGrid>
                <Field label="Phone number" htmlFor="ev-phone" required>
                  <Input id="ev-phone" type="tel" autoComplete="tel" placeholder="0712 345 678" required value={form.phone} onChange={update("phone")} />
                </Field>

              </form>
            )}
          </div>

          <aside className="ot-panel ot-panel--lg ot-sticky">
            <div className="ot-stack" style={{ gap: "var(--space-2)" }}>
              <span className="ot-caption">Entry</span>
              <span className="ot-stat">Free</span>
            </div>
            {!isPast && !isFull && (
              <Button type="submit" form="event-form" size="lg" block loading={submitting}>
                {submitting ? "Sending RSVP" : "RSVP"}
              </Button>
            )}
            {!user && (
              <p className="ot-dense ot-muted">
                Already a member?{" "}
                <Link href={`${ROUTES.login}?redirect=${encodeURIComponent(`/events/register/${event.id}`)}`} className="ot-underline">
                  Sign in
                </Link>{" "}
                to fill in your details.
              </p>
            )}
          </aside>
        </AutoGrid>
      </Section>
    </SiteShell>
  );
}
