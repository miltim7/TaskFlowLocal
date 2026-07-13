'use client';

import { useState, type KeyboardEvent } from 'react';

interface TagInputProps {
  tags: string[];
  suggestions?: string[];
  onChange: (tags: string[]) => void;
}

export function TagInput({ tags, suggestions = [], onChange }: TagInputProps) {
  const [value, setValue] = useState('');

  const addTag = (raw: string) => {
    const tag = raw.trim().replace(/^#/, '').slice(0, 40);
    if (!tag) return;
    if (tags.some((t) => t.toLowerCase() === tag.toLowerCase())) {
      setValue('');
      return;
    }
    onChange([...tags, tag]);
    setValue('');
  };

  const removeTag = (tag: string) => {
    onChange(tags.filter((t) => t !== tag));
  };

  const handleKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addTag(value);
    } else if (e.key === 'Backspace' && !value && tags.length) {
      removeTag(tags[tags.length - 1]);
    }
  };

  const available = suggestions.filter(
    (s) => !tags.includes(s) && (!value || s.toLowerCase().includes(value.toLowerCase())),
  );

  return (
    <div>
      <div className="taginput">
        {tags.map((tag) => (
          <span key={tag} className="taginput__tag">
            #{tag}
            <button type="button" onClick={() => removeTag(tag)} aria-label={`Убрать ${tag}`}>
              ×
            </button>
          </span>
        ))}
        <input
          value={value}
          placeholder={tags.length ? '' : 'Добавить тег…'}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={handleKey}
          onBlur={() => value && addTag(value)}
          list="tag-suggestions"
        />
      </div>
      {available.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 6 }}>
          {available.slice(0, 8).map((s) => (
            <button
              key={s}
              type="button"
              className="chip chip--sm"
              style={{ height: 24, fontSize: 12 }}
              onClick={() => addTag(s)}
            >
              #{s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
