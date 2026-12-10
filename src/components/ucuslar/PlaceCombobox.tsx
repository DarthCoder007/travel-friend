'use client';

import { Combobox, type ComboOption } from '@/components/ui/Combobox';
import { findPlace, placeCodeLabel, searchPlaces } from '@/lib/flights/places';
import type { Place } from '@/lib/flights/types';

const toOption = (p: Place): ComboOption => ({ id: p.id, label: p.label, sub: p.country, code: placeCodeLabel(p) });

type Props = {
  label: string;
  value: string | null;
  onChange: (placeId: string) => void;
  placeholder?: string;
};

/** City / airport picker for flights. */
export function PlaceCombobox({ label, value, onChange, placeholder }: Props) {
  const selected = findPlace(value);
  return (
    <Combobox
      label={label}
      value={value}
      selected={selected && toOption(selected)}
      onChange={onChange}
      search={(text) => searchPlaces(text, 8).map(toOption)}
      placeholder={placeholder}
      defaultListTitle="Popüler rotalar"
      emptyText="Eşleşen şehir veya havalimanı yok."
    />
  );
}
