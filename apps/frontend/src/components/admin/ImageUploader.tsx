'use client';

import { ChangeEvent, useId, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';

export const MAX_IMAGE_BYTES = 4_000_000; // matches the backend's UPLOAD_MAX_BYTES default and the 4.5 MB request limit in front of it
const ACCEPTED = ['image/png', 'image/jpeg'];

// Quick checks before any bytes leave the browser; the server re-checks everything by decoding the file.
export const validateImageFile = (file: Pick<File, 'name' | 'type' | 'size'>): string | null => {
  if (!ACCEPTED.includes(file.type)) return `${file.name}: only PNG and JPG images can be uploaded.`;
  if (file.size > MAX_IMAGE_BYTES) return `${file.name}: images can be at most ${MAX_IMAGE_BYTES / 1_000_000} MB. Resize it and try again.`;
  return null;
};

export const uploadImageFile = async (file: File): Promise<string> => {
  const body = new FormData();
  body.append('file', file);
  let response: Response;
  try {
    response = await fetch('/api/admin/uploads/images', { method: 'POST', body });
  } catch {
    throw new Error(`${file.name}: the upload could not reach the server. Check your connection and try again.`);
  }
  const payload = await response.json().catch(() => null);
  if (response.ok && typeof payload?.url === 'string') return payload.url;
  const detail = response.status === 401 ? 'your session has expired. Sign in again.' : typeof payload?.detail === 'string' ? payload.detail : 'the upload failed.';
  throw new Error(`${file.name}: ${detail}`);
};

interface ImageUploaderProps {
  label: string;               // e.g. "Cover image"; used in the button, the previews and their remove buttons
  values: string[];            // image URLs already on the product
  onChange: (values: string[]) => void;
  multiple?: boolean;
  max?: number;
}

export function ImageUploader({ label, values, onChange, multiple = false, max = 12 }: ImageUploaderProps) {
  const inputId = useId();
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const noun = label.toLowerCase();

  const handleFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const files = Array.from(input.files ?? []);
    input.value = ''; // picking the same file again must fire another change event
    if (!files.length) return;
    setBusy(true);
    const problems: string[] = [];
    let next = multiple ? [...values] : [];
    for (const file of files) {
      const invalid = validateImageFile(file);
      if (invalid) { problems.push(invalid); continue; }
      if (multiple && next.length >= max) { problems.push(`You can add at most ${max} images.`); break; }
      try {
        const url = await uploadImageFile(file);
        next = multiple ? [...next, url] : [url];
        onChange(next);
      } catch (error) {
        problems.push(error instanceof Error ? error.message : `${file.name}: the upload failed.`);
      }
    }
    setErrors(problems);
    setBusy(false);
  };

  return (
    <div className="space-y-3">
      {values.length > 0 && (
        <ul className="flex flex-wrap gap-3">
          {values.map((url, index) => (
            <li key={url} className="relative">
              {/* Remote image chosen by staff: plain <img> so Next's optimizer never fetches it server-side. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt={`${label} ${index + 1}`} referrerPolicy="no-referrer" className="h-24 w-24 rounded-xl border border-line bg-mist object-cover" />
              <button type="button" onClick={() => onChange(values.filter((_, i) => i !== index))} aria-label={`Remove ${noun} ${index + 1}`} className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full bg-forest text-white shadow hover:bg-forest-soft">
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <label htmlFor={inputId} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-input bg-white px-4 text-sm font-semibold hover:bg-mist focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-leaf">
        <ImagePlus className="h-4 w-4" aria-hidden="true" />
        {busy ? 'Uploading…' : `Upload ${noun}${multiple ? 's' : ''}`}
        <input id={inputId} type="file" accept="image/png,image/jpeg" multiple={multiple} disabled={busy} onChange={handleFiles} className="sr-only" />
      </label>
      <p className="text-xs text-ink-soft">PNG or JPG, up to {MAX_IMAGE_BYTES / 1_000_000} MB each.</p>
      <p role="status" className="sr-only">{busy ? 'Uploading' : ''}</p>
      {errors.length > 0 && <ul role="alert" className="space-y-1 text-sm font-medium text-ruby">{errors.map((message) => <li key={message}>{message}</li>)}</ul>}
    </div>
  );
}
