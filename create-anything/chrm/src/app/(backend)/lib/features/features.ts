export const FEATURES = {
  /**
   * "Sign up / Continue with Google" buttons on the join and login pages.
   * When enabled, the buttons send people to GET /api/auth/google?redirect=<path>
   * (to be built: start Supabase OAuth with provider "google", then on the callback
   * set the same httpOnly session cookies as /api/auth/login and create the profile
   * for first-time users). While disabled, the buttons say Google sign-in is coming soon.
   */
  googleAuth: {
    enabled: false,
  },
  card: {
    enabled: true,
  },
  mpesa: {
    enabled: true,
  },
} as const;