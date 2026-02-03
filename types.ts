export interface InventoryItem {
  warehouseName: string; // Column A
  warehouseCode: string; // Column B
  productName: string;   // Column C
  productCode: string;   // Column D
  quantity: number;      // Column E
  price: number;         // Column F
}

export enum UrgencyLevel {
  NOT_URGENT = 'Thong_Tha',
  SOMEWHAT_URGENT = 'Hoi_Gap',
  URGENT = 'Can_Gap',
}

export enum SearchMode {
  PC_BUILD = 'pc_build',
  LAPTOP = 'laptop',
  COMPONENT = 'component',
  SMART_MATCH = 'smart_match' // New mode for image/text analysis
}

export enum OptimizationStrategy {
  SPEED = 'speed', // Prioritize 01.TT.2B, BT regardless of price (within reason)
  PRICE = 'price'  // Prioritize lower price even if in warehouse 64
}

export interface Promotion {
  id: string;
  content: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
}

export interface BuildRequest {
  mode: SearchMode;
  optimizationStrategy: OptimizationStrategy;
  promoContext: string; 
  
  // New Multimodal Inputs
  rawInput?: string; // Natural language description
  requirementsImage?: string; // Base64 string of the uploaded image

  // Common
  budget: number;
  usage: string;
  
  // Laptop specific
  laptopBrand?: string;
  laptopScreen?: string;
  
  // Component specific
  componentType?: string; 

  // PC Build specific
  includesMonitor: boolean;
  monitorSpecs?: {
    size?: string;
    refreshRate?: string;
    panelType?: string;
  };
  includesPeripherals: boolean;
  peripheralSpecs?: {
    mouse?: string;
    keyboard?: string;
    audio?: string;
  };
  includesPrinter: boolean;
  printerDetails?: string;
  
  needsWifiBluetooth: boolean;
  needsArm: boolean;
  coolingPreference: 'air' | 'aio' | 'auto';
  aestheticPreference?: string;
  
  urgency: UrgencyLevel;
  isOfficeHours: boolean;
  additionalNotes?: string;
}

export interface ComponentAlternative {
  productName: string;
  productCode: string;
  warehouseCode: string;
  quantity: number;
  price: number;
  reason: string;
  transferInfo: string;
}

export interface BuildComponent {
  componentType: string;
  productName: string;
  productCode: string;
  warehouseCode: string;
  warehouseName: string;
  quantity: number;
  price: number;
  reason: string;
  transferInfo?: string; 
  alternatives?: ComponentAlternative[]; 
}

export interface BuildResult {
  mode: SearchMode;
  components: BuildComponent[];
  totalPrice: number;
  analysis: string;
  warnings: string[];
  questions: string[];
  appliedPromotions: string[];
}
