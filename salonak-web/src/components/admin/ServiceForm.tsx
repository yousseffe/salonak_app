import { useState, useEffect } from "react";
import { Service, servicesAPI, uploadAPI } from "@/services/api";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { X, Plus, Upload, Loader2, Image as ImageIcon } from "lucide-react";
import { toast } from "sonner";

const DAYS = ["أحد", "إثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"];

interface Props {
  open: boolean;
  onClose: () => void;
  editService: Service | null;
  onSuccess: () => void;
}

export const ServiceForm = ({ open, onClose, editService, onSuccess }: Props) => {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  // Store existing images (for edit mode)
  const [existingImages, setExistingImages] = useState<{ url: string; publicId: string }[]>([]);
  // Store new image files to upload
  const [newImageFiles, setNewImageFiles] = useState<File[]>([]);
  // Store preview URLs for new images
  const [newImagePreviews, setNewImagePreviews] = useState<string[]>([]);
  const [videoUrl, setVideoUrl] = useState("");
  const [availableDays, setAvailableDays] = useState<number[]>([]);

  // Upload state
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (editService) {
      setTitle(editService.title);
      setDescription(editService.description);
      setPrice(String(editService.price));
      setExistingImages(editService.images || []);
      setNewImageFiles([]);
      setNewImagePreviews([]);
      setVideoUrl(editService.videoUrl?.url || "");
      setAvailableDays(editService.availableDays);
    } else {
      resetForm();
    }
  }, [editService, open]);

  const resetForm = () => {
    setTitle("");
    setDescription("");
    setPrice("");
    setExistingImages([]);
    setNewImageFiles([]);
    setNewImagePreviews([]);
    setVideoUrl("");
    setAvailableDays([]);
  };

  // Mutations
  const createMutation = useMutation({
    mutationFn: (data: any) => servicesAPI.create(data),
    onSuccess: () => {
      toast.success("تم إنشاء الخدمة بنجاح");
      onSuccess();
      onClose();
    },
    onError: (error: any) => {
      toast.error(`خطأ: ${error.message}`);
    }
  });

  const updateMutation = useMutation({
    mutationFn: (data: any) => servicesAPI.update(editService!._id, data),
    onSuccess: () => {
      toast.success("تم تحديث الخدمة بنجاح");
      onSuccess();
      onClose();
    },
    onError: (error: any) => {
      toast.error(`خطأ: ${error.message}`);
    }
  });

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const files = Array.from(e.target.files);

      // Add new files to state
      setNewImageFiles(prev => [...prev, ...files]);

      // Create preview URLs
      const newPreviews = files.map(file => URL.createObjectURL(file));
      setNewImagePreviews(prev => [...prev, ...newPreviews]);

      // Reset input
      e.target.value = "";
    }
  };

  const removeExistingImage = (index: number) => {
    setExistingImages(prev => prev.filter((_, i) => i !== index));
  };

  const removeNewImage = (index: number) => {
    // Revoke object URL to free memory
    URL.revokeObjectURL(newImagePreviews[index]);

    setNewImageFiles(prev => prev.filter((_, i) => i !== index));
    setNewImagePreviews(prev => prev.filter((_, i) => i !== index));
  };

  const toggleDay = (day: number) => {
    setAvailableDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim() || !price || availableDays.length === 0) {
      toast.error("يرجى ملء الحقول الإلزامية واختيار يوم واحد على الأقل");
      return;
    }

    setUploading(true);

    try {
      let uploadedImages: { url: string; publicId: string }[] = [];

      // Upload new images if any
      if (newImageFiles.length > 0) {
        toast.info("جاري رفع الصور...");
        const response = await uploadAPI.multiple(newImageFiles, "services");

        console.log("Upload response:", response);
        console.log("Upload response.data:", response.data);

        uploadedImages = response.data.map((img: any) => {
          console.log("Processing image:", img);
          return {
            url: img.url,
            publicId: img.publicId
          };
        });

        console.log("Uploaded images:", uploadedImages);
      }

      // Combine existing images with newly uploaded ones
      const allImages = [...existingImages, ...uploadedImages];

      console.log("All images (existing + uploaded):", allImages);

      // Prepare service data with proper validation
      const serviceData: any = {
        title: title.trim(),
        description: description.trim(),
        price: Number(price),
        availableDays
      };

      // Only include images if we have valid images
      if (allImages.length > 0) {
        const validImages = allImages.filter(img => img.url && img.publicId);
        console.log("Valid images:", validImages);
        if (validImages.length > 0) {
          serviceData.images = validImages;
        }
      }

      // Only include videoUrl if it's a valid URL
      if (videoUrl && videoUrl.trim()) {
        serviceData.videoUrl = {
          url: videoUrl.trim(),
          publicId: "external"
        };
      }

      console.log("Final serviceData being sent:", serviceData);

      if (editService) {
        await updateMutation.mutateAsync(serviceData);
      } else {
        await createMutation.mutateAsync(serviceData);
      }
    } catch (error) {
      console.error("Error submitting form:", error);
      toast.error("حدث خطأ أثناء الحفظ");
    } finally {
      setUploading(false);
    }
  };

  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  // Combined images for display
  const displayImages = [
    ...existingImages.map(img => ({ url: img.url, type: 'existing' })),
    ...newImagePreviews.map(url => ({ url, type: 'new' }))
  ];

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" dir="rtl">
        <DialogHeader>
          <DialogTitle className="font-arabic text-xl">
            {editService ? "تعديل الخدمة" : "إنشاء خدمة جديدة"}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6 mt-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="title">عنوان الخدمة <span className="text-red-500">*</span></Label>
              <Input
                id="title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثال: جلسة تصوير خارجية"
                disabled={isSubmitting}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="price">السعر (ج.م) <span className="text-red-500">*</span></Label>
              <Input
                id="price"
                type="number"
                min="0"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="0"
                disabled={isSubmitting}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">وصف الخدمة</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="اكتب وصفاً تفصيلياً للخدمة..."
              rows={4}
              disabled={isSubmitting}
            />
          </div>

          <div className="space-y-2">
            <Label>الصور</Label>
            <div className="border-2 border-dashed rounded-lg p-6 flex flex-col items-center justify-center bg-muted/30 hover:bg-muted/50 transition-colors">
              <input
                type="file"
                id="images"
                multiple
                accept="image/*"
                className="hidden"
                onChange={handleImageSelect}
                disabled={uploading || isSubmitting}
              />

              <label htmlFor="images" className="cursor-pointer flex flex-col items-center">
                <Upload className="h-8 w-8 text-muted-foreground mb-2" />
                <p className="text-sm font-medium">اضغط لاختيار الصور</p>
                <p className="text-xs text-muted-foreground mt-1">JPEG, PNG حتى 5MB</p>
                {newImageFiles.length > 0 && (
                  <p className="text-xs text-primary mt-2 font-semibold">
                    ✓ تم اختيار {newImageFiles.length} صورة جديدة
                  </p>
                )}
              </label>
            </div>

            {displayImages.length > 0 && (
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-3 mt-4">
                {displayImages.map((img, idx) => (
                  <div key={idx} className="relative aspect-square rounded-md overflow-hidden border group">
                    <img src={img.url} alt={`Preview ${idx}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => {
                        if (img.type === 'existing') {
                          const existingIndex = existingImages.findIndex(e => e.url === img.url);
                          removeExistingImage(existingIndex);
                        } else {
                          const newIndex = newImagePreviews.indexOf(img.url);
                          removeNewImage(newIndex);
                        }
                      }}
                      className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white"
                      disabled={isSubmitting}
                    >
                      <X className="h-5 w-5" />
                    </button>
                    {img.type === 'new' && (
                      <div className="absolute top-1 right-1 bg-primary text-white text-xs px-2 py-0.5 rounded-full">
                        جديد
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="video">رابط فيديو (يوتيوب/فيميو)</Label>
            <Input
              id="video"
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              placeholder="https://..."
              disabled={isSubmitting}
            />
          </div>

          <div className="space-y-3">
            <Label>الأيام المتاحة للحجز <span className="text-red-500">*</span></Label>
            <div className="flex flex-wrap gap-2">
              {DAYS.map((day, idx) => (
                <div
                  key={idx}
                  onClick={() => !isSubmitting && toggleDay(idx)}
                  className={`
                    cursor-pointer px-4 py-2 rounded-md border text-sm transition-all
                    ${availableDays.includes(idx)
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-background hover:bg-accent text-muted-foreground"}
                    ${isSubmitting ? "opacity-50 cursor-not-allowed" : ""}
                  `}
                >
                  {day}
                </div>
              ))}
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0 mt-6 pt-4 border-t">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
              إلغاء
            </Button>
            <Button type="submit" disabled={isSubmitting || uploading}>
              {isSubmitting && <Loader2 className="ml-2 h-4 w-4 animate-spin" />}
              {editService ? "حفظ التغييرات" : "إنشاء الخدمة"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
