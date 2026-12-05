import Link from "next/link";
import type { Campaign } from "@/lib/types";

function CampaignLink({ campaign, children, className }: { campaign: Campaign; children: React.ReactNode; className: string }) {
  const href = campaign.link_url || "/shop";
  if (/^https?:\/\//i.test(href)) {
    return <a href={href} target="_blank" rel="noopener noreferrer" className={className}>{children}</a>;
  }
  return <Link href={href} className={className}>{children}</Link>;
}

export default function EditorialFeature({ campaign, imageUrl }: { campaign: Campaign; imageUrl: string }) {
  return (
    <section id="editorial" className="w-full bg-[#f4f2ed] py-12 md:py-16" aria-label="Featured collection">
      <div className="page-x mx-auto max-w-[1480px]">
        <article className="mx-auto grid max-w-[76rem] grid-cols-1 items-center gap-0 md:grid-cols-2">
          <CampaignLink campaign={campaign} className="relative block aspect-[4/5] overflow-hidden bg-[#e8e5de] md:aspect-[5/6]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imageUrl} alt={campaign.title} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 hover:scale-[1.02]" />
          </CampaignLink>
          <div className="flex max-w-[34rem] flex-col items-start px-0 py-8 md:px-12 lg:px-16">
            <p className="mb-4 text-[10px] uppercase tracking-[0.22em] text-stone-500">The edit</p>
            <h2 className="mb-4 text-3xl font-normal leading-[1.12] tracking-tight text-[#171714] sm:text-4xl lg:text-5xl">{campaign.title}</h2>
            {campaign.description ? <p className="mb-7 max-w-md text-sm leading-7 text-stone-600">{campaign.description}</p> : null}
            <CampaignLink campaign={campaign} className="inline-flex min-h-11 items-center border-b border-black pb-1 text-[10px] font-medium uppercase tracking-[0.18em] text-black hover:opacity-60">
              {campaign.cta_label || "Discover the edit"}
            </CampaignLink>
          </div>
        </article>
      </div>
    </section>
  );
}
