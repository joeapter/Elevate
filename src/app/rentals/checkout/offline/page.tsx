import { redirect } from "next/navigation";

export default function OfflineCheckout({ searchParams }: { searchParams: { success?: string } }) {
  const success = searchParams?.success === "1";

  return (
    <div className="mx-auto max-w-3xl px-6 py-16 space-y-8">
      <h1 className="text-4xl font-serif">Reserve Without Payment</h1>

      {success ? (
        <div className="p-4 bg-green-100 border border-green-300 text-green-800 rounded-lg">
          ✅ Your request has been submitted! A team member will follow up within 24 hours.
        </div>
      ) : (
        <p className="text-charcoal/80 leading-relaxed">
          Submit your rental request and we will contact you to confirm availability,
          delivery, and payment. No charge will be made at this stage.
        </p>
      )}

      {!success && (
        <form action="/api/offline-order" method="POST" className="space-y-6">
          <label className="block">
            <span className="text-sm">Your Name</span>
            <input
              name="name"
              required
              className="border rounded-lg px-3 py-2 w-full"
            />
          </label>

          <label className="block">
            <span className="text-sm">Phone</span>
            <input
              name="phone"
              required
              className="border rounded-lg px-3 py-2 w-full"
            />
          </label>

          <label className="block">
            <span className="text-sm">Additional Notes (optional)</span>
            <textarea
              name="notes"
              rows={3}
              className="border rounded-lg px-3 py-2 w-full"
            />
          </label>

          <button className="px-6 py-3 rounded-xl bg-black text-white hover:bg-gray transition">
            Submit Offline Request
          </button>
        </form>
      )}

      <p className="text-xs opacity-50">
        A team member will follow up within 24 hours.
      </p>
    </div>
  );
}
