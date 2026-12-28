import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Gallery | Keva Hotel",
  description: "Photography from Keva Hotel in Uganda.",
};

export default function GalleryPage() {
  return (
    <main className="min-h-[65vh] bg-[#F2ECE1] px-6 py-28 md:px-10">
      <div className="mx-auto max-w-3xl text-center">
        <p className="mb-5 text-xs uppercase tracking-[0.22em] text-[#6E572E]">Keva Hotel · Uganda</p>
        <h1 className="text-4xl font-light md:text-6xl" style={{ fontFamily: "var(--font-aurelia-serif)" }}>Gallery</h1>
        <p className="mt-7 text-lg leading-relaxed text-[#1A1A1A]/75">Keva Hotel photography will be added here.</p>
      </div>
    </main>
  );
}
