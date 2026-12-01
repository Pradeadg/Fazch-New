import type { ShippingArea, ShippingRate } from '../types/fazch.js';

export interface ShippingProvider {
  searchAreas(query: string): Promise<ShippingArea[]>;
  getAreaByCode(code: string): Promise<ShippingArea | null>;
  getRates(areaCode: string, weightGrams: number): Promise<{
    area: ShippingArea;
    rates: ShippingRate[];
    outOfStandardCoverage: boolean;
  }>;
}

const AREAS: ShippingArea[] = [
  { code: 'jks-kebayoran-baru', label: 'Kebayoran Baru, Jakarta Selatan, DKI Jakarta (12160)', subdistrict: 'Melawai', district: 'Kebayoran Baru', city: 'Jakarta Selatan', province: 'DKI Jakarta', postalCode: '12160', zone: 'jabodetabek' },
  { code: 'jks-tebet', label: 'Tebet, Jakarta Selatan, DKI Jakarta (12810)', subdistrict: 'Tebet Barat', district: 'Tebet', city: 'Jakarta Selatan', province: 'DKI Jakarta', postalCode: '12810', zone: 'jabodetabek' },
  { code: 'jkp-menteng', label: 'Menteng, Jakarta Pusat, DKI Jakarta (10310)', subdistrict: 'Menteng', district: 'Menteng', city: 'Jakarta Pusat', province: 'DKI Jakarta', postalCode: '10310', zone: 'jabodetabek' },
  { code: 'jkb-kebon-jeruk', label: 'Kebon Jeruk, Jakarta Barat, DKI Jakarta (11530)', subdistrict: 'Kebon Jeruk', district: 'Kebon Jeruk', city: 'Jakarta Barat', province: 'DKI Jakarta', postalCode: '11530', zone: 'jabodetabek' },
  { code: 'jkt-rawamangun', label: 'Pulo Gadung, Jakarta Timur, DKI Jakarta (13220)', subdistrict: 'Rawamangun', district: 'Pulo Gadung', city: 'Jakarta Timur', province: 'DKI Jakarta', postalCode: '13220', zone: 'jabodetabek' },
  { code: 'dpk-margonda', label: 'Beji, Kota Depok, Jawa Barat (16424)', subdistrict: 'Kemiri Muka', district: 'Beji', city: 'Kota Depok', province: 'Jawa Barat', postalCode: '16424', zone: 'jabodetabek' },
  { code: 'tng-bsd', label: 'Serpong, Tangerang Selatan, Banten (15310)', subdistrict: 'Rawa Buntu', district: 'Serpong', city: 'Tangerang Selatan', province: 'Banten', postalCode: '15310', zone: 'jabodetabek' },
  { code: 'bks-bekasi-selatan', label: 'Bekasi Selatan, Kota Bekasi, Jawa Barat (17141)', subdistrict: 'Pekayon Jaya', district: 'Bekasi Selatan', city: 'Kota Bekasi', province: 'Jawa Barat', postalCode: '17141', zone: 'jabodetabek' },
  { code: 'bgr-bogor-tengah', label: 'Bogor Tengah, Kota Bogor, Jawa Barat (16122)', subdistrict: 'Pabaton', district: 'Bogor Tengah', city: 'Kota Bogor', province: 'Jawa Barat', postalCode: '16122', zone: 'jabodetabek' },
  { code: 'bdg-bandung-wetan', label: 'Bandung Wetan, Kota Bandung, Jawa Barat (40114)', subdistrict: 'Cihapit', district: 'Bandung Wetan', city: 'Kota Bandung', province: 'Jawa Barat', postalCode: '40114', zone: 'jawa' },
  { code: 'bdg-coblong', label: 'Coblong, Kota Bandung, Jawa Barat (40132)', subdistrict: 'Dago', district: 'Coblong', city: 'Kota Bandung', province: 'Jawa Barat', postalCode: '40132', zone: 'jawa' },
  { code: 'smg-semarang-tengah', label: 'Semarang Tengah, Kota Semarang, Jawa Tengah (50132)', subdistrict: 'Pekunden', district: 'Semarang Tengah', city: 'Kota Semarang', province: 'Jawa Tengah', postalCode: '50132', zone: 'jawa' },
  { code: 'yog-sleman', label: 'Depok, Kabupaten Sleman, DI Yogyakarta (55281)', subdistrict: 'Caturtunggal', district: 'Depok', city: 'Kab. Sleman', province: 'DI Yogyakarta', postalCode: '55281', zone: 'jawa' },
  { code: 'sby-gubeng', label: 'Gubeng, Kota Surabaya, Jawa Timur (60281)', subdistrict: 'Airlangga', district: 'Gubeng', city: 'Kota Surabaya', province: 'Jawa Timur', postalCode: '60281', zone: 'jawa' },
  { code: 'mlg-klojen', label: 'Klojen, Kota Malang, Jawa Timur (65111)', subdistrict: 'Kauman', district: 'Klojen', city: 'Kota Malang', province: 'Jawa Timur', postalCode: '65111', zone: 'jawa' },
  { code: 'dps-denpasar-selatan', label: 'Denpasar Selatan, Kota Denpasar, Bali (80224)', subdistrict: 'Sanur', district: 'Denpasar Selatan', city: 'Kota Denpasar', province: 'Bali', postalCode: '80224', zone: 'sumatra_bali' },
  { code: 'mdn-medan-baru', label: 'Medan Baru, Kota Medan, Sumatera Utara (20154)', subdistrict: 'Petisah Hulu', district: 'Medan Baru', city: 'Kota Medan', province: 'Sumatera Utara', postalCode: '20154', zone: 'sumatra_bali' },
  { code: 'plg-ilir-timur', label: 'Ilir Timur I, Kota Palembang, Sumatera Selatan (30126)', subdistrict: '20 Ilir D-I', district: 'Ilir Timur I', city: 'Kota Palembang', province: 'Sumatera Selatan', postalCode: '30126', zone: 'sumatra_bali' },
  { code: 'mks-panakkukang', label: 'Panakkukang, Kota Makassar, Sulawesi Selatan (90231)', subdistrict: 'Masale', district: 'Panakkukang', city: 'Kota Makassar', province: 'Sulawesi Selatan', postalCode: '90231', zone: 'luar_jawa' },
  { code: 'bpn-balikpapan-selatan', label: 'Balikpapan Selatan, Kota Balikpapan, Kalimantan Timur (76114)', subdistrict: 'Sepinggan', district: 'Balikpapan Selatan', city: 'Kota Balikpapan', province: 'Kalimantan Timur', postalCode: '76114', zone: 'luar_jawa' },
  // EC-8 remote area example returning alternative postal service
  { code: 'natuna-bunguran', label: 'Bunguran Timur, Kab. Natuna, Kepulauan Riau (29783)', subdistrict: 'Ranai', district: 'Bunguran Timur', city: 'Kab. Natuna', province: 'Kepulauan Riau', postalCode: '29783', zone: 'terpencil' },
];

function formatArrivalRange(minDays: number, maxDays: number): string {
  const now = new Date();
  const minDate = new Date(now.getTime() + minDays * 86400000);
  const maxDate = new Date(now.getTime() + maxDays * 86400000);
  const fmtDay = (d: Date) =>
    new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' }).format(d);
  if (minDays === maxDays) {
    return `Estimasi tiba ${fmtDay(minDate)}`;
  }
  return `Estimasi tiba ${fmtDay(minDate)} – ${fmtDay(maxDate)}`;
}

export class IndonesiaShippingProvider implements ShippingProvider {
  async searchAreas(query: string): Promise<ShippingArea[]> {
    const q = query.trim().toLowerCase();
    if (!q) return AREAS.slice(0, 8);
    return AREAS.filter(
      (a) =>
        a.label.toLowerCase().includes(q) ||
        a.district.toLowerCase().includes(q) ||
        a.city.toLowerCase().includes(q) ||
        a.postalCode.includes(q) ||
        a.province.toLowerCase().includes(q)
    ).slice(0, 10);
  }

  async getAreaByCode(code: string): Promise<ShippingArea | null> {
    return AREAS.find((a) => a.code === code) ?? null;
  }

  async getRates(areaCode: string, weightGrams: number) {
    const area = await this.getAreaByCode(areaCode);
    if (!area) {
      throw new Error('AREA_NOT_FOUND');
    }

    const kg = Math.max(1, Math.ceil(weightGrams / 1000));

    // EC-8: remote zone outside express courier coverage -> offer Pos Reguler alternative without blocking
    if (area.zone === 'terpencil') {
      return {
        area,
        outOfStandardCoverage: true,
        rates: [
          {
            id: 'pos-reguler',
            courier: 'Pos Indonesia',
            service: 'Pos Reguler (Layanan Alternatif)',
            description: 'Layanan jangkauan pulau terluar, lacak resi penuh.',
            cost: 42000 * kg,
            etdMinDays: 6,
            etdMaxDays: 9,
            estimatedArrivalLabel: formatArrivalRange(6, 9),
            isFallback: true,
          },
        ],
      };
    }

    const baseByZone: Record<
      Exclude<ShippingArea['zone'], 'terpencil'>,
      { reg: number; fast: number; eco: number; etdReg: [number, number]; etdFast: [number, number] }
    > = {
      jabodetabek: { reg: 14000, fast: 24000, eco: 10000, etdReg: [1, 2], etdFast: [1, 1] },
      jawa: { reg: 16000, fast: 28000, eco: 12000, etdReg: [2, 3], etdFast: [1, 2] },
      sumatra_bali: { reg: 26000, fast: 42000, eco: 19000, etdReg: [3, 4], etdFast: [2, 3] },
      luar_jawa: { reg: 35000, fast: 54000, eco: 27000, etdReg: [4, 6], etdFast: [2, 3] },
    };

    const z = baseByZone[area.zone];
    const rates: ShippingRate[] = [
      {
        id: 'jne-reg',
        courier: 'JNE',
        service: 'REG',
        description: 'Pengiriman standar terpercaya dengan pelacakan penuh.',
        cost: z.reg * kg,
        etdMinDays: z.etdReg[0],
        etdMaxDays: z.etdReg[1],
        estimatedArrivalLabel: formatArrivalRange(z.etdReg[0], z.etdReg[1]),
      },
      {
        id: 'jnt-ez',
        courier: 'J&T Express',
        service: 'EZ',
        description: 'Pick-up harian setiap sore, cocok untuk pengiriman rutin.',
        cost: (z.reg + 1000) * kg,
        etdMinDays: z.etdReg[0],
        etdMaxDays: z.etdReg[1],
        estimatedArrivalLabel: formatArrivalRange(z.etdReg[0], z.etdReg[1]),
      },
      {
        id: 'sicepat-best',
        courier: 'SiCepat',
        service: 'BEST',
        description: 'Prioritas cepat untuk kebutuhan mendesak.',
        cost: z.fast * kg,
        etdMinDays: z.etdFast[0],
        etdMaxDays: z.etdFast[1],
        estimatedArrivalLabel: formatArrivalRange(z.etdFast[0], z.etdFast[1]),
      },
      {
        id: 'anteraja-eco',
        courier: 'AnterAja',
        service: 'Economy',
        description: 'Tarif hemat untuk pengiriman non-mendesak.',
        cost: z.eco * kg,
        etdMinDays: z.etdReg[0] + 2,
        etdMaxDays: z.etdReg[1] + 2,
        estimatedArrivalLabel: formatArrivalRange(z.etdReg[0] + 2, z.etdReg[1] + 2),
      },
    ];

    return { area, rates, outOfStandardCoverage: false };
  }
}

export const shippingProvider: ShippingProvider = new IndonesiaShippingProvider();
