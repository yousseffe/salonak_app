import React from 'react';
import { SettingsEditor } from '@/components/admin/SettingsEditor';
import { AdminLayout } from '@/components/admin/AdminLayout';

const AdminSettings: React.FC = () => {
    return (
        <AdminLayout>
            <SettingsEditor />
        </AdminLayout>
    );
};

export default AdminSettings;
