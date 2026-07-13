'use client';

import {
  useCallback,
  useRef,
  useState,
  type DragEvent,
  type ChangeEvent,
} from 'react';
import type { Attachment } from '@/lib/types';
import { useToast } from './ToastProvider';

interface AttachmentSectionProps {
  taskId: string;
  attachments: Attachment[];
  onAttachmentAdded: (a: Attachment) => void;
  onAttachmentRemoved: (id: string) => void;
}

const IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/avif',
  'image/svg+xml',
]);

function isImage(mimeType: string): boolean {
  return IMAGE_MIMES.has(mimeType);
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`;
  return `${(bytes / 1024 / 1024).toFixed(1)} МБ`;
}

export function AttachmentSection({
  taskId,
  attachments,
  onAttachmentAdded,
  onAttachmentRemoved,
}: AttachmentSectionProps) {
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [lightbox, setLightbox] = useState<Attachment | null>(null);

  const upload = useCallback(
    async (file: File) => {
      setUploading(true);
      try {
        const body = new FormData();
        body.append('file', file);
        const res = await fetch(`/api/tasks/${taskId}/attachments`, {
          method: 'POST',
          body,
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error ?? `Ошибка ${res.status}`);
        }
        const attachment = (await res.json()) as Attachment;
        onAttachmentAdded(attachment);
        toast.success('Файл прикреплён');
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Ошибка загрузки');
      } finally {
        setUploading(false);
      }
    },
    [taskId, onAttachmentAdded, toast],
  );

  const handleFiles = useCallback(
    (files: FileList | null) => {
      if (!files || files.length === 0) return;
      void upload(files[0]);
    },
    [upload],
  );

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    handleFiles(e.target.files);
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);
    handleFiles(e.dataTransfer.files);
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(true);
  };

  const handleDragLeave = () => setDragOver(false);

  const removeAttachment = useCallback(
    async (a: Attachment) => {
      try {
        const res = await fetch(`/api/tasks/${taskId}/attachments/${a.id}`, {
          method: 'DELETE',
        });
        if (!res.ok) throw new Error();
        onAttachmentRemoved(a.id);
        toast.success('Вложение удалено');
      } catch {
        toast.error('Не удалось удалить вложение');
      }
    },
    [taskId, onAttachmentRemoved, toast],
  );

  return (
    <div className="field">
      <label className="field__label">Вложения</label>

      {attachments.length > 0 && (
        <div className="attachments-grid">
          {attachments.map((a) => (
            <div key={a.id} className="attachment-item">
              {isImage(a.mimeType) ? (
                <button
                  type="button"
                  className="attachment-thumb"
                  onClick={() => setLightbox(a)}
                  title={a.originalName}
                  aria-label={`Открыть ${a.originalName}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/api/files/${a.storedName}`}
                    alt={a.originalName}
                    loading="lazy"
                  />
                </button>
              ) : (
                <a
                  href={`/api/files/${a.storedName}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="attachment-file"
                  title={`Открыть ${a.originalName}`}
                >
                  <span className="attachment-file__icon" aria-hidden>
                    {a.mimeType === 'application/pdf' ? '📄' : '📎'}
                  </span>
                  <span className="attachment-file__name">{a.originalName}</span>
                  <span className="attachment-file__size">{formatSize(a.size)}</span>
                </a>
              )}
              <div className="attachment-item__meta">
                <span className="attachment-item__name" title={a.originalName}>
                  {a.originalName.length > 18
                    ? a.originalName.slice(0, 15) + '…'
                    : a.originalName}
                </span>
                <span className="attachment-item__size">{formatSize(a.size)}</span>
              </div>
              <button
                type="button"
                className="attachment-item__delete"
                aria-label="Удалить вложение"
                onClick={() => void removeAttachment(a)}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}

      <div
        className={`attachment-upload-zone${dragOver ? ' attachment-upload-zone--over' : ''}${uploading ? ' attachment-upload-zone--loading' : ''}`}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onClick={() => !uploading && fileRef.current?.click()}
        role="button"
        tabIndex={0}
        aria-label="Прикрепить файл"
        onKeyDown={(e) => e.key === 'Enter' && fileRef.current?.click()}
      >
        {uploading ? (
          <>
            <div className="spinner" style={{ width: 18, height: 18 }} />
            <span>Загрузка…</span>
          </>
        ) : (
          <>
            <span className="attachment-upload-zone__icon">📎</span>
            <span>
              Прикрепить фото или файл
              <br />
              <small style={{ color: 'var(--text-muted)' }}>
                JPEG, PNG, GIF, WebP, PDF · до 20 МБ
              </small>
            </span>
          </>
        )}
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/gif,image/webp,image/avif,image/svg+xml,application/pdf,text/plain"
        style={{ display: 'none' }}
        onChange={handleChange}
      />

      {/* Лайтбокс */}
      {lightbox && (
        <div
          className="attachment-lightbox"
          onClick={() => setLightbox(null)}
          role="dialog"
          aria-label={lightbox.originalName}
          aria-modal="true"
        >
          <div
            className="attachment-lightbox__box"
            onClick={(e) => e.stopPropagation()}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/api/files/${lightbox.storedName}`}
              alt={lightbox.originalName}
              className="attachment-lightbox__img"
            />
            <div className="attachment-lightbox__bar">
              <span>{lightbox.originalName}</span>
              <div style={{ display: 'flex', gap: 8 }}>
                <a
                  href={`/api/files/${lightbox.storedName}`}
                  download={lightbox.originalName}
                  className="btn btn--sm"
                  onClick={(e) => e.stopPropagation()}
                >
                  Скачать
                </a>
                <button
                  type="button"
                  className="btn btn--sm"
                  onClick={() => setLightbox(null)}
                >
                  Закрыть
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
