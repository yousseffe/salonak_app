import { useEffect } from "react";
import { useSettings } from "@/contexts/SettingsContext";

interface SEOHeadProps {
  title?: string;
  titleEn?: string;
  description?: string;
  descriptionEn?: string;
  image?: string;
  url?: string;
  type?: "website" | "product" | "article";
  jsonLd?: Record<string, any>;
  noIndex?: boolean;
}

/**
 * SEOHead - Manages document meta tags for SEO (Bilingual AR + EN)
 * Updates title, description, OG tags, Twitter cards, hreflang, and JSON-LD dynamically
 */
export function SEOHead({
  title,
  titleEn,
  description,
  descriptionEn,
  image,
  url,
  type = "website",
  jsonLd,
  noIndex = false,
}: SEOHeadProps) {
  const { settings } = useSettings();

  const businessName = settings?.businessName || "Salonak";
  const businessNameAr = settings?.businessNameAr || "صالونك";

  // Bilingual title: "Arabic Title | English Title | Brand"
  const arTitle = title || businessNameAr;
  const enTitle = titleEn || title || businessName;
  const fullTitle = title
    ? `${arTitle} | ${enTitle !== arTitle ? enTitle + " | " : ""}${businessName}`
    : `${businessName} | ${businessNameAr}`;

  // Bilingual description
  const defaultDescAr = `${businessNameAr} - وجهتك المثالية لخدمات التجميل والعناية. احجز موعدك الآن واحصل على أفضل الخدمات بأسعار مميزة.`;
  const defaultDescEn = `${businessName} - Your destination for premium beauty and skincare services. Book your appointment now.`;
  const metaDescriptionAr = description || defaultDescAr;
  const metaDescriptionEn = descriptionEn || defaultDescEn;
  // Combined bilingual description for maximum search coverage
  const combinedDescription = `${metaDescriptionEn} ${metaDescriptionAr}`;

  const metaImage = image || settings?.logoUrl || "";
  const currentUrl = url || window.location.href;

  useEffect(() => {
    // Title
    document.title = fullTitle;

    // Standard meta tags (bilingual combined)
    setMeta("description", combinedDescription);
    setMeta("author", `${businessName} - ${businessNameAr}`);

    // Open Graph (bilingual)
    setMeta("og:title", fullTitle, "property");
    setMeta("og:description", combinedDescription, "property");
    setMeta("og:type", type, "property");
    setMeta("og:url", currentUrl, "property");
    if (metaImage) {
      setMeta("og:image", metaImage, "property");
      setMeta("og:image:width", "1200", "property");
      setMeta("og:image:height", "630", "property");
    }
    setMeta("og:site_name", businessName, "property");
    setMeta("og:locale", "ar_EG", "property");
    setMeta("og:locale:alternate", "en_US", "property");

    // Twitter Card (bilingual)
    setMeta("twitter:card", "summary_large_image");
    setMeta("twitter:title", fullTitle);
    setMeta("twitter:description", combinedDescription);
    if (metaImage) {
      setMeta("twitter:image", metaImage);
    }

    // Robots
    if (noIndex) {
      setMeta("robots", "noindex, nofollow");
    } else {
      setMeta("robots", "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1");
    }

    // Canonical URL
    setCanonical(currentUrl);

    // Hreflang tags (tells Google this URL serves both AR and EN)
    setHreflang("ar", currentUrl);
    setHreflang("en", currentUrl);
    setHreflang("x-default", currentUrl);

    // JSON-LD Structured Data
    if (jsonLd) {
      setJsonLd(jsonLd);
    }

    // Cleanup
    return () => {
      removeJsonLd();
    };
  }, [fullTitle, combinedDescription, metaImage, currentUrl, type, noIndex, jsonLd]);

  return null;
}

// ─── Utility Functions ───

function setMeta(nameOrProp: string, content: string, attribute: "name" | "property" = "name") {
  let el = document.querySelector(`meta[${attribute}="${nameOrProp}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attribute, nameOrProp);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

function setCanonical(url: string) {
  let el = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", "canonical");
    document.head.appendChild(el);
  }
  el.setAttribute("href", url);
}

function setHreflang(lang: string, url: string) {
  const selector = `link[rel="alternate"][hreflang="${lang}"]`;
  let el = document.querySelector(selector) as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", "alternate");
    el.setAttribute("hreflang", lang);
    document.head.appendChild(el);
  }
  el.setAttribute("href", url);
}

function setJsonLd(data: Record<string, any>) {
  removeJsonLd();
  const script = document.createElement("script");
  script.type = "application/ld+json";
  script.id = "seo-json-ld";
  script.textContent = JSON.stringify(data);
  document.head.appendChild(script);
}

function removeJsonLd() {
  const existing = document.getElementById("seo-json-ld");
  if (existing) existing.remove();
}

// ─── JSON-LD Generators (Bilingual) ───

/**
 * Generate JSON-LD for the main business (BeautySalon schema — bilingual)
 */
export function generateBusinessJsonLd(settings: any) {
  return {
    "@context": "https://schema.org",
    "@type": "BeautySalon",
    name: settings.businessName,
    alternateName: settings.businessNameAr,
    description: `${settings.businessName} - Professional beauty and skincare services. Book your appointment online. ${settings.businessNameAr || ''} - وجهتك المثالية لخدمات التجميل والعناية. احجز موعدك الآن.`,
    url: window.location.origin,
    telephone: settings.phone,
    email: settings.email,
    address: {
      "@type": "PostalAddress",
      streetAddress: settings.address,
      addressLocality: settings.addressAr,
      addressCountry: "EG",
    },
    ...(settings.logoUrl && { logo: settings.logoUrl, image: settings.logoUrl }),
    openingHours: settings.workingHours,
    knowsLanguage: ["ar", "en"],
    sameAs: [
      settings.facebook,
      settings.instagram,
      settings.whatsapp ? `https://wa.me/${settings.whatsapp}` : undefined,
    ].filter(Boolean),
    priceRange: "$$",
    areaServed: {
      "@type": "Country",
      name: "Egypt",
    },
  };
}

/**
 * Generate JSON-LD for a service (Service schema — bilingual)
 */
export function generateServiceJsonLd(service: any, settings: any) {
  const baseUrl = window.location.origin;
  const providerName = settings?.businessName || "Salonak";
  const providerNameAr = settings?.businessNameAr || "صالونك";

  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name: service.title,
    // Bilingual description for search coverage
    description: `${service.description} | ${service.title} - Book online at ${providerName}. احجز اونلاين في ${providerNameAr}.`,
    url: `${baseUrl}/book/${service.slug}`,
    inLanguage: ["ar", "en"],
    provider: {
      "@type": "BeautySalon",
      name: providerName,
      alternateName: providerNameAr,
      ...(settings?.phone && { telephone: settings.phone }),
      ...(settings?.address && {
        address: {
          "@type": "PostalAddress",
          streetAddress: settings.address,
          addressCountry: "EG",
        },
      }),
    },
    offers: {
      "@type": "Offer",
      price: service.price,
      priceCurrency: "EGP",
      availability: service.isActive
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
      url: `${baseUrl}/book/${service.slug}`,
    },
    ...(service.images?.length > 0 && {
      image: service.images.map((img: any) => img.url),
    }),
    ...(service.videoUrl?.url && {
      video: {
        "@type": "VideoObject",
        contentUrl: service.videoUrl.url,
        name: `${service.title} - فيديو توضيحي | Demo Video`,
      },
    }),
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": `${baseUrl}/book/${service.slug}`,
      inLanguage: ["ar", "en"],
    },
  };
}

/**
 * Generate BreadcrumbList JSON-LD
 */
export function generateBreadcrumbJsonLd(items: { name: string; url: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}
