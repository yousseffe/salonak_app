import { useQuery } from "@tanstack/react-query";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { StatsCards } from "@/components/admin/dashboard/StatsCards";
import { ChartsSection } from "@/components/admin/dashboard/ChartsSection";
import { RecentBookings } from "@/components/admin/dashboard/RecentBookings";
import { TopServices } from "@/components/admin/dashboard/TopServices";
import { analyticsAPI, bookingsAPI } from "@/services/api";
import { Sparkles } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

const Dashboard = () => {
    // Combine all dashboard data calls into 1 parallel Promise.all query
    // This executes all requests simultaneously over 1 network roundtrip
    const { data: dashboardContent, isLoading } = useQuery({
        queryKey: ["dashboard-full-data"],
        staleTime: 0,
        gcTime: 0,
        refetchOnWindowFocus: false,
        refetchOnMount: true,
        queryFn: async () => {
            const [dashboardRes, bookingStatsRes, timelineRes] = await Promise.all([
                analyticsAPI.getDashboard({ days: 30 }),
                bookingsAPI.getStats(),
                analyticsAPI.getTimeline({ days: 30 }),
            ]);

            return {
                dashboard: dashboardRes?.data || undefined,
                bookingStats: bookingStatsRes?.data || undefined,
                timeline: timelineRes?.data || [],
            };
        },
    });

    const statsData = dashboardContent?.dashboard;
    const timeline = dashboardContent?.timeline || [];
    const recentBookings = dashboardContent?.bookingStats?.recent || [];

    // Extract platforms and sources directly from dashboard stats
    const platforms = statsData?.platforms || undefined;
    const sources = statsData?.sources || undefined;

    return (
        <AdminLayout>
            <div className="space-y-8" dir="rtl">
                {/* Header — Renders INSTANTLY */}
                <div className="space-y-3">
                    <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-primary to-accent flex items-center justify-center shadow-lg">
                            <Sparkles className="w-6 h-6 text-white" />
                        </div>
                        <div>
                            <h1 className="text-4xl font-black font-arabic gradient-text">
                                لوحة التحكم
                            </h1>
                            <p className="text-muted-foreground mt-1 font-arabic text-lg">
                                ✨ أهلاً بك! إليك نظرة عامة على أداء خدماتك
                            </p>
                        </div>
                    </div>
                    <div className="h-1 w-24 bg-gradient-to-r from-primary to-accent rounded-full"></div>
                </div>

                {/* Instant Skeleton Loaders while fetching */}
                {isLoading ? (
                    <div className="space-y-8">
                        {/* Stats Cards Skeleton */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                            {[1, 2, 3, 4].map((i) => (
                                <Skeleton key={i} className="h-32 rounded-2xl" />
                            ))}
                        </div>

                        {/* Charts Skeleton */}
                        <Skeleton className="h-80 rounded-2xl" />

                        {/* Tables Skeleton */}
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            <Skeleton className="h-64 rounded-2xl" />
                            <Skeleton className="h-64 rounded-2xl" />
                        </div>
                    </div>
                ) : (
                    <>
                        <StatsCards data={statsData ? { overview: statsData.overview } : undefined} />

                        <ChartsSection
                            timeline={timeline}
                            platforms={platforms}
                            sources={sources}
                        />

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            <TopServices services={statsData?.topServices || []} />
                            <RecentBookings bookings={recentBookings} />
                        </div>
                    </>
                )}
            </div>
        </AdminLayout>
    );
};

export default Dashboard;
