'use client';

import { DragEvent, useId, useState } from 'react';
import { Upload, X } from 'lucide-react';
import { MAX_IMAGE_BYTES, uploadImageFile, validateImageFile } from '@/components/admin/ImageUploader';

const sizeLabel = (bytes: number) => `${(bytes / 1_000_000).toFixed(1)} MB`;
const nameFromUrl = (url: string) => {
  try { return decodeURIComponent(new URL(url).pathname.split('/').pop() || url); } catch { return url; }
};

interface PhotoManagerProps {
  photos: string[];                    // the first photo is the cover
  onChange: (photos: string[]) => void;
  max?: number;
}

export function PhotoManager({ photos, onChange, max = 12 }: PhotoManagerProps) {
  const inputId = useId();
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [uploaded, setUploaded] = useState<Record<string, { name: string; size: number }>>({}); // details of this session's uploads

  const addFiles = async (files: File[]) => {
    if (!files.length || busy) return;
    setBusy(true);
    const problems: string[] = [];
    let next = [...photos];
    for (const file of files) {
      const invalid = validateImageFile(file);
      if (invalid) { problems.push(invalid); continue; }
      if (next.length >= max) { problems.push(`A product can have at most ${max} photos.`); break; }
      try {
        const url = await uploadImageFile(file);
        if (!next.includes(url)) next = [...next, url];
        setUploaded((current) => ({ ...current, [url]: { name: file.name, size: file.size } }));
        onChange(next);
      } catch (error) {
        problems.push(error instanceof Error ? error.message : `${file.name}: the upload failed.`);
      }
    }
    setErrors(problems);
    setBusy(false);
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    void addFiles(Array.from(event.dataTransfer.files));
  };

  return (
    <div className="space-y-5">
      <div
        onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`rounded-2xl border-2 border-dashed p-8 text-center transition ${dragging ? 'border-forest bg-sage' : 'border-line bg-mist/60'}`}
      >
        <span aria-hidden="true" className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-sage"><Upload className="h-5 w-5" /></span>
        <label htmlFor={inputId} className="mt-4 block cursor-pointer font-bold focus-within:outline focus-within:outline-2 focus-within:outline-offset-4 focus-within:outline-leaf">
          {busy ? 'Uploading…' : <>Drag photos here, or <span className="underline underline-offset-2">browse files</span></>}
          <input id={inputId} type="file" accept="image/png,image/jpeg" multiple disabled={busy} className="sr-only"
            onChange={(event) => { const files = Array.from(event.currentTarget.files ?? []); event.currentTarget.value = ''; void addFiles(files); }} />
        </label>
        <p className="mt-2 text-sm text-ink-soft">PNG or JPG, up to {MAX_IMAGE_BYTES / 1_000_000} MB each. At least 1200 px wide looks best.</p>
      </div>
      <p role="status" className="sr-only">{busy ? 'Uploading photos' : ''}</p>
      {errors.length > 0 && <ul role="alert" className="space-y-1 text-sm font-medium text-ruby">{errors.map((message) => <li key={message}>{message}</li>)}</ul>}

      <div className="flex items-center justify-between"><h3 className="font-bold">Photos</h3><p className="text-sm text-ink-soft">{photos.length} photo{photos.length === 1 ? '' : 's'}</p></div>
      {photos.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {photos.map((url, index) => {
            const detail = uploaded[url];
            return (
              <li key={url} className="overflow-hidden rounded-xl border border-line bg-white">
                <div className="relative aspect-square bg-mist">
                  {/* Remote image chosen by staff: plain <img> so Next's optimizer never fetches it server-side. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt={`Photo ${index + 1}${index === 0 ? ' (cover)' : ''}`} referrerPolicy="no-referrer" className="h-full w-full object-cover" />
                  {index === 0 && <span className="absolute left-2 top-2 rounded-md bg-gold px-2 py-0.5 text-xs font-bold text-forest">Cover</span>}
                  <button type="button" onClick={() => onChange(photos.filter((_, i) => i !== index))} aria-label={`Remove photo ${index + 1}`} className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 shadow hover:bg-white"><X className="h-4 w-4" aria-hidden="true" /></button>
                </div>
                <div className="flex items-end justify-between gap-2 p-2.5 text-xs">
                  <div className="min-w-0"><p className="truncate font-bold">{detail?.name ?? nameFromUrl(url)}</p>{detail && <p className="text-ink-soft">{sizeLabel(detail.size)}</p>}</div>
                  {index > 0 && <button type="button" onClick={() => onChange([url, ...photos.filter((_, i) => i !== index)])} className="shrink-0 border-b border-forest font-bold hover:text-leaf">Make cover</button>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-sm text-ink-soft">The cover photo is shown first on the storefront. Photos are resized and compressed automatically after upload.</p>
    </div>
  );
}
