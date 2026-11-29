import type {
  Banner,
  BlogPost,
  Bundle,
  Category,
  FaqItem,
  LookbookItem,
  MaterialHighlight,
  Order,
  Product,
  SiteSettings,
  SizeChart,
} from '../types/fazch';

export const IMG = {
  hero: '/src/assets/images/hero_fazch_editorial_1795944070562.jpg',
  catPria: '/src/assets/images/cat_muslim_pria_1795944069844.jpg',
  catAnak: '/src/assets/images/cat_muslim_anak_1795944071571.jpg',
  kurtaCharcoal: '/src/assets/images/prod_koko_kurta_charcoal_1795944071359.jpg',
  kokoIvory: '/src/assets/images/prod_koko_linen_ivory_1795944073519.jpg',
  anakTaupe: '/src/assets/images/prod_koko_anak_taupe_1795944073224.jpg',
} as const;

export function createSeedCategories(): Category[] {
  return [
    {
      id: 'cat-pria',
      slug: 'muslim-pria',
      name: 'Busana Muslim Pria',
      description: 'Koko modern, kurta linen, dan jubah berpotongan bersih untuk ibadah serta aktivitas harian.',
      imageUrl: IMG.catPria,
      sortOrder: 1,
      isActive: true,
    },
    {
      id: 'cat-anak',
      slug: 'muslim-anak',
      name: 'Busana Muslim Anak',
      description: 'Setelan koko dan kurta anak berbahan katun lembut yang sejuk dan nyaman bergerak.',
      imageUrl: IMG.catAnak,
      sortOrder: 2,
      isActive: true,
    },
  ];
}

export function createSeedProducts(): Product[] {
  return [
    {
      id: 'prod-arkan',
      categoryId: 'cat-pria',
      categorySlug: 'muslim-pria',
      slug: 'koko-kurta-linen-arkan',
      name: 'Koko Kurta Linen Arkan',
      collectionLabel: 'Esensial Pria',
      description:
        'Kurta pria berpotongan minimalis dengan kerah mandarin rendah dan kancing tersembunyi. Dirancang untuk siluet rapi dari ibadah harian hingga silaturahmi formal.',
      material: '100% Katun Linen Jepang 165 GSM — ringan, menyerap keringat, bertekstur halus.',
      care: 'Cuci terpisah dengan air dingin dan deterjen lembut. Jemur di tempat teduh, setrika suhu sedang dari sisi dalam.',
      modelNote: 'Model TB 176 cm / BB 70 kg memakai size L',
      basePrice: 215000,
      comparePrice: 245000,
      weightGrams: 340,
      occasions: ['shalat', 'formal', 'couple'],
      soldCount: 148,
      isActive: true,
      createdAt: '2026-11-24T08:00:00.000Z',
      images: [
        { id: 'img-arkan-1', url: IMG.kurtaCharcoal, alt: 'Koko Kurta Linen Arkan warna Hitam Arang tampak depan', sortOrder: 1 },
        { id: 'img-arkan-2', url: IMG.catPria, alt: 'Koko Kurta Linen Arkan dikenakan model studio', sortOrder: 2 },
        { id: 'img-arkan-3', url: IMG.kokoIvory, alt: 'Koko Kurta Linen Arkan varian Putih Tulang', sortOrder: 3 },
      ],
      variants: [
        { id: 'var-arkan-blk-s', productId: 'prod-arkan', colorName: 'Hitam Arang', colorHex: '#1F1F1F', size: 'S', sku: 'FZC-ARK-BLK-S', price: null, stock: 8, reserved: 0 },
        { id: 'var-arkan-blk-m', productId: 'prod-arkan', colorName: 'Hitam Arang', colorHex: '#1F1F1F', size: 'M', sku: 'FZC-ARK-BLK-M', price: null, stock: 12, reserved: 0 },
        { id: 'var-arkan-blk-l', productId: 'prod-arkan', colorName: 'Hitam Arang', colorHex: '#1F1F1F', size: 'L', sku: 'FZC-ARK-BLK-L', price: null, stock: 3, reserved: 0 },
        { id: 'var-arkan-blk-xl', productId: 'prod-arkan', colorName: 'Hitam Arang', colorHex: '#1F1F1F', size: 'XL', sku: 'FZC-ARK-BLK-XL', price: null, stock: 0, reserved: 0 },
        { id: 'var-arkan-brn-m', productId: 'prod-arkan', colorName: 'Cokelat Tanah', colorHex: '#96734F', size: 'M', sku: 'FZC-ARK-BRN-M', price: null, stock: 7, reserved: 0 },
        { id: 'var-arkan-brn-l', productId: 'prod-arkan', colorName: 'Cokelat Tanah', colorHex: '#96734F', size: 'L', sku: 'FZC-ARK-BRN-L', price: null, stock: 2, reserved: 0 },
      ],
      reviews: [
        {
          id: 'rev-1',
          productId: 'prod-arkan',
          authorName: 'Rizky Pratama',
          verified: true,
          rating: 5,
          body: 'Bahannya jatuh dan adem dipakai shalat Jumat siang. Potongan kerahnya rapi tidak mencekik.',
          variantLabel: 'Hitam Arang · L',
          createdAt: '2026-11-18T10:15:00.000Z',
        },
        {
          id: 'rev-2',
          productId: 'prod-arkan',
          authorName: 'Hendra Wijaya',
          verified: true,
          rating: 5,
          body: 'Panduan ukurannya akurat. Pengiriman ke Bandung cepat, kemasan rapi.',
          variantLabel: 'Hitam Arang · M',
          createdAt: '2026-11-21T14:30:00.000Z',
        },
        {
          id: 'rev-3',
          productId: 'prod-arkan',
          authorName: 'Fauzan Hakim',
          verified: true,
          rating: 4,
          body: 'Kain linennya nyaman dan tidak mudah kusut. Warna cokelat tanahnya kalem.',
          variantLabel: 'Cokelat Tanah · M',
          createdAt: '2026-11-25T09:05:00.000Z',
        },
      ],
    },
    {
      id: 'prod-alfath',
      categoryId: 'cat-pria',
      categorySlug: 'muslim-pria',
      slug: 'koko-lengan-panjang-al-fath',
      name: 'Koko Lengan Panjang Al-Fath',
      collectionLabel: 'Seri Formal',
      description:
        'Kemeja koko lengan panjang bernuansa putih tulang dengan detail bordir geometris halus di bagian kerah. Cocok untuk akad, pengajian, dan pertemuan resmi.',
      material: 'Katun Toyobo Fodu Premium — permukaan lembut, tidak menerawang, rapi sepanjang hari.',
      care: 'Cuci mesin mode lembut atau cuci tangan. Hindari pemutih klorin.',
      modelNote: 'Model TB 178 cm / BB 72 kg memakai size L',
      basePrice: 235000,
      comparePrice: null,
      weightGrams: 320,
      occasions: ['formal', 'shalat'],
      soldCount: 112,
      isActive: true,
      createdAt: '2026-11-22T08:00:00.000Z',
      images: [
        { id: 'img-alfath-1', url: IMG.kokoIvory, alt: 'Koko Lengan Panjang Al-Fath Putih Tulang', sortOrder: 1 },
        { id: 'img-alfath-2', url: IMG.kurtaCharcoal, alt: 'Koko Lengan Panjang Al-Fath detail potongan', sortOrder: 2 },
      ],
      variants: [
        { id: 'var-alfath-ivr-s', productId: 'prod-alfath', colorName: 'Putih Tulang', colorHex: '#EFECE6', size: 'S', sku: 'FZC-ALF-IVR-S', price: null, stock: 6, reserved: 0 },
        { id: 'var-alfath-ivr-m', productId: 'prod-alfath', colorName: 'Putih Tulang', colorHex: '#EFECE6', size: 'M', sku: 'FZC-ALF-IVR-M', price: null, stock: 9, reserved: 0 },
        { id: 'var-alfath-ivr-l', productId: 'prod-alfath', colorName: 'Putih Tulang', colorHex: '#EFECE6', size: 'L', sku: 'FZC-ALF-IVR-L', price: null, stock: 5, reserved: 0 },
        { id: 'var-alfath-ivr-xl', productId: 'prod-alfath', colorName: 'Putih Tulang', colorHex: '#EFECE6', size: 'XL', sku: 'FZC-ALF-IVR-XL', price: null, stock: 2, reserved: 0 },
        { id: 'var-alfath-grn-m', productId: 'prod-alfath', colorName: 'Hijau Sage', colorHex: '#58BD7F', size: 'M', sku: 'FZC-ALF-GRN-M', price: null, stock: 4, reserved: 0 },
        { id: 'var-alfath-grn-l', productId: 'prod-alfath', colorName: 'Hijau Sage', colorHex: '#58BD7F', size: 'L', sku: 'FZC-ALF-GRN-L', price: null, stock: 6, reserved: 0 },
      ],
      reviews: [
        {
          id: 'rev-4',
          productId: 'prod-alfath',
          authorName: 'Bagus Santoso',
          verified: true,
          rating: 5,
          body: 'Putih tulangnya bersih dan tidak nerawang sama sekali. Jahitan manset sangat rapi.',
          variantLabel: 'Putih Tulang · L',
          createdAt: '2026-11-20T16:40:00.000Z',
        },
      ],
    },
    {
      id: 'prod-rayyan',
      categoryId: 'cat-anak',
      categorySlug: 'muslim-anak',
      slug: 'setelan-koko-anak-rayyan',
      name: 'Setelan Koko Anak Rayyan',
      collectionLabel: 'Koleksi Anak',
      description:
        'Setelan baju koko lengan pendek dan celana panjang anak dengan pinggang karet elastis. Ringan, tidak panas, dan bebas bergerak untuk anak aktif usia 3–11 tahun.',
      material: '100% Katun Madinah Combed — super lembut di kulit anak dan sangat breathable.',
      care: 'Cuci lembut dengan deterjen ramah anak. Tidak perlu diperas keras.',
      modelNote: 'Model anak TB 124 cm / BB 23 kg memakai size 6T',
      basePrice: 165000,
      comparePrice: 189000,
      weightGrams: 260,
      occasions: ['harian', 'shalat', 'couple'],
      soldCount: 134,
      isActive: true,
      createdAt: '2026-11-23T08:00:00.000Z',
      images: [
        { id: 'img-rayyan-1', url: IMG.anakTaupe, alt: 'Setelan Koko Anak Rayyan warna Cokelat Taupe', sortOrder: 1 },
        { id: 'img-rayyan-2', url: IMG.catAnak, alt: 'Setelan Koko Anak Rayyan dipakai model anak', sortOrder: 2 },
      ],
      variants: [
        { id: 'var-rayyan-brn-4t', productId: 'prod-rayyan', colorName: 'Cokelat Taupe', colorHex: '#96734F', size: '4T', sku: 'FZC-RAY-BRN-4T', price: null, stock: 9, reserved: 0 },
        { id: 'var-rayyan-brn-6t', productId: 'prod-rayyan', colorName: 'Cokelat Taupe', colorHex: '#96734F', size: '6T', sku: 'FZC-RAY-BRN-6T', price: null, stock: 11, reserved: 0 },
        { id: 'var-rayyan-brn-8t', productId: 'prod-rayyan', colorName: 'Cokelat Taupe', colorHex: '#96734F', size: '8T', sku: 'FZC-RAY-BRN-8T', price: null, stock: 3, reserved: 0 },
        { id: 'var-rayyan-brn-10t', productId: 'prod-rayyan', colorName: 'Cokelat Taupe', colorHex: '#96734F', size: '10T', sku: 'FZC-RAY-BRN-10T', price: null, stock: 5, reserved: 0 },
        { id: 'var-rayyan-ivr-6t', productId: 'prod-rayyan', colorName: 'Putih Tulang', colorHex: '#EFECE6', size: '6T', sku: 'FZC-RAY-IVR-6T', price: null, stock: 7, reserved: 0 },
        { id: 'var-rayyan-ivr-8t', productId: 'prod-rayyan', colorName: 'Putih Tulang', colorHex: '#EFECE6', size: '8T', sku: 'FZC-RAY-IVR-8T', price: null, stock: 0, reserved: 0 },
      ],
      reviews: [
        {
          id: 'rev-5',
          productId: 'prod-rayyan',
          authorName: 'Nadia Kusuma',
          verified: true,
          rating: 5,
          body: 'Anak saya betah pakai seharian waktu acara keluarga, tidak mengeluh gerah.',
          variantLabel: 'Cokelat Taupe · 6T',
          createdAt: '2026-11-26T11:20:00.000Z',
        },
      ],
    },
    {
      id: 'prod-haidar',
      categoryId: 'cat-pria',
      categorySlug: 'muslim-pria',
      slug: 'kurta-pakistan-haidar',
      name: 'Kurta Haidar Kerah Shanghai',
      collectionLabel: 'Esensial Pria',
      description:
        'Kurta panjang selutut bagian atas dengan belahan samping fungsional dan saku tersembunyi di sisi kanan-kiri untuk menyimpan ponsel maupun dompet.',
      material: 'Katun Slub Linen — jatuhnya tegas namun tetap sejuk di iklim tropis.',
      care: 'Cuci terpisah, setrika uap suhu rendah.',
      modelNote: 'Model TB 176 cm / BB 70 kg memakai size L',
      basePrice: 229000,
      comparePrice: null,
      weightGrams: 360,
      occasions: ['shalat', 'harian'],
      soldCount: 86,
      isActive: true,
      createdAt: '2026-11-20T08:00:00.000Z',
      images: [
        { id: 'img-haidar-1', url: IMG.catPria, alt: 'Kurta Haidar Kerah Shanghai tampak depan', sortOrder: 1 },
        { id: 'img-haidar-2', url: IMG.kurtaCharcoal, alt: 'Kurta Haidar detail kerah', sortOrder: 2 },
      ],
      variants: [
        { id: 'var-haidar-blk-m', productId: 'prod-haidar', colorName: 'Hitam Arang', colorHex: '#1F1F1F', size: 'M', sku: 'FZC-HDR-BLK-M', price: null, stock: 7, reserved: 0 },
        { id: 'var-haidar-blk-l', productId: 'prod-haidar', colorName: 'Hitam Arang', colorHex: '#1F1F1F', size: 'L', sku: 'FZC-HDR-BLK-L', price: null, stock: 8, reserved: 0 },
        { id: 'var-haidar-blk-xl', productId: 'prod-haidar', colorName: 'Hitam Arang', colorHex: '#1F1F1F', size: 'XL', sku: 'FZC-HDR-BLK-XL', price: null, stock: 4, reserved: 0 },
        { id: 'var-haidar-red-m', productId: 'prod-haidar', colorName: 'Marun Redup', colorHex: '#F46A6C', size: 'M', sku: 'FZC-HDR-RED-M', price: null, stock: 3, reserved: 0 },
      ],
      reviews: [], // Intentionally empty to satisfy D7 (hide reviews when none exist)
    },
    {
      id: 'prod-bilal',
      categoryId: 'cat-anak',
      categorySlug: 'muslim-anak',
      slug: 'kemeja-koko-anak-bilal',
      name: 'Kemeja Koko Linen Anak Bilal',
      collectionLabel: 'Koleksi Anak',
      description:
        'Atasan koko lengan panjang anak bernuansa putih tulang dengan kancing kayu natural yang mudah dipasang sendiri oleh anak.',
      material: 'Katun Linen Ramah Kulit — halus setelah pencucian pertama.',
      care: 'Cuci dengan air dingin, keringkan di permukaan datar.',
      modelNote: 'Model anak TB 126 cm / BB 24 kg memakai size 6T',
      basePrice: 139000,
      comparePrice: null,
      weightGrams: 210,
      occasions: ['formal', 'couple'],
      soldCount: 97,
      isActive: true,
      createdAt: '2026-11-19T08:00:00.000Z',
      images: [
        { id: 'img-bilal-1', url: IMG.catAnak, alt: 'Kemeja Koko Linen Anak Bilal Putih Tulang', sortOrder: 1 },
        { id: 'img-bilal-2', url: IMG.anakTaupe, alt: 'Kemeja Koko Linen Anak Bilal varian Cokelat', sortOrder: 2 },
      ],
      variants: [
        { id: 'var-bilal-ivr-4t', productId: 'prod-bilal', colorName: 'Putih Tulang', colorHex: '#EFECE6', size: '4T', sku: 'FZC-BLL-IVR-4T', price: null, stock: 10, reserved: 0 },
        { id: 'var-bilal-ivr-6t', productId: 'prod-bilal', colorName: 'Putih Tulang', colorHex: '#EFECE6', size: '6T', sku: 'FZC-BLL-IVR-6T', price: null, stock: 6, reserved: 0 },
        { id: 'var-bilal-ivr-8t', productId: 'prod-bilal', colorName: 'Putih Tulang', colorHex: '#EFECE6', size: '8T', sku: 'FZC-BLL-IVR-8T', price: null, stock: 2, reserved: 0 },
        { id: 'var-bilal-prp-6t', productId: 'prod-bilal', colorName: 'Ungu Plum', colorHex: '#7054F1', size: '6T', sku: 'FZC-BLL-PRP-6T', price: null, stock: 5, reserved: 0 },
      ],
      reviews: [],
    },
    {
      id: 'prod-zayd',
      categoryId: 'cat-pria',
      categorySlug: 'muslim-pria',
      slug: 'kemko-modern-zayd',
      name: 'Kemko Modern Lengan Pendek Zayd',
      collectionLabel: 'Harian Pria',
      description:
        'Kemeja koko lengan pendek berpotongan regular-fit untuk penggunaan kantor hingga shalat berjamaah tanpa perlu berganti pakaian.',
      material: 'Katun Oxford Ringan — tidak kaku dan mudah disetrika.',
      care: 'Cuci mesin suhu maks. 30°C.',
      modelNote: 'Model TB 175 cm / BB 68 kg memakai size M',
      basePrice: 179000,
      comparePrice: 199000,
      weightGrams: 280,
      occasions: ['harian', 'formal'],
      soldCount: 121,
      isActive: true,
      createdAt: '2026-11-17T08:00:00.000Z',
      images: [
        { id: 'img-zayd-1', url: IMG.kurtaCharcoal, alt: 'Kemko Modern Lengan Pendek Zayd', sortOrder: 1 },
        { id: 'img-zayd-2', url: IMG.kokoIvory, alt: 'Kemko Modern Lengan Pendek Zayd varian terang', sortOrder: 2 },
      ],
      variants: [
        { id: 'var-zayd-blk-s', productId: 'prod-zayd', colorName: 'Hitam Arang', colorHex: '#1F1F1F', size: 'S', sku: 'FZC-ZYD-BLK-S', price: null, stock: 8, reserved: 0 },
        { id: 'var-zayd-blk-m', productId: 'prod-zayd', colorName: 'Hitam Arang', colorHex: '#1F1F1F', size: 'M', sku: 'FZC-ZYD-BLK-M', price: null, stock: 10, reserved: 0 },
        { id: 'var-zayd-blk-l', productId: 'prod-zayd', colorName: 'Hitam Arang', colorHex: '#1F1F1F', size: 'L', sku: 'FZC-ZYD-BLK-L', price: null, stock: 7, reserved: 0 },
        { id: 'var-zayd-brn-l', productId: 'prod-zayd', colorName: 'Cokelat Tanah', colorHex: '#96734F', size: 'L', sku: 'FZC-ZYD-BRN-L', price: null, stock: 5, reserved: 0 },
      ],
      reviews: [
        {
          id: 'rev-6',
          productId: 'prod-zayd',
          authorName: 'Dwi Saputra',
          verified: true,
          rating: 5,
          body: 'Dipakai ke kantor tetap terlihat seperti kemeja rapi. Bahannya ringan.',
          variantLabel: 'Hitam Arang · M',
          createdAt: '2026-11-22T08:10:00.000Z',
        },
      ],
    },
    {
      id: 'prod-peci-sulaiman',
      categoryId: 'cat-pria',
      categorySlug: 'muslim-pria',
      slug: 'peci-mikihat-katun-sulaiman',
      name: 'Peci Katun Minimalis Sulaiman',
      collectionLabel: 'Pelengkap Ibadah',
      description:
        'Peci berbahan katun kanvas lembut yang menjaga bentuk kepala dengan sirkulasi udara baik. Ringan dilipat dan pas dipadukan dengan seluruh koleksi FAZCH.',
      material: 'Katun Twill 100% dengan lapisan dalam katun tipis penyerap keringat.',
      care: 'Cuci tangan perlahan, jangan diperas, keringkan dengan posisi berdiri.',
      basePrice: 55000,
      comparePrice: null,
      weightGrams: 90,
      occasions: ['shalat', 'harian', 'couple'],
      soldCount: 164,
      isActive: true,
      createdAt: '2026-11-16T08:00:00.000Z',
      images: [
        { id: 'img-sulaiman-1', url: IMG.hero, alt: 'Peci Katun Minimalis Sulaiman dalam koleksi FAZCH', sortOrder: 1 },
      ],
      variants: [
        { id: 'var-peci-blk-all', productId: 'prod-peci-sulaiman', colorName: 'Hitam Arang', colorHex: '#1F1F1F', size: 'All Size', sku: 'FZC-PCI-BLK-ALL', price: null, stock: 25, reserved: 0 },
        { id: 'var-peci-brn-all', productId: 'prod-peci-sulaiman', colorName: 'Cokelat Tanah', colorHex: '#96734F', size: 'All Size', sku: 'FZC-PCI-BRN-ALL', price: null, stock: 14, reserved: 0 },
      ],
      reviews: [],
    },
    {
      id: 'prod-peci-anak',
      categoryId: 'cat-anak',
      categorySlug: 'muslim-anak',
      slug: 'peci-rajut-anak-umar',
      name: 'Peci Rajut Lembut Anak Umar',
      collectionLabel: 'Pelengkap Anak',
      description:
        'Peci rajut katun elastis khusus lingkar kepala anak (usia 3–10 tahun), tidak menekan dahi dan nyaman dipakai mengaji.',
      material: 'Benang Katun Rajut Halus (Anti-Gatal).',
      care: 'Cuci tangan dengan air dingin.',
      basePrice: 42000,
      comparePrice: null,
      weightGrams: 70,
      occasions: ['shalat', 'harian', 'couple'],
      soldCount: 118,
      isActive: true,
      createdAt: '2026-11-15T08:00:00.000Z',
      images: [
        { id: 'img-umar-1', url: IMG.anakTaupe, alt: 'Peci Rajut Lembut Anak Umar', sortOrder: 1 },
      ],
      variants: [
        { id: 'var-umar-brn-all', productId: 'prod-peci-anak', colorName: 'Cokelat Taupe', colorHex: '#96734F', size: 'All Size', sku: 'FZC-UMR-BRN-ALL', price: null, stock: 20, reserved: 0 },
        { id: 'var-umar-blk-all', productId: 'prod-peci-anak', colorName: 'Hitam Arang', colorHex: '#1F1F1F', size: 'All Size', sku: 'FZC-UMR-BLK-ALL', price: null, stock: 18, reserved: 0 },
      ],
      reviews: [],
    },
  ];
}

export function createSeedSizeCharts(): SizeChart[] {
  return [
    {
      id: 'sc-pria',
      categorySlug: 'muslim-pria',
      title: 'Panduan Ukuran Busana Muslim Pria',
      note: 'Toleransi jahitan ± 1–2 cm. Ukur lebar dada dari ketiak kiri ke kanan pada baju yang biasa pas di badan.',
      rows: [
        { size: 'S', chestCm: '51 cm', lengthCm: '72 cm', shoulderCm: '44 cm', recommendedHeightCm: '158–168 cm', recommendedWeightKg: '50–60 kg' },
        { size: 'M', chestCm: '54 cm', lengthCm: '75 cm', shoulderCm: '46 cm', recommendedHeightCm: '165–174 cm', recommendedWeightKg: '60–70 kg' },
        { size: 'L', chestCm: '57 cm', lengthCm: '78 cm', shoulderCm: '48 cm', recommendedHeightCm: '172–180 cm', recommendedWeightKg: '70–82 kg' },
        { size: 'XL', chestCm: '60 cm', lengthCm: '81 cm', shoulderCm: '50 cm', recommendedHeightCm: '176–186 cm', recommendedWeightKg: '82–95 kg' },
      ],
    },
    {
      id: 'sc-anak',
      categorySlug: 'muslim-anak',
      title: 'Panduan Ukuran Busana Muslim Anak',
      note: 'Pilih ukuran berdasarkan tinggi & berat badan anak, bukan usia saja, agar ruang gerak tetap lega.',
      rows: [
        { size: '4T', chestCm: '34 cm', lengthCm: '46 cm', shoulderCm: '29 cm', recommendedHeightCm: '98–110 cm', recommendedWeightKg: '14–18 kg' },
        { size: '6T', chestCm: '37 cm', lengthCm: '51 cm', shoulderCm: '32 cm', recommendedHeightCm: '112–125 cm', recommendedWeightKg: '19–24 kg' },
        { size: '8T', chestCm: '41 cm', lengthCm: '56 cm', shoulderCm: '35 cm', recommendedHeightCm: '126–138 cm', recommendedWeightKg: '25–31 kg' },
        { size: '10T', chestCm: '44 cm', lengthCm: '61 cm', shoulderCm: '38 cm', recommendedHeightCm: '139–148 cm', recommendedWeightKg: '32–40 kg' },
      ],
    },
  ];
}

export function createSeedBanners(): Banner[] {
  return [
    {
      id: 'ban-hero-1',
      slot: 'hero',
      eyebrow: 'Koleksi Terbaru FAZCH',
      title: 'Tampil Rapi & Modern Bersama Fazch',
      subtitle:
        'Busana muslim pria dan anak berdesain monokrom bersih dengan kain katun linen pilihan yang sejuk untuk ibadah dan keseharian keluarga.',
      imageUrl: IMG.hero,
      ctaLabel: 'Belanja Sekarang',
      ctaUrl: '/katalog',
      metadata: { imagePosition: '70% 18%' },
      startsAt: '2026-01-01T00:00:00.000Z',
      endsAt: '2028-12-31T23:59:59.000Z',
      sortOrder: 1,
      isActive: true,
    },
    {
      id: 'ban-hero-2',
      slot: 'hero',
      eyebrow: 'Busana Muslim Pria',
      title: 'Potongan Kurta & Koko Linen Minimalis',
      subtitle:
        'Jahitan rapi, bahan ringan tidak mudah kusut, dan warna netral yang mudah dipadukan dari Jumat hingga acara formal.',
      imageUrl: IMG.catPria,
      ctaLabel: 'Lihat Koleksi Pria',
      ctaUrl: '/katalog?kategori=muslim-pria',
      metadata: { imagePosition: 'center' },
      startsAt: '2026-01-01T00:00:00.000Z',
      endsAt: '2028-12-31T23:59:59.000Z',
      sortOrder: 2,
      isActive: true,
    },
    {
      id: 'ban-hero-3',
      slot: 'hero',
      eyebrow: 'Busana Muslim Anak',
      title: 'Nyaman & Sejuk untuk Aktivitas Si Kecil',
      subtitle:
        'Setelan koko anak berbahan katun lembut yang ramah kulit, tersedia serasi untuk momen kompak ayah dan anak.',
      imageUrl: IMG.catAnak,
      ctaLabel: 'Lihat Koleksi Anak',
      ctaUrl: '/katalog?kategori=muslim-anak',
      metadata: { imagePosition: 'center' },
      startsAt: '2026-01-01T00:00:00.000Z',
      endsAt: '2028-12-31T23:59:59.000Z',
      sortOrder: 3,
      isActive: true,
    },
    {
      id: 'ban-1',
      slot: 'promo',
      eyebrow: 'Penawaran Koleksi FAZCH',
      title: 'Koleksi Harmoni Ayah & Anak',
      subtitle: 'Padukan Koko Kurta Linen Arkan dan Setelan Rayyan — gratis ongkir otomatis untuk belanja mulai Rp 250.000.',
      imageUrl: IMG.hero,
      ctaLabel: 'Lihat Koleksi',
      ctaUrl: '/katalog',
      metadata: {},
      startsAt: '2026-01-01T00:00:00.000Z',
      endsAt: '2027-12-31T23:59:59.000Z',
      sortOrder: 1,
      isActive: true,
    },
    {
      id: 'ban-2',
      slot: 'promo',
      eyebrow: 'Penawaran Koleksi FAZCH',
      title: 'Seri Formal Al-Fath Kembali Tersedia',
      subtitle: 'Katun Toyobo Fodu lembut yang tetap rapi dari pagi hingga malam. Pesan sebelum pukul 15.00 WIB, dikirim hari yang sama.',
      imageUrl: IMG.catPria,
      ctaLabel: 'Belanja Muslim Pria',
      ctaUrl: '/katalog?kategori=muslim-pria',
      metadata: {},
      startsAt: '2026-01-01T00:00:00.000Z',
      endsAt: '2027-12-31T23:59:59.000Z',
      sortOrder: 2,
      isActive: true,
    },
    {
      id: 'ban-3',
      slot: 'promo',
      eyebrow: 'Kurasi Ibadah & Harian',
      title: 'Kurta Linen Sejuk untuk Jumat & Kajian',
      subtitle: 'Siluet modern berkerah mandarin rendah dengan serat linen 165 GSM yang menyerap keringat.',
      imageUrl: IMG.kurtaCharcoal,
      ctaLabel: 'Lihat Koleksi Shalat',
      ctaUrl: '/katalog?momen=shalat',
      metadata: {},
      startsAt: '2026-01-01T00:00:00.000Z',
      endsAt: '2027-12-31T23:59:59.000Z',
      sortOrder: 3,
      isActive: true,
    },
    {
      id: 'ban-tile-pria',
      slot: 'category_tile',
      eyebrow: 'Koleksi Dewasa',
      title: 'Busana Muslim Pria',
      subtitle: 'Koko modern, kurta linen, dan jubah berpotongan bersih untuk ibadah serta aktivitas harian.',
      imageUrl: IMG.catPria,
      ctaLabel: 'Lihat Koleksi',
      ctaUrl: '/katalog?kategori=muslim-pria',
      metadata: { categorySlug: 'muslim-pria' },
      startsAt: '2026-01-01T00:00:00.000Z',
      endsAt: '2028-12-31T23:59:59.000Z',
      sortOrder: 1,
      isActive: true,
    },
    {
      id: 'ban-tile-anak',
      slot: 'category_tile',
      eyebrow: 'Koleksi Anak',
      title: 'Busana Muslim Anak',
      subtitle: 'Setelan koko dan kurta anak berbahan katun lembut yang sejuk dan nyaman bergerak.',
      imageUrl: IMG.catAnak,
      ctaLabel: 'Lihat Koleksi',
      ctaUrl: '/katalog?kategori=muslim-anak',
      metadata: { categorySlug: 'muslim-anak' },
      startsAt: '2026-01-01T00:00:00.000Z',
      endsAt: '2028-12-31T23:59:59.000Z',
      sortOrder: 2,
      isActive: true,
    },
  ];
}

export function createSeedPosts(): BlogPost[] {
  return [
    {
      id: 'post-1',
      slug: 'cara-memilih-bahan-koko-yang-sejuk-untuk-iklim-tropis',
      title: 'Cara Memilih Bahan Koko yang Sejuk untuk Iklim Tropis',
      excerpt: 'Kenali perbedaan Katun Linen Jepang, Toyobo Fodu, dan Katun Madinah agar ibadah dan aktivitas seharian tetap nyaman.',
      bodyMd: `Memilih baju koko tidak hanya soal potongan yang rapi, tetapi juga kenyamanan kain saat dipakai berjam-jam di cuaca tropis Indonesia.

## 1. Katun Linen Jepang untuk Sirkulasi Udara Maksimal
Serat linen memiliki rongga alami yang mengalirkan udara lebih cepat dibanding poliester. Ketika dipadukan dengan katun, teksturnya menjadi lebih lembut di kulit dan tidak kaku.

## 2. Katun Toyobo Fodu untuk Tampilan Formal
Jika Anda membutuhkan koko yang jatuh rapi tanpa mudah kusut untuk acara akad atau rapat, Toyobo Fodu memberikan ketebalan ideal yang tidak menerawang.

## 3. Perhatikan Detail Kerah dan Jahitan Dalam
Kerah mandarin yang terlalu tinggi sering menimbulkan rasa gerah di leher. Pilih kerah dengan tinggi proporsional 2,5–3 cm dan jahitan obras dalam yang halus.`,
      coverUrl: IMG.catPria,
      category: 'Panduan Bahan',
      status: 'published',
      publishedAt: '2026-11-24T09:00:00.000Z',
      metaTitle: 'Cara Memilih Bahan Koko yang Sejuk — Jurnal FAZCH',
      metaDesc: 'Perbandingan Katun Linen Jepang, Toyobo Fodu, dan Katun Madinah untuk busana muslim pria.',
      relatedProductSlugs: ['koko-kurta-linen-arkan', 'koko-lengan-panjang-al-fath'],
    },
    {
      id: 'post-2',
      slug: 'panduan-memilih-ukuran-baju-muslim-anak-tanpa-salah-ukur',
      title: 'Panduan Memilih Ukuran Baju Muslim Anak Tanpa Salah Ukur',
      excerpt: 'Mengapa patokan usia saja sering meleset, dan 3 langkah cepat mengukur lebar dada anak di rumah dalam dua menit.',
      bodyMd: `Setiap anak memiliki laju pertumbuhan yang berbeda. Dua anak berusia 6 tahun bisa membutuhkan ukuran baju yang berbeda satu hingga dua tingkat.

## Ukur Baju Favorit Anak, Bukan Langsung ke Tubuh
Bentangkan kemeja atau kaos yang paling nyaman dipakai anak di atas permukaan rata, lalu ukur dari ketiak kiri ke ketiak kanan menggunakan penggaris atau meteran kain.

## Sisakan Ruang Gerak 2–3 cm
Untuk bahan non-stretch seperti katun tenun dan linen, tambahkan kelonggaran 2–3 cm pada lebar dada agar anak tetap leluasa mengangkat tangan dan berlari.

## Cek Pinggang Karet pada Setelan Celana
Pastikan celana setelan menggunakan karet pinggang fleksibel yang tidak meninggalkan bekas merah setelah dipakai berjam-jam.`,
      coverUrl: IMG.catAnak,
      category: 'Panduan Ukuran',
      status: 'published',
      publishedAt: '2026-11-19T10:00:00.000Z',
      metaTitle: 'Panduan Ukuran Baju Muslim Anak — Jurnal FAZCH',
      metaDesc: 'Langkah praktis mengukur baju koko anak agar pas dan nyaman dipakai seharian.',
      relatedProductSlugs: ['setelan-koko-anak-rayyan', 'kemeja-koko-anak-bilal'],
    },
    {
      id: 'post-3',
      slug: 'merawat-kemeja-koko-putih-tulang-agar-tidak-menguning',
      title: 'Merawat Kemeja Koko Putih Tulang Agar Tetap Cerah Bertahun-tahun',
      excerpt: 'Kebiasaan kecil saat mencuci dan menjemur yang menjaga serat katun tetap bersih tanpa merusak warna alami.',
      bodyMd: `Warna putih tulang adalah pilihan paling serbaguna dalam lemari busana muslim pria, namun sering berubah kusam karena cara pencucian yang keliru.

## Pisahkan dari Pakaian Berwarna Gelap
Sekalipun baju gelap sudah sering dicuci, residu pewarna mikroskopis dapat menempel pada serat katun terang dan membuatnya tampak keabu-abuan.

## Hindari Pemutih Berbasis Klorin
Pemutih keras memang memutihkan sesaat, tetapi mengikis lapisan serat alami katun dan justru memicu warna kekuningan saat terkena sinar matahari.

## Jemur Terbalik di Tempat Teduh
Angin-anginkan baju koko putih tulang di ruang teduh berventilasi baik agar serat tetap lembut dan bentuk kerah terjaga.`,
      coverUrl: IMG.kokoIvory,
      category: 'Perawatan Kain',
      status: 'published',
      publishedAt: '2026-11-12T08:30:00.000Z',
      metaTitle: 'Tips Merawat Kemeja Koko Putih Tulang — Jurnal FAZCH',
      metaDesc: 'Cara mencuci, menjemur, dan menyetrika kemeja koko putih agar awet dan tidak menguning.',
      relatedProductSlugs: ['koko-lengan-panjang-al-fath', 'kemko-modern-zayd'],
    },
  ];
}

export function createSeedFaqs(): FaqItem[] {
  return [
    {
      id: 'faq-1',
      question: 'Bahan apa yang digunakan pada koleksi FAZCH?',
      answer:
        'Kami menggunakan bahan serat alami pilihan seperti Katun Linen Jepang, Katun Toyobo Fodu, dan Katun Madinah Combed yang menyerap keringat, halus di kulit, serta nyaman untuk iklim tropis.',
      sortOrder: 1,
      isActive: true,
    },
    {
      id: 'faq-2',
      question: 'Bagaimana cara memastikan ukuran yang pas sebelum membeli?',
      answer:
        'Setiap halaman produk dilengkapi tombol Panduan Ukuran berisi tabel ukuran dalam sentimeter (lebar dada, panjang baju, bahu) beserta rekomendasi tinggi dan berat badan.',
      sortOrder: 2,
      isActive: true,
    },
    {
      id: 'faq-3',
      question: 'Apakah tersedia metode pembayaran COD (Bayar di Tempat)?',
      answer:
        'Saat ini FAZCH belum melayani COD agar proses verifikasi dan pengiriman dalam 24 jam tetap cepat. Anda dapat membayar instan dan aman via QRIS, Virtual Account (BCA, Mandiri, BRI, BNI), GoPay, ShopeePay, atau DANA.',
      sortOrder: 3,
      isActive: true,
    },
    {
      id: 'faq-4',
      question: 'Apakah harus membuat akun dulu untuk berbelanja?',
      answer:
        'Tidak perlu. Anda dapat langsung berbelanja sebagai tamu cukup dengan nama, nomor WhatsApp untuk update resi, dan alamat pengiriman. Data Anda dapat disimpan secara lokal di perangkat agar belanja berikutnya lebih cepat.',
      sortOrder: 4,
      isActive: true,
    },
    {
      id: 'faq-5',
      question: 'Bagaimana kebijakan tukar ukuran jika kebesaran atau kekecilan?',
      answer:
        'Anda dapat mengajukan tukar ukuran maksimal 7 hari sejak paket diterima selama hangtag masih terpasang, pakaian belum dicuci/dipakai, dan stok ukuran pengganti tersedia. Hubungi CS WhatsApp kami dengan menyertakan nomor pesanan.',
      sortOrder: 5,
      isActive: true,
    },
  ];
}

export const DEFAULT_MATERIAL_HIGHLIGHT: MaterialHighlight = {
  eyebrow: 'Material & Jahitan Studio FAZCH',
  title: 'Serat Alami Bernapas untuk Iklim Tropis',
  subtitle:
    'Setiap potongan koko dan kurta FAZCH dijahit menggunakan Katun Linen Jepang, Toyobo Fodu, dan Madinah Combed yang lembut, sejuk, dan tidak menerawang.',
  body: 'Kami mengutamakan kenyamanan kulit saat beribadah maupun beraktivitas seharian. Kerah mandarin rendah berjahitan presisi dan saku tersembunyi dirancang fungsional tanpa mengganggu siluet monokrom yang bersih.',
  imageUrl: IMG.catPria,
  highlights: [
    'Katun Linen Jepang & Toyobo Fodu 165 GSM — menyerap keringat & tidak mudah kusut',
    'Jahitan obras dalam halus, nyaman di leher anak maupun dewasa',
    'Kontrol kualitas 2 tahap sebelum pengiriman dalam 24 jam dari Bandung',
  ],
  ctaLabel: 'Pelajari Filosofi Bahan',
  ctaUrl: '/tentang',
};

export function createSeedBundles(): Bundle[] {
  return [
    {
      id: 'bnd-ayah-anak-harmoni',
      slug: 'set-koko-ayah-anak-harmoni',
      title: 'Set Koko Ayah & Anak Harmoni',
      subtitle: 'Koko Kurta Linen Arkan + Setelan Koko Anak Rayyan',
      description:
        'Kombinasi serasi untuk shalat berjamaah dan silaturahmi keluarga. Pilih warna dan ukuran masing-masing dalam satu klik.',
      imageUrl: IMG.hero,
      items: [
        { productId: 'prod-arkan', qty: 1 },
        { productId: 'prod-rayyan', qty: 1 },
      ],
      discountPercent: 12,
      bundlePrice: null,
      sortOrder: 1,
      isActive: true,
      createdAt: '2026-11-25T08:00:00.000Z',
    },
    {
      id: 'bnd-ibadah-minimalis',
      slug: 'paket-ibadah-minimalis-pria',
      title: 'Paket Ibadah Minimalis Pria',
      subtitle: 'Kurta Haidar Kerah Shanghai + Peci Katun Sulaiman',
      description:
        'Paket siap pakai untuk shalat Jumat dan kajian akhir pekan dengan harga paket spesial yang otomatis terhitung di keranjang.',
      imageUrl: IMG.kurtaCharcoal,
      items: [
        { productId: 'prod-haidar', qty: 1 },
        { productId: 'prod-peci-sulaiman', qty: 1 },
      ],
      discountPercent: null,
      bundlePrice: 255000,
      sortOrder: 2,
      isActive: true,
      createdAt: '2026-11-25T08:30:00.000Z',
    },
    {
      id: 'bnd-formal-raya',
      slug: 'set-formal-hari-raya-ayah-anak',
      title: 'Set Formal Hari Raya Ayah & Anak',
      subtitle: 'Koko Al-Fath Putih Tulang + Kemeja Koko Anak Bilal',
      description:
        'Tampilan serasi bernuansa putih tulang bersih untuk akad, pengajian keluarga, dan momen Hari Raya.',
      imageUrl: IMG.kokoIvory,
      items: [
        { productId: 'prod-alfath', qty: 1 },
        { productId: 'prod-bilal', qty: 1 },
      ],
      discountPercent: 10,
      bundlePrice: null,
      sortOrder: 3,
      isActive: true,
      createdAt: '2026-11-25T09:00:00.000Z',
    },
  ];
}

export function createSeedLookbooks(): LookbookItem[] {
  return [
    {
      id: 'look-1',
      title: 'Jumat Minimalis di Studio',
      caption: 'Siluet monokrom hitam arang dengan kurta linen bernapas & peci twill katun.',
      imageUrl: IMG.kurtaCharcoal,
      productIds: ['prod-arkan', 'prod-peci-sulaiman'],
      sortOrder: 1,
      isActive: true,
      createdAt: '2026-11-26T08:00:00.000Z',
    },
    {
      id: 'look-2',
      title: 'Harmoni Ayah & Anak',
      caption: 'Paduan serasi untuk perjalanan akhir pekan, kajian keluarga, dan momen silaturahmi.',
      imageUrl: IMG.hero,
      productIds: ['prod-arkan', 'prod-rayyan', 'prod-peci-anak'],
      sortOrder: 2,
      isActive: true,
      createdAt: '2026-11-26T08:15:00.000Z',
    },
    {
      id: 'look-3',
      title: 'Putih Tulang Seremonial',
      caption: 'Potongan lengan panjang Toyobo Fodu yang tetap rapi untuk akad dan acara resmi.',
      imageUrl: IMG.kokoIvory,
      productIds: ['prod-alfath', 'prod-bilal'],
      sortOrder: 3,
      isActive: true,
      createdAt: '2026-11-26T08:30:00.000Z',
    },
    {
      id: 'look-4',
      title: 'Nyaman Mengaji Seharian',
      caption: 'Katun Madinah lembut dan peci rajut ringan agar anak bebas bergerak tanpa gerah.',
      imageUrl: IMG.anakTaupe,
      productIds: ['prod-rayyan', 'prod-peci-anak', 'prod-bilal'],
      sortOrder: 4,
      isActive: true,
      createdAt: '2026-11-26T08:45:00.000Z',
    },
  ];
}

export function createSeedSettings(): SiteSettings {
  return {
    freeShippingThreshold: 250000,
    freeShippingEnabled: true,
    announcementText: '',
    materialHighlight: DEFAULT_MATERIAL_HIGHLIGHT,
    exchangePolicyEnabled: true,
    exchangePolicyDays: 7,
    exchangePolicySummary: 'Garansi Tukar Ukuran 7 Hari',
    exchangePolicyTerms:
      'Berlaku maksimal 7 hari kalender sejak status pesanan Sampai Tujuan. Produk harus dalam kondisi baru, belum dicuci, tidak berbau parfum, dan label hangtag masih utuh. Ongkir pengiriman balik ditanggung pembeli kecuali terdapat kesalahan kirim dari FAZCH.',
    contactEmail: 'halo@fazch.id',
    contactWhatsapp: '6281288004420',
    contactAddress: 'Jl. Cisangkuy No. 48, Cihapit, Kec. Bandung Wetan, Kota Bandung, Jawa Barat 40114',
    contactHours: 'Senin – Sabtu, 09.00 – 18.00 WIB',
    contactMapUrl: 'https://maps.google.com/?q=Jl.+Cisangkuy+No.+48,+Bandung',
    shippingProviderMode: 'mock',
  };
}

export function createSeedOrders(): Order[] {
  return [
    {
      id: 'ord-demo-1',
      orderNo: 'FZC-20261128-001',
      userId: null,
      customerName: 'Rizky Pratama',
      customerPhone: '081234567890',
      shippingAddress: {
        areaCode: 'jks-kebayoran-baru',
        areaLabel: 'Kebayoran Baru, Jakarta Selatan, DKI Jakarta (12160)',
        city: 'Jakarta Selatan',
        district: 'Kebayoran Baru',
        postalCode: '12160',
        streetAddress: 'Jl. Wijaya IX No. 18, RT 04/RW 02, Melawai',
      },
      courier: 'JNE',
      service: 'REG',
      estimatedArrival: 'Tiba 30 Nov – 1 Des',
      shippingCost: 14000,
      freeShippingApplied: true,
      subtotal: 380000,
      total: 380000,
      status: 'shipped',
      paymentStatus: 'settlement',
      paymentMethod: 'qris',
      paymentCode: 'QRIS-FZC-20261128-001',
      midtransOrderId: 'FZC-20261128-001',
      expiresAt: '2026-11-28T09:30:00.000Z',
      trackingNo: 'JNE042611289014',
      createdAt: '2026-11-28T08:45:00.000Z',
      items: [
        {
          variantId: 'var-arkan-blk-l',
          productId: 'prod-arkan',
          productSlug: 'koko-kurta-linen-arkan',
          nameSnapshot: 'Koko Kurta Linen Arkan',
          colorName: 'Hitam Arang',
          size: 'L',
          imageUrl: IMG.kurtaCharcoal,
          priceSnapshot: 215000,
          qty: 1,
        },
        {
          variantId: 'var-rayyan-brn-6t',
          productId: 'prod-rayyan',
          productSlug: 'setelan-koko-anak-rayyan',
          nameSnapshot: 'Setelan Koko Anak Rayyan',
          colorName: 'Cokelat Taupe',
          size: '6T',
          imageUrl: IMG.anakTaupe,
          priceSnapshot: 165000,
          qty: 1,
        },
      ],
      events: [
        {
          id: 'evt-1',
          status: 'paid',
          title: 'Pembayaran Terverifikasi',
          note: 'Pembayaran QRIS diterima otomatis.',
          createdAt: '2026-11-28T08:47:00.000Z',
        },
        {
          id: 'evt-2',
          status: 'processing',
          title: 'Barang Terverifikasi & Dikemas',
          note: 'Tim gudang Bandung selesai melakukan QC jahitan dan pengemasan.',
          createdAt: '2026-11-28T11:20:00.000Z',
        },
        {
          id: 'evt-3',
          status: 'shipped',
          title: 'Permintaan Pickup & Transit Kurir',
          note: 'Paket diserahkan ke kurir JNE REG dengan resi JNE042611289014.',
          createdAt: '2026-11-28T15:10:00.000Z',
        },
      ],
    },
  ];
}
