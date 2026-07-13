'use client';

import { useState, type KeyboardEvent } from 'react';
import type { ChecklistItem } from '@/lib/types';
import { cryptoId } from '@/lib/validation';
import { IconCheck, IconPlus, IconClose } from './icons';

interface ChecklistProps {
  items: ChecklistItem[];
  onChange: (items: ChecklistItem[]) => void;
}

export function Checklist({ items, onChange }: ChecklistProps) {
  const [newText, setNewText] = useState('');

  const done = items.filter((i) => i.done).length;
  const pct = items.length ? Math.round((done / items.length) * 100) : 0;

  const toggle = (id: string) => {
    onChange(items.map((i) => (i.id === id ? { ...i, done: !i.done } : i)));
  };
  const edit = (id: string, text: string) => {
    onChange(items.map((i) => (i.id === id ? { ...i, text } : i)));
  };
  const remove = (id: string) => {
    onChange(items.filter((i) => i.id !== id));
  };
  const add = () => {
    const text = newText.trim();
    if (!text) return;
    onChange([...items, { id: cryptoId(), text, done: false }]);
    setNewText('');
  };
  const handleAddKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      add();
    }
  };

  return (
    <div>
      {items.length > 0 && (
        <>
          <div className="checklist__progress">
            <div className="checklist__progress-bar" style={{ width: `${pct}%` }} />
          </div>
        </>
      )}
      <div className="checklist">
        {items.map((item) => (
          <div key={item.id} className="checklist__item">
            <button
              type="button"
              className={`checkcircle${item.done ? ' checkcircle--done' : ''}`}
              onClick={() => toggle(item.id)}
              aria-label={item.done ? 'Снять отметку' : 'Отметить'}
            >
              {item.done && <IconCheck size={12} />}
            </button>
            <input
              className={`checklist__text${item.done ? ' checklist__text--done' : ''}`}
              value={item.text}
              onChange={(e) => edit(item.id, e.target.value)}
            />
            <button
              type="button"
              className="checklist__remove"
              onClick={() => remove(item.id)}
              aria-label="Удалить пункт"
            >
              <IconClose size={13} />
            </button>
          </div>
        ))}
        <div className="checklist__add">
          <IconPlus size={15} />
          <input
            value={newText}
            placeholder="Добавить подзадачу…"
            onChange={(e) => setNewText(e.target.value)}
            onKeyDown={handleAddKey}
            onBlur={add}
          />
        </div>
      </div>
    </div>
  );
}
