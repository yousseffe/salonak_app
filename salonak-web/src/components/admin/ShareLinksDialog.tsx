import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Check, Copy, Link2, Globe } from "lucide-react";

interface ShareLinksDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  serviceSlug: string;
  serviceTitle: string;
}

// Define the platform configs with UTM params
const PLATFORMS = [
  {
    id: "instagram",
    name: "Instagram",
    icon: "📸",
    color: "from-[#833AB4] via-[#FD1D1D] to-[#F77737]",
    bgColor: "bg-gradient-to-r from-[#833AB4]/10 via-[#FD1D1D]/10 to-[#F77737]/10",
    borderColor: "border-[#C13584]/30",
    utm: { source: "instagram", medium: "social", campaign: "service_share" },
  },
  {
    id: "facebook",
    name: "Facebook",
    icon: "📘",
    color: "from-[#1877F2] to-[#4267B2]",
    bgColor: "bg-[#1877F2]/5",
    borderColor: "border-[#1877F2]/30",
    utm: { source: "facebook", medium: "social", campaign: "service_share" },
  },
  {
    id: "tiktok",
    name: "TikTok",
    icon: "🎵",
    color: "from-[#010101] via-[#25F4EE] to-[#FE2C55]",
    bgColor: "bg-gradient-to-r from-[#25F4EE]/5 to-[#FE2C55]/5",
    borderColor: "border-[#FE2C55]/30",
    utm: { source: "tiktok", medium: "social", campaign: "service_share" },
  },
  {
    id: "whatsapp",
    name: "WhatsApp",
    icon: "💬",
    color: "from-[#25D366] to-[#128C7E]",
    bgColor: "bg-[#25D366]/5",
    borderColor: "border-[#25D366]/30",
    utm: { source: "whatsapp", medium: "social", campaign: "service_share" },
  },
  {
    id: "twitter",
    name: "X (Twitter)",
    icon: "𝕏",
    color: "from-[#1DA1F2] to-[#0d8bd9]",
    bgColor: "bg-[#1DA1F2]/5",
    borderColor: "border-[#1DA1F2]/30",
    utm: { source: "twitter", medium: "social", campaign: "service_share" },
  },
  {
    id: "direct",
    name: "رابط مباشر",
    icon: "🔗",
    color: "from-primary to-accent",
    bgColor: "bg-primary/5",
    borderColor: "border-primary/30",
    utm: { source: "direct", medium: "link", campaign: "service_share" },
  },
];

export function ShareLinksDialog({ open, onOpenChange, serviceSlug, serviceTitle }: ShareLinksDialogProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Build the base URL
  const baseUrl = window.location.origin;

  const buildLink = (platform: typeof PLATFORMS[0]) => {
    const url = new URL(`${baseUrl}/book/${serviceSlug}`);
    url.searchParams.set("utm_source", platform.utm.source);
    url.searchParams.set("utm_medium", platform.utm.medium);
    url.searchParams.set("utm_campaign", platform.utm.campaign);
    return url.toString();
  };

  const copyLink = async (platform: typeof PLATFORMS[0]) => {
    const link = buildLink(platform);
    try {
      await navigator.clipboard.writeText(link);
      setCopiedId(platform.id);
      toast.success(`تم نسخ رابط ${platform.name}`, {
        icon: <Check className="w-4 h-4 text-green-500" />,
      });
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Fallback for older browsers
      const textarea = document.createElement("textarea");
      textarea.value = link;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopiedId(platform.id);
      toast.success(`تم نسخ رابط ${platform.name}`);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  const copyAllLinks = async () => {
    const allLinks = PLATFORMS.map(p => `${p.name}:\n${buildLink(p)}`).join("\n\n");
    await navigator.clipboard.writeText(allLinks);
    toast.success("تم نسخ جميع الروابط");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto" dir="rtl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-arabic text-xl">
            <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center">
              <Link2 className="w-5 h-5 text-primary" />
            </div>
            روابط المشاركة
          </DialogTitle>
          <DialogDescription className="font-arabic text-right leading-relaxed">
            شارك <span className="font-bold text-foreground">{serviceTitle}</span> على المنصات المختلفة.
            كل رابط يحتوي على tracking خاص بالمنصة لتتبع مصدر الزيارات.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2.5 mt-2">
          {PLATFORMS.map((platform) => {
            const link = buildLink(platform);
            const isCopied = copiedId === platform.id;

            return (
              <div
                key={platform.id}
                className={`rounded-xl border ${platform.borderColor} ${platform.bgColor} p-3.5 transition-all duration-200 hover:shadow-sm`}
              >
                <div className="flex items-center justify-between gap-3 mb-2.5">
                  <div className="flex items-center gap-2.5">
                    <span className="text-xl">{platform.icon}</span>
                    <span className="font-bold text-sm text-foreground">{platform.name}</span>
                  </div>
                  <Button
                    variant={isCopied ? "default" : "outline"}
                    size="sm"
                    onClick={() => copyLink(platform)}
                    className={`gap-1.5 text-xs h-8 ${isCopied ? "bg-green-500 hover:bg-green-600" : ""}`}
                  >
                    {isCopied ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        تم النسخ
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        نسخ
                      </>
                    )}
                  </Button>
                </div>
                <Input
                  readOnly
                  value={link}
                  className="text-xs text-left font-mono bg-white/80 border-border/40 h-8 cursor-pointer select-all"
                  dir="ltr"
                  onClick={() => copyLink(platform)}
                />
              </div>
            );
          })}
        </div>

        {/* Copy All Button */}
        <div className="flex gap-2 pt-3 border-t border-border/30 mt-3">
          <Button
            variant="outline"
            className="flex-1 gap-2 font-arabic"
            onClick={copyAllLinks}
          >
            <Globe className="w-4 h-4" />
            نسخ جميع الروابط
          </Button>
          <Button
            variant="ghost"
            className="font-arabic"
            onClick={() => onOpenChange(false)}
          >
            إغلاق
          </Button>
        </div>

        {/* Info Note */}
        <p className="text-[11px] text-muted-foreground/70 text-center leading-relaxed mt-1">
          💡 استخدم الرابط المناسب لكل منصة لتتبع مصدر الحجوزات في لوحة التحكم
        </p>
      </DialogContent>
    </Dialog>
  );
}
