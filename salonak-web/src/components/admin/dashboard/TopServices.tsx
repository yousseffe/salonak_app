import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Eye, Calendar, TrendingUp, Crown, Medal, Award } from "lucide-react";

interface Service {
    _id: string;
    title: string;
    slug: string;
    viewCount: number;
    bookingCount: number;
}

interface TopServicesProps {
    services: Service[];
}

const RANK_STYLES = [
    { icon: Crown, bg: "bg-gradient-to-br from-amber-100 to-yellow-100", color: "text-amber-600", ring: "ring-amber-200" },
    { icon: Medal, bg: "bg-gradient-to-br from-slate-100 to-gray-100", color: "text-slate-500", ring: "ring-slate-200" },
    { icon: Award, bg: "bg-gradient-to-br from-orange-100 to-amber-100", color: "text-orange-500", ring: "ring-orange-200" },
];

export const TopServices = ({ services }: TopServicesProps) => {
    return (
        <Card className="overflow-hidden">
            <CardHeader className="pb-3">
                <CardTitle className="font-arabic flex items-center gap-2 text-base">
                    <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                        <TrendingUp className="w-4 h-4 text-primary" />
                    </div>
                    الخدمات الأكثر طلباً
                </CardTitle>
            </CardHeader>
            <CardContent>
                <div className="space-y-3">
                    {services.length === 0 ? (
                        <div className="text-center py-10 space-y-2">
                            <TrendingUp className="w-8 h-8 text-muted-foreground/30 mx-auto" />
                            <p className="text-sm text-muted-foreground/60 font-arabic">
                                لا توجد خدمات حتى الآن
                            </p>
                        </div>
                    ) : (
                        services.map((service, index) => {
                            const rankStyle = RANK_STYLES[index] || null;
                            const RankIcon = rankStyle?.icon;
                            const conversionRate = service.viewCount > 0
                                ? ((service.bookingCount / service.viewCount) * 100).toFixed(1)
                                : "0";

                            return (
                                <div
                                    key={service._id}
                                    className="flex items-center justify-between p-3.5 rounded-xl border border-border/50 hover:border-primary/20 hover:bg-primary/[0.02] transition-all duration-200 group"
                                >
                                    <div className="flex items-center gap-3 min-w-0">
                                        {/* Rank Badge */}
                                        <div className={`flex items-center justify-center w-9 h-9 rounded-xl font-bold text-sm flex-shrink-0 ${
                                            rankStyle
                                                ? `${rankStyle.bg} ${rankStyle.color} ring-1 ${rankStyle.ring}`
                                                : "bg-secondary text-muted-foreground"
                                        }`}>
                                            {RankIcon ? <RankIcon className="w-4 h-4" /> : index + 1}
                                        </div>
                                        <div className="min-w-0">
                                            <p className="font-bold text-sm font-arabic truncate group-hover:text-primary transition-colors">{service.title}</p>
                                            <div className="flex items-center gap-3 mt-1">
                                                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                                                    <Eye className="h-3 w-3" />
                                                    <span className="font-medium">{service.viewCount.toLocaleString()}</span>
                                                    <span className="text-[10px]">مشاهدة</span>
                                                </div>
                                                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                                                    <Calendar className="h-3 w-3" />
                                                    <span className="font-medium">{service.bookingCount.toLocaleString()}</span>
                                                    <span className="text-[10px]">حجز</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                    <Badge variant="secondary" className="text-[11px] font-bold px-2.5 bg-primary/8 text-primary border-primary/15 flex-shrink-0">
                                        {conversionRate}%
                                    </Badge>
                                </div>
                            );
                        })
                    )}
                </div>
            </CardContent>
        </Card>
    );
};
