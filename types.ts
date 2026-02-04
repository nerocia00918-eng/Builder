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
  SMART_MATCH = 'smart_match' 
}

export enum OptimizationStrategy {
  SPEED = 'speed', 
  PRICE = 'price'  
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
  
  // Multimodal Inputs
  rawInput?: string; 
  requirementsImage?: string; 

  // Warehouse Strategy
  warehouseStrategy: 'auto' | 'custom';
  warehousePriorities: string[];

  // Preferences
  platformPreference: 'intel' | 'amd' | 'auto';
  gpuPreference: 'nvidia' | 'amd' | 'auto';
  ramPreference: 'ddr4' | 'ddr5' | 'auto'; 
  
  // Fixed Components (User forces specific product codes)
  fixedProductCodes: string; 
  
  // User Defined Rules (User explains code meanings)
  customProductRules: string; // NEW

  targetSoftware: string;
  needsSecondaryStorage: boolean;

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
  isFixed?: boolean; // NEW: Mark if user forced this item
}

export interface PerformanceMetric {
  softwareName: string;
  estimatedPerformance: string;
  upgradeSuggestion: string;
}

export interface BuildResult {
  mode: SearchMode;
  components: BuildComponent[];
  totalPrice: number;
  analysis: string;
  compatibilityAnalysis: string;
  performanceAnalysis: PerformanceMetric[];
  warnings: string[];
  questions: string[];
  appliedPromotions: string[];
}

export interface SwapValidationResult {
  updatedComponent: BuildComponent;
  validationNote: string;
  isCompatible: boolean;
  suggestion?: string; // AI suggestion if incompatible
}
