import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase-server";
import { Resend } from "resend";

export async function POST(request: Request) {
  const supabase = await supabaseServer();

  // Parse form data
  const formData = await request.formData();
  const name = (formData.get("name") as string) ?? "";
  const phone = (formData.get("phone") as string) ?? "";
  const notes = ((formData.get("notes") as string) || null) as string | null;

  // Get logged in user (validated)
  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user ?? null;
  if (!user) return NextResponse.json({ error: "Not logged in" }, { status: 401 });

  // Insert offline request record
  const { error } = await supabase.from("rental_offline_requests").insert({
    user_id: user.id,
    name,
    phone,
    notes,
  });

  if (error) {
    console.error("OFFLINE ORDER ERROR:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Fire-and-forget notifications
  (async () => {
    try {
      // ✅ Load the user’s cart items to include in notification
      const { data: cart } = await supabase
        .from("rental_cart")
        .select(`
          qty,
          total_price,
          event_start,
          event_end,
          rental_items ( title )
        `)
        .eq("user_id", user.id);

      const cartList = cart?.length
        ? cart
            .map(
              (i) =>
                `• ${i.rental_items.title}\n  Qty: ${i.qty}\n  Dates: ${i.event_start} → ${i.event_end}\n  Price: ${i.total_price} ILS\n`
            )
            .join("\n")
        : "(No cart items found)";

      // ==========================================
      //  RESEND EMAIL NOTIFICATION
      // ==========================================
      if (process.env.RESEND_API_KEY && process.env.ADMIN_EMAIL && process.env.RESEND_FROM) {
        const resend = new Resend(process.env.RESEND_API_KEY);

        await resend.emails.send({
          from: process.env.RESEND_FROM,
          to: process.env.ADMIN_EMAIL,
          subject: "New Rental Request (Offline Checkout)",
          html: `
            <h2>New Offline Rental Request</h2>
            <p><strong>Name:</strong> ${name}</p>
            <p><strong>Phone:</strong> ${phone}</p>
            <p><strong>Notes:</strong> ${notes ?? "None"}</p>
            <br/>
            <h3>Requested Items:</h3>
            <pre style="background:#f8f8f8;padding:12px;border-radius:8px;">${cartList}</pre>
          `
        });
      }

      // ==========================================
      //  WHATSAPP (CALLMEBOT)
      // ==========================================
      if (process.env.WHATSAPP_TO && process.env.CALLMEBOT_WHATSAPP_API_KEY) {
        const message = `
🆕 NEW OFFLINE RENTAL REQUEST

👤 Name: ${name}
📞 Phone: ${phone}
📝 Notes: ${notes ?? "-"}

🎁 Items:
${cartList}
        `.trim();

        const text = encodeURIComponent(message);

        fetch(
          `https://api.callmebot.com/whatsapp.php?phone=${process.env.WHATSAPP_TO}&text=${text}&apikey=${process.env.CALLMEBOT_WHATSAPP_API_KEY}`
        ).catch((err) => console.error("WhatsApp notify error:", err));
      }
    } catch (err) {
      console.error("Notification error:", err);
    }
  })();

  // ✅ Redirect user to success confirmation page
  return NextResponse.redirect(
    new URL("/rentals/checkout/offline/success", request.url),
    { status: 303 }
  );
}
