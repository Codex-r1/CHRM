// app/api/auth/register/route.ts
// Membership sign-up (name, email, phone, password): validates the form and creates the member (see lib/registration).
import { NextResponse } from "next/server";
import { registerMember } from "@/app/(backend)/lib/registration/service";

export const dynamic = "force-dynamic";

const text = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid request." }, { status: 400 });

    const email = text(body.email, 254).toLowerCase();
    const password = String(body.password ?? "");
    const full_name = text(body.full_name, 120);
    const phone = text(body.phone, 20).replace(/[\s()-]/g, "");

    // Class year, course and country are added later on the member's profile.
    if (!full_name || !email || !password || !phone) {
      return NextResponse.json({ error: "Please fill in all required fields." }, { status: 400 });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
    }
    if (password.length < 8 || password.length > 200) {
      return NextResponse.json({ error: "Password must be at least 8 characters." }, { status: 400 });
    }
    if (!/^(\+?\d{9,15}|0\d{9})$/.test(phone)) {
      return NextResponse.json({ error: "Please enter a valid phone number." }, { status: 400 });
    }
    const result = await registerMember({ email, password, full_name, phone });
    if (!result.ok) return NextResponse.json({ error: result.error, code: result.code }, { status: result.status });

    return NextResponse.json({ success: true, membership_number: result.membershipNumber });
  } catch (err) {
    console.error("Registration error:", err);
    return NextResponse.json({ error: "An unexpected error occurred. Please try again." }, { status: 500 });
  }
}
