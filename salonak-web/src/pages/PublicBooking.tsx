import { useParams, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { servicesAPI } from "@/services/api";
import { useSettings } from "@/contexts/SettingsContext";
import { SEOHead, generateServiceJsonLd, generateBreadcrumbJsonLd } from "@/components/SEOHead";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, Share2, Check, Sparkles, Star, MapPin, Phone, Clock, ChevronLeft, ChevronRight, ExternalLink } from "lucide-react";
import { useState, useEffect, useCallback, useMemo, memo, lazy, Suspense, useRef } from "react";
import { toast } from "sonner";

// ─── Lazy load heavy components ───
const BookingForm = lazy(() =>
  import("@/components/booking/BookingForm").then(m => ({ default: m.BookingForm }))
);

// ─── Constants (outside component — zero re-creation) ───
const DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"] as const;
const AUTO_ADVANCE_MS = 5000;
const TRANSITION_OUT_MS = 150;
const TRANSITION_IN_MS = 300;

// ─── Memoized sub-components to prevent unnecessary re-renders ───

const ImageThumbnail = memo(({ src, idx, isActive, onClick }: {
  src: string; idx: number; isActive: boolean; onClick: () => void;
}) => (
  <button
    onClick={onClick}
    className={`
      relative flex-none w-14 h-14 sm:w-16 sm:h-16 rounded-lg overflow-hidden border-2 transition-all duration-200
      ${isActive
        ? "border-primary ring-2 ring-primary/20 shadow-sm"
        : "border-transparent opacity-60 hover:opacity-100 hover:border-border/60"
      }
    `}
  >
    <div className="w-full h-full bg-secondary/30 flex items-center justify-center p-0.5">
      <img src={src} alt="" className="max-w-full max-h-full object-contain" loading="lazy" decoding="async" />
    </div>
  </button>
));
ImageThumbnail.displayName = "ImageThumbnail";

const ContactRow = memo(({ icon: Icon, children, href, target, isLink = false }: {
  icon: React.ElementType; children: React.ReactNode;
  href?: string; target?: string; isLink?: boolean;
}) => {
  const content = (
    <>
      <div className={`w-9 h-9 rounded-lg bg-secondary ${isLink ? "group-hover:bg-primary/10" : ""} flex items-center justify-center flex-shrink-0 transition-colors`}>
        <Icon className="w-4 h-4 text-primary" />
      </div>
      <div className="min-w-0 flex-1">{children}</div>
      {isLink && <ExternalLink className="w-3.5 h-3.5 text-muted-foreground/50 group-hover:text-primary transition-colors" />}
    </>
  );

  if (href) {
    return (
      <a href={href} target={target} rel={target ? "noopener noreferrer" : undefined}
        className="flex items-center gap-3 px-5 py-3.5 hover:bg-secondary/30 transition-colors group"
      >{content}</a>
    );
  }
  return <div className="flex items-center gap-3 px-5 py-3.5">{content}</div>;
});
ContactRow.displayName = "ContactRow";

const AvailableDayBadge = memo(({ day }: { day: number }) => (
  <span className="text-xs font-semibold bg-primary/8 text-primary/90 px-3 py-1.5 rounded-md border border-primary/10 transition-colors hover:bg-primary/12">
    {DAYS[day]}
  </span>
));
AvailableDayBadge.displayName = "AvailableDayBadge";

// ─── Loading Skeleton (extracted to prevent re-creation) ───
const LoadingSkeleton = memo(() => (
  <div className="min-h-screen bg-background" dir="rtl">
    <header className="sticky top-0 z-50 w-full border-b bg-white/80 backdrop-blur-xl">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 flex h-16 items-center justify-between">
        <Skeleton className="h-8 w-48 rounded-lg" />
        <Skeleton className="h-8 w-20 rounded-lg" />
      </div>
    </header>
    <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-10 items-start">
        <div className="lg:col-span-3 space-y-4">
          <Skeleton className="aspect-[4/3] w-full rounded-2xl" />
          <div className="flex gap-2">
            <Skeleton className="h-16 w-16 rounded-xl" />
            <Skeleton className="h-16 w-16 rounded-xl" />
            <Skeleton className="h-16 w-16 rounded-xl" />
          </div>
        </div>
        <div className="lg:col-span-2 space-y-4">
          <Skeleton className="h-10 w-3/4 rounded-lg" />
          <Skeleton className="h-6 w-1/2 rounded-lg" />
          <Skeleton className="h-80 w-full rounded-2xl" />
        </div>
      </div>
    </main>
  </div>
));
LoadingSkeleton.displayName = "LoadingSkeleton";

// ─── Booking Form Loading Fallback ───
const BookingFormFallback = memo(() => (
  <div className="space-y-4 py-4">
    <Skeleton className="h-6 w-40 rounded" />
    <Skeleton className="h-64 w-full rounded-xl" />
    <Skeleton className="h-6 w-32 rounded" />
    <Skeleton className="h-12 w-full rounded-lg" />
    <Skeleton className="h-12 w-full rounded-lg" />
  </div>
));
BookingFormFallback.displayName = "BookingFormFallback";

// ─── Main Component ───
const PublicBooking = () => {
  const { serviceSlug } = useParams<{ serviceSlug: string }>();
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [isImageTransitioning, setIsImageTransitioning] = useState(false);
  const { settings } = useSettings();
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const transitionRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { data: serviceRes, isLoading, error } = useQuery({
    queryKey: ["service", serviceSlug],
    queryFn: () => servicesAPI.getOne(serviceSlug!),
    enabled: !!serviceSlug,
    retry: 1,
    staleTime: 5 * 60 * 1000,      // Cache for 5 min — avoid refetching on focus
    gcTime: 10 * 60 * 1000,         // Keep in garbage-collectable cache for 10 min
    refetchOnWindowFocus: false,     // Public page — no need to refetch on tab switch
  });

  const service = serviceRes?.data;

  // Memoize image URLs array
  const allImages = useMemo(
    () => service?.images?.map(img => img.url) || [],
    [service?.images]
  );

  // Memoize sorted available days
  const sortedDays = useMemo(
    () => service?.availableDays ? [...service.availableDays].sort((a, b) => a - b) : [],
    [service?.availableDays]
  );

  // Stable share handler
  const handleShare = useCallback(() => {
    navigator.clipboard.writeText(window.location.href);
    toast.success("تم نسخ الرابط", {
      icon: <Check className="w-4 h-4 text-green-500" />
    });
  }, []);

  // Image transition with refs for cleanup
  const changeImage = useCallback((newIndex: number) => {
    if (isImageTransitioning) return;
    setIsImageTransitioning(true);

    // Clear any pending transition
    if (transitionRef.current) clearTimeout(transitionRef.current);

    transitionRef.current = setTimeout(() => {
      setActiveImageIndex(newIndex);
      transitionRef.current = setTimeout(() => setIsImageTransitioning(false), TRANSITION_IN_MS);
    }, TRANSITION_OUT_MS);
  }, [isImageTransitioning]);

  const nextImage = useCallback(() => {
    if (allImages.length <= 1) return;
    setActiveImageIndex(prev => {
      const next = (prev + 1) % allImages.length;
      setIsImageTransitioning(true);
      if (transitionRef.current) clearTimeout(transitionRef.current);
      transitionRef.current = setTimeout(() => setIsImageTransitioning(false), TRANSITION_IN_MS);
      return next;
    });
  }, [allImages.length]);

  const prevImage = useCallback(() => {
    if (allImages.length <= 1) return;
    setActiveImageIndex(prev => {
      const next = (prev - 1 + allImages.length) % allImages.length;
      setIsImageTransitioning(true);
      if (transitionRef.current) clearTimeout(transitionRef.current);
      transitionRef.current = setTimeout(() => setIsImageTransitioning(false), TRANSITION_IN_MS);
      return next;
    });
  }, [allImages.length]);

  // Auto-advance with single interval (no dependency on callbacks)
  useEffect(() => {
    if (allImages.length <= 1) return;

    timerRef.current = setInterval(() => {
      setActiveImageIndex(prev => {
        const next = (prev + 1) % allImages.length;
        setIsImageTransitioning(true);
        setTimeout(() => setIsImageTransitioning(false), TRANSITION_IN_MS);
        return next;
      });
    }, AUTO_ADVANCE_MS);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (transitionRef.current) clearTimeout(transitionRef.current);
    };
  }, [allImages.length]);

  // Thumbnail click handler (stable — uses functional setState)
  const handleThumbnailClick = useCallback((idx: number) => {
    setActiveImageIndex(prev => {
      if (prev === idx) return prev;
      setIsImageTransitioning(true);
      if (transitionRef.current) clearTimeout(transitionRef.current);
      transitionRef.current = setTimeout(() => setIsImageTransitioning(false), TRANSITION_IN_MS);
      return idx;
    });
  }, []);

  // JSON-LD (before early returns for Rules of Hooks)
  const jsonLdData = useMemo(() => {
    if (!service) return undefined;
    const baseUrl = window.location.origin;
    return [
      generateServiceJsonLd(service, settings),
      generateBreadcrumbJsonLd([
        { name: settings?.businessName || "Salonak", url: baseUrl },
        { name: service.title, url: `${baseUrl}/book/${service.slug}` },
      ]),
    ];
  }, [service, settings]);

  // SEO description (memoized string construction)
  const seoDescription = useMemo(() => {
    if (!service) return "";
    return `${service.title} - ${service.description?.substring(0, 150)}. احجز موعدك الآن بسعر ${service.price} ج.م | ${settings?.businessName || 'Salonak'}`;
  }, [service, settings?.businessName]);

  // ─── Early Returns ───
  if (isLoading) return <LoadingSkeleton />;

  if (error || !service) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-6">
        <div className="text-center space-y-4 max-w-md">
          <div className="w-20 h-20 mx-auto rounded-2xl bg-muted flex items-center justify-center">
            <Sparkles className="w-10 h-10 text-muted-foreground/50" />
          </div>
          <h1 className="text-2xl font-bold font-arabic">عذراً، الخدمة غير موجودة</h1>
          <p className="text-muted-foreground font-arabic leading-relaxed">
            يبدو أن الرابط غير صحيح أو أن الخدمة لم تعد متاحة للحجز حالياً.
          </p>
          <Button asChild variant="outline" className="gap-2 mt-4">
            <Link to="/">
              <ArrowLeft className="w-4 h-4" /> العودة للرئيسية
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background relative" dir="rtl">
      {/* SEO */}
      <SEOHead
        title={service.title}
        description={seoDescription}
        descriptionEn={`${service.title} - Book now for ${service.price} EGP at ${settings?.businessName || 'Salonak'}. Professional beauty services in Egypt.`}
        image={service.images?.[0]?.url}
        url={`${window.location.origin}/book/${service.slug}`}
        type="product"
        jsonLd={jsonLdData ? { "@graph": jsonLdData } : undefined}
      />

      {/* Subtle Background (GPU-accelerated with will-change) */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden" style={{ willChange: "transform" }}>
        <div className="absolute -top-40 -right-40 w-[500px] h-[500px] bg-primary/[0.03] rounded-full blur-3xl"></div>
        <div className="absolute -bottom-40 -left-40 w-[400px] h-[400px] bg-accent/[0.03] rounded-full blur-3xl"></div>
      </div>

      {/* Header */}
      <header className="sticky top-0 z-50 w-full bg-white/90 backdrop-blur-xl border-b border-border/50 shadow-sm">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 flex h-14 sm:h-16 items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-primary flex items-center justify-center shadow-sm">
              <Sparkles className="w-4 h-4 sm:w-[18px] sm:h-[18px] text-white" />
            </div>
            <span className="text-foreground text-sm sm:text-base font-bold tracking-tight">
              {settings?.businessName || "Salonak"}
            </span>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={handleShare}
            className="rounded-lg gap-2 text-xs sm:text-sm border-border/60 hover:bg-primary/5 hover:text-primary hover:border-primary/30 transition-all duration-200"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">مشاركة</span>
          </Button>
        </div>
      </header>

      <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 lg:py-10 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 sm:gap-8 lg:gap-10 items-start">

          {/* ─── Left Column: Gallery (3/5) ─── */}
          <div className="lg:col-span-3 space-y-5 lg:sticky lg:top-24">
            {/* Image Gallery */}
            <div className="rounded-2xl overflow-hidden bg-white border border-border/60 shadow-sm">
              <div className="relative aspect-[4/3] bg-gradient-to-br from-secondary/30 to-muted/30 group">
                {allImages.length > 0 ? (
                  <>
                    <div className="w-full h-full flex items-center justify-center p-4">
                      <img
                        src={allImages[activeImageIndex]}
                        alt={service.title}
                        className={`max-w-full max-h-full object-contain transition-opacity duration-300 ${
                          isImageTransitioning ? "opacity-0" : "opacity-100"
                        }`}
                        loading="eager"
                        decoding="async"
                        fetchPriority="high"
                      />
                    </div>

                    {allImages.length > 1 && (
                      <>
                        <button
                          onClick={prevImage}
                          aria-label="الصورة السابقة"
                          className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 backdrop-blur-sm border border-border/40 shadow-md flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200 hover:bg-white hover:scale-105"
                        >
                          <ChevronRight className="w-4 h-4 text-foreground" />
                        </button>
                        <button
                          onClick={nextImage}
                          aria-label="الصورة التالية"
                          className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 backdrop-blur-sm border border-border/40 shadow-md flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200 hover:bg-white hover:scale-105"
                        >
                          <ChevronLeft className="w-4 h-4 text-foreground" />
                        </button>
                        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 px-3 py-1.5 bg-black/50 backdrop-blur-sm rounded-full text-white text-xs font-medium">
                          {activeImageIndex + 1} / {allImages.length}
                        </div>
                      </>
                    )}
                  </>
                ) : (
                  <div className="flex items-center justify-center h-full">
                    <div className="text-center space-y-2">
                      <Sparkles className="w-10 h-10 text-muted-foreground/30 mx-auto" />
                      <p className="text-sm text-muted-foreground/50">لا توجد صور</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Thumbnails */}
              {allImages.length > 1 && (
                <div className="flex gap-1.5 p-3 overflow-x-auto scrollbar-hide bg-secondary/20 border-t border-border/30">
                  {allImages.map((img, idx) => (
                    <ImageThumbnail
                      key={idx}
                      src={img}
                      idx={idx}
                      isActive={activeImageIndex === idx}
                      onClick={() => handleThumbnailClick(idx)}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Video */}
            {service.videoUrl && (
              <div className="rounded-2xl overflow-hidden bg-white border border-border/60 shadow-sm">
                <div className="px-5 py-3.5 border-b border-border/30 flex items-center gap-2">
                  <Star className="w-4 h-4 text-primary" />
                  <span className="text-sm font-bold text-foreground">فيديو توضيحي</span>
                </div>
                <div className="aspect-video bg-black">
                  <video src={service.videoUrl.url} controls preload="none" className="w-full h-full object-contain" />
                </div>
              </div>
            )}

            {/* Description - Desktop */}
            <div className="hidden lg:block rounded-2xl bg-white border border-border/60 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-border/30">
                <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-primary" />
                  تفاصيل الخدمة
                </h2>
              </div>
              <div className="px-6 py-5">
                <p className="text-muted-foreground whitespace-pre-line leading-[1.8] text-[15px]">
                  {service.description}
                </p>
              </div>
            </div>
          </div>

          {/* ─── Right Column: Info & Booking (2/5) ─── */}
          <div className="lg:col-span-2 space-y-5">
            {/* Title & Price */}
            <div className="rounded-2xl bg-white border border-border/60 shadow-sm p-5 sm:p-6 space-y-4">
              <div className="space-y-3">
                <h1 className="text-2xl sm:text-3xl font-black font-arabic text-foreground leading-tight tracking-tight">
                  {service.title}
                </h1>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl sm:text-4xl font-black text-primary font-mono tracking-tight">
                    {service.price}
                  </span>
                  <span className="text-base text-muted-foreground font-medium">ج.م / للجلسة</span>
                </div>
              </div>

              <div className="pt-3 border-t border-border/30">
                <p className="text-xs text-muted-foreground mb-2.5 font-medium">الأيام المتاحة</p>
                <div className="flex flex-wrap gap-1.5">
                  {sortedDays.map(day => (
                    <AvailableDayBadge key={day} day={day} />
                  ))}
                </div>
              </div>
            </div>

            {/* Description - Mobile */}
            <div className="lg:hidden rounded-2xl bg-white border border-border/60 shadow-sm overflow-hidden">
              <div className="px-5 py-3.5 border-b border-border/30 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-primary" />
                <span className="text-sm font-bold text-foreground">تفاصيل الخدمة</span>
              </div>
              <div className="px-5 py-4">
                <p className="text-muted-foreground whitespace-pre-line leading-[1.8] text-sm">
                  {service.description}
                </p>
              </div>
            </div>

            {/* Booking Form (Lazy Loaded) */}
            <div className="rounded-2xl bg-white border border-border/60 shadow-sm p-5 sm:p-6 space-y-5">
              <div className="space-y-2">
                <h3 className="font-bold text-lg font-arabic text-foreground flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                    <Star className="w-4 h-4 text-primary" />
                  </div>
                  احجز موعدك الآن
                </h3>
                <p className="text-muted-foreground text-sm leading-relaxed">
                  اختر اليوم والوقت المناسبين لك من القائمة أدناه
                </p>
              </div>

              <Suspense fallback={<BookingFormFallback />}>
                <BookingForm service={service} />
              </Suspense>

              <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground pt-4 border-t border-border/30">
                <Check className="w-3.5 h-3.5 text-green-500" />
                <span>الحجز مؤكد ومضمون عبر منصتنا</span>
              </div>
            </div>

            {/* Contact Info */}
            {settings && (
              <div className="rounded-2xl bg-white border border-border/60 shadow-sm overflow-hidden">
                <div className="px-5 py-3.5 border-b border-border/30">
                  <h3 className="font-bold text-sm text-foreground flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-primary" />
                    معلومات التواصل
                  </h3>
                </div>

                <div className="divide-y divide-border/30">
                  <ContactRow icon={Sparkles}>
                    <p className="font-semibold text-sm text-foreground truncate">{settings.businessName}</p>
                    <p className="text-xs text-muted-foreground truncate" dir="rtl">{settings.businessNameAr}</p>
                  </ContactRow>

                  <ContactRow icon={Phone} href={`tel:${settings.phone}`} isLink>
                    <p className="font-semibold text-sm text-foreground group-hover:text-primary transition-colors">{settings.phone}</p>
                    <p className="text-xs text-muted-foreground">اتصل بنا</p>
                  </ContactRow>

                  <ContactRow icon={MapPin} href={settings.locationLink} target="_blank" isLink>
                    <p className="font-semibold text-sm text-foreground group-hover:text-primary transition-colors truncate">{settings.address}</p>
                    <p className="text-xs text-muted-foreground truncate" dir="rtl">{settings.addressAr}</p>
                  </ContactRow>

                  <ContactRow icon={Clock}>
                    <p className="font-semibold text-sm text-foreground">{settings.workingHours}</p>
                    <p className="text-xs text-muted-foreground" dir="rtl">{settings.workingHoursAr}</p>
                  </ContactRow>
                </div>
              </div>
            )}
          </div>

        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-border/40 py-6 mt-8">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <p className="text-xs text-muted-foreground/70">
            © {new Date().getFullYear()} {settings?.businessName || "Salonak"} — جميع الحقوق محفوظة
          </p>
        </div>
      </footer>
    </div>
  );
};

export default PublicBooking;
