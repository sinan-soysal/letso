export interface AmenityItem {
  id: string;
  label: string;
}

export interface AmenityCategory {
  category: string;
  items: AmenityItem[];
}

export const AMENITY_CATEGORIES: AmenityCategory[] = [
  {
    category: 'Entrance Type',
    items: [
      { id: 'communal_entrance', label: 'Communal entrance' },
      { id: 'private_entrance', label: 'Private entrance' },
    ],
  },
  {
    category: 'Bedroom',
    items: [
      { id: 'bed_linens', label: 'Bed linens' },
      { id: 'bedroom_storage', label: 'Bedroom storage' },
    ],
  },
  {
    category: 'Bathroom',
    items: [
      { id: 'bath', label: 'Bath' },
      { id: 'shower', label: 'Shower' },
      { id: 'soap', label: 'Soap' },
      { id: 'shampoo', label: 'Shampoo' },
      { id: 'conditioner', label: 'Conditioner' },
      { id: 'hair_dryer', label: 'Hair dryer' },
    ],
  },
  {
    category: 'Kitchen',
    items: [
      { id: 'cooker', label: 'Cooker' },
      { id: 'oven', label: 'Oven' },
      { id: 'hob_stove', label: 'Hob/Stove' },
      { id: 'microwave', label: 'Microwave' },
      { id: 'fridge_freezer', label: 'Fridge/Freezer' },
      { id: 'dishwasher', label: 'Dishwasher' },
      { id: 'washing_machine', label: 'Washing machine' },
      { id: 'kettle', label: 'Kettle' },
      { id: 'toaster', label: 'Toaster' },
      { id: 'coffee_machine', label: 'Coffee machine' },
      { id: 'iron_ironing_board', label: 'Iron/Ironing board' },
      { id: 'cleaning_equipment', label: 'Cleaning equipment' },
      { id: 'towels', label: 'Towels' },
    ],
  },
  {
    category: 'Heating & Hot Water',
    items: [
      { id: 'central_heating', label: 'Central heating' },
      { id: 'hot_water', label: 'Hot water' },
      { id: 'fireplace', label: 'Fireplace' },
      { id: 'air_conditioning', label: 'Air conditioning' },
    ],
  },
  {
    category: 'Entertainment',
    items: [
      { id: 'tv', label: 'TV' },
      { id: 'streaming_services', label: 'Streaming services' },
      { id: 'sound_system', label: 'Sound system' },
      { id: 'internet', label: 'Internet' },
      { id: 'books', label: 'Books' },
      { id: 'board_games', label: 'Board games' },
      { id: 'hot_tub', label: 'Hot tub' },
    ],
  },
  {
    category: 'Back Garden',
    items: [
      { id: 'garden', label: 'Garden' },
      { id: 'dining_area', label: 'Dining area' },
      { id: 'back_garden_hot_tub', label: 'Hot tub' },
      { id: 'patio_balcony', label: 'Patio/Balcony' },
      { id: 'bbq_grill', label: 'BBQ/Grill' },
    ],
  },
  {
    category: 'Outdoor',
    items: [
      { id: 'pool', label: 'Pool' },
      { id: 'sauna', label: 'Sauna' },
      { id: 'terrace_balcony', label: 'Terrace/Balcony' },
    ],
  },
  {
    category: 'Beach & Access',
    items: [{ id: 'beach_access', label: 'Beach access' }],
  },
  {
    category: 'Parking',
    items: [
      { id: 'private_parking', label: 'Private parking' },
      { id: 'public_parking', label: 'Public parking' },
      { id: 'ev_charging', label: 'EV charging' },
    ],
  },
  {
    category: 'Connectivity',
    items: [
      { id: 'wifi', label: 'WiFi' },
      { id: 'cellular_4g_5g', label: 'Cellular (4G/5G)' },
    ],
  },
  {
    category: 'Transport',
    items: [
      { id: 'public_transport', label: 'Public transport' },
      { id: 'luggage_drop_off', label: 'Luggage drop off' },
    ],
  },
  {
    category: 'Safety',
    items: [
      { id: 'smoke_alarm', label: 'Smoke alarm' },
      { id: 'co_alarm', label: 'Carbon monoxide alarm' },
      { id: 'fire_extinguisher', label: 'Fire extinguisher' },
      { id: 'torches', label: 'Torches' },
      { id: 'first_aid_kit', label: 'First aid kit' },
      { id: 'safe', label: 'Safe' },
      { id: 'cctv', label: 'CCTV' },
      { id: 'pets_on_property', label: 'Pets on property' },
      { id: 'suitable_for_infants', label: 'Suitable for infants under 2' },
      { id: 'unsuitable_for_infants', label: 'Unsuitable for infants under 2' },
    ],
  },
  {
    category: 'Other',
    items: [
      { id: 'pet_friendly', label: 'Pet friendly' },
      { id: 'child_friendly', label: 'Child friendly' },
      { id: 'wheelchair_accessible', label: 'Wheelchair accessible' },
      { id: 'daily_cleaning', label: 'Daily cleaning service' },
      { id: 'workspace_desk', label: 'Workspace/Desk' },
    ],
  },
];

export function getAmenityLabel(id: string): string {
  for (const cat of AMENITY_CATEGORIES) {
    const item = cat.items.find((i) => i.id === id);
    if (item) return item.label;
  }
  return id;
}

export function groupAmenitiesByCategory(selected: string[]): AmenityCategory[] {
  return AMENITY_CATEGORIES.map((cat) => ({
    ...cat,
    items: cat.items.filter((item) => selected.includes(item.id)),
  })).filter((cat) => cat.items.length > 0);
}
