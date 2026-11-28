// lib/registration/service.ts
// Free member sign-up. Membership costs nothing: the account, profile and membership are
// created straight away, and the member logs in once they have confirmed their email.
import { escapeHtml } from '@/app/(backend)/lib/security/html';
import { supabaseAdmin } from '@/app/(backend)/lib/supabase/admin';
import { sendEmail } from '@/app/(backend)/lib/email/service';

export interface SignupInput {
  email: string;
  password: string;
  full_name: string;
  phone: string;
  graduation_year: number;
  course: string | null;
  country: string;
}

export function formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Next membership number: one more than the highest numeric one so far (first is 100001). */
async function nextMembershipNumber(): Promise<string> {
  const { data } = await supabaseAdmin()
    .from('profiles')
    .select('membership_number')
    .not('membership_number', 'is', null)
    .order('membership_number', { ascending: false })
    .limit(1)
    .maybeSingle();
  const last = parseInt(data?.membership_number ?? '', 10);
  return Number.isFinite(last) ? String(last + 1) : '100001';
}

function appUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || '').replace(/\/$/, '');
}

export function getConfirmEmail(name: string, membershipNumber: string, email: string, confirmUrl: string) {
  return {
    to: email,
    subject: 'Confirm your email to join the Old Turians Society',
    html: `
      <!DOCTYPE html>
      <html>
      <body style="font-family: Georgia, serif; color: #1B3A6B; margin: 0;">
        <div style="max-width: 600px; margin: 0 auto; padding: 40px;">
          <div style="border-bottom: 4px solid #C9A84C; padding-bottom: 20px;">
            <h1 style="font-family: Georgia, serif; color: #1B3A6B;">Welcome to the Old Turians Society</h1>
          </div>
          <div style="padding: 30px 0;">
            <h2>Dear ${escapeHtml(name)},</h2>
            <p>Thank you for joining. Your membership number is <strong>${escapeHtml(membershipNumber)}</strong>.</p>
            <p>Please confirm your email address to activate your account:</p>
            <p>
              <a href="${escapeHtml(confirmUrl)}" style="display: inline-block; padding: 12px 30px; background: #1B3A6B; color: #ffffff; text-decoration: none; font-weight: bold;">
                Confirm my email
              </a>
            </p>
            <p style="font-size: 13px; color: #555;">If you didn't sign up, you can ignore this email.</p>
            <p>Warm regards,<br><strong>The Old Turians Society</strong></p>
          </div>
          <div style="border-top: 1px solid #ddd; padding-top: 20px; font-size: 12px; color: #666;">
            <p>St Andrew's School, Turi · Seeking the Highest since 1931</p>
          </div>
        </div>
      </body>
      </html>
    `,
  };
}

export type SignupResult =
  | { ok: true; membershipNumber: string }
  | { ok: false; status: number; code: string; error: string };

/**
 * Creates an unconfirmed account (Supabase sign-up link), the member's profile and
 * membership, then emails the confirmation link. Anything that fails is rolled back so
 * the person can simply try again.
 */
export async function registerMember(input: SignupInput): Promise<SignupResult> {
  const admin = supabaseAdmin();
  const email = input.email.toLowerCase().trim();

  const { data: existing } = await admin.from('profiles').select('id').eq('email', email).maybeSingle();
  if (existing) {
    return { ok: false, status: 409, code: 'account_exists', error: 'This email is already registered. Please log in instead.' };
  }

  const redirectTo = appUrl() ? `${appUrl()}/login?confirmed=1` : undefined;
  const { data: link, error: linkError } = await admin.auth.admin.generateLink({
    type: 'signup',
    email,
    password: input.password,
    options: {
      redirectTo,
      data: { full_name: input.full_name, phone: input.phone, graduation_year: input.graduation_year, course: input.course, country: input.country },
    },
  });
  if (linkError || !link?.user) {
    const taken = /already|registered|exists/i.test(linkError?.message || '');
    if (!taken) console.error('Sign-up link failed:', linkError?.message);
    return taken
      ? { ok: false, status: 409, code: 'account_exists', error: 'This email is already registered. Please log in instead.' }
      : { ok: false, status: 500, code: 'signup_failed', error: "We couldn't create your account. Please try again." };
  }

  const userId = link.user.id;
  const rollback = async () => {
    await admin.from('memberships').delete().eq('user_id', userId);
    await admin.from('profiles').delete().eq('id', userId);
    await admin.auth.admin.deleteUser(userId).catch(() => undefined);
  };

  try {
    const membershipNumber = await nextMembershipNumber();
    const profile = {
      id: userId,
      email,
      full_name: input.full_name,
      graduation_year: input.graduation_year,
      course: input.course,
      country: input.country,
      role: 'member',
      status: 'active',
      is_active: true,
      membership_number: membershipNumber,
    };
    // The schema names the column phone_number; older databases used phone.
    let { error: profileError } = await admin.from('profiles').insert({ ...profile, phone_number: input.phone });
    if (profileError?.code === '42703') ({ error: profileError } = await admin.from('profiles').insert({ ...profile, phone: input.phone }));
    if (profileError) {
      throw new Error(profileError.code === '23505' ? 'duplicate' : profileError.code === '23514' ? 'bad_phone' : profileError.message);
    }

    // Membership is free and does not expire.
    const { error: membershipError } = await admin.from('memberships').insert({
      user_id: userId,
      start_date: formatDate(new Date()),
      expiry_date: '9999-12-31',
      is_active: true,
    });
    if (membershipError) throw new Error(membershipError.message);

    // Send our own branded confirmation email; fall back to Supabase's email if that fails.
    const confirmUrl = link.properties?.action_link;
    let sent = false;
    if (confirmUrl) {
      try {
        await sendEmail(getConfirmEmail(input.full_name, membershipNumber, email, confirmUrl));
        sent = true;
      } catch (emailError: any) {
        console.error('Branded confirmation email failed, falling back to Supabase:', emailError?.message);
      }
    }
    if (!sent) {
      const { error: resendError } = await admin.auth.resend({ type: 'signup', email, options: { emailRedirectTo: redirectTo } });
      if (resendError) throw new Error('confirmation email failed: ' + resendError.message);
    }

    return { ok: true, membershipNumber };
  } catch (err: any) {
    console.error('Sign-up failed, rolling back:', err?.message);
    await rollback();
    if (err?.message === 'bad_phone') {
      return { ok: false, status: 400, code: 'bad_phone', error: 'Please enter a Kenyan phone number such as 0712 345 678.' };
    }
    if (err?.message === 'duplicate') {
      return { ok: false, status: 409, code: 'phone_taken', error: 'This phone number is already registered to another member.' };
    }
    return { ok: false, status: 500, code: 'signup_failed', error: "We couldn't create your account. Please try again." };
  }
}
