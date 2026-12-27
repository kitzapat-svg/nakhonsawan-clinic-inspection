import React, { useRef, useState } from 'react';
import { Plus, Trash2, Eye, Loader2, Sparkles, X, Image as ImageIcon } from 'lucide-react';
import type { AssessmentPhotoRecord, PhotoCategoryDefinition } from '../../shared/types';
import { compressImageForUpload, formatBytes } from '../lib/imageCompression';
import { api } from '../lib/api';

interface PhotoUploaderProps {
  assessmentId: string;
  category: PhotoCategoryDefinition;
  photos: AssessmentPhotoRecord[];
  onUploaded: (photo: AssessmentPhotoRecord) => void;
  onDeleted: (photoId: string) => void;
  readOnly?: boolean;
}

export function PhotoUploader({
  assessmentId,
  category,
  photos,
  onUploaded,
  onDeleted,
  readOnly = false,
}: PhotoUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [lastSavings, setLastSavings] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<AssessmentPhotoRecord | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    setError(null);
    setUploading(true);
    try {
      let totalOrig = 0;
      let totalComp = 0;

      for (const rawFile of files) {
        const compressed = await compressImageForUpload(rawFile, {
          maxDimension: 1600,
          quality: 0.78,
        });
        totalOrig += compressed.originalBytes;
        totalComp += compressed.compressedBytes;

        const { photo } = await api.uploadPhoto({
          file: compressed.file,
          assessmentId,
          sectionCode: category.code,
          caption: category.title,
        });
        onUploaded(photo);
      }

      if (totalOrig > 0) {
        const savedPct = Math.max(0, Math.round(((totalOrig - totalComp) / totalOrig) * 100));
        setLastSavings(
          `บีบอัดอัตโนมัติ ${formatBytes(totalOrig)} → ${formatBytes(totalComp)} (ประหยัด ${savedPct}%)`
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'อัปโหลดรูปภาพไม่สำเร็จ');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const handleDelete = async (photoId: string) => {
    setDeletingId(photoId);
    setError(null);
    try {
      await api.deletePhoto(photoId);
      onDeleted(photoId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ลบรูปภาพไม่สำเร็จ');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="rounded-2xl border border-[#EBECEF] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-bold text-[#1A1D1F]">{category.title}</h3>
            <span className="rounded-full bg-[#F5F6F8] px-2.5 py-0.5 text-[11px] font-semibold text-[#687076]">
              {category.sectionRef}
            </span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-[#687076]">{category.description}</p>
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${
            photos.length > 0 ? 'bg-[#E8F8EE] text-[#00B14F]' : 'bg-[#F1F3F5] text-[#687076]'
          }`}
        >
          {photos.length} ภาพ (แนะนำ {category.recommendedCount})
        </span>
      </div>

      {lastSavings && (
        <div className="mb-3 flex items-center gap-1.5 rounded-xl bg-[#E8F8EE] px-3 py-2 text-xs font-medium text-[#009944]">
          <Sparkles className="h-3.5 w-3.5 shrink-0" />
          <span>{lastSavings}</span>
        </div>
      )}

      {error && (
        <div className="mb-3 rounded-xl bg-[#FFEBEE] px-3 py-2 text-xs font-medium text-[#E53935]">
          {error}
        </div>
      )}

      {/* LINE MAN inspired 3-column square thumbnail grid */}
      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-5">
        {photos.map((photo) => (
          <div
            key={photo.id}
            className="group relative aspect-square overflow-hidden rounded-xl border border-[#EBECEF] bg-[#F5F6F8]"
          >
            <img
              src={photo.url}
              alt={photo.caption || photo.fileName}
              loading="lazy"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/65 to-transparent px-1.5 py-1 text-[10px] text-white">
              {formatBytes(photo.sizeBytes)}
            </div>
            <div className="absolute right-1.5 top-1.5 flex gap-1">
              <button
                type="button"
                onClick={() => setPreviewPhoto(photo)}
                title="ดูภาพขนาดใหญ่"
                className="flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-sm transition hover:bg-black/80 cursor-pointer"
              >
                <Eye className="h-3.5 w-3.5" />
              </button>
              {!readOnly && (
                <button
                  type="button"
                  disabled={deletingId === photo.id}
                  onClick={() => handleDelete(photo.id)}
                  title="ลบภาพ"
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-[#E53935]/90 text-white backdrop-blur-sm transition hover:bg-[#E53935] cursor-pointer"
                >
                  {deletingId === photo.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                </button>
              )}
            </div>
          </div>
        ))}

        {!readOnly && (
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="flex aspect-square flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-[#00B14F]/50 bg-[#E8F8EE]/45 text-[#00B14F] transition hover:border-[#00B14F] hover:bg-[#E8F8EE] cursor-pointer disabled:opacity-60"
          >
            {uploading ? (
              <>
                <Loader2 className="h-6 w-6 animate-spin" />
                <span className="text-[11px] font-semibold">กำลังบีบอัด...</span>
              </>
            ) : (
              <>
                <Plus className="h-6 w-6" />
                <span className="text-xs font-bold">+ เพิ่มรูปภาพ</span>
              </>
            )}
          </button>
        )}

        {readOnly && photos.length === 0 && (
          <div className="col-span-3 flex items-center gap-2 rounded-xl bg-[#F5F6F8] px-3 py-4 text-xs text-[#9BA1A6]">
            <ImageIcon className="h-4 w-4" />
            <span>ไม่มีภาพถ่ายในหมวดนี้</span>
          </div>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        capture={undefined}
        className="hidden"
        onChange={handleFileChange}
      />

      {/* Lightbox Modal */}
      {previewPhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
          onClick={() => setPreviewPhoto(null)}
        >
          <div
            className="relative max-h-[90vh] max-w-3xl overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setPreviewPhoto(null)}
              className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={previewPhoto.url}
              alt={previewPhoto.caption || previewPhoto.fileName}
              className="max-h-[78vh] w-auto object-contain bg-black"
            />
            <div className="flex items-center justify-between px-4 py-3 text-xs text-[#687076]">
              <span className="font-semibold text-[#1A1D1F]">
                {previewPhoto.caption || previewPhoto.fileName}
              </span>
              <span>{formatBytes(previewPhoto.sizeBytes)}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
