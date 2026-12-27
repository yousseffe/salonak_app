import { Card, CardContent } from "@/components/ui/card";
import { TrendingUp, Heart, Eye, Sparkles } from "lucide-react";

interface StatsCardsProps {
    data: {
        overview: {
            totalServices: number;
            activeServices: number;
            totalBookings: number;
            recentBookings: number;
            totalViews: number;
            uniqueVisitors: number;
            conversionRate: string;
        };
    } | undefined;
}

export const StatsCards = ({ data }: StatsCardsProps) => {
    if (!data || !data.overview) return null;

    const { overview } = data;

    const stats = [
        {
            title: "إجمالي الخدمات",
            value: overview.totalServices,
            subtitle: `${overview.activeServices} نشطة`,
            icon: Sparkles,
            gradient: "from-pink-400 via-rose-400 to-pink-500",
            iconBg: "bg-gradient-to-br from-pink-100 to-rose-100",
            iconColor: "text-pink-600",
        },
        {
            title: "إجمالي الحجوزات",
            value: overview.totalBookings,
            subtitle: `${overview.recentBookings} هذا الشهر`,
            icon: Heart,
            gradient: "from-purple-400 via-violet-400 to-purple-500",
            iconBg: "bg-gradient-to-br from-purple-100 to-violet-100",
            iconColor: "text-purple-600",
        },
        {
            title: "إجمالي المشاهدات",
            value: overview.totalViews?.toLocaleString() || "0",
            subtitle: `${overview.uniqueVisitors?.toLocaleString() || "0"} زائر فريد`,
            icon: Eye,
            gradient: "from-fuchsia-400 via-pink-400 to-fuchsia-500",
            iconBg: "bg-gradient-to-br from-fuchsia-100 to-pink-100",
            iconColor: "text-fuchsia-600",
        },
        {
            title: "معدل التحويل",
            value: overview.conversionRate,
            subtitle: "من زيارة إلى حجز",
            icon: TrendingUp,
            gradient: "from-rose-400 via-pink-400 to-rose-500",
            iconBg: "bg-gradient-to-br from-rose-100 to-pink-100",
            iconColor: "text-rose-600",
        },
    ];

    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6" dir="rtl">
            {stats.map((stat, index) => (
                <Card
                    key={index}
                    className="group hover:shadow-2xl transition-all duration-500 border-2 hover:border-primary/20 hover:-translate-y-2 overflow-hidden relative bg-gradient-to-br from-white to-pink-50/30"
                >
                    {/* Decorative gradient overlay */}
                    <div className={`absolute inset-0 bg-gradient-to-br ${stat.gradient} opacity-0 group-hover:opacity-5 transition-opacity duration-500`}></div>

                    <CardContent className="p-6 relative z-10">
                        <div className="flex items-start justify-between">
                            <div className="space-y-3 flex-1">
                                <p className="text-sm font-semibold text-muted-foreground/80 font-arabic uppercase tracking-wide">
                                    {stat.title}
                                </p>
                                <p className="text-4xl font-black font-arabic bg-gradient-to-br from-primary via-accent to-primary bg-clip-text text-transparent">
                                    {stat.value}
                                </p>
                                <div className="flex items-center gap-2">
                                    <div className="h-1 w-8 bg-gradient-to-r from-primary to-accent rounded-full"></div>
                                    <p className="text-xs text-muted-foreground font-arabic">
                                        {stat.subtitle}
                                    </p>
                                </div>
                            </div>
                            <div className={`p-4 rounded-2xl ${stat.iconBg} shadow-lg group-hover:scale-110 group-hover:rotate-6 transition-all duration-500 backdrop-blur-sm`}>
                                <stat.icon className={`h-7 w-7 ${stat.iconColor}`} />
                            </div>
                        </div>

                        {/* Floating sparkles animation */}
                        <div className="absolute -bottom-2 -right-2 opacity-0 group-hover:opacity-100 transition-all duration-500">
                            <Sparkles className="w-6 h-6 text-primary/30 animate-pulse" />
                        </div>
                    </CardContent>
                </Card>
            ))}
        </div>
    );
};
