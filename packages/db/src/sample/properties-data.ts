export interface SamplePhoto {
  path: string;
  url: string;
}

export interface SampleUnit {
  key: string;
  name: string;
  description: string;
  capacity: number;
  bedrooms: number;
  bathrooms: string;
  basePricePerNight: string;
  cleaningFee: string;
  minStayNights: number;
  maxStayNights: number;
  photos: SamplePhoto[];
}

export interface SampleProperty {
  key: string;
  name: string;
  description: string;
  propertyType: 'villa' | 'flat' | 'chalet';
  address: {
    line1: string;
    city: string;
    state?: string;
    postalCode: string;
    country: string;
    lat: number;
    lng: number;
  };
  amenities: string[];
  houseRules: string;
  houseRulesConfig: {
    petsAllowed: boolean;
    smoking: boolean;
    events: boolean;
    quietHours: boolean;
  };
  hostInteraction: 'hello_own_time' | 'not_available' | 'socialising' | 'follow_lead';
  photo: SamplePhoto;
  units: SampleUnit[];
}

type UnitInput = Omit<SampleUnit, 'photos'> & { photos: string[] };
type PropertyInput = Omit<SampleProperty, 'photo' | 'units'> & {
  photo: string;
  units: UnitInput[];
};

const PROPERTIES: PropertyInput[] = [
  {
    key: 'casa-marea',
    name: 'Casa Marea',
    description:
      'A whitewashed villa above the beach in Sitges with a saltwater pool, shaded terraces and sea views from every room. A ten-minute walk to the old town.',
    propertyType: 'villa',
    address: {
      line1: 'Carrer de Port Alegre 14',
      city: 'Sitges',
      state: 'Catalonia',
      postalCode: '08870',
      country: 'Spain',
      lat: 41.2337,
      lng: 1.8113,
    },
    amenities: [
      'wifi',
      'pool',
      'air_conditioning',
      'terrace_balcony',
      'garden',
      'beach_access',
      'bbq_grill',
      'coffee_machine',
    ],
    houseRules: 'No parties. Pool closes at 22:00. Please rinse off sand before using the pool.',
    houseRulesConfig: { petsAllowed: false, smoking: false, events: false, quietHours: true },
    hostInteraction: 'hello_own_time',
    photo: 'villa-pool.jpg',
    units: [
      {
        key: 'ocean-view-suite',
        name: 'Ocean View Suite',
        description: 'Top-floor suite with a private balcony facing the sea and a king-size bed.',
        capacity: 2,
        bedrooms: 1,
        bathrooms: '1',
        basePricePerNight: '240',
        cleaningFee: '60',
        minStayNights: 2,
        maxStayNights: 14,
        photos: ['villa-suite.jpg', 'villa-terrace.jpg'],
      },
      {
        key: 'garden-studio',
        name: 'Garden Studio',
        description: 'Ground-floor studio opening straight onto the garden and pool.',
        capacity: 2,
        bedrooms: 1,
        bathrooms: '1',
        basePricePerNight: '150',
        cleaningFee: '45',
        minStayNights: 1,
        maxStayNights: 21,
        photos: ['villa-studio.jpg', 'villa-pool.jpg'],
      },
      {
        key: 'family-wing',
        name: 'Family Wing',
        description: 'Three bedrooms, a full kitchen and a private terrace for families.',
        capacity: 6,
        bedrooms: 3,
        bathrooms: '2',
        basePricePerNight: '390',
        cleaningFee: '90',
        minStayNights: 3,
        maxStayNights: 14,
        photos: ['villa-family.jpg', 'villa-terrace.jpg'],
      },
    ],
  },
  {
    key: 'linden-lofts',
    name: 'The Linden Lofts',
    description:
      'Restored 19th-century building in Príncipe Real with high ceilings, original tiles and a shared rooftop overlooking the river.',
    propertyType: 'flat',
    address: {
      line1: 'Rua da Escola Politécnica 42',
      city: 'Lisbon',
      postalCode: '1250-102',
      country: 'Portugal',
      lat: 38.7167,
      lng: -9.1495,
    },
    amenities: [
      'wifi',
      'air_conditioning',
      'washing_machine',
      'workspace_desk',
      'dishwasher',
      'coffee_machine',
      'public_transport',
    ],
    houseRules: 'Quiet hours 22:00–08:00. No smoking anywhere in the building.',
    houseRulesConfig: { petsAllowed: true, smoking: false, events: false, quietHours: true },
    hostInteraction: 'not_available',
    photo: 'city-exterior.jpg',
    units: [
      {
        key: 'loft-1a',
        name: 'Loft 1A',
        description: 'Bright one-bedroom loft with a desk by the window and a walk-in shower.',
        capacity: 2,
        bedrooms: 1,
        bathrooms: '1',
        basePricePerNight: '135',
        cleaningFee: '40',
        minStayNights: 2,
        maxStayNights: 30,
        photos: ['city-loft.jpg', 'city-kitchen.jpg'],
      },
      {
        key: 'loft-2b',
        name: 'Loft 2B',
        description: 'Two bedrooms and a long dining table — good for friends travelling together.',
        capacity: 4,
        bedrooms: 2,
        bathrooms: '1',
        basePricePerNight: '185',
        cleaningFee: '50',
        minStayNights: 2,
        maxStayNights: 30,
        photos: ['city-studio.jpg', 'city-kitchen.jpg'],
      },
      {
        key: 'rooftop-penthouse',
        name: 'Rooftop Penthouse',
        description: 'Penthouse with a private terrace and views across the Tagus.',
        capacity: 4,
        bedrooms: 2,
        bathrooms: '2',
        basePricePerNight: '290',
        cleaningFee: '70',
        minStayNights: 3,
        maxStayNights: 21,
        photos: ['city-penthouse.jpg', 'city-loft.jpg'],
      },
    ],
  },
  {
    key: 'pine-hollow',
    name: 'Pine Hollow',
    description:
      'Timber chalet at the edge of the forest in Chamonix, with a wood stove, a sauna and Mont Blanc from the deck. Ski bus stop at the end of the lane.',
    propertyType: 'chalet',
    address: {
      line1: '128 Chemin des Pècles',
      city: 'Chamonix-Mont-Blanc',
      state: 'Haute-Savoie',
      postalCode: '74400',
      country: 'France',
      lat: 45.9237,
      lng: 6.8694,
    },
    amenities: [
      'wifi',
      'fireplace',
      'sauna',
      'private_parking',
      'central_heating',
      'board_games',
      'pet_friendly',
    ],
    houseRules: 'Boots off inside. Wood stove must be out before you leave.',
    houseRulesConfig: { petsAllowed: true, smoking: false, events: false, quietHours: false },
    hostInteraction: 'socialising',
    photo: 'cabin-exterior.jpg',
    units: [
      {
        key: 'main-cabin',
        name: 'Main Cabin',
        description: 'Three bedrooms around an open living room with the wood stove.',
        capacity: 6,
        bedrooms: 3,
        bathrooms: '2',
        basePricePerNight: '320',
        cleaningFee: '80',
        minStayNights: 3,
        maxStayNights: 14,
        photos: ['cabin-main.jpg', 'cabin-view.jpg'],
      },
      {
        key: 'loft-room',
        name: 'Loft Room',
        description: 'Cosy attic room with a skylight over the bed.',
        capacity: 2,
        bedrooms: 1,
        bathrooms: '1',
        basePricePerNight: '120',
        cleaningFee: '35',
        minStayNights: 2,
        maxStayNights: 14,
        photos: ['cabin-loft.jpg', 'cabin-view.jpg'],
      },
    ],
  },
];

function photo(baseUrl: string, file: string): SamplePhoto {
  return { path: `sample/${file}`, url: `${baseUrl}/${file}` };
}

export function buildSampleProperties(photoBaseUrl: string): SampleProperty[] {
  return PROPERTIES.map((p) => ({
    ...p,
    photo: photo(photoBaseUrl, p.photo),
    units: p.units.map((u) => ({ ...u, photos: u.photos.map((f) => photo(photoBaseUrl, f)) })),
  }));
}
