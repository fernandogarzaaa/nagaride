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
  stops: { name: string; lat: number; lng: number }[];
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
  pathIndex: number;
  direction: 1 | -1;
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

// Complete coverage of all 27 Barangays & key transit points across Naga City, Camarines Sur
export const NAGA_LANDMARKS = [
  // Centro & Core Barangays
  { name: 'Plaza Rizal (Centro / San Francisco)', lat: 13.6218, lng: 123.1948, category: 'Hub' },
  { name: 'Dinaga (Centro)', lat: 13.6204, lng: 123.1939, category: 'Barangay' },
  { name: 'Igualdad-Interior', lat: 13.6216, lng: 123.1901, category: 'Barangay' },
  { name: 'Naga City Peoples Mall (Igualdad)', lat: 13.6208, lng: 123.1924, category: 'Market' },
  { name: 'Sabang', lat: 13.6225, lng: 123.1852, category: 'Barangay' },
  { name: 'Santa Cruz', lat: 13.6246, lng: 123.1929, category: 'Barangay' },
  { name: 'Tabuco', lat: 13.6175, lng: 123.1889, category: 'Barangay' },
  { name: 'Triangulo (Bicol Central / SM)', lat: 13.6238, lng: 123.1886, category: 'Terminal' },
  { name: 'SM City Naga', lat: 13.6247, lng: 123.1904, category: 'Mall' },
  { name: 'University of Nueva Caceres (UNC)', lat: 13.6203, lng: 123.1912, category: 'School' },
  // North & Northwest Barangays
  { name: 'Ateneo de Naga University (Bagumbayan)', lat: 13.6299, lng: 123.1892, category: 'School' },
  { name: 'Bagumbayan Sur', lat: 13.6285, lng: 123.1912, category: 'Barangay' },
  { name: 'Bagumbayan Norte', lat: 13.6342, lng: 123.1884, category: 'Barangay' },
  { name: 'Calauag', lat: 13.6355, lng: 123.1945, category: 'Barangay' },
  { name: 'Liboton', lat: 13.6272, lng: 123.1932, category: 'Barangay' },
  { name: 'Peñafrancia (NCF)', lat: 13.6263, lng: 123.1943, category: 'Barangay' },
  { name: 'Dayangdang', lat: 13.6241, lng: 123.1984, category: 'Barangay' },
  { name: 'Tinago', lat: 13.6219, lng: 123.1972, category: 'Barangay' },
  { name: 'Lerma', lat: 13.6194, lng: 123.1955, category: 'Barangay' },
  // East & Southeast Corridors
  { name: 'Magsaysay Avenue (Balatas Strip)', lat: 13.6256, lng: 123.1995, category: 'Commercial' },
  { name: 'Basilica Minore (Balatas)', lat: 13.6285, lng: 123.2016, category: 'Landmark' },
  { name: 'Balatas (City Hall / Naga Civic)', lat: 13.6245, lng: 123.2082, category: 'Barangay' },
  { name: 'Concepcion Pequeña (BMC)', lat: 13.6177, lng: 123.2028, category: 'Hospital' },
  { name: 'Robinsons Place Naga', lat: 13.6195, lng: 123.2045, category: 'Mall' },
  { name: 'Concepcion Grande', lat: 13.6132, lng: 123.2148, category: 'Barangay' },
  { name: 'Del Rosario', lat: 13.6062, lng: 123.2294, category: 'Barangay' },
  // South & West Outer Barangays
  { name: 'Mabolo', lat: 13.6114, lng: 123.1842, category: 'Barangay' },
  // Upper / Mt. Isarog Foothill Barangays
  { name: 'San Felipe', lat: 13.6345, lng: 123.2091, category: 'Barangay' },
  { name: 'Cararayan', lat: 13.6295, lng: 123.2282, category: 'Barangay' },
  { name: 'San Isidro', lat: 13.6215, lng: 123.2412, category: 'Barangay' },
  { name: 'Pacol', lat: 13.6425, lng: 123.2185, category: 'Barangay' },
  { name: 'Carolina', lat: 13.6532, lng: 123.2448, category: 'Barangay' },
  { name: 'Panicuason (Mt. Isarog)', lat: 13.6675, lng: 123.2712, category: 'Barangay' },
];

export const NAGA_ROUTES: TransitRoute[] = [
  {
    id: 'route-j1',
    code: 'J1',
    name: 'Centro – Panganiban – Concepcion Pequeña/Grande – Del Rosario',
    type: 'jeepney',
    color: '#0D9488',
    fareRegular: 15,
    fareDiscounted: 12,
    operatingHours: '4:30 AM – 11:00 PM',
    frequencyMins: 4,
    stops: [
      { name: 'Plaza Rizal (Centro)', lat: 13.6218, lng: 123.1948 },
      { name: 'Panganiban Drive', lat: 13.6209, lng: 123.1968 },
      { name: 'Bicol Medical Center', lat: 13.6177, lng: 123.2028 },
      { name: 'Robinsons Place Naga', lat: 13.6195, lng: 123.2045 },
      { name: 'Concepcion Grande', lat: 13.6132, lng: 123.2148 },
      { name: 'Del Rosario', lat: 13.6062, lng: 123.2294 },
    ],
    path: [
      [13.6218, 123.1948],
      [13.6209, 123.1968],
      [13.6199, 123.1982],
      [13.6177, 123.2028],
      [13.6195, 123.2045],
      [13.6156, 123.2098],
      [13.6132, 123.2148],
      [13.6095, 123.2221],
      [13.6062, 123.2294],
    ],
  },
  {
    id: 'route-j2',
    code: 'J2',
    name: 'Centro – Peñafrancia – Magsaysay – Balatas – Cararayan',
    type: 'jeepney',
    color: '#F59E0B',
    fareRegular: 16,
    fareDiscounted: 13,
    operatingHours: '5:00 AM – 10:00 PM',
    frequencyMins: 5,
    stops: [
      { name: 'Plaza Rizal (Centro)', lat: 13.6218, lng: 123.1948 },
      { name: 'NCF / Peñafrancia', lat: 13.6263, lng: 123.1943 },
      { name: 'Magsaysay Ave', lat: 13.6269, lng: 123.1987 },
      { name: 'Basilica Minore', lat: 13.6285, lng: 123.2016 },
      { name: 'Balatas / City Hall', lat: 13.6245, lng: 123.2082 },
      { name: 'Cararayan', lat: 13.6295, lng: 123.2282 },
    ],
    path: [
      [13.6218, 123.1948],
      [13.6263, 123.1943],
      [13.6269, 123.1987],
      [13.6285, 123.2016],
      [13.6245, 123.2082],
      [13.6272, 123.2185],
      [13.6295, 123.2282],
    ],
  },
  {
    id: 'route-j3',
    code: 'J3',
    name: 'Centro – Bagumbayan Sur/Norte – Ateneo – Calauag – Liboton',
    type: 'jeepney',
    color: '#2563EB',
    fareRegular: 13,
    fareDiscounted: 10.5,
    operatingHours: '5:00 AM – 9:30 PM',
    frequencyMins: 6,
    stops: [
      { name: 'Naga Peoples Mall', lat: 13.6208, lng: 123.1924 },
      { name: 'Ateneo de Naga', lat: 13.6299, lng: 123.1892 },
      { name: 'Bagumbayan Norte', lat: 13.6342, lng: 123.1884 },
      { name: 'Calauag', lat: 13.6355, lng: 123.1945 },
      { name: 'Liboton', lat: 13.6272, lng: 123.1932 },
    ],
    path: [
      [13.6208, 123.1924],
      [13.6246, 123.1929],
      [13.6299, 123.1892],
      [13.6342, 123.1884],
      [13.6355, 123.1945],
      [13.6272, 123.1932],
      [13.6218, 123.1948],
    ],
  },
  {
    id: 'route-j4',
    code: 'J4',
    name: 'Bicol Central – SM Naga – Tabuco – Diversion – Robinsons',
    type: 'ejeep',
    color: '#059669',
    fareRegular: 15,
    fareDiscounted: 12,
    operatingHours: '4:00 AM – 11:30 PM',
    frequencyMins: 5,
    stops: [
      { name: 'Bicol Central Station', lat: 13.6238, lng: 123.1886 },
      { name: 'SM City Naga', lat: 13.6247, lng: 123.1904 },
      { name: 'UNC / Tabuco', lat: 13.6175, lng: 123.1889 },
      { name: 'Almeda Hwy / Diversion', lat: 13.6164, lng: 123.1985 },
      { name: 'Robinsons Place Naga', lat: 13.6195, lng: 123.2045 },
    ],
    path: [
      [13.6238, 123.1886],
      [13.6247, 123.1904],
      [13.6203, 123.1912],
      [13.6175, 123.1889],
      [13.6164, 123.1985],
      [13.6178, 123.2019],
      [13.6195, 123.2045],
    ],
  },
  {
    id: 'route-j5',
    code: 'EJ5',
    name: 'Centro – San Felipe – Pacol – Carolina – Panicuason',
    type: 'ejeep',
    color: '#0284C7',
    fareRegular: 25,
    fareDiscounted: 20,
    operatingHours: '5:00 AM – 9:00 PM',
    frequencyMins: 10,
    stops: [
      { name: 'Plaza Rizal (Centro)', lat: 13.6218, lng: 123.1948 },
      { name: 'Magsaysay Ave', lat: 13.6256, lng: 123.1995 },
      { name: 'San Felipe', lat: 13.6345, lng: 123.2091 },
      { name: 'Pacol', lat: 13.6425, lng: 123.2185 },
      { name: 'Carolina', lat: 13.6532, lng: 123.2448 },
      { name: 'Panicuason (Mt. Isarog)', lat: 13.6675, lng: 123.2712 },
    ],
    path: [
      [13.6218, 123.1948],
      [13.6256, 123.1995],
      [13.6345, 123.2091],
      [13.6425, 123.2185],
      [13.6485, 123.2321],
      [13.6532, 123.2448],
      [13.6612, 123.2584],
      [13.6675, 123.2712],
    ],
  },
  {
    id: 'route-j6',
    code: 'J6',
    name: 'Centro – Sabang – Tabuco – Mabolo South Loop',
    type: 'jeepney',
    color: '#7C3AED',
    fareRegular: 13,
    fareDiscounted: 10.5,
    operatingHours: '5:00 AM – 9:30 PM',
    frequencyMins: 7,
    stops: [
      { name: 'Naga Peoples Mall', lat: 13.6208, lng: 123.1924 },
      { name: 'Sabang', lat: 13.6225, lng: 123.1852 },
      { name: 'Tabuco', lat: 13.6175, lng: 123.1889 },
      { name: 'Mabolo', lat: 13.6114, lng: 123.1842 },
    ],
    path: [
      [13.6208, 123.1924],
      [13.6225, 123.1852],
      [13.6175, 123.1889],
      [13.6114, 123.1842],
    ],
  },
  {
    id: 'route-j7',
    code: 'J7',
    name: 'Centro – Tinago – Dayangdang – Lerma – San Isidro',
    type: 'jeepney',
    color: '#DB2777',
    fareRegular: 18,
    fareDiscounted: 14.5,
    operatingHours: '5:30 AM – 8:30 PM',
    frequencyMins: 12,
    stops: [
      { name: 'Plaza Rizal (Centro)', lat: 13.6218, lng: 123.1948 },
      { name: 'Tinago', lat: 13.6219, lng: 123.1972 },
      { name: 'Dayangdang', lat: 13.6241, lng: 123.1984 },
      { name: 'Lerma', lat: 13.6194, lng: 123.1955 },
      { name: 'San Isidro', lat: 13.6215, lng: 123.2412 },
    ],
    path: [
      [13.6218, 123.1948],
      [13.6219, 123.1972],
      [13.6241, 123.1984],
      [13.6215, 123.2185],
      [13.6215, 123.2412],
    ],
  },
  {
    id: 'route-t1',
    code: 'TODA-C',
    name: 'Centro – SM – UNC – Sabang – Sta. Cruz Tricycle Zone',
    type: 'tricycle',
    color: '#EA580C',
    fareRegular: 15,
    fareDiscounted: 12,
    operatingHours: '24/7',
    frequencyMins: 2,
    stops: [
      { name: 'SM City Naga TODA', lat: 13.6247, lng: 123.1904 },
      { name: 'Santa Cruz', lat: 13.6246, lng: 123.1929 },
      { name: 'UNC Gate', lat: 13.6203, lng: 123.1912 },
      { name: 'Sabang Market', lat: 13.6225, lng: 123.1852 },
    ],
    path: [
      [13.6247, 123.1904],
      [13.6246, 123.1929],
      [13.6203, 123.1912],
      [13.6225, 123.1852],
    ],
  },
];

export const INITIAL_TRAFFIC: TrafficSegment[] = [
  {
    id: 'traf-1',
    corridor: 'Panganiban Drive (Centro – Concepcion Grande)',
    level: 'heavy',
    avgSpeedKmh: 12,
    delayMins: 9,
    note: 'Afternoon school, BMC hospital & Concepcion rush',
    path: [
      [13.6218, 123.1948],
      [13.6199, 123.1982],
      [13.6177, 123.2028],
      [13.6132, 123.2148],
    ],
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'traf-2',
    corridor: 'Magsaysay Ave – Peñafrancia – Balatas',
    level: 'moderate',
    avgSpeedKmh: 22,
    delayMins: 4,
    note: 'Steady flow; watch stoplight queue at Basilica',
    path: [
      [13.6258, 123.1951],
      [13.6269, 123.1987],
      [13.6285, 123.2016],
      [13.6245, 123.2082],
    ],
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'traf-3',
    corridor: 'SM City Naga – Bicol Central – Mabolo Bridge',
    level: 'moderate',
    avgSpeedKmh: 19,
    delayMins: 5,
    note: 'Jeepney & tricycle loading bay active',
    path: [
      [13.6238, 123.1886],
      [13.6247, 123.1904],
      [13.6175, 123.1889],
      [13.6114, 123.1842],
    ],
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'traf-4',
    corridor: 'Almeda Highway / Diversion Road – Del Rosario',
    level: 'smooth',
    avgSpeedKmh: 38,
    delayMins: 0,
    note: 'Clear bypass route to Robinsons & Del Rosario',
    path: [
      [13.6179, 123.1945],
      [13.6164, 123.1985],
      [13.6195, 123.2045],
      [13.6062, 123.2294],
    ],
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'traf-5',
    corridor: 'San Felipe – Pacol – Carolina – Panicuason Rd',
    level: 'smooth',
    avgSpeedKmh: 35,
    delayMins: 0,
    note: 'Clear uphill flow toward Mt. Isarog',
    path: [
      [13.6345, 123.2091],
      [13.6425, 123.2185],
      [13.6532, 123.2448],
      [13.6675, 123.2712],
    ],
    updatedAt: new Date().toISOString(),
  },
];

export const INITIAL_STOPLIGHTS: Stoplight[] = [
  {
    id: 'sl-1',
    intersection: 'Panganiban Dr × Concepcion Pequeña',
    lat: 13.6199,
    lng: 123.1982,
    status: 'long_queue',
    cycleSeconds: 95,
    reportedBy: 'KuyaMark_Naga',
    upvotes: 14,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'sl-2',
    intersection: 'Magsaysay Ave × Peñafrancia Ave',
    lat: 13.6269,
    lng: 123.1987,
    status: 'working',
    cycleSeconds: 70,
    reportedBy: 'AteneoCommuter',
    upvotes: 9,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'sl-3',
    intersection: 'Panganiban Dr × Elias Angeles St (Centro)',
    lat: 13.6221,
    lng: 123.1945,
    status: 'working',
    cycleSeconds: 60,
    reportedBy: 'CentroWatch',
    upvotes: 6,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'sl-4',
    intersection: 'Almeda Hwy × Roxas Ave (Diversion)',
    lat: 13.6164,
    lng: 123.1985,
    status: 'blinking',
    cycleSeconds: 45,
    reportedBy: 'RiderDanilo',
    upvotes: 19,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'sl-5',
    intersection: 'J. Hernandez Ave × Igualdad St',
    lat: 13.6213,
    lng: 123.1918,
    status: 'outage',
    cycleSeconds: 0,
    reportedBy: 'UNCFresher',
    upvotes: 23,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'sl-6',
    intersection: 'Concepcion Grande × Maharlika Hwy',
    lat: 13.6132,
    lng: 123.2148,
    status: 'working',
    cycleSeconds: 75,
    reportedBy: 'DelRosarioRider',
    upvotes: 8,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'sl-7',
    intersection: 'Pacol – San Felipe Junction',
    lat: 13.6345,
    lng: 123.2091,
    status: 'working',
    cycleSeconds: 50,
    reportedBy: 'PacolDaily',
    upvotes: 5,
    updatedAt: new Date().toISOString(),
  },
];

export const INITIAL_VEHICLES: LiveVehicle[] = [
  {
    id: 'veh-1',
    plateNumber: 'NBC-412',
    routeId: 'route-j1',
    routeCode: 'J1',
    type: 'jeepney',
    lat: 13.6156,
    lng: 123.2098,
    heading: 125,
    speedKmh: 21,
    occupancy: 'Seats Available',
    driverName: 'Manong Ramon',
    rating: 4.8,
    reviewCount: 24,
    pathIndex: 5,
    direction: 1,
  },
  {
    id: 'veh-2',
    plateNumber: 'EJP-889',
    routeId: 'route-j4',
    routeCode: 'J4',
    type: 'ejeep',
    lat: 13.6247,
    lng: 123.1904,
    heading: 170,
    speedKmh: 26,
    occupancy: 'Seats Available',
    driverName: 'Ate Grace (Coop)',
    rating: 4.9,
    reviewCount: 41,
    pathIndex: 1,
    direction: 1,
  },
  {
    id: 'veh-3',
    plateNumber: 'NGA-207',
    routeId: 'route-j2',
    routeCode: 'J2',
    type: 'jeepney',
    lat: 13.6245,
    lng: 123.2082,
    heading: 45,
    speedKmh: 18,
    occupancy: 'Standing',
    driverName: 'Kuya Joel',
    rating: 4.1,
    reviewCount: 15,
    pathIndex: 4,
    direction: 1,
  },
  {
    id: 'veh-4',
    plateNumber: 'NBC-903',
    routeId: 'route-j3',
    routeCode: 'J3',
    type: 'jeepney',
    lat: 13.6342,
    lng: 123.1884,
    heading: 345,
    speedKmh: 24,
    occupancy: 'Seats Available',
    driverName: 'Manong Bong',
    rating: 4.6,
    reviewCount: 19,
    pathIndex: 3,
    direction: 1,
  },
  {
    id: 'veh-5',
    plateNumber: 'EJP-514',
    routeId: 'route-j5',
    routeCode: 'EJ5',
    type: 'ejeep',
    lat: 13.6485,
    lng: 123.2321,
    heading: 40,
    speedKmh: 31,
    occupancy: 'Seats Available',
    driverName: 'Naga Green Coop #5',
    rating: 4.9,
    reviewCount: 33,
    pathIndex: 4,
    direction: 1,
  },
  {
    id: 'veh-6',
    plateNumber: 'TODA-084',
    routeId: 'route-t1',
    routeCode: 'TODA-C',
    type: 'tricycle',
    lat: 13.6225,
    lng: 123.1852,
    heading: 210,
    speedKmh: 20,
    occupancy: 'Seats Available',
    driverName: 'Kuya Arnel',
    rating: 3.4,
    reviewCount: 11,
    pathIndex: 3,
    direction: -1,
  },
  {
    id: 'veh-7',
    plateNumber: 'NGA-615',
    routeId: 'route-j6',
    routeCode: 'J6',
    type: 'jeepney',
    lat: 13.6175,
    lng: 123.1889,
    heading: 200,
    speedKmh: 19,
    occupancy: 'Seats Available',
    driverName: 'Manong Rey (Mabolo)',
    rating: 4.7,
    reviewCount: 14,
    pathIndex: 2,
    direction: 1,
  },
  {
    id: 'veh-8',
    plateNumber: 'NBC-771',
    routeId: 'route-j7',
    routeCode: 'J7',
    type: 'jeepney',
    lat: 13.6215,
    lng: 123.2185,
    heading: 90,
    speedKmh: 27,
    occupancy: 'Seats Available',
    driverName: 'Kuya Dennis (San Isidro)',
    rating: 4.5,
    reviewCount: 9,
    pathIndex: 3,
    direction: 1,
  },
];

export const INITIAL_FLOOD_ALERTS: FloodAlert[] = [
  {
    id: 'fl-1',
    zone: 'Sabang – Naga River Riverside',
    status: 'passable',
    note: 'Dry and passable for tricycles & jeeps',
    reportedBy: 'SabangWatch',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'fl-2',
    zone: 'Tabuco – Igualdad Lowland',
    status: 'passable',
    note: 'Normal drainage; watch during heavy downpour',
    reportedBy: 'TabucoCommuter',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'fl-3',
    zone: 'Concepcion Pequeña – BMC Frontage',
    status: 'ankle_deep',
    note: 'Light rain pooling near gutter; jeeps passable',
    reportedBy: 'NurseJoy_BMC',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'fl-4',
    zone: 'Mabolo – Barangay Hall Approach',
    status: 'passable',
    note: 'Clear and passable',
    reportedBy: 'MaboloRider',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'fl-5',
    zone: 'Balatas – Magsaysay Low Crossing',
    status: 'passable',
    note: 'All lanes open',
    reportedBy: 'BalatasDaily',
    updatedAt: new Date().toISOString(),
  },
];

