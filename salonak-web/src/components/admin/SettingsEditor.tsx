import React, { useState, useEffect } from 'react';
import { useSettings } from '@/contexts/SettingsContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2, Save, MapPin, Phone, Mail, Facebook, Instagram, MessageCircle, Clock } from 'lucide-react';
import { toast } from 'sonner';

export const SettingsEditor: React.FC = () => {
    const { settings, loading, updateSettings } = useSettings();
    const [formData, setFormData] = useState({
        businessName: '',
        businessNameAr: '',
        phone: '',
        email: '',
        address: '',
        addressAr: '',
        locationLink: '',
        facebook: '',
        instagram: '',
        whatsapp: '',
        workingHours: '',
        workingHoursAr: '',
    });
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (settings) {
            setFormData({
                businessName: settings.businessName || '',
                businessNameAr: settings.businessNameAr || '',
                phone: settings.phone || '',
                email: settings.email || '',
                address: settings.address || '',
                addressAr: settings.addressAr || '',
                locationLink: settings.locationLink || '',
                facebook: settings.facebook || '',
                instagram: settings.instagram || '',
                whatsapp: settings.whatsapp || '',
                workingHours: settings.workingHours || '',
                workingHoursAr: settings.workingHoursAr || '',
            });
        }
    }, [settings]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);

        try {
            await updateSettings(formData);
            toast.success('Settings updated successfully!');
        } catch (error: any) {
            toast.error(error.message || 'Failed to update settings');
        } finally {
            setSaving(false);
        }
    };

    if (loading && !settings) {
        return (
            <div className="flex items-center justify-center min-h-[400px]">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }

    return (
        <div className="container mx-auto p-6 max-w-4xl">
            <Card>
                <CardHeader>
                    <CardTitle className="text-2xl">Business Settings</CardTitle>
                    <CardDescription>
                        Manage your business information, contact details, and social media links
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleSubmit} className="space-y-6">
                        {/* Business Name */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor="businessName">Business Name (English)</Label>
                                <Input
                                    id="businessName"
                                    name="businessName"
                                    value={formData.businessName}
                                    onChange={handleChange}
                                    placeholder="Salonak"
                                    required
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="businessNameAr">Business Name (Arabic)</Label>
                                <Input
                                    id="businessNameAr"
                                    name="businessNameAr"
                                    value={formData.businessNameAr}
                                    onChange={handleChange}
                                    placeholder="صالونك"
                                    dir="rtl"
                                />
                            </div>
                        </div>

                        {/* Contact Information */}
                        <div className="space-y-4">
                            <h3 className="text-lg font-semibold flex items-center gap-2">
                                <Phone className="h-5 w-5" />
                                Contact Information
                            </h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label htmlFor="phone">Phone Number</Label>
                                    <Input
                                        id="phone"
                                        name="phone"
                                        value={formData.phone}
                                        onChange={handleChange}
                                        placeholder="+20 123 456 7890"
                                        required
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="email">Email</Label>
                                    <Input
                                        id="email"
                                        name="email"
                                        type="email"
                                        value={formData.email}
                                        onChange={handleChange}
                                        placeholder="info@example.com"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Location */}
                        <div className="space-y-4">
                            <h3 className="text-lg font-semibold flex items-center gap-2">
                                <MapPin className="h-5 w-5" />
                                Location
                            </h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label htmlFor="address">Address (English)</Label>
                                    <Input
                                        id="address"
                                        name="address"
                                        value={formData.address}
                                        onChange={handleChange}
                                        placeholder="Cairo, Egypt"
                                        required
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="addressAr">Address (Arabic)</Label>
                                    <Input
                                        id="addressAr"
                                        name="addressAr"
                                        value={formData.addressAr}
                                        onChange={handleChange}
                                        placeholder="القاهرة، مصر"
                                        dir="rtl"
                                    />
                                </div>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="locationLink">Google Maps Link</Label>
                                <Input
                                    id="locationLink"
                                    name="locationLink"
                                    value={formData.locationLink}
                                    onChange={handleChange}
                                    placeholder="https://maps.google.com/..."
                                    type="url"
                                />
                            </div>
                        </div>

                        {/* Working Hours */}
                        <div className="space-y-4">
                            <h3 className="text-lg font-semibold flex items-center gap-2">
                                <Clock className="h-5 w-5" />
                                Working Hours
                            </h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label htmlFor="workingHours">Working Hours (English)</Label>
                                    <Input
                                        id="workingHours"
                                        name="workingHours"
                                        value={formData.workingHours}
                                        onChange={handleChange}
                                        placeholder="9:00 AM - 9:00 PM"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="workingHoursAr">Working Hours (Arabic)</Label>
                                    <Input
                                        id="workingHoursAr"
                                        name="workingHoursAr"
                                        value={formData.workingHoursAr}
                                        onChange={handleChange}
                                        placeholder="9:00 صباحاً - 9:00 مساءً"
                                        dir="rtl"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Social Media */}
                        <div className="space-y-4">
                            <h3 className="text-lg font-semibold">Social Media</h3>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div className="space-y-2">
                                    <Label htmlFor="facebook" className="flex items-center gap-2">
                                        <Facebook className="h-4 w-4" />
                                        Facebook
                                    </Label>
                                    <Input
                                        id="facebook"
                                        name="facebook"
                                        value={formData.facebook}
                                        onChange={handleChange}
                                        placeholder="https://facebook.com/..."
                                        type="url"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="instagram" className="flex items-center gap-2">
                                        <Instagram className="h-4 w-4" />
                                        Instagram
                                    </Label>
                                    <Input
                                        id="instagram"
                                        name="instagram"
                                        value={formData.instagram}
                                        onChange={handleChange}
                                        placeholder="https://instagram.com/..."
                                        type="url"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="whatsapp" className="flex items-center gap-2">
                                        <MessageCircle className="h-4 w-4" />
                                        WhatsApp
                                    </Label>
                                    <Input
                                        id="whatsapp"
                                        name="whatsapp"
                                        value={formData.whatsapp}
                                        onChange={handleChange}
                                        placeholder="+20 123 456 7890"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Submit Button */}
                        <div className="flex justify-end pt-4">
                            <Button type="submit" disabled={saving} size="lg">
                                {saving ? (
                                    <>
                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                        Saving...
                                    </>
                                ) : (
                                    <>
                                        <Save className="mr-2 h-4 w-4" />
                                        Save Settings
                                    </>
                                )}
                            </Button>
                        </div>
                    </form>
                </CardContent>
            </Card>
        </div>
    );
};
