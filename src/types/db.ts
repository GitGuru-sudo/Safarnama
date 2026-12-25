export type Terrain = 'mountains' | 'beach' | 'city';
export type MeetPreference = 'male' | 'female' | 'mixed';
export type GenderFilter = 'male' | 'female' | 'any';
export type ContactType = 'instagram' | 'whatsapp';
export type SpotCategory = 'historical' | 'photo' | 'street food' | 'shopping';
export type Profession = 'working' | 'student' | 'self_employed' | 'other';
export type TravelPace = 'slow' | 'balanced' | 'fast';
export type TravelCompany = 'solo' | 'friends' | 'mixed';
export type TravelFrequency = 'rarely' | 'sometimes' | 'often';
export type PostKind = 'text' | 'photo';

export interface Profile {
  id: string;
  name: string;
  age: number | null;
  terrain: Terrain | null;
  meet_pref: MeetPreference | null;
  coins: number;
  profession?: Profession | null;
  travel_pace?: TravelPace | null;
  travel_company?: TravelCompany | null;
  travel_frequency?: TravelFrequency | null;
}

export interface Destination {
  id: number;
  name: string;
  terrain: Terrain;
  unlock_cost: number;
  cover_url: string | null;
  unlocked?: boolean;
  spot_count?: number;
}

export interface Spot {
  id: number;
  destination_id: number;
  name: string;
  category: SpotCategory;
  description: string;
  lat: number;
  lng: number;
}

export interface Meetup {
  id: number;
  host_id: string;
  destination_id: number;
  seats: number;
  gender_filter: GenderFilter;
  contact_type: ContactType;
  contact_value?: string;
  travel_date: string;
  created_at: string;
  host?: Pick<Profile, 'id' | 'name' | 'terrain'>;
  destination?: Pick<Destination, 'id' | 'name'>;
  request_status?: 'pending' | 'approved' | 'rejected';
}

export interface MeetupRequest {
  id: number;
  meetup_id: number;
  user_id: string;
  status: 'pending' | 'approved' | 'rejected';
}

export interface MeetupRequestWithDetails extends MeetupRequest {
  meetup?: Pick<Meetup, 'id' | 'destination_id' | 'travel_date' | 'host_id'> & {
    destination?: Pick<Destination, 'name'>;
  };
  requester?: Pick<Profile, 'id' | 'name' | 'terrain'>;
}

export interface DestinationPost {
  id: number;
  destination_id: number;
  author_id: string;
  kind: PostKind;
  title: string | null;
  body: string;
  image_path: string | null;
  image_url?: string | null;
  created_at: string;
  author_name: string;
  author_terrain: Terrain | null;
  like_count: number;
  liked_by_me: boolean;
}

export interface CreatePostInput {
  destinationId: number;
  kind: PostKind;
  title?: string | null;
  body: string;
  imagePath?: string | null;
}
