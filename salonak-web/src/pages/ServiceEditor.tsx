import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { servicesAPI, uploadAPI, Service } from "@/services/api";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import {
    Loader2,
    ArrowRight,
    Upload,
    X,
    Image as ImageIcon,
    Video,
    Save,
    Trash2,
    GripVertical,
    Share2,
    Eye,
    EyeOff,
    CheckCircle2
} from "lucide-react";
import { toast } from "sonner";
import { ShareLinksDialog } from "@/components/admin/ShareLinksDialog";

const DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

export default function ServiceEditor() {
    const { id } = useParams();
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const isEditMode = !!id;

    // Form State
    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [price, setPrice] = useState("");
    const [isActive, setIsActive] = useState(true);
    const [availableDays, setAvailableDays] = useState<number[]>([]);

    // Media State
    const [images, setImages] = useState<{ url: string; publicId: string }[]>([]);
    const [videoUrl, setVideoUrl] = useState<{ url: string; publicId: string } | null>(null);

    // UI State
    const [uploading, setUploading] = useState(false);
    const [dragActive, setDragActive] = useState(false);
    const [showShareDialog, setShowShareDialog] = useState(false);
    const [createdServiceSlug, setCreatedServiceSlug] = useState("");

    // Fetch Service Data (Edit Mode)
    const { data: serviceResponse, isLoading: isLoadingService } = useQuery({
        queryKey: ["service", id],
        queryFn: () => servicesAPI.getOne(id!),
        enabled: isEditMode,
    });

    useEffect(() => {
        if (serviceResponse?.data) {
            const service = serviceResponse.data;
            setTitle(service.title);
            setDescription(service.description);
            setPrice(String(service.price));
            setIsActive(service.isActive);
            setAvailableDays(service.availableDays);
            setImages(service.images || []);
            setVideoUrl(service.videoUrl || null);
        }
    }, [serviceResponse]);

    // Mutations
    const createMutation = useMutation({
        mutationFn: (data: any) => servicesAPI.create(data),
        onSuccess: (response: any) => {
            queryClient.invalidateQueries({ queryKey: ["services"] });
            toast.success("تم إنشاء الخدمة بنجاح");
            // Show share links dialog with the new service slug
            const slug = response?.data?.slug || '';
            setCreatedServiceSlug(slug);
            setShowShareDialog(true);
        },
        onError: (err: any) => toast.error(err.message),
    });

    const updateMutation = useMutation({
        mutationFn: (data: any) => servicesAPI.update(id!, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["services"] });
            queryClient.invalidateQueries({ queryKey: ["service", id] });
            toast.success("تم تحديث الخدمة بنجاح");
            navigate("/admin/services");
        },
        onError: (err: any) => toast.error(err.message),
    });

    // Handlers
    const handleSave = () => {
        if (!title || !price || availableDays.length === 0) {
            toast.error("يرجى التأكد من ملء العنوان، السعر، واختيار يوم واحد على الأقل");
            return;
        }

        const data = {
            title,
            description,
            price: Number(price),
            isActive,
            availableDays,
            images,
            videoUrl: videoUrl || undefined,
        };

        if (isEditMode) {
            updateMutation.mutate(data);
        } else {
            createMutation.mutate(data);
        }
    };

    const handleDrag = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.type === "dragenter" || e.type === "dragover") {
            setDragActive(true);
        } else if (e.type === "dragleave") {
            setDragActive(false);
        }
    };

    const handleDrop = async (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setDragActive(false);

        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            await handleUpload(Array.from(e.dataTransfer.files));
        }
    };

    const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files.length > 0) {
            await handleUpload(Array.from(e.target.files));
        }
    };

    const handleUpload = async (files: File[]) => {
        setUploading(true);
        try {
            // Split files into images and videos
            const imageFiles = files.filter(f => f.type.startsWith("image/"));
            const videoFiles = files.filter(f => f.type.startsWith("video/"));

            // Upload Images
            if (imageFiles.length > 0) {
                const res = await uploadAPI.multiple(imageFiles, "services/images");
                const newImages = res.data.map((img: any) => ({
                    url: img.url,
                    publicId: img.public_id
                }));
                setImages(prev => [...prev, ...newImages]);
            }

            // Upload Video (Only 1 allow for now as per schema)
            if (videoFiles.length > 0) {
                // Just take the first video
                const res = await uploadAPI.single(videoFiles[0], "services/videos");
                setVideoUrl({
                    url: res.data.url,
                    publicId: res.data.public_id
                });
            }

            toast.success("تم رفع الملفات بنجاح");
        } catch (error) {
            console.error(error);
            toast.error("فشل رفع بعض الملفات");
        } finally {
            setUploading(false);
        }
    };

    const removeImage = (index: number) => {
        setImages(prev => prev.filter((_, i) => i !== index));
        // Optional: Call API to delete from Cloudinary if needed immediately
        // uploadAPI.delete(images[index].publicId);
    };

    const removeVideo = () => {
        setVideoUrl(null);
    };

    const moveImage = (fromIndex: number, direction: 'left' | 'right') => {
        if (direction === 'left' && fromIndex === 0) return;
        if (direction === 'right' && fromIndex === images.length - 1) return;

        const toIndex = direction === 'left' ? fromIndex - 1 : fromIndex + 1;
        const newImages = [...images];
        const [movedCustomer] = newImages.splice(fromIndex, 1);
        newImages.splice(toIndex, 0, movedCustomer);
        setImages(newImages);
    };

    const toggleDay = (dayIndex: number) => {
        setAvailableDays(prev =>
            prev.includes(dayIndex)
                ? prev.filter(d => d !== dayIndex)
                : [...prev, dayIndex].sort()
        );
    };

    if (isEditMode && isLoadingService) {
        return (
            <AdminLayout>
                <div className="flex items-center justify-center h-[60vh]">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
            </AdminLayout>
        );
    }

    const isSaving = createMutation.isPending || updateMutation.isPending;

    return (
        <AdminLayout>
            <div className="max-w-5xl mx-auto space-y-6 pb-20" dir="rtl">
                {/* Header */}
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <Button variant="ghost" size="icon" onClick={() => navigate("/admin/services")}>
                            <ArrowRight className="h-5 w-5" />
                        </Button>
                        <div>
                            <h1 className="text-2xl font-bold font-arabic">
                                {isEditMode ? "تعديل الخدمة" : "إضافة خدمة جديدة"}
                            </h1>
                            <p className="text-sm text-muted-foreground font-arabic">
                                {isEditMode ? `تعديل: ${title}` : "املأ البيانات التالية لإنشاء خدمة جديدة"}
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        <Button variant="outline" onClick={() => navigate("/admin/services")} disabled={isSaving}>
                            إلغاء
                        </Button>
                        <Button onClick={handleSave} disabled={isSaving || uploading} className="gap-2">
                            {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                            <Save className="h-4 w-4" />
                            حفظ الخدمة
                        </Button>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Main Content (Left Column - 2 cols) */}
                    <div className="lg:col-span-2 space-y-6">

                        {/* Basic Info */}
                        <Card>
                            <CardHeader>
                                <CardTitle className="font-arabic">بيانات الخدمة</CardTitle>
                                <CardDescription className="font-arabic">المعلومات الأساسية التي ستظهر للعملاء</CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="space-y-2">
                                    <Label htmlFor="title">عنوان الخدمة</Label>
                                    <Input
                                        id="title"
                                        placeholder="مثال: جلسة تصوير خارجية"
                                        value={title}
                                        onChange={e => setTitle(e.target.value)}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="description">الوصف</Label>
                                    <Textarea
                                        id="description"
                                        placeholder="أضف وصفاً تفصيلياً..."
                                        rows={6}
                                        className="resize-none"
                                        value={description}
                                        onChange={e => setDescription(e.target.value)}
                                    />
                                </div>
                            </CardContent>
                        </Card>

                        {/* Media Gallery */}
                        <Card>
                            <CardHeader>
                                <CardTitle className="font-arabic">الوسائط (صور وفيديو)</CardTitle>
                                <CardDescription className="font-arabic">إدارة الصور والفيديو الخاص بالخدمة</CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                {/* Upload Area */}
                                <div
                                    className={`
                    border-2 border-dashed rounded-xl p-8 transition-colors
                    flex flex-col items-center justify-center text-center cursor-pointer
                    ${dragActive ? "border-primary bg-primary/5" : "border-border hover:border-primary/50 hover:bg-muted/50"}
                  `}
                                    onDragEnter={handleDrag}
                                    onDragLeave={handleDrag}
                                    onDragOver={handleDrag}
                                    onDrop={handleDrop}
                                    onClick={() => document.getElementById("media-upload")?.click()}
                                >
                                    <input
                                        id="media-upload"
                                        type="file"
                                        className="hidden"
                                        multiple
                                        accept="image/*,video/*"
                                        onChange={handleFileSelect}
                                        disabled={uploading}
                                    />
                                    {uploading ? (
                                        <>
                                            <Loader2 className="h-10 w-10 text-primary animate-spin mb-4" />
                                            <p className="text-sm font-medium">جاري رفع الملفات...</p>
                                        </>
                                    ) : (
                                        <>
                                            <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mb-4">
                                                <Upload className="h-6 w-6 text-muted-foreground" />
                                            </div>
                                            <h3 className="font-semibold text-lg mb-1 font-arabic">اضغط للرفع أو اسحب الملفات هنا</h3>
                                            <p className="text-sm text-muted-foreground font-arabic">ندعم الصور (PNG, JPG) والفيديو (MP4)</p>
                                        </>
                                    )}
                                </div>

                                {/* Media Grid */}
                                <div className="space-y-4">

                                    {/* Video Section */}
                                    {videoUrl && (
                                        <div className="space-y-2">
                                            <Label className="text-xs text-muted-foreground uppercase font-bold tracking-wider">الفيديو</Label>
                                            <div className="relative group rounded-lg overflow-hidden border bg-black/5 aspect-video w-full sm:w-1/2">
                                                <video src={videoUrl.url} className="w-full h-full object-cover" controls />
                                                <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                    <Button variant="destructive" size="icon" className="h-8 w-8" onClick={removeVideo}>
                                                        <Trash2 className="h-4 w-4" />
                                                    </Button>
                                                </div>
                                                <div className="absolute bottom-2 right-2 bg-black/70 text-white text-xs px-2 py-1 rounded flex items-center gap-1">
                                                    <Video className="h-3 w-3" /> فيديو
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {/* Images Section */}
                                    {images.length > 0 && (
                                        <div className="space-y-2">
                                            <Label className="text-xs text-muted-foreground uppercase font-bold tracking-wider">الصور ({images.length})</Label>
                                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                                {images.map((img, idx) => (
                                                    <div key={idx} className="group relative aspect-square bg-muted rounded-lg overflow-hidden border hover:shadow-md transition-all">
                                                        <img src={img.url} alt="" className="w-full h-full object-cover" />

                                                        {/* Actions Overlay */}
                                                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-between p-2">
                                                            <div className="flex justify-end">
                                                                <Button
                                                                    variant="destructive"
                                                                    size="icon"
                                                                    className="h-7 w-7"
                                                                    onClick={(e) => { e.stopPropagation(); removeImage(idx); }}
                                                                >
                                                                    <Trash2 className="h-3.5 w-3.5" />
                                                                </Button>
                                                            </div>

                                                            {/* Reorder Buttons (Simple) */}
                                                            <div className="flex justify-between gap-1">
                                                                <Button
                                                                    variant="secondary"
                                                                    size="icon"
                                                                    className={`h-6 w-6 ${idx === 0 ? "invisible" : ""}`}
                                                                    onClick={(e) => { e.stopPropagation(); moveImage(idx, 'left'); }}
                                                                    title="تحريك لليمين"
                                                                >
                                                                    <ArrowRight className="h-3 w-3" />
                                                                </Button>
                                                                <span className="bg-black/60 text-white text-[10px] px-1.5 rounded flex items-center">
                                                                    {idx + 1}
                                                                </span>
                                                                <Button
                                                                    variant="secondary"
                                                                    size="icon"
                                                                    className={`h-6 w-6 ${idx === images.length - 1 ? "invisible" : ""}`}
                                                                    onClick={(e) => { e.stopPropagation(); moveImage(idx, 'right'); }} // RTL: right moves to left visually in grid? No, array index + 1
                                                                    title="تحريك لليسار"
                                                                >
                                                                    {/* In RTL, left arrow points right. So visually we want to move 'forward' or 'backward'. 
                                      Let's use simple arrows and logic. 'left' decreases index (moves to start), 'right' increases index. */}
                                                                    <ArrowRight className="h-3 w-3 rotate-180" />
                                                                </Button>
                                                            </div>
                                                        </div>

                                                        {/* Main Badge */}
                                                        {idx === 0 && (
                                                            <div className="absolute top-2 left-2 bg-primary text-primary-foreground text-xs px-2 py-1 rounded shadow-sm font-arabic">
                                                                الرئيسية
                                                            </div>
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                    </div>

                    {/* Sidebar (Right Column) */}
                    <div className="space-y-6">

                        {/* Status Section */}
                        <Card className="overflow-hidden border-2 transition-all">
                            <CardHeader className="pb-3">
                                <div className="flex items-center justify-between">
                                    <CardTitle className="font-arabic text-lg flex items-center gap-2">
                                        <span>حالة الخدمة</span>
                                        <span className={`text-xs px-2.5 py-0.5 rounded-full font-semibold ${
                                            isActive 
                                                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30" 
                                                : "bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30"
                                        }`}>
                                            {isActive ? "● نشط الآن" : "● غير نشط"}
                                        </span>
                                    </CardTitle>
                                </div>
                                <CardDescription className="font-arabic text-xs">
                                    حدد ما إذا كانت هذه الخدمة متاحة للحجز على الموقع أم مخفية
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-3 pt-1">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    {/* Active Option */}
                                    <button
                                        type="button"
                                        onClick={() => setIsActive(true)}
                                        className={`relative p-3.5 rounded-xl border-2 text-right transition-all flex flex-col justify-between gap-3 group ${
                                            isActive
                                                ? "bg-emerald-500/10 border-emerald-500 shadow-md shadow-emerald-500/10 text-emerald-950 dark:text-emerald-100"
                                                : "bg-background border-border hover:border-emerald-500/50 hover:bg-emerald-500/5 text-muted-foreground"
                                        }`}
                                    >
                                        <div className="flex items-center justify-between w-full">
                                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                                                isActive ? "bg-emerald-500 text-white" : "bg-muted text-muted-foreground"
                                            }`}>
                                                <Eye className="w-4 h-4" />
                                            </div>
                                            {isActive && (
                                                <CheckCircle2 className="w-5 h-5 text-emerald-500 animate-in zoom-in-50" />
                                            )}
                                        </div>
                                        <div>
                                            <div className="font-bold text-sm font-arabic">نشـط ومتاح</div>
                                            <div className="text-[11px] opacity-80 font-arabic mt-0.5">ظاهرة للعملاء ومتاحة للحجز</div>
                                        </div>
                                    </button>

                                    {/* Inactive Option */}
                                    <button
                                        type="button"
                                        onClick={() => setIsActive(false)}
                                        className={`relative p-3.5 rounded-xl border-2 text-right transition-all flex flex-col justify-between gap-3 group ${
                                            !isActive
                                                ? "bg-rose-500/10 border-rose-500 shadow-md shadow-rose-500/10 text-rose-950 dark:text-rose-100"
                                                : "bg-background border-border hover:border-rose-500/50 hover:bg-rose-500/5 text-muted-foreground"
                                        }`}
                                    >
                                        <div className="flex items-center justify-between w-full">
                                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                                                !isActive ? "bg-rose-500 text-white" : "bg-muted text-muted-foreground"
                                            }`}>
                                                <EyeOff className="w-4 h-4" />
                                            </div>
                                            {!isActive && (
                                                <CheckCircle2 className="w-5 h-5 text-rose-500 animate-in zoom-in-50" />
                                            )}
                                        </div>
                                        <div>
                                            <div className="font-bold text-sm font-arabic">غير نشط (مسودة)</div>
                                            <div className="text-[11px] opacity-80 font-arabic mt-0.5">مخفية من الحجز حالياً</div>
                                        </div>
                                    </button>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Pricing */}
                        <Card>
                            <CardHeader>
                                <CardTitle className="font-arabic text-lg">التسعير</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="space-y-2">
                                    <Label htmlFor="price">السعر (ج.م)</Label>
                                    <Input
                                        id="price"
                                        type="number"
                                        min="0"
                                        placeholder="0.00"
                                        className="font-mono text-lg"
                                        value={price}
                                        onChange={e => setPrice(e.target.value)}
                                    />
                                </div>
                            </CardContent>
                        </Card>

                        {/* Availability */}
                        <Card>
                            <CardHeader>
                                <CardTitle className="font-arabic text-lg">أيام العمل</CardTitle>
                                <CardDescription className="font-arabic">حدد الأيام المتاحة للحجز</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <div className="grid grid-cols-2 gap-2">
                                    {DAYS.map((day, idx) => (
                                        <div
                                            key={idx}
                                            onClick={() => toggleDay(idx)}
                                            className={`
                        cursor-pointer px-3 py-2 rounded-md border text-sm text-center transition-all font-arabic
                        ${availableDays.includes(idx)
                                                    ? "bg-primary text-primary-foreground border-primary font-medium"
                                                    : "bg-background hover:bg-accent text-muted-foreground"}
                      `}
                                        >
                                            {day}
                                        </div>
                                    ))}
                                </div>
                                {availableDays.length === 0 && (
                                    <p className="text-xs text-destructive mt-3 text-center font-arabic">
                                        * يجب اختيار يوم واحد على الأقل
                                    </p>
                                )}
                            </CardContent>
                        </Card>

                    </div>
                </div>
            </div>

            {/* Share Links Dialog - Shows after service creation */}
            <ShareLinksDialog
                open={showShareDialog}
                onOpenChange={(open) => {
                    setShowShareDialog(open);
                    if (!open) {
                        navigate("/admin/services");
                    }
                }}
                serviceSlug={createdServiceSlug}
                serviceTitle={title}
            />
        </AdminLayout>
    );
}
