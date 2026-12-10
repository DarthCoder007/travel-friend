export type NavKey = 'flights' | 'stays' | 'plan';

export type NavItem = {
  key: NavKey;
  href: '/ucuslar' | '/konaklama' | '/planla';
  label: string;
  short: string;
  description: string;
};

export const NAV_ITEMS: readonly NavItem[] = [
  {
    key: 'flights',
    href: '/ucuslar',
    label: 'Uçuş Kıyasla',
    short: 'Uçuşlar',
    description: 'Havayollarını fiyat, süre ve aktarmaya göre yan yana karşılaştır.',
  },
  {
    key: 'stays',
    href: '/konaklama',
    label: 'Konaklama',
    short: 'Konaklama',
    description: 'Airbnb ve otel seçeneklerini gecelik ve toplam fiyatla kıyasla.',
  },
  {
    key: 'plan',
    href: '/planla',
    label: 'Seyahat Planla',
    short: 'Planla',
    description: 'Uçuş, konaklama ve günlük harcamaları tek bütçede topla.',
  },
];
