import type { ReactNode } from "react";
import { HeroNav } from "@/components/HeroNav";
import { Breadcrumb } from "@/components/resources/parts";
import type { NavLink } from "@/lib/navLinks";

// Maroon hero shared by every hub page (maroon is the owner-context colour,
// as on /landlords and /pricing). No entrance animation: the H1 and intro
// are in the HTML and visible from the first paint.
export function ResourceHero({
  navLinks,
  trail,
  eyebrow,
  title,
  intro,
  children,
}: {
  navLinks: NavLink[];
  trail: { name: string; href?: string }[];
  eyebrow: string;
  title: string;
  intro: string;
  children?: ReactNode;
}) {
  return (
    <section className="relative bg-maroon px-6 pt-[150px] pb-14 text-center sm:px-14 sm:pt-[170px] sm:pb-16">
      <HeroNav links={navLinks} variant="landlords" ctaHref="/contact" ctaLabel="Contact us" />
      <Breadcrumb trail={trail} />
      <p className="mt-6 text-xs font-semibold tracking-widest text-light-sage uppercase">{eyebrow}</p>
      <h1 className="mx-auto mt-3 max-w-[820px] font-serif text-4xl leading-[1.12] font-bold tracking-tight text-cream sm:text-5xl">
        {title}
      </h1>
      <p className="mx-auto mt-5 max-w-[660px] text-[16px] leading-relaxed text-cream/85">{intro}</p>
      {children}
    </section>
  );
}
