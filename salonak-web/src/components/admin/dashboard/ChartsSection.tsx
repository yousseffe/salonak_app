import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
    LineChart,
    Line,
    BarChart,
    Bar,
    PieChart,
    Pie,
    Cell,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
    ResponsiveContainer,
} from "recharts";
import { Monitor, Smartphone, Tablet, Globe, Users, Search, Share2, Link2, BarChart3, TrendingUp } from "lucide-react";

interface TimelineItem {
    date: string;
    pageViews: number;
    uniqueVisitors: number;
    bookings: number;
}

interface PlatformData {
    mobile: number;
    tablet: number;
    desktop: number;
    unknown: number;
    total: number;
    percentages: Record<string, string>;
}

interface SourceData {
    direct: number;
    social: number;
    search: number;
    referral: number;
    other: number;
    total: number;
    percentages: Record<string, string>;
}

interface ChartsSectionProps {
    timeline: TimelineItem[] | undefined;
    platforms?: PlatformData | undefined;
    sources?: SourceData | undefined;
}

// ─── Configs ───

const PLATFORM_CONFIG = [
    { key: "mobile", label: "الموبايل", labelEn: "Mobile", color: "#3b82f6", icon: Smartphone },
    { key: "tablet", label: "التابلت", labelEn: "Tablet", color: "#10b981", icon: Tablet },
    { key: "desktop", label: "الكمبيوتر", labelEn: "Desktop", color: "#8b5cf6", icon: Monitor },
    { key: "unknown", label: "غير معروف", labelEn: "Other", color: "#94a3b8", icon: Globe },
] as const;

const SOURCE_CONFIG = [
    { key: "direct", label: "مباشر", labelEn: "Direct", color: "#f59e0b", icon: Link2 },
    { key: "social", label: "سوشيال ميديا", labelEn: "Social", color: "#ec4899", icon: Share2 },
    { key: "search", label: "محركات البحث", labelEn: "Search", color: "#06b6d4", icon: Search },
    { key: "referral", label: "إحالات", labelEn: "Referral", color: "#84cc16", icon: Users },
    { key: "other", label: "أخرى", labelEn: "Other", color: "#6366f1", icon: Globe },
] as const;

// ─── Custom Tooltip ───
const CustomTooltip = ({ active, payload, label }: any) => {
    if (!active || !payload?.length) return null;
    return (
        <div className="bg-white/95 backdrop-blur-sm border border-border/60 rounded-xl shadow-lg p-3 min-w-[160px]" dir="rtl">
            <p className="font-bold text-xs text-muted-foreground mb-2 border-b border-border/30 pb-1.5">{label}</p>
            {payload.map((entry: any, idx: number) => (
                <div key={idx} className="flex items-center justify-between gap-4 py-0.5">
                    <div className="flex items-center gap-1.5">
                        <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: entry.color }} />
                        <span className="text-xs font-medium text-foreground">{entry.name}</span>
                    </div>
                    <span className="text-xs font-bold text-foreground">{entry.value?.toLocaleString()}</span>
                </div>
            ))}
        </div>
    );
};

// ─── Distribution Card (reused for platforms & sources) ───
interface DistItem { key: string; label: string; value: number; color: string; icon: any; percentage: string; }

const DistributionCard = ({ title, icon: TitleIcon, items, total }: {
    title: string; icon: any; items: DistItem[]; total: number;
}) => {
    const hasData = total > 0;

    return (
        <Card className="overflow-hidden">
            <CardHeader className="pb-3">
                <CardTitle className="font-arabic flex items-center gap-2 text-base">
                    <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                        <TitleIcon className="w-4 h-4 text-primary" />
                    </div>
                    {title}
                </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
                {!hasData ? (
                    <div className="text-center py-8">
                        <p className="text-sm text-muted-foreground/60 font-arabic">لا توجد بيانات كافية بعد</p>
                    </div>
                ) : (
                    <>
                        {/* Mini Donut */}
                        <div className="flex justify-center py-2">
                            <div className="w-[180px] h-[180px]">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie
                                            data={items.filter(i => i.value > 0)}
                                            cx="50%"
                                            cy="50%"
                                            innerRadius={50}
                                            outerRadius={75}
                                            paddingAngle={3}
                                            dataKey="value"
                                            strokeWidth={0}
                                        >
                                            {items.filter(i => i.value > 0).map((entry) => (
                                                <Cell key={entry.key} fill={entry.color} />
                                            ))}
                                        </Pie>
                                        <Tooltip
                                            content={({ active, payload }) => {
                                                if (!active || !payload?.length) return null;
                                                const d = payload[0].payload;
                                                return (
                                                    <div className="bg-white/95 backdrop-blur-sm border rounded-lg shadow-lg p-2.5 text-xs" dir="rtl">
                                                        <span className="font-bold">{d.label}</span>: {d.value} ({d.percentage})
                                                    </div>
                                                );
                                            }}
                                        />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        {/* Legend Rows */}
                        <div className="space-y-2">
                            {items.map(item => {
                                const Icon = item.icon;
                                const widthPercent = total > 0 ? Math.max((item.value / total) * 100, 2) : 0;
                                return (
                                    <div key={item.key} className="group">
                                        <div className="flex items-center justify-between mb-1">
                                            <div className="flex items-center gap-2">
                                                <div className="w-6 h-6 rounded-md flex items-center justify-center" style={{ backgroundColor: item.color + '18' }}>
                                                    <Icon className="w-3 h-3" style={{ color: item.color }} />
                                                </div>
                                                <span className="text-xs font-semibold text-foreground">{item.label}</span>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <span className="text-xs font-bold text-foreground">{item.value.toLocaleString()}</span>
                                                <span className="text-[10px] text-muted-foreground font-medium min-w-[36px] text-left">{item.percentage}</span>
                                            </div>
                                        </div>
                                        {/* Progress Bar */}
                                        <div className="h-1.5 w-full bg-secondary/60 rounded-full overflow-hidden">
                                            <div
                                                className="h-full rounded-full transition-all duration-700"
                                                style={{ width: `${widthPercent}%`, backgroundColor: item.color }}
                                            />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {/* Total */}
                        <div className="flex items-center justify-between pt-2 border-t border-border/30">
                            <span className="text-xs font-medium text-muted-foreground">الإجمالي</span>
                            <span className="text-sm font-black text-foreground">{total.toLocaleString()}</span>
                        </div>
                    </>
                )}
            </CardContent>
        </Card>
    );
};

// ─── Main Component ───
export const ChartsSection = ({ timeline, platforms, sources }: ChartsSectionProps) => {

    // Format timeline data for chart
    const timelineData = (timeline || []).map((item) => ({
        date: new Date(item.date).toLocaleDateString("ar-EG", {
            month: "short",
            day: "numeric",
        }),
        views: item.pageViews,
        visitors: item.uniqueVisitors,
        bookings: item.bookings,
    }));

    // Build platform items
    const platformTotal = platforms?.total || 0;
    const platformItems: DistItem[] = PLATFORM_CONFIG.map(cfg => ({
        key: cfg.key,
        label: cfg.label,
        value: platforms?.[cfg.key as keyof PlatformData] as number || 0,
        color: cfg.color,
        icon: cfg.icon,
        percentage: platforms?.percentages?.[cfg.key] || "0%",
    }));

    // Build source items
    const sourceTotal = sources?.total || 0;
    const sourceItems: DistItem[] = SOURCE_CONFIG.map(cfg => ({
        key: cfg.key,
        label: cfg.label,
        value: sources?.[cfg.key as keyof SourceData] as number || 0,
        color: cfg.color,
        icon: cfg.icon,
        percentage: sources?.percentages?.[cfg.key] || "0%",
    }));

    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6" dir="rtl">
            {/* ─── Timeline Chart (Full Width) ─── */}
            <Card className="lg:col-span-2 overflow-hidden">
                <CardHeader className="pb-2">
                    <CardTitle className="font-arabic flex items-center gap-2 text-base">
                        <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                            <TrendingUp className="w-4 h-4 text-primary" />
                        </div>
                        النشاط (آخر 30 يوم)
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    {timelineData.length === 0 ? (
                        <div className="flex items-center justify-center h-[280px]">
                            <p className="text-sm text-muted-foreground/60 font-arabic">لا توجد بيانات كافية بعد</p>
                        </div>
                    ) : (
                        <div className="h-[300px]">
                            <ResponsiveContainer width="100%" height="100%">
                                <LineChart data={timelineData}>
                                    <defs>
                                        <linearGradient id="viewsGradient" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.15} />
                                            <stop offset="100%" stopColor="#3b82f6" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                                    <XAxis
                                        dataKey="date"
                                        tick={{ fontSize: 11, fill: '#94a3b8' }}
                                        tickLine={false}
                                        axisLine={{ stroke: '#e2e8f0' }}
                                    />
                                    <YAxis
                                        tick={{ fontSize: 11, fill: '#94a3b8' }}
                                        tickLine={false}
                                        axisLine={false}
                                        width={40}
                                    />
                                    <Tooltip content={<CustomTooltip />} />
                                    <Legend
                                        wrapperStyle={{ fontSize: '12px', paddingTop: '12px' }}
                                    />
                                    <Line
                                        type="monotone"
                                        dataKey="views"
                                        stroke="#3b82f6"
                                        strokeWidth={2.5}
                                        dot={false}
                                        activeDot={{ r: 5, fill: '#3b82f6', stroke: '#fff', strokeWidth: 2 }}
                                        name="مشاهدات"
                                    />
                                    <Line
                                        type="monotone"
                                        dataKey="visitors"
                                        stroke="#10b981"
                                        strokeWidth={2.5}
                                        dot={false}
                                        activeDot={{ r: 5, fill: '#10b981', stroke: '#fff', strokeWidth: 2 }}
                                        name="زوار فريدون"
                                    />
                                    <Line
                                        type="monotone"
                                        dataKey="bookings"
                                        stroke="#f59e0b"
                                        strokeWidth={2.5}
                                        dot={false}
                                        activeDot={{ r: 5, fill: '#f59e0b', stroke: '#fff', strokeWidth: 2 }}
                                        name="حجوزات"
                                    />
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* ─── Platform Distribution ─── */}
            <DistributionCard
                title="توزيع المنصات"
                icon={BarChart3}
                items={platformItems}
                total={platformTotal}
            />

            {/* ─── Traffic Sources ─── */}
            <DistributionCard
                title="مصادر الزيارات"
                icon={Globe}
                items={sourceItems}
                total={sourceTotal}
            />
        </div>
    );
};
