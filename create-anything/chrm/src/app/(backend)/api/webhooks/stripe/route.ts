// app/api/webhooks/stripe/route.ts
// Stripe card payments are used for shop orders only (membership and events are free).
import { NextResponse } from "next/server";
export const dynamic = 'force-dynamic';
import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";
import { sendEmail, getMerchandiseEmail } from "@/app/(backend)/lib/email/service";

function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("Missing STRIPE_SECRET_KEY");
  return new Stripe(key, { apiVersion: "2026-08-26.dahlia", typescript: true });
}

function supabaseAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );
}

export async function POST(request: Request) {
  const stripe = getStripe();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!webhookSecret) {
    console.error("Missing STRIPE_WEBHOOK_SECRET");
    return NextResponse.json({ error: "Missing webhook secret" }, { status: 500 });
  }

  const body = await request.text();
  const signature = request.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "Missing signature" }, { status: 400 });

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
  } catch (err: any) {
    console.error("Webhook signature verification failed:", err.message);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const admin = supabaseAdmin();

  try {
    switch (event.type) {
      case "payment_intent.succeeded": {
        const paymentIntent = event.data.object as Stripe.PaymentIntent;
        const metadata = paymentIntent.metadata;

        if (metadata.payment_type !== "merchandise" || !metadata.order_id) {
          console.log("Ignoring non-shop payment intent:", paymentIntent.id);
          break;
        }

        // Stripe can deliver the same event more than once.
        const { data: existing } = await admin
          .from("payments")
          .select("id")
          .eq("checkout_request_id", paymentIntent.id)
          .maybeSingle();
        if (existing) break;

        const { data: inserted, error: insertError } = await admin
          .from("payments")
          .insert({
            user_id: metadata.user_id || null,
            payment_type: "merchandise",
            amount: paymentIntent.amount / 100,
            status: "confirmed",
            description: "Card payment for merchandise order",
            account_reference: paymentIntent.id,
            checkout_request_id: paymentIntent.id,
            merchant_request_id: null,
            receipt_number: paymentIntent.latest_charge as string | null,
            phone: metadata.attendee_phone || null,
            paid_at: new Date().toISOString(),
            confirmed_at: new Date().toISOString(),
            metadata: { stripe_metadata: metadata, order_id: metadata.order_id },
          })
          .select()
          .single();

        if (insertError) {
          console.error("Payment insert failed:", insertError.message);
          return NextResponse.json({ error: "DB insert failed" }, { status: 500 });
        }

        const { error: orderUpdateErr } = await admin
          .from("orders")
          .update({ status: "processing", payment_id: inserted.id, updated_at: new Date().toISOString() })
          .eq("id", metadata.order_id)
          .eq("status", "pending");
        if (orderUpdateErr) console.error("Failed to mark order paid:", orderUpdateErr.message);

        try {
          const { data: order } = await admin.from("orders").select("*").eq("id", metadata.order_id).single();
          const to = order?.customer_email || metadata.attendee_email;
          if (order && to) {
            await sendEmail(getMerchandiseEmail(order.customer_name || metadata.attendee_name || "Customer", to, order));
          }
        } catch (emailErr: any) {
          // The payment already succeeded; a failed email must not fail the webhook.
          console.error("Order email failed:", emailErr.message);
        }
        break;
      }

      case "payment_intent.payment_failed": {
        const paymentIntent = event.data.object as Stripe.PaymentIntent;
        console.log("Payment failed:", paymentIntent.id, paymentIntent.last_payment_error?.message);
        break;
      }

      default:
        console.log(`Unhandled event type: ${event.type}`);
    }

    return NextResponse.json({ received: true });
  } catch (err: any) {
    console.error("Webhook handler error:", err);
    return NextResponse.json({ error: "Webhook handler error" }, { status: 500 });
  }
}
