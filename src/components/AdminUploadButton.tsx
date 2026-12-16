'use client';

import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import { Upload } from 'lucide-react';

const AdminUploadModal = dynamic(() => import('@/components/AdminUploadModal'));

export default function AdminUploadButton() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="flex items-center gap-2 bg-[var(--accent)] hover:opacity-90 text-white font-semibold text-xs px-3.5 py-2 rounded-lg transition"
      >
        <Upload size={15} />
        <span className="hidden sm:inline">Subir Excel</span>
        <span className="sm:hidden">Excel</span>
      </button>
      {isOpen && <AdminUploadModal onClose={() => setIsOpen(false)} />}
    </>
  );
}
