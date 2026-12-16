'use client';

import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import { Upload } from 'lucide-react';

const CohortUploadModal = dynamic(() => import('@/components/CohortUploadModal'));

export default function CohortUploadButton() {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setIsOpen(true)} className="flex items-center gap-2 rounded-lg bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-white transition hover:opacity-90">
        <Upload size={15} />
        <span className="hidden sm:inline">Importar cohortes</span>
        <span className="sm:hidden">Cohortes</span>
      </button>
      {isOpen && <CohortUploadModal onClose={() => setIsOpen(false)} />}
    </>
  );
}
