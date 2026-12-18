'use client';

import { type ChangeEvent } from 'react';
import { AMENITY_CATEGORIES } from '@/lib/amenities';

interface AmenitiesPickerProps {
  value: string[];
  onChange: (selected: string[]) => void;
}

function handleToggle(
  e: ChangeEvent<HTMLInputElement>,
  current: string[],
  onChange: AmenitiesPickerProps['onChange'],
) {
  const id = e.target.value;
  if (e.target.checked) {
    onChange([...current, id]);
  } else {
    onChange(current.filter((a) => a !== id));
  }
}

export function AmenitiesPicker({ value, onChange }: AmenitiesPickerProps) {
  return (
    <div className="space-y-3">
      {AMENITY_CATEGORIES.map((category, i) => (
        <details key={category.category} open={i === 0}>
          <summary className="cursor-pointer text-sm font-medium text-gray-700">
            {category.category}
          </summary>
          <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2">
            {category.items.map((item) => (
              <label
                key={item.id}
                className="flex cursor-pointer items-center gap-2 text-sm text-gray-700"
              >
                <input
                  type="checkbox"
                  value={item.id}
                  checked={value.includes(item.id)}
                  onChange={(e) => handleToggle(e, value, onChange)}
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                {item.label}
              </label>
            ))}
          </div>
        </details>
      ))}
    </div>
  );
}
