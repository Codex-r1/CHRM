// app/api/payments/stk-push/route.ts
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { mpesaService } from '../../../lib/mpesa/service';
import { supabaseAdmin } from '../../../lib/supabase/admin';
import { randomBytes } from 'crypto';

/**
 * Works out what to charge from the database, never from the request body.
 * Returns the amount in KES plus the user the payment belongs to, or an error message.
 */
async function resolveCharge(
  paymentType: string,
  metadata: Record<string, any>,
  request: NextRequest
): Promise<{ amount: number; userId: string | null } | { error: string; status: number }> {
  const admin = supabaseAdmin();
  switch (paymentType) {
    case 'merchandise': {
      if (!metadata.order_id) return { error: 'Missing order.', status: 400 };
      const { data: order } = await admin
        .from('orders')
        .select('id, total, status, user_id')
        .eq('id', metadata.order_id)
        .maybeSingle();
      if (!order) return { error: 'Order not found.', status: 404 };
      if (order.status !== 'pending') return { error: 'This order has already been paid or closed.', status: 409 };
      return { amount: Number(order.total), userId: order.user_id ?? null };
    }
    default:
      return { error: 'This payment type is not supported.', status: 400 };
  }
}

const REFERENCE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I to avoid misreading

/** 12-character M-PESA account reference, unique per payment: e.g. "MER-7K2M9QXA". */
function uniqueAccountReference(prefix: string): string {
  const bytes = randomBytes(8);
  let suffix = '';
  for (const b of bytes) suffix += REFERENCE_ALPHABET[b % REFERENCE_ALPHABET.length];
  return `${prefix.slice(0, 3)}-${suffix}`;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { phoneNumber, paymentType, metadata = {} } = body;

    // 1. Validate required input parameters
    if (!phoneNumber || !paymentType) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields', message: 'Phone number and payment type are required.' },
        { status: 400 }
      );
    }

    // Membership and events are free: M-PESA is only used for shop orders.
    // The amount and owner come from the order in the database, never from the request.
    const charge = await resolveCharge(String(paymentType), metadata || {}, request);
    if ('error' in charge) {
      return NextResponse.json({ success: false, error: charge.error, message: charge.error }, { status: charge.status });
    }
    const chargeAmount = Math.round(charge.amount);
    if (!(chargeAmount > 0)) {
      return NextResponse.json({ success: false, error: 'Invalid amount', message: 'Invalid amount.' }, { status: 400 });
    }

    // 2. Format phone number
    const cleanPhone = String(phoneNumber).replace(/\s+/g, '');
    const formattedPhone: string = cleanPhone.startsWith('0')
      ? `254${cleanPhone.substring(1)}`
      : cleanPhone.startsWith('7') || cleanPhone.startsWith('1')
      ? `254${cleanPhone}`
      : cleanPhone.startsWith('+254')
      ? cleanPhone.substring(1)
      : cleanPhone;

    if (!/^254\d{9}$/.test(formattedPhone)) {
      return NextResponse.json(
        { success: false, error: 'Invalid phone number', message: 'Enter a Safaricom number such as 0712 345 678.' },
        { status: 400 }
      );
    }

    // 3. Unique account reference: `payments.account_reference` is UNIQUE and M-PESA allows
    // at most 12 characters, so each payment gets "MER-<8 random chars>".
    const referencePrefix = 'MER';
    const description = 'Merch Order';
    let accountReference = uniqueAccountReference(referencePrefix);
    let paymentRecord: any = null;

    const paymentMetadata = { order_id: metadata.order_id, paymentType: 'merchandise' };

    // Create payment record (retry once with a fresh reference on the unlikely collision)
    const insertPayment = () =>
      supabaseAdmin()
        .from('payments')
        .insert({
          user_id: charge.userId,
          amount: chargeAmount,
          payment_type: 'merchandise',
          phone: formattedPhone,
          account_reference: accountReference,
          description: description,
          status: 'pending',
          metadata: paymentMetadata,
        })
        .select()
        .single();

    let { data: newPayment, error: paymentError } = await insertPayment();
    if (paymentError?.code === '23505') {
      accountReference = uniqueAccountReference(referencePrefix);
      ({ data: newPayment, error: paymentError } = await insertPayment());
    }

    if (paymentError) {
      console.error('Error creating payment record:', paymentError);
      return NextResponse.json(
        {
          success: false,
          error: 'Failed to create payment record',
          // Shown to the member; database details stay in the server log above.
          message: 'We could not start the payment. Please try again in a moment.',
        },
        { status: 500 }
      );
    }

    paymentRecord = newPayment;
    console.log('Payment record created:', paymentRecord.id);

    // 5. Trigger STK Push
    const stkResponse = await mpesaService.initiateSTKPush({
      phoneNumber: formattedPhone,
      amount: chargeAmount,
      accountReference,
      transactionDesc: description,
    });

    if (!stkResponse || !stkResponse.CheckoutRequestID) {
      throw new Error('M-PESA API failed to return a valid CheckoutRequestID');
    }

    // 6. Update payment with checkout request ID
    const { error: checkoutUpdateError } = await supabaseAdmin()
      .from('payments')
      .update({
        checkout_request_id: stkResponse.CheckoutRequestID,
        merchant_request_id: stkResponse.MerchantRequestID,
        updated_at: new Date().toISOString(),
      })
      .eq('id', paymentRecord.id);

    if (checkoutUpdateError) {
      console.error('Failed to save CheckoutRequestID:', checkoutUpdateError);
    }

    return NextResponse.json(
      {
        success: true,
        message: 'STK Push initiated successfully',
        checkoutRequestID: stkResponse.CheckoutRequestID,
        MerchantRequestID: stkResponse.MerchantRequestID,
        paymentId: paymentRecord.id,
        data: {
          CheckoutRequestID: stkResponse.CheckoutRequestID,
          checkoutRequestID: stkResponse.CheckoutRequestID,
          MerchantRequestID: stkResponse.MerchantRequestID,
          paymentId: paymentRecord.id,
        },
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('STK Push Error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to initiate payment',
        message: 'Please try again later',
      },
      { status: 500 }
    );
  }
}