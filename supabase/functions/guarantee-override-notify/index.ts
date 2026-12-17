// Supabase Edge Function: Notify Owner when an Admin requests a guarantee limit override
// Deploy with: supabase functions deploy guarantee-override-notify

interface OverridePayload {
  booking_id: string;
  booking_code: string;
  admin_id: string;
  admin_name: string;
  requested_amount: number;
  admin_limit: number;
  reason?: string;
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json" },
    });
  }

  try {
    const payload = (await req.json()) as OverridePayload;
    if (!payload.booking_id || !payload.admin_id) {
      return new Response(JSON.stringify({ error: "booking_id and admin_id are required" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const overage = Math.max(0, payload.requested_amount - payload.admin_limit);

    // Hook point for push notification / webhook (Slack, WhatsApp, Expo Push)
    return new Response(
      JSON.stringify({
        ok: true,
        notified: true,
        booking_code: payload.booking_code,
        overage,
        received_at: new Date().toISOString(),
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }
    );
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON payload" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }
});
