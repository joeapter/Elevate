export default function OfflineSuccessPage() {
    return (
      <div className="mx-auto max-w-3xl px-6 py-24 text-center">
        <h1 className="text-4xl font-serif mb-6">Request Received ✅</h1>
  
        <p className="text-lg text-charcoal/80 mb-10">
          Thank you! We’ll contact you shortly to confirm availability, delivery,
          and payment. No charge has been made yet.
        </p>
  
        <a
          href="/rentals"
          className="inline-block mt-6 px-6 py-3 rounded-xl bg-charcoal text-white hover:bg-black transition"
        >
          Continue Browsing
        </a>
      </div>
    );
  }
  