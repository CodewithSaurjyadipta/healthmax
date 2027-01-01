"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight, Download } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { WhatsAppBookingButton } from "@/components/shared/WhatsAppBookingButton";
import { ButtonLink } from "@/components/ui/Button";
import { BUSINESS_CONFIG } from "@/lib/config/business";
import { cn } from "@/lib/utils/cn";

export interface HeroPosterSlide {
  readonly id: string;
  readonly eyebrow: string;
  readonly title: string;
  readonly description: string;
  readonly footnote?: string;
  readonly images: {
    readonly desktop: string; // Wide landscape (PC)
    readonly tablet: string; // 4:3 / balanced landscape (Tablet)
    readonly mobile: string; // Square 1:1 (Phone)
  };
  readonly alt: string;
  readonly primaryAction:
    | {
        readonly type: "whatsapp";
        readonly label: string;
        readonly message: string;
      }
    | {
        readonly type: "link";
        readonly label: string;
        readonly href: string;
      };
  readonly secondaryAction: {
    readonly label: string;
    readonly href: string;
    readonly showDownloadIcon?: boolean;
  };
}

export const HERO_POSTERS: readonly HeroPosterSlide[] = [
  {
    id: "pathology-blood-tests",
    eyebrow: "PATHOLOGY & BLOOD TESTING",
    title: "Accurate lab tests with convenient home sample collection.",
    description:
      "CBC, Lipid Profile, HbA1c, Thyroid, Liver & Kidney panels — processed with barcoded precision and timely digital reports.",
    footnote: BUSINESS_CONFIG.homeCollectionCharges.summary,
    images: {
      desktop: "/images/posters/pathology-desktop.jpg",
      tablet: "/images/posters/pathology-tablet.jpg",
      mobile: "/images/posters/pathology-mobile.jpg",
    },
    alt: "Modern pathology laboratory blood sample vials with clinical lighting",
    primaryAction: {
      type: "whatsapp",
      label: "Book Test on WhatsApp",
      message:
        "Hello HEALTH MAX, I would like to book a blood / pathology test. Please share pricing and available timing.",
    },
    secondaryAction: {
      label: "Download Reports",
      href: "/reports/",
      showDownloadIcon: true,
    },
  },
  {
    id: "radiology-imaging",
    eyebrow: "RADIOLOGY & IMAGING · CENTRE VISIT",
    title: "CT Scan, Ultrasound, X-Ray & FibroScan under one roof.",
    description:
      "Advanced diagnostic imaging plus Endoscopy, Colonoscopy, PFT Spirometry & Uroflowmetry at Math Chowmuhani, Agartala.",
    footnote: "Performed at HEALTH MAX Main Centre · Open Daily 7:30 AM – 10:00 PM",
    images: {
      desktop: "/images/posters/radiology-desktop.jpg",
      tablet: "/images/posters/radiology-tablet.jpg",
      mobile: "/images/posters/radiology-mobile.jpg",
    },
    alt: "Modern CT scan radiology suite at Health Max Diagnostic Centre",
    primaryAction: {
      type: "whatsapp",
      label: "Enquire on WhatsApp",
      message:
        "Hello HEALTH MAX, I would like to enquire about CT Scan / Ultrasound / X-Ray / imaging timing and preparation.",
    },
    secondaryAction: {
      label: "Browse All Tests",
      href: "/diagnostic-tests/",
    },
  },
  {
    id: "cardiology-specialists",
    eyebrow: "CARDIOLOGY & SPECIALIST CONSULTATIONS",
    title: "ECG, 2D ECHO, Holter & trusted doctors in Agartala.",
    description:
      "Comprehensive cardiac diagnostics alongside online appointment booking for General Medicine, Obs & Gynae, Pediatrics, Respiratory & Surgery.",
    footnote: "Instant online doctor booking with printable GST Bill of Supply",
    images: {
      desktop: "/images/posters/cardiology-desktop.jpg",
      tablet: "/images/posters/cardiology-tablet.jpg",
      mobile: "/images/posters/cardiology-mobile.jpg",
    },
    alt: "Cardiac ECG waveform and modern diagnostic heart monitoring equipment",
    primaryAction: {
      type: "link",
      label: "Book a Doctor",
      href: "/doctors/",
    },
    secondaryAction: {
      label: "Read Health Guides",
      href: "/blogs/",
    },
  },
];

const AUTO_ADVANCE_MS = 6000;

export function HeroPosterCarousel() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const count = HERO_POSTERS.length;

  const goTo = useCallback(
    (next: number) => {
      setActiveIndex(((next % count) + count) % count);
    },
    [count],
  );

  const goNext = useCallback(() => goTo(activeIndex + 1), [activeIndex, goTo]);
  const goPrev = useCallback(() => goTo(activeIndex - 1), [activeIndex, goTo]);

  useEffect(() => {
    if (isPaused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, AUTO_ADVANCE_MS);
    return () => window.clearInterval(timer);
  }, [isPaused, count]);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) > 45) {
      if (delta < 0) goNext();
      else goPrev();
    }
  };

  return (
    <section
      aria-label="Featured health and diagnostic posters"
      className="relative w-full overflow-hidden bg-[#061A36] border-b border-outline-variant"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Horizontal sliding track */}
      <div
        className="flex transition-transform duration-500 ease-out will-change-transform"
        style={{ transform: `translate3d(-${activeIndex * 100}%, 0, 0)` }}
      >
        {HERO_POSTERS.map((slide, idx) => (
          <div
            key={slide.id}
            aria-hidden={idx !== activeIndex}
            className="relative w-full shrink-0 aspect-square sm:aspect-[4/3] lg:aspect-[21/9] lg:min-h-[440px] lg:max-h-[540px]"
          >
            {/* Responsive poster sizes: Landscape (PC), 4:3 (Tablet), Square (Mobile) */}
            <picture className="absolute inset-0 block h-full w-full">
              <source media="(min-width: 1024px)" srcSet={slide.images.desktop} />
              <source media="(min-width: 640px)" srcSet={slide.images.tablet} />
              <img
                src={slide.images.mobile}
                alt={slide.alt}
                className="h-full w-full object-cover object-center"
                loading={idx === 0 ? "eager" : "lazy"}
                fetchPriority={idx === 0 ? "high" : "auto"}
              />
            </picture>

            {/* Subtle gradient scrim for crisp readable text on every screen */}
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#041226]/95 via-[#061A36]/70 to-[#061A36]/25 sm:bg-gradient-to-r sm:from-[#041226]/92 sm:via-[#061A36]/68 sm:to-transparent"
            />

            {/* Content Overlay */}
            <div className="relative z-10 mx-auto flex h-full max-w-[1280px] flex-col justify-end sm:justify-center px-5 pb-12 pt-8 sm:px-8 lg:px-10">
              <div className="max-w-xl space-y-3 sm:space-y-4">
                <p className="inline-flex items-center rounded-[4px] border border-white/25 bg-white/10 backdrop-blur-xs px-2.5 py-1 font-label text-[10.5px] sm:text-[11.5px] font-semibold tracking-[0.06em] text-sky-100">
                  {slide.eyebrow}
                </p>

                {idx === 0 ? (
                  <h1 className="font-display text-[24px] sm:text-[34px] lg:text-[42px] font-semibold leading-[1.12] tracking-[-0.02em] text-white">
                    {slide.title}
                  </h1>
                ) : (
                  <h2 className="font-display text-[24px] sm:text-[34px] lg:text-[42px] font-semibold leading-[1.12] tracking-[-0.02em] text-white">
                    {slide.title}
                  </h2>
                )}

                <p className="text-[13.5px] sm:text-[15.5px] lg:text-[16px] leading-relaxed text-slate-200 max-w-lg line-clamp-3 sm:line-clamp-none">
                  {slide.description}
                </p>

                <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-1">
                  {slide.primaryAction.type === "whatsapp" ? (
                    <WhatsAppBookingButton
                      message={slide.primaryAction.message}
                      label={slide.primaryAction.label}
                      size="md"
                      className="h-10 sm:h-11 px-4 sm:px-5 text-[13px] sm:text-[14px]"
                    />
                  ) : (
                    <ButtonLink
                      href={slide.primaryAction.href}
                      size="md"
                      className="h-10 sm:h-11 px-4 sm:px-5 text-[13px] sm:text-[14px] bg-white text-primary-container hover:bg-slate-100 border-white whitespace-nowrap"
                    >
                      {slide.primaryAction.label}
                    </ButtonLink>
                  )}

                  <Link
                    href={slide.secondaryAction.href}
                    className="inline-flex h-10 sm:h-11 items-center justify-center gap-1.5 rounded-[6px] border border-white/35 bg-white/10 backdrop-blur-xs px-4 sm:px-5 font-label text-[13px] sm:text-[14px] font-medium text-white hover:bg-white/20 transition-colors whitespace-nowrap"
                  >
                    {slide.secondaryAction.showDownloadIcon ? (
                      <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                    ) : null}
                    <span>{slide.secondaryAction.label}</span>
                  </Link>
                </div>

                {slide.footnote ? (
                  <p className="text-[11.5px] sm:text-[12.5px] text-sky-100/90 pt-0.5">
                    {slide.footnote}
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Prev / Next arrows (tablet & desktop) */}
      <button
        type="button"
        onClick={goPrev}
        aria-label="Previous poster"
        className="hidden sm:inline-flex absolute left-3 lg:left-5 top-1/2 -translate-y-1/2 z-20 h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-[#041226]/55 text-white backdrop-blur-xs hover:bg-[#041226]/80 transition-colors cursor-pointer"
      >
        <ChevronLeft className="h-5 w-5" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={goNext}
        aria-label="Next poster"
        className="hidden sm:inline-flex absolute right-3 lg:right-5 top-1/2 -translate-y-1/2 z-20 h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-[#041226]/55 text-white backdrop-blur-xs hover:bg-[#041226]/80 transition-colors cursor-pointer"
      >
        <ChevronRight className="h-5 w-5" aria-hidden="true" />
      </button>

      {/* Dot indicators + slide counter */}
      <div className="absolute bottom-3.5 sm:bottom-5 left-0 right-0 z-20 mx-auto flex max-w-[1280px] items-center justify-center sm:justify-between px-5 sm:px-8 lg:px-10">
        <div className="flex items-center gap-2" role="tablist" aria-label="Choose poster">
          {HERO_POSTERS.map((slide, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={`Show poster ${idx + 1}: ${slide.eyebrow}`}
                onClick={() => goTo(idx)}
                className={cn(
                  "h-2 rounded-full transition-all duration-300 cursor-pointer",
                  isActive
                    ? "w-7 bg-white"
                    : "w-2 bg-white/45 hover:bg-white/75",
                )}
              />
            );
          })}
        </div>
        <span className="hidden sm:inline-flex font-mono text-[11.5px] text-white/80 tabular-nums">
          {String(activeIndex + 1).padStart(2, "0")} /{" "}
          {String(count).padStart(2, "0")}
        </span>
      </div>
    </section>
  );
}
