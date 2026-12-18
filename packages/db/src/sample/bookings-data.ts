export type SampleBookingStatus = 'confirmed' | 'pending' | 'cancelled';

export interface SampleGuest {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
}

export interface SampleReview {
  overallRating: number;
  cleanlinessRating: number;
  accuracyRating: number;
  communicationRating: number;
  comment: string;
  hostReply?: string;
}

export interface SampleBooking {
  unitKey: string;
  guestIndex: number;
  checkIn: string;
  checkOut: string;
  bookedOn: string;
  nights: number;
  guestCount: number;
  status: SampleBookingStatus;
  confirmationCode: string;
  specialRequests?: string;
  review?: SampleReview;
}

export const SAMPLE_GUESTS: SampleGuest[] = [
  {
    firstName: 'Emma',
    lastName: 'Lindqvist',
    email: 'emma.lindqvist@example.com',
    phone: '+46 70 123 4567',
  },
  {
    firstName: 'Lucas',
    lastName: 'Moreau',
    email: 'lucas.moreau@example.com',
    phone: '+33 6 12 34 56 78',
  },
  {
    firstName: 'Aiko',
    lastName: 'Tanaka',
    email: 'aiko.tanaka@example.com',
    phone: '+81 90 1234 5678',
  },
  {
    firstName: 'Daniel',
    lastName: 'Okafor',
    email: 'daniel.okafor@example.com',
    phone: '+44 7700 900123',
  },
  {
    firstName: 'Sofia',
    lastName: 'Rossi',
    email: 'sofia.rossi@example.com',
    phone: '+39 347 123 4567',
  },
  {
    firstName: 'Mateo',
    lastName: 'García',
    email: 'mateo.garcia@example.com',
    phone: '+34 612 345 678',
  },
  {
    firstName: 'Hannah',
    lastName: 'Becker',
    email: 'hannah.becker@example.com',
    phone: '+49 151 2345 6789',
  },
  {
    firstName: 'Noah',
    lastName: 'Williams',
    email: 'noah.williams@example.com',
    phone: '+1 415 555 0142',
  },
];

interface Template {
  unit: number;
  offset: number;
  nights: number;
  status: SampleBookingStatus;
  guest: number;
  guests: number;
  review?: SampleReview;
  specialRequests?: string;
}

const TEMPLATES: Template[] = [
  {
    unit: 0,
    offset: -30,
    nights: 4,
    status: 'confirmed',
    guest: 0,
    guests: 2,
    review: {
      overallRating: 5,
      cleanlinessRating: 5,
      accuracyRating: 5,
      communicationRating: 5,
      comment:
        'Waking up to the sea every morning was unreal. Spotless, and the balcony is perfect for breakfast.',
      hostReply: 'Thank you Emma — come back in the autumn, the light is even better!',
    },
  },
  { unit: 0, offset: -2, nights: 4, status: 'confirmed', guest: 1, guests: 2 },
  { unit: 0, offset: 12, nights: 5, status: 'pending', guest: 2, guests: 2 },
  {
    unit: 1,
    offset: -18,
    nights: 3,
    status: 'confirmed',
    guest: 3,
    guests: 2,
    review: {
      overallRating: 4,
      cleanlinessRating: 5,
      accuracyRating: 4,
      communicationRating: 5,
      comment:
        'Lovely studio right by the pool. A little noise from the street at night, otherwise great.',
    },
  },
  { unit: 1, offset: 6, nights: 2, status: 'confirmed', guest: 4, guests: 1 },
  { unit: 1, offset: 25, nights: 7, status: 'cancelled', guest: 5, guests: 2 },
  {
    unit: 2,
    offset: -45,
    nights: 5,
    status: 'confirmed',
    guest: 6,
    guests: 5,
    review: {
      overallRating: 5,
      cleanlinessRating: 5,
      accuracyRating: 5,
      communicationRating: 4,
      comment:
        'The kids lived in the pool. Plenty of space for all of us and a well-stocked kitchen.',
    },
  },
  {
    unit: 2,
    offset: 20,
    nights: 4,
    status: 'confirmed',
    guest: 7,
    guests: 4,
    specialRequests: 'Travel cot for a toddler, please.',
  },
  {
    unit: 3,
    offset: -9,
    nights: 3,
    status: 'confirmed',
    guest: 5,
    guests: 2,
    review: {
      overallRating: 5,
      cleanlinessRating: 4,
      accuracyRating: 5,
      communicationRating: 5,
      comment: 'Beautiful loft in the best neighbourhood in Lisbon. Self check-in was effortless.',
      hostReply: 'Obrigado Mateo, glad you enjoyed Príncipe Real!',
    },
  },
  { unit: 3, offset: 3, nights: 4, status: 'pending', guest: 0, guests: 2 },
  { unit: 4, offset: -1, nights: 3, status: 'confirmed', guest: 2, guests: 3 },
  { unit: 4, offset: 14, nights: 6, status: 'confirmed', guest: 3, guests: 4 },
  {
    unit: 5,
    offset: -25,
    nights: 3,
    status: 'confirmed',
    guest: 4,
    guests: 2,
    review: {
      overallRating: 4,
      cleanlinessRating: 4,
      accuracyRating: 4,
      communicationRating: 5,
      comment: 'Sunset from the terrace is worth it alone. Stairs are steep with luggage.',
    },
  },
  { unit: 5, offset: 30, nights: 5, status: 'confirmed', guest: 1, guests: 2 },
  {
    unit: 6,
    offset: -60,
    nights: 7,
    status: 'confirmed',
    guest: 7,
    guests: 6,
    review: {
      overallRating: 5,
      cleanlinessRating: 5,
      accuracyRating: 5,
      communicationRating: 5,
      comment: 'Best ski week we have had. The sauna after a day on the slopes — perfect.',
      hostReply: 'Thanks Noah, see you next winter!',
    },
  },
  { unit: 6, offset: 9, nights: 4, status: 'confirmed', guest: 6, guests: 5 },
  { unit: 7, offset: 40, nights: 3, status: 'confirmed', guest: 4, guests: 2 },
];

const DAY = 86_400_000;
const BOOKING_LEAD_DAYS = 21;

function addDays(base: string, days: number): string {
  return new Date(new Date(`${base}T00:00:00Z`).getTime() + days * DAY).toISOString().slice(0, 10);
}

export function buildSampleBookings(today: Date, unitKeys: string[]): SampleBooking[] {
  const base = today.toISOString().slice(0, 10);
  return TEMPLATES.map((t, i) => {
    const checkIn = addDays(base, t.offset);
    return {
      unitKey: unitKeys[t.unit % unitKeys.length],
      guestIndex: t.guest,
      checkIn,
      checkOut: addDays(checkIn, t.nights),
      bookedOn: addDays(base, Math.min(0, t.offset - BOOKING_LEAD_DAYS)),
      nights: t.nights,
      guestCount: t.guests,
      status: t.status,
      confirmationCode: `SMPL${String(i + 1).padStart(4, '0')}`,
      specialRequests: t.specialRequests,
      review: t.review,
    };
  });
}
