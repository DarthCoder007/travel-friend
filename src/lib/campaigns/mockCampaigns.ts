/**
 * Sample airline campaigns. They are invented for the demo and are NOT the
 * carriers' real offers.
 *
 * Dates are relative to the Monday of the current week, so the server cache
 * (hours) and the browser always agree on the same windows, and the demo
 * never runs out of "active" campaigns.
 */
import type { Campaign } from './types';

function weekAnchor(now: Date): Date {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const dow = (d.getUTCDay() + 6) % 7; // Monday = 0
  d.setUTCDate(d.getUTCDate() - dow);
  return d;
}

export function getMockCampaigns(now: Date = new Date()): Campaign[] {
  const anchor = weekAnchor(now);
  const day = (offset: number) => {
    const d = new Date(anchor);
    d.setUTCDate(d.getUTCDate() + offset);
    return d.toISOString().slice(0, 10);
  };
  const published = (offset: number, hour = 9) => `${day(offset)}T${String(hour - 3).padStart(2, '0')}:00:00.000Z`;
  const source = { kind: 'mock' as const, name: 'Örnek veri' };
  const IST = ['ISTANBUL', 'IST', 'SAW'];

  return [
    {
      id: `pc-yurtdisi-40-${day(0)}`,
      airline: 'PC',
      title: 'Yurt dışı uçuşlarda %40 indirim',
      description:
        'Balkanlar, Kafkasya ve Avrupa’daki seçili şehirlere İstanbul Sabiha Gökçen çıkışlı uçuşlarda temel paket fiyatlarına %40 indirim.',
      kind: 'percent',
      value: 40,
      scopes: ['nearby', 'europe'],
      destinations: ['BEG', 'SJJ', 'TBS', 'ATH', 'BUD', 'FCO', 'PRG'],
      origins: IST,
      bookingStart: day(-2),
      bookingEnd: day(5),
      travelStart: day(21),
      travelEnd: day(110),
      weekdays: [],
      conditions: ['Sınırlı sayıda koltukla geçerlidir.', 'Vergi ve harçlar dahildir.', 'İade ve değişiklik ücretlidir.'],
      tags: ['Yurt dışı', 'Flaş indirim'],
      publishedAt: published(-2),
      source,
    },
    {
      id: `vf-erken-899-${day(0)}`,
      airline: 'VF',
      title: 'Erken rezervasyon: yurt içi 899 TL’den başlayan fiyatlar',
      description:
        'Bahar dönemi yurt içi uçuşlarında erken rezervasyon fırsatı. Antalya, Bodrum, Trabzon, Mardin ve Kapadokya uçuşları 899 TL’den başlayan fiyatlarla.',
      kind: 'from-price',
      value: 899,
      scopes: ['domestic'],
      destinations: ['AYT', 'BJV', 'TZX', 'MQM', 'CAPPADOCIA', 'GZT'],
      origins: [],
      bookingStart: day(-4),
      bookingEnd: day(12),
      travelStart: day(45),
      travelEnd: day(150),
      weekdays: [],
      conditions: ['Tek yön, kişi başı fiyattır.', 'EcoJet paketinde geçerlidir.', 'Koltuk sayısı sınırlıdır.'],
      tags: ['Yurt içi', 'Erken rezervasyon'],
      publishedAt: published(-4, 11),
      source,
    },
    {
      id: `tk-balkanlar-${day(0)}`,
      airline: 'TK',
      title: 'Balkanlar kampanyası',
      description:
        'Belgrad ve Saraybosna uçuşlarında ekonomi sınıfı gidiş-dönüş biletlerde %20 indirim. Bagaj ve ikram dahil EcoFly paketiyle.',
      kind: 'percent',
      value: 20,
      scopes: ['nearby'],
      destinations: ['BEG', 'SJJ'],
      origins: IST,
      bookingStart: day(-1),
      bookingEnd: day(14),
      travelStart: day(14),
      travelEnd: day(90),
      weekdays: [],
      conditions: ['Gidiş-dönüş biletlerde geçerlidir.', 'Ekonomi sınıfı EcoFly paketinde uygulanır.'],
      tags: ['Balkanlar', 'Bagaj dahil'],
      publishedAt: published(-1, 10),
      source,
    },
    {
      id: `tk-yilbasi-avrupa-${day(0)}`,
      airline: 'TK',
      title: 'Yılbaşı Avrupa kaçamağı: %25 indirim',
      description: 'Roma, Atina, Budapeşte, Viyana ve Prag’a yılbaşı dönemi uçuşlarında %25 indirim.',
      kind: 'percent',
      value: 25,
      scopes: ['europe'],
      destinations: ['FCO', 'ATH', 'BUD', 'VIE', 'PRG'],
      origins: IST,
      bookingStart: day(-6),
      bookingEnd: day(2),
      travelStart: day(7),
      travelEnd: day(45),
      weekdays: [],
      conditions: ['İstanbul Havalimanı çıkışlı uçuşlarda geçerlidir.', 'Değişiklik ücretlidir.'],
      tags: ['Avrupa', 'Son günler'],
      publishedAt: published(-6),
      source,
    },
    {
      id: `xq-sahil-30-${day(0)}`,
      airline: 'XQ',
      title: 'Ege ve Akdeniz sahillerine yaz erken rezervasyonu %30',
      description: 'Antalya, Bodrum ve İzmir uçuşlarında yaz sezonu için erken rezervasyon indirimi; 20 kg bagaj ve ikram dahil.',
      kind: 'percent',
      value: 30,
      scopes: ['domestic'],
      destinations: ['AYT', 'BJV', 'ADB', 'DLM'],
      origins: [],
      bookingStart: day(-3),
      bookingEnd: day(25),
      travelStart: day(150),
      travelEnd: day(290),
      weekdays: [],
      conditions: ['SunClassic paketinde geçerlidir.', 'Ücretsiz değişiklik hakkı 1 defa.'],
      tags: ['Yurt içi', 'Yaz', 'Bagaj dahil'],
      publishedAt: published(-3, 14),
      source,
    },
    {
      id: `pc-haftaici-${day(0)}`,
      airline: 'PC',
      title: 'Hafta içi yurt içi uçuşlarda 1.099 TL’den',
      description: 'Salı ve çarşamba günleri yapılacak yurt içi uçuşlarda 1.099 TL’den başlayan fiyatlar.',
      kind: 'from-price',
      value: 1099,
      scopes: ['domestic'],
      destinations: [],
      origins: [],
      bookingStart: day(0),
      bookingEnd: day(9),
      travelStart: day(10),
      travelEnd: day(70),
      weekdays: [2, 3],
      conditions: ['Yalnızca salı ve çarşamba kalkışlı uçuşlarda geçerlidir.', 'Tek yön, kişi başı fiyattır.'],
      tags: ['Yurt içi', 'Hafta içi'],
      publishedAt: published(0, 8),
      source,
    },
    {
      id: `vf-kafkasya-ogrenci-${day(0)}`,
      airline: 'VF',
      title: 'Kafkasya rotalarında öğrencilere %15 indirim',
      description: 'Tiflis, Batum ve Bakü uçuşlarında 12–25 yaş arası öğrencilere ek %15 indirim.',
      kind: 'percent',
      value: 15,
      scopes: ['nearby'],
      destinations: ['TBS', 'BUS', 'GYD'],
      origins: [],
      bookingStart: day(-10),
      bookingEnd: day(20),
      travelStart: day(3),
      travelEnd: day(120),
      weekdays: [],
      conditions: ['Check-in’de geçerli öğrenci belgesi istenir.', 'Diğer kampanyalarla birleştirilemez.'],
      eligibility: '12–25 yaş öğrenciler',
      tags: ['Kafkasya', 'Öğrenci'],
      publishedAt: published(-10),
      source,
    },
    {
      id: `xq-kis-gunesi-${day(0)}`,
      airline: 'XQ',
      title: 'Kış güneşi: Antalya’ya 500 TL indirim',
      description: 'Kış aylarında Antalya uçuşlarında promosyon koduyla bilet başına 500 TL indirim.',
      kind: 'fixed-off',
      value: 500,
      scopes: ['domestic'],
      destinations: ['AYT'],
      origins: [],
      bookingStart: day(-5),
      bookingEnd: day(6),
      travelStart: day(1),
      travelEnd: day(80),
      weekdays: [],
      conditions: ['Promosyon kodu ödeme adımında girilmelidir.', 'Bilet başına bir kez uygulanır.'],
      promoCode: 'KISGUNESI',
      tags: ['Yurt içi', 'Promosyon kodu'],
      publishedAt: published(-5),
      source,
    },
    {
      id: `tk-bahar-uzak-${day(0)}`,
      airline: 'TK',
      title: 'Uzak rotalarda bahar fırsatı (yakında)',
      description: 'New York, Tokyo ve Bangkok uçuşlarında bahar dönemi için %18 indirim. Satışlar önümüzdeki hafta başlıyor.',
      kind: 'percent',
      value: 18,
      scopes: ['longhaul'],
      destinations: ['JFK', 'HND', 'BKK'],
      origins: IST,
      bookingStart: day(7),
      bookingEnd: day(21),
      travelStart: day(90),
      travelEnd: day(160),
      weekdays: [],
      conditions: ['Ekonomi sınıfı gidiş-dönüş biletlerde geçerlidir.'],
      tags: ['Uzak rota', 'Yakında'],
      publishedAt: published(0, 12),
      source,
    },
  ];
}
