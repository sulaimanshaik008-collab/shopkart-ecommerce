import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import { HERO_ADVERTISEMENTS, HeroAdvertisement } from '../../data/advertisements';
import { useStoreData } from '../../hooks/useStoreData';

const AUTO_SLIDE_INTERVAL_MS = 4500;
const SLIDE_TRANSITION_MS = 500;
const SWIPE_THRESHOLD_PX = 40;

const FALLBACK_HERO_IMAGE =
  'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="600" viewBox="0 0 1200 600"><rect width="1200" height="600" fill="%23111827"/></svg>';

function usePrefersReducedMotion(): boolean {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = (event: MediaQueryListEvent) => {
      setPrefersReducedMotion(event.matches);
    };

    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  return prefersReducedMotion;
}

interface HeroAdCarouselProps {
  slides: HeroAdvertisement[];
}

const HeroAdCarousel: React.FC<HeroAdCarouselProps> = memo(({ slides }) => {
  const slideCount = slides.length;
  const prefersReducedMotion = usePrefersReducedMotion();

  // Clone boundary slides [last, ...slides, first] so wrapping 3 -> 0 or 0 -> 3 slides seamlessly.
  const extendedSlides = useMemo(() => {
    if (slideCount <= 1) return slides;
    return [slides[slideCount - 1], ...slides, slides[0]];
  }, [slides, slideCount]);

  const [trackIndex, setTrackIndex] = useState<number>(slideCount > 1 ? 1 : 0);
  const [transitionEnabled, setTransitionEnabled] = useState<boolean>(true);
  const [isHovered, setIsHovered] = useState<boolean>(false);
  const [isKeyboardFocused, setIsKeyboardFocused] = useState<boolean>(false);
  const [isTouching, setIsTouching] = useState<boolean>(false);

  const isPaused = isHovered || isKeyboardFocused || isTouching;

  const touchStartXRef = useRef<number | null>(null);
  const snapTimerRef = useRef<number | null>(null);
  const pointerInteractionRef = useRef<boolean>(false);

  const activeSlideIndex = useMemo(() => {
    if (slideCount <= 1) return 0;
    if (trackIndex === 0) return slideCount - 1;
    if (trackIndex === slideCount + 1) return 0;
    return trackIndex - 1;
  }, [trackIndex, slideCount]);

  const clearSnapTimer = useCallback(() => {
    if (snapTimerRef.current !== null) {
      window.clearTimeout(snapTimerRef.current);
      snapTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearSnapTimer, [clearSnapTimer]);

  // Snap silently from cloned edge slide back to real slide without transition flicker.
  const scheduleBoundarySnap = useCallback(
    (nextIndex: number) => {
      clearSnapTimer();
      if (slideCount <= 1) return;
      if (nextIndex !== 0 && nextIndex !== slideCount + 1) return;

      const targetRealIndex = nextIndex === 0 ? slideCount : 1;
      const delay = prefersReducedMotion ? 0 : SLIDE_TRANSITION_MS;

      snapTimerRef.current = window.setTimeout(() => {
        setTransitionEnabled(false);
        setTrackIndex(targetRealIndex);
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => {
            setTransitionEnabled(true);
          });
        });
      }, delay);
    },
    [clearSnapTimer, prefersReducedMotion, slideCount]
  );

  const handleTransitionEnd = useCallback(() => {
    if (slideCount <= 1) return;
    if (trackIndex === 0 || trackIndex === slideCount + 1) {
      clearSnapTimer();
      const targetRealIndex = trackIndex === 0 ? slideCount : 1;
      setTransitionEnabled(false);
      setTrackIndex(targetRealIndex);
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          setTransitionEnabled(true);
        });
      });
    }
  }, [clearSnapTimer, slideCount, trackIndex]);

  const goToNext = useCallback(() => {
    if (slideCount <= 1) return;
    setTransitionEnabled(!prefersReducedMotion);
    setTrackIndex((current) => {
      const normalized = current === slideCount + 1 ? 1 : current === 0 ? slideCount : current;
      const next = normalized + 1;
      scheduleBoundarySnap(next);
      return next;
    });
  }, [prefersReducedMotion, scheduleBoundarySnap, slideCount]);

  const goToPrev = useCallback(() => {
    if (slideCount <= 1) return;
    setTransitionEnabled(!prefersReducedMotion);
    setTrackIndex((current) => {
      const normalized = current === 0 ? slideCount : current === slideCount + 1 ? 1 : current;
      const next = normalized - 1;
      scheduleBoundarySnap(next);
      return next;
    });
  }, [prefersReducedMotion, scheduleBoundarySnap, slideCount]);

  const goToSlide = useCallback(
    (index: number) => {
      if (slideCount <= 1) return;
      clearSnapTimer();
      const clamped = Math.max(0, Math.min(index, slideCount - 1));
      setTransitionEnabled(!prefersReducedMotion);
      setTrackIndex(clamped + 1);
    },
    [clearSnapTimer, prefersReducedMotion, slideCount]
  );

  useEffect(() => {
    if (slideCount <= 1 || isPaused || prefersReducedMotion) {
      return;
    }

    const intervalId = window.setInterval(() => {
      if (typeof document === 'undefined' || !document.hidden) {
        goToNext();
      }
    }, AUTO_SLIDE_INTERVAL_MS);

    return () => window.clearInterval(intervalId);
  }, [goToNext, isPaused, prefersReducedMotion, slideCount]);

  const handleTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
    pointerInteractionRef.current = true;
    touchStartXRef.current = event.touches[0]?.clientX ?? null;
    setIsTouching(true);
  };

  const handleTouchEnd = (event: React.TouchEvent<HTMLDivElement>) => {
    const startX = touchStartXRef.current;
    const endX = event.changedTouches[0]?.clientX;
    touchStartXRef.current = null;
    setIsTouching(false);

    if (startX === null || typeof endX !== 'number') return;
    const deltaX = endX - startX;
    if (Math.abs(deltaX) < SWIPE_THRESHOLD_PX) return;

    if (deltaX < 0) {
      goToNext();
    } else {
      goToPrev();
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    pointerInteractionRef.current = false;
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      goToNext();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      goToPrev();
    }
  };

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label="Promotional advertisements"
      tabIndex={0}
      onPointerDownCapture={() => {
        pointerInteractionRef.current = true;
      }}
      onKeyDownCapture={() => {
        pointerInteractionRef.current = false;
      }}
      onKeyDown={handleKeyDown}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => {
        setIsHovered(false);
        setIsKeyboardFocused(false);
      }}
      onFocusCapture={() => {
        if (!pointerInteractionRef.current) {
          setIsKeyboardFocused(true);
        }
      }}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setIsKeyboardFocused(false);
        }
      }}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="group relative overflow-hidden rounded-3xl bg-[#111827] text-white shadow-sm lg:col-span-8 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5]"
    >
      <div
        data-testid="hero-carousel-track"
        onTransitionEnd={handleTransitionEnd}
        style={{ transform: `translate3d(-${trackIndex * 100}%, 0, 0)` }}
        className={`flex h-full ${
          transitionEnabled && !prefersReducedMotion
            ? 'transition-transform duration-500 ease-out'
            : ''
        }`}
      >
        {extendedSlides.map((slide, idx) => {
          const isClone = slideCount > 1 && (idx === 0 || idx === extendedSlides.length - 1);
          const isCurrent =
            slideCount <= 1 ? idx === 0 : idx === activeSlideIndex + 1;
          const HeadingTag = isCurrent && !isClone ? 'h1' : 'h2';

          return (
            <div
              key={`${slide.id}-${idx}`}
              aria-hidden={!isCurrent || isClone}
              className="relative w-full shrink-0"
            >
              <img
                src={slide.imageUrl || FALLBACK_HERO_IMAGE}
                alt={slide.imageAlt}
                loading={idx === 1 ? 'eager' : 'lazy'}
                decoding="async"
                onError={(e) => {
                  e.currentTarget.src = FALLBACK_HERO_IMAGE;
                }}
                className="absolute inset-0 h-full w-full object-cover opacity-50"
              />
              <div
                className={`absolute inset-0 bg-gradient-to-r ${slide.accentGradient}`}
              />

              <div className="relative z-10 flex min-h-[400px] flex-col justify-center px-6 pt-10 pb-24 sm:min-h-[440px] sm:px-10 sm:pt-12 sm:pb-24 lg:px-20 lg:pb-16">
                <div className="inline-flex w-fit items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-indigo-200 backdrop-blur-xs">
                  <Sparkles className="h-3.5 w-3.5 text-indigo-300" aria-hidden="true" />
                  <span>{slide.badge}</span>
                </div>

                <HeadingTag className="mt-5 max-w-xl text-3xl font-extrabold tracking-tight text-white sm:text-5xl sm:leading-[1.12]">
                  {slide.headline}
                </HeadingTag>

                <p className="mt-4 max-w-lg text-sm leading-relaxed text-gray-200 sm:text-base">
                  {slide.description}
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3.5">
                  <Link
                    to={slide.primaryCtaPath}
                    tabIndex={isCurrent ? 0 : -1}
                    className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#4F46E5] px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors motion-reduce:transition-none hover:bg-[#4338CA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:text-base"
                  >
                    <span>{slide.primaryCtaLabel}</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    to={slide.secondaryCtaPath}
                    tabIndex={isCurrent ? 0 : -1}
                    className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-6 py-3 text-sm font-semibold text-white backdrop-blur-xs transition-colors motion-reduce:transition-none hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:text-base"
                  >
                    <span>{slide.secondaryCtaLabel}</span>
                  </Link>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Previous & Next Controls */}
      {slideCount > 1 && (
        <>
          <button
            type="button"
            onClick={goToPrev}
            aria-label="Previous advertisement"
            className="absolute bottom-4 left-4 z-20 flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-[#111827]/70 text-white backdrop-blur-xs transition-all hover:bg-[#4F46E5] lg:top-1/2 lg:bottom-auto lg:left-5 lg:-translate-y-1/2 lg:opacity-90 lg:group-hover:opacity-100"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={goToNext}
            aria-label="Next advertisement"
            className="absolute right-4 bottom-4 z-20 flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-[#111827]/70 text-white backdrop-blur-xs transition-all hover:bg-[#4F46E5] lg:top-1/2 lg:right-5 lg:bottom-auto lg:-translate-y-1/2 lg:opacity-90 lg:group-hover:opacity-100"
          >
            <ChevronRight className="h-5 w-5" />
          </button>

          {/* Pagination Dots */}
          <div
            role="tablist"
            aria-label="Advertisement slides"
            className="absolute bottom-5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-[#111827]/60 px-3 py-1.5 backdrop-blur-xs"
          >
            {slides.map((slide, idx) => {
              const selected = idx === activeSlideIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-label={`Go to advertisement ${idx + 1}: ${slide.badge}`}
                  onClick={() => goToSlide(idx)}
                  className="flex h-6 items-center justify-center px-1"
                >
                  <span
                    className={`block h-2 rounded-full transition-all duration-300 ${
                      selected ? 'w-7 bg-white' : 'w-2 bg-white/45 hover:bg-white/75'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
});

HeroAdCarousel.displayName = 'HeroAdCarousel';

export const HeroBanner: React.FC = () => {
  const { categories } = useStoreData();
  const electronicsId = categories.find((c) => c.slug === 'electronics')?.id;
  const homeId = categories.find((c) => c.slug === 'home-appliances')?.id;

  const slides = useMemo(() => {
    return HERO_ADVERTISEMENTS.map((slide) => {
      if (slide.id === 'studio-audio-drops' && electronicsId) {
        return {
          ...slide,
          primaryCtaPath: `/products?category=${encodeURIComponent(electronicsId)}`,
        };
      }
      if (slide.id === 'artisan-home-brew' && homeId) {
        return {
          ...slide,
          primaryCtaPath: `/products?category=${encodeURIComponent(homeId)}`,
        };
      }
      return slide;
    });
  }, [electronicsId, homeId]);

  return (
    <section className="sk-page-container pt-6 pb-8">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Primary Automatic Promotional Carousel */}
        <HeroAdCarousel slides={slides} />

        {/* Secondary Promotional Highlights */}
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:col-span-4 lg:grid-cols-1">
          <Link
            to={electronicsId ? `/products?category=${encodeURIComponent(electronicsId)}` : '/products'}
            className="group relative flex min-h-[208px] flex-col justify-between overflow-hidden rounded-3xl bg-white p-6 shadow-xs ring-1 ring-gray-200 transition-shadow motion-reduce:transition-none hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
          >
            <img
              src="https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=800&q=80"
              alt="Wireless Audio Series"
              loading="lazy"
              decoding="async"
              className="absolute right-0 bottom-0 h-28 w-28 translate-x-2 translate-y-2 rounded-tl-3xl object-cover opacity-90 transition-transform duration-300 motion-reduce:transition-none motion-reduce:transform-none group-hover:scale-105 sm:h-36 sm:w-36 sm:translate-x-3 sm:translate-y-3"
            />
            <div className="relative z-10 max-w-[66%] pr-2 sm:max-w-[62%]">
              <span className="inline-block rounded-full bg-[#EEF2FF] px-2.5 py-1 text-xs font-bold text-[#4338CA] uppercase">
                Up to 25% Off
              </span>
              <h2 className="mt-3 text-xl font-bold text-[#111827]">
                Studio Audio & Tech
              </h2>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[#4B5563]">
                Flagship headphones, keyboards & smart wearables.
              </p>
            </div>
            <span className="relative z-10 mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#4F46E5]">
              Shop Electronics <ArrowRight className="h-4 w-4" />
            </span>
          </Link>

          <Link
            to={homeId ? `/products?category=${encodeURIComponent(homeId)}` : '/products'}
            className="group relative flex min-h-[208px] flex-col justify-between overflow-hidden rounded-3xl bg-[#EEF2FF] p-6 ring-1 ring-indigo-100 transition-shadow motion-reduce:transition-none hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
          >
            <img
              src="https://images.unsplash.com/photo-1517668808822-9ebb02f2a0e6?auto=format&fit=crop&w=800&q=80"
              alt="Barista Espresso Maker"
              loading="lazy"
              decoding="async"
              className="absolute right-0 bottom-0 h-28 w-28 translate-x-2 translate-y-2 rounded-tl-3xl object-cover opacity-90 transition-transform duration-300 motion-reduce:transition-none motion-reduce:transform-none group-hover:scale-105 sm:h-36 sm:w-36 sm:translate-x-3 sm:translate-y-3"
            />
            <div className="relative z-10 max-w-[66%] pr-2 sm:max-w-[62%]">
              <span className="inline-block rounded-full bg-white px-2.5 py-1 text-xs font-bold text-[#111827] uppercase">
                Best Seller
              </span>
              <h2 className="mt-3 text-xl font-bold text-[#111827]">
                Modern Home Craft
              </h2>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[#4B5563]">
                Precision espresso makers & smart air purifiers.
              </p>
            </div>
            <span className="relative z-10 mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#4338CA]">
              Explore Home <ArrowRight className="h-4 w-4" />
            </span>
          </Link>
        </div>
      </div>
    </section>
  );
};
