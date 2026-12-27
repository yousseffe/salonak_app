import { Service } from "@/services/api";
import { Button } from "@/components/ui/button";
import { Copy, Edit, Trash, Heart, Eye, Share2, Sparkles, Check } from "lucide-react";
import { toast } from "sonner";
import { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ShareLinksDialog } from "@/components/admin/ShareLinksDialog";

interface ServiceCardProps {
  service: Service;
  onEdit: (service: Service) => void;
  onDelete: (id: string) => void;
}

export function ServiceCard({ service, onEdit, onDelete }: ServiceCardProps) {
  const daysMap = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
  const [showShareDialog, setShowShareDialog] = useState(false);

  const handleCopyLink = () => {
    const url = `${window.location.origin}/book/${service.slug}`;
    navigator.clipboard.writeText(url);
    toast.success("تم نسخ الرابط للحافظة", {
      icon: <Check className="w-4 h-4 text-green-500" />
    });
  };

  return (
    <Card className="group hover:shadow-2xl transition-all duration-500 overflow-hidden border-2 hover:border-primary/30 hover:-translate-y-2 bg-gradient-to-br from-white to-pink-50/30 relative">
      {/* Decorative gradient overlay */}
      <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-accent/5 to-primary/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>

      <div className="aspect-video relative overflow-hidden bg-gradient-to-br from-muted to-pink-100/30">
        {service.images && service.images.length > 0 ? (
          <>
            <img
              src={service.images[0].url}
              alt={service.title}
              className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
          </>
        ) : (
          <div className="w-full h-full flex items-center justify-center text-muted-foreground/30">
            <Sparkles className="w-16 h-16" />
          </div>
        )}

        {/* Floating badges */}
        <div className="absolute top-3 right-3 flex flex-col gap-2">
          <Badge
            variant={service.isActive ? "secondary" : "destructive"}
            className={`glass backdrop-blur-md shadow-lg border-2 ${service.isActive
              ? "bg-green-500/90 text-white border-green-300/50"
              : "bg-red-500/90 text-white border-red-300/50"
              }`}
          >
            {service.isActive ? "✨ نشط" : "⏸️ غير نشط"}
          </Badge>
          {service.price > 0 && (
            <Badge className="glass backdrop-blur-md bg-gradient-to-br from-primary to-accent text-white shadow-lg border-2 border-white/30">
              {service.price} ج.م
            </Badge>
          )}
        </div>

        {/* Floating sparkle */}
        <div className="absolute bottom-3 left-3 opacity-0 group-hover:opacity-100 transition-all duration-500 transform group-hover:rotate-12">
          <Sparkles className="w-6 h-6 text-white/80 animate-pulse" />
        </div>
      </div>

      <CardHeader className="relative z-10">
        <CardTitle className="font-arabic text-xl font-bold gradient-text group-hover:scale-105 transition-transform duration-300">
          {service.title}
        </CardTitle>
        <CardDescription className="font-arabic line-clamp-2 min-h-[2.5em] text-base">
          {service.description}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4 relative z-10">
        <div className="flex flex-wrap gap-2">
          {service.availableDays.map((day) => (
            <Badge
              key={day}
              variant="outline"
              className="text-xs font-semibold bg-gradient-to-br from-primary/10 to-accent/10 border-primary/30 text-primary hover:bg-primary/20 transition-colors duration-300"
            >
              {daysMap[day]}
            </Badge>
          ))}
        </div>

        <div className="flex items-center justify-between text-sm pt-3 border-t border-primary/10">
          <div className="flex items-center gap-2 text-muted-foreground">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-fuchsia-100 to-pink-100 flex items-center justify-center">
              <Eye className="w-4 h-4 text-fuchsia-600" />
            </div>
            <span className="font-semibold">{service.viewCount}</span>
            <span className="text-xs">مشاهدة</span>
          </div>
          <div className="flex items-center gap-2 text-muted-foreground">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-rose-100 to-pink-100 flex items-center justify-center">
              <Heart className="w-4 h-4 text-rose-600" />
            </div>
            <span className="font-semibold">{service.bookingCount}</span>
            <span className="text-xs">حجز</span>
          </div>
        </div>
      </CardContent>

      <CardFooter className="flex justify-between gap-2 pt-0 relative z-10">
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="icon"
            onClick={() => onEdit(service)}
            title="تعديل"
            className="rounded-xl border-2 hover:border-primary hover:bg-primary/10 hover:text-primary transition-all duration-300 hover:scale-110"
          >
            <Edit className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={() => onDelete(service._id)}
            title="حذف"
            className="rounded-xl border-2 text-destructive hover:border-destructive hover:bg-destructive/10 transition-all duration-300 hover:scale-110"
          >
            <Trash className="h-4 w-4" />
          </Button>
        </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setShowShareDialog(true)}
            className="gap-2 rounded-xl bg-gradient-to-br from-primary to-accent text-white hover:shadow-lg transition-all duration-300 hover:scale-105 border-0"
          >
            <Share2 className="h-4 w-4" />
            <span>مشاركة</span>
          </Button>
        </CardFooter>

        {/* Share Links Dialog */}
        <ShareLinksDialog
          open={showShareDialog}
          onOpenChange={setShowShareDialog}
          serviceSlug={service.slug}
          serviceTitle={service.title}
        />
      </Card>
    );
  }
