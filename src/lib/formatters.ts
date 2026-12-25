import type {
  ContactType,
  GenderFilter,
  MeetPreference,
  Profession,
  SpotCategory,
  Terrain,
  TravelCompany,
  TravelFrequency,
  TravelPace,
} from '../types/db';

/**
 * Human friendly copy formatter.
 * Every raw database enum shown in the product should pass through this file
 * so strings like "self_employed", "rarely trips", "solo company" or
 * "Meeting preference: male" never reach the UI again.
 */

const PROFESSION_LABELS: Record<Profession, string> = {
  working: 'Working',
  student: 'College student',
  self_employed: 'Self-employed',
  other: 'Something else',
};

const PACE_LABELS: Record<TravelPace, string> = {
  slow: 'Slow pace',
  balanced: 'Balanced pace',
  fast: 'Fast pace',
};

const COMPANY_LABELS: Record<TravelCompany, string> = {
  solo: 'Solo traveller',
  friends: 'With friends',
  mixed: 'Flexible company',
};

const FREQUENCY_LABELS: Record<TravelFrequency, string> = {
  rarely: 'Occasional trips',
  sometimes: 'Regular trips',
  often: 'Frequent trips',
};

const MEET_PREF_LABELS: Record<MeetPreference, string> = {
  male: 'Men',
  female: 'Women',
  mixed: 'Everyone',
};

const GENDER_FILTER_LABELS: Record<GenderFilter, string> = {
  male: 'Men',
  female: 'Women',
  any: 'Everyone',
};

const TERRAIN_LABELS: Record<Terrain, string> = {
  mountains: 'Mountains',
  beach: 'Beach',
  city: 'City',
};

const SPOT_CATEGORY_LABELS: Record<SpotCategory, string> = {
  historical: 'Historical',
  photo: 'Photo',
  'street food': 'Street food',
  shopping: 'Shopping',
};

const CONTACT_LABELS: Record<ContactType, string> = {
  instagram: 'Instagram',
  whatsapp: 'WhatsApp',
};

function capitalize(value: string): string {
  if (!value) return value;
  return `${value.charAt(0).toUpperCase()}${value.slice(1).replace(/_/g, ' ')}`;
}

export function formatProfession(value?: Profession | string | null): string {
  if (!value) return 'Traveller';
  return PROFESSION_LABELS[value as Profession] ?? capitalize(value);
}

export function formatPace(value?: TravelPace | string | null): string {
  if (!value) return 'Flexible pace';
  return PACE_LABELS[value as TravelPace] ?? capitalize(value);
}

export function formatCompany(value?: TravelCompany | string | null): string {
  if (!value) return 'Flexible company';
  return COMPANY_LABELS[value as TravelCompany] ?? capitalize(value);
}

export function formatFrequency(value?: TravelFrequency | string | null): string {
  if (!value) return 'Occasional trips';
  return FREQUENCY_LABELS[value as TravelFrequency] ?? capitalize(value);
}

export function formatMeetPreference(value?: MeetPreference | string | null): string {
  if (!value) return 'Everyone';
  return MEET_PREF_LABELS[value as MeetPreference] ?? capitalize(value);
}

export function formatMeetPreferenceLine(value?: MeetPreference | string | null): string {
  return `Open to meeting: ${formatMeetPreference(value)}`;
}

export function formatGenderFilter(value?: GenderFilter | string | null): string {
  if (!value) return 'Everyone';
  return GENDER_FILTER_LABELS[value as GenderFilter] ?? capitalize(value);
}

export function formatTerrain(value?: Terrain | string | null): string {
  if (!value) return 'Local';
  return TERRAIN_LABELS[value as Terrain] ?? capitalize(value);
}

export function formatTerrainExplorer(value?: Terrain | string | null): string {
  if (!value) return 'Traveller';
  return `${formatTerrain(value)} Explorer`;
}

export function formatSpotCategory(value?: SpotCategory | string | null): string {
  if (!value) return 'Local';
  return SPOT_CATEGORY_LABELS[value as SpotCategory] ?? capitalize(value);
}

export function formatContactType(value?: ContactType | string | null): string {
  if (!value) return 'Contact';
  return CONTACT_LABELS[value as ContactType] ?? capitalize(value);
}

export type TravelStyleChip = {
  key: 'profession' | 'pace' | 'company' | 'frequency' | 'meet';
  label: string;
};

export function getTravelStyleChips(profile: {
  profession?: Profession | string | null;
  travel_pace?: TravelPace | string | null;
  travel_company?: TravelCompany | string | null;
  travel_frequency?: TravelFrequency | string | null;
  meet_pref?: MeetPreference | string | null;
} | null | undefined): TravelStyleChip[] {
  return [
    { key: 'profession', label: formatProfession(profile?.profession) },
    { key: 'pace', label: formatPace(profile?.travel_pace) },
    { key: 'company', label: formatCompany(profile?.travel_company) },
    { key: 'frequency', label: formatFrequency(profile?.travel_frequency) },
    { key: 'meet', label: formatMeetPreferenceLine(profile?.meet_pref) },
  ];
}

export function isProfileComplete(profile: {
  name?: string | null;
  age?: number | null;
  terrain?: Terrain | string | null;
  meet_pref?: MeetPreference | string | null;
} | null | undefined): boolean {
  return Boolean(profile?.name?.trim() && profile.age && profile.terrain && profile.meet_pref);
}

export function fullGrade(value: number): string {
  return Math.round(value).toString();
}
