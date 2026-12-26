export type ServicePackage = {
  id: string;
  name: string;
  nameEn: string;
  description: string;
  descriptionEn: string;
  kind: "spray" | "map" | "soil";
  use: "pest" | "feed" | "";
  unit: "acre" | "sample" | "visit";
  serviceType: string;
  coverage: string;
  price: number;
  duration: string;
  includes: string[];
  benefits: string[];
  requirements: string[];
  serviceArea: string;
  featured?: boolean;
  image?: string | null;
  active?: boolean;
  sortOrder?: number;
};

export type ServiceRequestStatus =
  | "inasubiri"
  | "imethibitishwa"
  | "inachakatwa"
  | "imepangwa"
  | "imekamilika"
  | "imeghairiwa";

export type ReportKind = "soil" | "health" | "spray" | "map";
export type ReportResult = { k: string; v: string; level?: "low" | "good" | "high" | "" };
export type FarmReport = {
  id: number;
  farmId: number | null;
  requestId: number | null;
  kind: ReportKind;
  title: string;
  results: ReportResult[];
  meaning: string;
  advice?: string;
  fileName: string;
  size: number;
  hasImage: boolean;
  createdAt: string;
};

export type Farm = {
  id: number;
  name: string;
  place: string;
  lat: number | null;
  lng: number | null;
  acres: number;
  crops: string[];
  fertilisers: string[];
  years: string;
  boundary: [number, number][];
  stats: { k: string; v: string }[];
  mappedOn: string | null;
  reports: FarmReport[];
};

export type SprayProduct = {
  id: number;
  name: string;
  use: "pest" | "feed";
  treats: string;
  treatsEn: string;
  sign: string;
  signEn: string;
  crops: string[];
  price: number;
  registration: string;
  waitDays: number | null;
  image: string | null;
  active: boolean;
};

export type TripGroup = {
  id: number;
  campaignId: string | null;
  campaignName: string;
  place: string;
  day: string;
  goalAcres: number;
  status: "asked" | "open" | "confirmed" | "closed";
  acres: number;
  farmers: number;
  km: number | null;
};

export type Campaign = {
  id: string;
  name: string;
  region: string;
  startsOn: string;
  endsOn: string;
  places: string;
  crops: string;
  line: string;
  lineEn: string;
  why: string;
  whyEn: string;
  image: string | null;
  pricePerAcre: number | null;
  freeTransport: boolean;
  goalAcres: number;
  lat: number | null;
  lng: number | null;
  radiusKm: number;
  live: boolean;
  groups: TripGroup[];
  reminded: boolean;
};

export type OrderDraft = {
  packageId: string;
  farmId?: number | null;
  farmLocation?: string;
  lat?: number | null;
  lng?: number | null;
  acres?: number;
  cropType?: string;
  productId?: number | null;
  productText?: string;
  needsAdvice?: boolean;
  bring?: "agrimika" | "have" | "buy";
  wants?: string[];
  test?: "basic" | "full";
  samples?: number;
  nextCrop?: string;
  campaignId?: string | null;
  groupId?: number | null;
  tripMode?: "own" | "join" | "new";
  soloVisit?: boolean;
  preferredDate?: string;
  notes?: string;
};

export type PriceLine = { rate: number | null; quantity: number; amount: number | null; why?: "campaign" | "shared" | "own" };
export type OrderPlan = {
  lines: { work: PriceLine; product?: PriceLine; transport: PriceLine };
  total: number;
  complete: boolean;
  campaign: Campaign | null;
  groups: TripGroup[];
};

export type ServiceRequest = {
  id: string;
  pk: number;
  packageId: string;
  packageName: string;
  packageNameEn: string;
  kind: "spray" | "map" | "soil";
  price: number;
  status: ServiceRequestStatus;
  createdAt: string;
  preferredDate: string;
  location: string;
  farmLocation: string;
  farmSize: string;
  cropType: string;
  notes: string;
  farmId: number | null;
  farmName: string;
  acres: number;
  lat: number | null;
  lng: number | null;
  productId: number | null;
  productName: string;
  needsAdvice: boolean;
  bring: "agrimika" | "have" | "buy";
  wants: string[];
  test: "" | "basic" | "full";
  samples: number;
  nextCrop: string;
  campaignId: string | null;
  group: TripGroup | null;
  tripMode: "own" | "join" | "new";
  workCost: number | null;
  productCost: number | null;
  transportCost: number | null;
  extraCost: number;
  extraReason: string;
  startTime: string | null;
  quotedAt: string | null;
  quoteSeenAt: string | null;
  holdUntil: string | null;
  otherDay: string;
  paidAt: string | null;
  visitedAt: string | null;
  reportDue: string | null;
  hasStory: boolean;
  reports: FarmReport[];
  payment: { id: number; status: PaymentStatus; method: string; code: string; amount: number; createdAt: string } | null;
  expired: boolean;
  cancelReason: string;
  cancelledBy?: "farmer" | "team" | "";
  cancelledAt?: string | null;
};

export type AppConfig = {
  smsEnabled: boolean;
  paymentsEnabled: boolean;
  advisorEnabled: boolean;
  pushKey: string;
  supportPhone: string;
  ownDayAcres: number;
  tripGoalAcres: number;
  transport: number | null;
  soilBasic: number | null;
  soilFull: number | null;
  paymentCheckMinutes: number;
  /** In the order the team chose. Missing in a copy saved by an older version of the app. */
  methods?: PayMethod[];
};

export type PayMethod = {
  id: number;
  kind: "mobile" | "lipa" | "bank";
  name: string;
  logo: string | null;
  number: string;
  accountName: string;
  note: string;
  noteEn: string;
};

export type PostComment = {
  id: number;
  author: string;
  authorId: number;
  avatar: string;
  text: string;
  time: string;
  createdAt: string;
};

export type Post = {
  id: number;
  author: string;
  authorId: number;
  avatar: string;
  location: string;
  time: string;
  createdAt: string;
  text: string;
  image?: string | null;
  video?: string | null;
  videoUrl?: string;
  likes: number;
  liked: boolean;
  saved: boolean;
  comments: PostComment[];
  groupId?: number | null;
};

export type LearningCategory = {
  id: string;
  name: string;
  emoji: string;
};

export type LearningArticle = {
  published?: boolean;
  checkedBy?: string;
  id: string;
  title: string;
  categoryId: string;
  description: string;
  readTime: number;
  image?: string | null;
  author: string;
  sections: { title: string; body: string; image?: string }[];
  actions: string[];
  expertTip?: string;
  relatedIds: string[];
  saved: boolean;
  titleEn: string;
  descriptionEn: string;
  sectionsEn: { title: string; body: string; image?: string }[];
  videoUrl: string;
  question: string;
  answer: string;
  questionEn: string;
  answerEn: string;
  createdAt: string;
};

export type Expert = {
  id: string;
  name: string;
  title: string;
  specialties: string[];
  experience: string;
  location: string;
  availability: string;
  phone: string;
  bio: string;
  avatar: string;
};

export type Loan = {
  id: string;
  institution: string;
  loanType: string;
  amount: string;
  requirements: string[];
  repayment: string;
  howToApply: string;
  cta: "omba" | "jifunze";
};

export type NotificationType =
  | "huduma"
  | "ushauri"
  | "maoni"
  | "penda"
  | "mafunzo"
  | "mikopo"
  | "tangazo"
  | "oda"
  | "malipo"
  | "msaada";

export type AppNotification = {
  id: number;
  type: NotificationType;
  title: string;
  body: string;
  link: string;
  time: string;
  createdAt: string;
  read: boolean;
};

export type Consultation = {
  id: number;
  problem: string;
  cropType: string;
  image?: string | null;
  createdAt: string;
  status: "inajibiwa" | "inasubiri";
  expertName?: string | null;
  reply?: string;
};

export type ProductCategory = "mbegu" | "mbolea" | "vifaa" | "dawa" | "mifugo";

export type Product = {
  id: number;
  name: string;
  category: ProductCategory;
  description: string;
  price: number;
  unit: string;
  stock: number;
  inStock: boolean;
  image: string | null;
  featured: boolean;
  active: boolean;
};

export type OrderStatus = "imepokelewa" | "inaandaliwa" | "njiani" | "imefika" | "imeghairiwa";
export type PaymentStatus = "inasubiri" | "imelipwa" | "imeshindikana";

export type OrderItem = {
  id: number;
  productId: number | null;
  name: string;
  unitPrice: number;
  quantity: number;
  subtotal: number;
};

export type Order = {
  id: number;
  code: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  total: number;
  deliveryLocation: string;
  phone: string;
  notes: string;
  items: OrderItem[];
  createdAt: string;
  updatedAt: string;
};

export type OrderRequestStatus = "mpya" | "inashughulikiwa" | "imekamilika" | "imekataliwa";

export type OrderRequest = {
  id: number;
  productName: string;
  category: ProductCategory | "";
  quantity: string;
  location: string;
  neededBy: string | null;
  notes: string;
  status: OrderRequestStatus;
  adminReply: string;
  createdAt: string;
};

export type Payment = {
  id: number;
  payerName?: string;
  paidTo?: string;
  hasProof?: boolean;
  reference: string;
  orderId: number | null;
  orderCode: string | null;
  serviceRequestId: number | null;
  code: string;
  amount: number;
  phone: string;
  description: string;
  status: PaymentStatus;
  method: string;
  createdAt: string;
  paidAt: string | null;
};

export type Group = {
  id: number;
  name: string;
  description: string;
  region: string;
  crop: string;
  image: string | null;
  membersCount: number;
  memberAvatars: string[];
  isMember: boolean;
  active: boolean;
  createdAt: string;
};

export type TicketStatus = "wazi" | "imejibiwa" | "imefungwa";
export type TicketCategory = "akaunti" | "malipo" | "oda" | "huduma" | "nyingine";

export type TicketMessage = {
  id: number;
  author: string;
  body: string;
  fromStaff: boolean;
  createdAt: string;
};

export type Ticket = {
  id: number;
  code: string;
  subject: string;
  category: TicketCategory;
  status: TicketStatus;
  messages: TicketMessage[];
  createdAt: string;
  updatedAt: string;
  user: { id: number; name: string; phone: string };
};

export type Testimonial = { id: number; name: string; about: string; text: string; textEn: string; photo: string | null; consent: boolean; status: "new" | "published" | "hidden"; createdAt: string };
export type SiteNumbers = { customers: number | null; acres: number | null; regions: number | null; hours: string; hoursEn: string };
export type Site = {
  services: ServicePackage[];
  campaigns: Pick<Campaign, "id" | "name" | "region" | "startsOn" | "endsOn" | "line" | "lineEn" | "freeTransport" | "pricePerAcre" | "image">[];
  testimonials: Omit<Testimonial, "consent" | "status" | "createdAt">[];
  numbers: SiteNumbers;
  ownDayAcres: number;
  phone: string;
};
