export interface TransitStop {
  name: string;
  lat: number;
  lng: number;
}

export interface TransitRoute {
  id: string;
  code: string;
  name: string;
  type: 'jeepney' | 'ejeep' | 'tricycle';
  color: string;
  fareRegular: number;
  fareDiscounted: number;
  operatingHours: string;
  frequencyMins: number;
  stops: TransitStop[];
  path: [number, number][];
}

export interface LiveVehicle {
  id: string;
  plateNumber: string;
  routeId: string;
  routeCode: string;
  type: 'jeepney' | 'ejeep' | 'tricycle';
  lat: number;
  lng: number;
  heading: number;
  speedKmh: number;
  occupancy: 'Seats Available' | 'Standing' | 'Full';
  driverName: string;
  rating: number;
  reviewCount: number;
}

export interface TrafficSegment {
  id: string;
  corridor: string;
  level: 'smooth' | 'moderate' | 'heavy' | 'gridlock';
  avgSpeedKmh: number;
  delayMins: number;
  note: string;
  path: [number, number][];
  updatedAt: string;
}

export interface Stoplight {
  id: string;
  intersection: string;
  lat: number;
  lng: number;
  status: 'working' | 'blinking' | 'outage' | 'long_queue';
  cycleSeconds: number;
  reportedBy: string;
  upvotes: number;
  updatedAt: string;
}

export interface FloodAlert {
  id: string;
  zone: string;
  status: 'passable' | 'ankle_deep' | 'impassable';
  note: string;
  reportedBy: string;
  updatedAt: string;
}

export interface ThreadReply {
  id: string;
  threadId: string;
  author: string;
  authorBadge: string;
  body: string;
  createdAt: string;
}

export interface CommunityThread {
  id: string;
  channel: string;
  author: string;
  authorBadge: string;
  vehicleType: 'jeepney' | 'ejeep' | 'tricycle' | 'general';
  plateOrToda: string | null;
  routeCode: string | null;
  rating: number | null;
  tags: string[];
  title: string;
  body: string;
  upvotes: number;
  isPinned: boolean;
  createdAt: string;
  replies: ThreadReply[];
}

export interface Landmark {
  name: string;
  lat: number;
  lng: number;
  category: string;
}

export interface UserProfile {
  id: string;
  displayName: string;
  isPro: boolean;
  proPlan?: string | null;
  savedPlaces: string[];
}
