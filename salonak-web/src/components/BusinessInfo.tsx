import React from 'react';
import { useSettings } from '@/contexts/SettingsContext';
import { MapPin, Phone, Mail, Clock, Facebook, Instagram, MessageCircle } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';

export const BusinessInfo: React.FC = () => {
    const { settings, loading } = useSettings();

    if (loading || !settings) {
        return (
            <div className="space-y-3">
                <Skeleton className="h-6 w-48" />
                <Skeleton className="h-4 w-64" />
                <Skeleton className="h-4 w-56" />
            </div>
        );
    }

    return (
        <div className="space-y-4">
            {/* Business Name & Logo */}
            <div className="flex items-center gap-3">
                {settings.logoUrl && (
                    <img
                        src={settings.logoUrl}
                        alt={settings.businessName}
                        className="h-12 w-auto object-contain"
                    />
                )}
                <div>
                    <h3 className="text-xl font-bold">{settings.businessName}</h3>
                    <p className="text-sm text-muted-foreground" dir="rtl">{settings.businessNameAr}</p>
                </div>
            </div>

            {/* Contact Information */}
            <div className="space-y-2 text-sm">
                {/* Phone */}
                <a
                    href={`tel:${settings.phone}`}
                    className="flex items-center gap-2 hover:text-primary transition-colors"
                >
                    <Phone className="h-4 w-4" />
                    <span>{settings.phone}</span>
                </a>

                {/* Email */}
                {settings.email && (
                    <a
                        href={`mailto:${settings.email}`}
                        className="flex items-center gap-2 hover:text-primary transition-colors"
                    >
                        <Mail className="h-4 w-4" />
                        <span>{settings.email}</span>
                    </a>
                )}

                {/* Address */}
                <a
                    href={settings.locationLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 hover:text-primary transition-colors"
                >
                    <MapPin className="h-4 w-4" />
                    <span>{settings.address}</span>
                </a>

                {/* Working Hours */}
                <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4" />
                    <span>{settings.workingHours}</span>
                </div>
            </div>

            {/* Social Media */}
            <div className="flex items-center gap-3">
                {settings.facebook && (
                    <a
                        href={settings.facebook}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-full bg-primary/10 hover:bg-primary hover:text-primary-foreground transition-colors"
                        aria-label="Facebook"
                    >
                        <Facebook className="h-4 w-4" />
                    </a>
                )}
                {settings.instagram && (
                    <a
                        href={settings.instagram}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-full bg-primary/10 hover:bg-primary hover:text-primary-foreground transition-colors"
                        aria-label="Instagram"
                    >
                        <Instagram className="h-4 w-4" />
                    </a>
                )}
                {settings.whatsapp && (
                    <a
                        href={`https://wa.me/${settings.whatsapp.replace(/[^0-9]/g, '')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-full bg-primary/10 hover:bg-primary hover:text-primary-foreground transition-colors"
                        aria-label="WhatsApp"
                    >
                        <MessageCircle className="h-4 w-4" />
                    </a>
                )}
            </div>
        </div>
    );
};

// Compact version for header
export const BusinessInfoCompact: React.FC = () => {
    const { settings, loading } = useSettings();

    if (loading || !settings) {
        return <Skeleton className="h-10 w-48" />;
    }

    return (
        <div className="flex items-center gap-4">
            {settings.logoUrl && (
                <img
                    src={settings.logoUrl}
                    alt={settings.businessName}
                    className="h-10 w-auto object-contain"
                />
            )}
            <div className="hidden md:block">
                <h1 className="text-lg font-bold">{settings.businessName}</h1>
            </div>
        </div>
    );
};

// Contact bar for top of page
export const ContactBar: React.FC = () => {
    const { settings, loading } = useSettings();

    if (loading || !settings) {
        return null;
    }

    return (
        <div className="bg-primary text-primary-foreground py-2 px-4">
            <div className="container mx-auto flex flex-wrap items-center justify-between gap-4 text-sm">
                <div className="flex items-center gap-6">
                    <a href={`tel:${settings.phone}`} className="flex items-center gap-2 hover:opacity-80 transition-opacity">
                        <Phone className="h-4 w-4" />
                        <span>{settings.phone}</span>
                    </a>
                    <a
                        href={settings.locationLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 hover:opacity-80 transition-opacity"
                    >
                        <MapPin className="h-4 w-4" />
                        <span className="hidden sm:inline">{settings.address}</span>
                    </a>
                </div>
                <div className="flex items-center gap-3">
                    {settings.facebook && (
                        <a href={settings.facebook} target="_blank" rel="noopener noreferrer" className="hover:opacity-80 transition-opacity">
                            <Facebook className="h-4 w-4" />
                        </a>
                    )}
                    {settings.instagram && (
                        <a href={settings.instagram} target="_blank" rel="noopener noreferrer" className="hover:opacity-80 transition-opacity">
                            <Instagram className="h-4 w-4" />
                        </a>
                    )}
                    {settings.whatsapp && (
                        <a
                            href={`https://wa.me/${settings.whatsapp.replace(/[^0-9]/g, '')}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="hover:opacity-80 transition-opacity"
                        >
                            <MessageCircle className="h-4 w-4" />
                        </a>
                    )}
                </div>
            </div>
        </div>
    );
};
