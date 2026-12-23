export type ItemType = 'lost' | 'found';
export type ItemStatus = 'open' | 'returned' | 'hidden';
export type HoldingType = 'with_me' | 'submitted' | '';

export const CATEGORIES = [
  'Electronics',
  'ID Card',
  'Keys',
  'Wallet',
  'Books',
  'Clothing',
  'Bag',
  'Other',
] as const;

export const LOCATIONS = [
  'Main Library',
  'Canteen',
  'Academic Block',
  'Auditorium',
  'Parking Area',
  'Main Gate',
  'Hostel',
  'Sports Ground',
  'Other',
] as const;

export type Category = (typeof CATEGORIES)[number];
export type LocationOption = (typeof LOCATIONS)[number];

export const PAGE_SIZE = 10;
export const POLL_INTERVAL_MS = 30000;

export interface ItemComment {
  id: string;
  name: string;
  text: string;
  createdAt: string;
}

export interface AdminComment extends ItemComment {
  studentId?: string;
}

export interface CampusItem {
  id: string;
  type: ItemType;
  title: string;
  category: string;
  description: string;
  location: string;
  date: string;
  name: string;
  email: string;
  phone: string;
  holding: HoldingType;
  place: string;
  department: string;
  photo: string;
  status: ItemStatus;
  createdAt: string;
  likes: number;
  liked: boolean;
  comments: ItemComment[];
}

export interface AdminItem extends Omit<CampusItem, 'comments'> {
  studentId?: string;
  flags: number;
  comments: AdminComment[];
}

export interface CreateItemPayload {
  code: string;
  type: ItemType;
  title: string;
  category: string;
  description: string;
  location: string;
  date: string;
  name: string;
  email: string;
  phone: string;
  pin: string;
  image: string;
  holding?: 'with_me' | 'submitted';
  place?: string;
  department?: string;
}

export interface ApiResponse<T = CampusItem> {
  ok: boolean;
  error?: string;
  items?: T[];
  isAdmin?: boolean;
}

export interface FeedFilters {
  query: string;
  type: 'all' | ItemType;
  category: string;
  location: string;
  date: string;
  status: 'all' | 'open' | 'returned';
}

export type ToastTone = 'info' | 'success' | 'error';

export interface ToastMessage {
  id: string;
  tone: ToastTone;
  text: string;
}

export interface ResizedImage {
  base64: string;
  dataUrl: string;
  width: number;
  height: number;
  sizeBytes: number;
}
