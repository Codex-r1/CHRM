"use client";

import { useState } from "react";
import { FEATURES } from "../../(backend)/lib/features/features";
import { buttonClassName } from "./ui";

/** Google's "G" mark, for the sign-in button. */
function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

/**
 * "Sign up with Google" / "Continue with Google". Sends people to /api/auth/google when
 * FEATURES.googleAuth is enabled; until then it explains that Google sign-in is coming.
 */
export default function GoogleAuthButton({ label = "Continue with Google", redirect }: { label?: string; redirect?: string }) {
  const [notice, setNotice] = useState(false);

  const onClick = () => {
    if (!FEATURES.googleAuth.enabled) {
      setNotice(true);
      return;
    }
    const url = new URL("/api/auth/google", window.location.origin);
    if (redirect) url.searchParams.set("redirect", redirect);
    window.location.href = url.toString();
  };

  return (
    <div className="ot-stack" style={{ gap: "var(--space-2)" }}>
      <button type="button" className={buttonClassName({ variant: "outline", size: "lg", block: true })} onClick={onClick}>
        <GoogleMark />
        {label}
      </button>
      {notice && (
        <span className="ot-dense ot-muted" role="status">
          Google sign-in is coming soon. Please use your email for now.
        </span>
      )}
    </div>
  );
}

/** "or" divider between the Google button and the email form. */
export function OrDivider() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)" }} aria-hidden="true">
      <span style={{ flex: 1, height: 1, background: "var(--divider-strong)" }} />
      <span className="ot-caption">or</span>
      <span style={{ flex: 1, height: 1, background: "var(--divider-strong)" }} />
    </div>
  );
}
