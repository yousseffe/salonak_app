import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDistanceToNow } from "date-fns";
import { ar } from "date-fns/locale";

interface Booking {
    _id: string;
    phone: string;
    bookingDate: string;
    status: string;
    serviceId?: {
        title: string;
    } | null;
    createdAt: string;
}

interface RecentBookingsProps {
    bookings: Booking[];
}

const statusColors = {
    pending: "bg-yellow-100 text-yellow-800 border-yellow-200",
    confirmed: "bg-green-100 text-green-800 border-green-200",
    cancelled: "bg-red-100 text-red-800 border-red-200",
    completed: "bg-blue-100 text-blue-800 border-blue-200",
};

export const RecentBookings = ({ bookings }: RecentBookingsProps) => {
    return (
        <Card>
            <CardHeader>
                <CardTitle className="font-arabic">أحدث الحجوزات</CardTitle>
            </CardHeader>
            <CardContent>
                <div className="space-y-4">
                    {bookings.length === 0 ? (
                        <p className="text-sm text-muted-foreground text-center py-8 font-arabic">
                            لا توجد حجوزات حتى الآن
                        </p>
                    ) : (
                        bookings.map((booking) => (
                            <div
                                key={booking._id}
                                className="flex items-center justify-between p-4 rounded-lg border hover:bg-accent transition-colors"
                            >
                                <div className="space-y-1">
                                    <p className="font-medium font-arabic">{booking.serviceId?.title || "حجز عام"}</p>
                                    <p className="text-sm text-muted-foreground">{booking.phone}</p>
                                    <p className="text-xs text-muted-foreground font-arabic">
                                        {formatDistanceToNow(new Date(booking.createdAt), {
                                            addSuffix: true,
                                            locale: ar
                                        })}
                                    </p>
                                </div>
                                <Badge
                                    variant="outline"
                                    className={
                                        statusColors[booking.status as keyof typeof statusColors] || ""
                                    }
                                >
                                    {booking.status === 'pending' && 'قيد الانتظار'}
                                    {booking.status === 'confirmed' && 'مؤكد'}
                                    {booking.status === 'cancelled' && 'ملغي'}
                                    {booking.status === 'completed' && 'مكتمل'}
                                </Badge>
                            </div>
                        ))
                    )}
                </div>
            </CardContent>
        </Card>
    );
};
