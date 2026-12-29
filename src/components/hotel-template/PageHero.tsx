import Parallax from "./Parallax";

// Shared subpage hero: a dark full-bleed photo band with the page title. The dark
// overlay keeps the transparent (white) nav legible at the top of every subpage.

export default function PageHero({
  img,
  eyebrow,
  title,
}: {
  img: string;
  eyebrow: string;
  title: string;
}) {
  return (
    <section className="relative h-[58vh] min-h-[420px] overflow-hidden bg-[#1A1A1A]">
      <div className="absolute inset-0 overflow-hidden">
        <Parallax range={80} className="absolute inset-0">
          <img
            src={img}
            alt={title}
            className="absolute top-1/2 left-0 w-full h-[130%] -translate-y-1/2 object-cover"
          />
        </Parallax>
      </div>
      <div className="absolute inset-0 bg-black/40" />
      <div className="relative h-full flex flex-col items-center justify-center text-center px-6">
        <p className="text-[#FBF9F4] text-xs uppercase tracking-[0.3em] mb-5">
          {eyebrow}
        </p>
        <h1
          className="text-[#FBF9F4] text-5xl md:text-7xl font-light leading-[1.05]"
          style={{ fontFamily: "var(--font-aurelia-serif)" }}
        >
          {title}
        </h1>
      </div>
    </section>
  );
}
