'use client';

import { useState, useRef } from 'react';
import Image from 'next/image';
import { apiClient } from '@/lib/api-client';
import { Button } from './button';
import { Spinner } from './spinner';

interface PhotoUploadProps {
  onUploaded: (path: string, url: string) => void;
  existing?: { path: string; url: string }[];
  onRemove?: (path: string) => void;
}

export function PhotoUpload({ onUploaded, existing = [], onRemove }: PhotoUploadProps) {
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploading(true);
    try {
      await Promise.all(
        Array.from(files).map(async (file) => {
          const formData = new FormData();
          formData.append('file', file);

          const data = await apiClient<{ path: string; url: string }>('/admin/photos/upload', {
            method: 'POST',
            body: formData,
            formData: true,
          });

          onUploaded(data.path, data.url);
        }),
      );
    } catch (err) {
      console.error(err);
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {existing.map((photo) => (
          <div key={photo.path} className="relative h-20 w-20 overflow-hidden rounded-lg border">
            <Image fill src={photo.url} alt="" className="object-cover" sizes="80px" />
            {onRemove && (
              <button
                type="button"
                onClick={() => onRemove(photo.path)}
                className="absolute right-0 top-0 rounded-bl bg-red-500 p-0.5 text-white"
              >
                <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            )}
          </div>
        ))}
      </div>
      <div>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          onChange={handleFile}
          className="hidden"
          id="photo-input"
        />
        <label htmlFor="photo-input">
          <Button
            variant="secondary"
            size="sm"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            type="button"
          >
            {uploading ? <Spinner size="sm" /> : 'Upload Photos'}
          </Button>
        </label>
      </div>
    </div>
  );
}
