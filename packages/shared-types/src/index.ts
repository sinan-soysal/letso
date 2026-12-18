import { z } from 'zod';

export { calculateBookingPrice, type BookingPrice, type BookingPriceInput } from './pricing.ts';

export const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

export const BookingInitiateSchema = z.object({
  unitId: z.string().uuid(),
  checkIn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  checkOut: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  guestCount: z.number().int().min(1),
  guest: z.object({
    firstName: z.string().min(1),
    lastName: z.string().min(1),
    email: z.string().email(),
    phone: z.string().optional(),
  }),
  specialRequests: z.string().optional(),
  consent: z.boolean().refine((v) => v === true, { message: 'Consent is required' }),
});

export const AvailabilityQuerySchema = z
  .object({
    unitId: z.string().uuid().optional(),
    propertyId: z.string().uuid().optional(),
    from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  })
  .refine((data) => data.unitId || data.propertyId, {
    message: 'Either unitId or propertyId is required',
  });

export const CreateIcalFeedSchema = z.object({
  unitId: z.string().uuid(),
  sourceName: z.string().min(1).max(255),
  feedUrl: z.string().url(),
});

export const UpdateIcalFeedSchema = CreateIcalFeedSchema.partial();

export type LoginInput = z.infer<typeof LoginSchema>;
export type BookingInitiateInput = z.infer<typeof BookingInitiateSchema>;
export type AvailabilityQuery = z.infer<typeof AvailabilityQuerySchema>;
export type CreateIcalFeedInput = z.infer<typeof CreateIcalFeedSchema>;
export type UpdateIcalFeedInput = z.infer<typeof UpdateIcalFeedSchema>;

export const CreateReviewSchema = z.object({
  bookingId: z.string().uuid(),
  email: z.string().email(),
  cleanlinessRating: z.number().int().min(1).max(5),
  accuracyRating: z.number().int().min(1).max(5),
  communicationRating: z.number().int().min(1).max(5),
  overallRating: z.number().int().min(1).max(5),
  comment: z.string().max(2000).optional(),
});

export const HostReplySchema = z.object({
  reply: z.string().min(1).max(2000),
});

export type CreateReviewInput = z.infer<typeof CreateReviewSchema>;
export type HostReplyInput = z.infer<typeof HostReplySchema>;

export const AddressSchema = z.object({
  line1: z.string().min(1, 'Street address is required'),
  line2: z.string().optional(),
  city: z.string().min(1, 'City is required'),
  state: z.string().optional(),
  postalCode: z.string().min(1, 'Postal code is required'),
  country: z.string().min(1, 'Country is required'),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
});

export const PhotoObjectSchema = z.object({
  path: z.string(),
  url: z.string(),
});

export const HouseRulesConfigSchema = z.object({
  petsAllowed: z.boolean().optional(),
  events: z.boolean().optional(),
  smoking: z.boolean().optional(),
  vaping: z.boolean().optional(),
  quietHours: z.boolean().optional(),
  commercialPhotography: z.boolean().optional(),
  maxGuests: z.number().int().min(1).optional(),
});

export type HouseRulesConfig = z.infer<typeof HouseRulesConfigSchema>;

export const HostInteractionSchema = z.enum([
  'hello_own_time',
  'not_available',
  'socialising',
  'follow_lead',
]);

export type HostInteraction = z.infer<typeof HostInteractionSchema>;

export const PROPERTY_TYPES = [
  { value: 'cottage', label: 'Cottage' },
  { value: 'flat', label: 'Flat/Apartment' },
  { value: 'studio', label: 'Studio' },
  { value: 'house', label: 'House' },
  { value: 'bb', label: 'B&B' },
  { value: 'villa', label: 'Villa' },
  { value: 'chalet', label: 'Chalet' },
  { value: 'mobile_home', label: 'Mobile Home' },
  { value: 'guesthouse', label: 'Guesthouse' },
] as const;

export const PropertyTypeEnum = z.enum([
  'cottage',
  'flat',
  'studio',
  'house',
  'bb',
  'villa',
  'chalet',
  'mobile_home',
  'guesthouse',
]);

export type PropertyType = z.infer<typeof PropertyTypeEnum>;

export const CreateUnitSchema = z.object({
  propertyId: z.string().uuid(),
  name: z.string().min(1),
  description: z.string().nullable().optional(),
  capacity: z.number().int().min(1).optional(),
  bedrooms: z.number().int().min(0).optional(),
  bathrooms: z.string().optional(),
  photos: z.array(PhotoObjectSchema).optional(),
  basePricePerNight: z.string(),
  cleaningFee: z.string().optional(),
  minStayNights: z.number().int().min(1).optional(),
  maxStayNights: z.number().int().min(1).nullable().optional(),
  extraGuestThreshold: z.number().int().min(1).nullable().optional(),
  extraGuestFee: z.string().nullable().optional(),
  petFee: z.string().nullable().optional(),
  maxPets: z.number().int().min(0).nullable().optional(),
  status: z.enum(['active', 'maintenance', 'inactive']).optional(),
  checkInTime: z.string().optional(),
  checkOutTime: z.string().optional(),
  arrivalGuide: z.record(z.unknown()).nullable().optional(),
});

export const UpdateUnitSchema = CreateUnitSchema.partial();

export type CreateUnitInput = z.infer<typeof CreateUnitSchema>;
export type UpdateUnitInput = z.infer<typeof UpdateUnitSchema>;

const CreateUnitForPropertySchema = CreateUnitSchema.omit({ propertyId: true, name: true });

export const CreatePropertySchema = z.object({
  name: z.string().min(1),
  description: z.string().nullable().optional(),
  address: AddressSchema,
  photo: PhotoObjectSchema.nullable().optional(),
  amenities: z.array(z.string()).optional(),
  houseRules: z.string().nullable().optional(),
  houseRulesConfig: HouseRulesConfigSchema.nullable().optional(),
  hostInteraction: HostInteractionSchema.nullable().optional(),
  propertyType: PropertyTypeEnum,
  rentWholeProperty: z.boolean().optional(),
  unit: CreateUnitForPropertySchema.nullable().optional(),
  status: z.enum(['draft', 'active', 'archived']).optional(),
});

export const UpdatePropertySchema = CreatePropertySchema.partial();

export type AddressInput = z.infer<typeof AddressSchema>;
export type CreatePropertyInput = z.infer<typeof CreatePropertySchema>;
export type UpdatePropertyInput = z.infer<typeof UpdatePropertySchema>;

export const CreateUserSchema = z.object({
  email: z.string().email(),
  role: z.enum(['host', 'super_admin']),
  tenantId: z.string().uuid().optional(),
});

export type CreateUserInput = z.infer<typeof CreateUserSchema>;

export const UpdateUserSchema = z.object({
  role: z.enum(['host', 'super_admin']).optional(),
  tenantId: z.string().uuid().nullable().optional(),
});

export type UpdateUserInput = z.infer<typeof UpdateUserSchema>;
