import { LandlordLeadForm } from "@/components/LandlordLeadForm";

// The hub's one lead form. It is the site's existing landlord enquiry form
// (Supabase + MailerLite via /api/mailerlite-subscribe), so there is no new
// tool and nothing extra to pay for.
export function FitForm({ heading, intro }: { heading: string; intro?: string | null }) {
  return (
    <section id="fit" aria-labelledby="fit-heading" className="scroll-mt-20 bg-light-forest-green px-6 py-20 sm:px-14">
      <div className="mx-auto max-w-[640px]">
        <div className="mb-9 text-center">
          <h2 id="fit-heading" className="font-serif text-3xl font-bold tracking-tight text-maroon sm:text-4xl">
            {heading}
          </h2>
          {intro && <p className="mx-auto mt-4 max-w-[520px] text-[15px] leading-relaxed text-near-black/75">{intro}</p>}
          <p className="mx-auto mt-3 max-w-[520px] text-[13px] text-near-black/70">
            No pressure and no obligation. A few quick questions and we will come back to you within a day or two.
          </p>
        </div>
        <LandlordLeadForm />
      </div>
    </section>
  );
}
