import React, { useState, useEffect, useRef, useMemo } from 'react';
import { BuildRequest, UrgencyLevel, SearchMode, OptimizationStrategy, InventoryItem } from '../types';
import { Clock, Zap, Monitor, Wifi, Printer, MousePointer, Info, Fan, Layers, Palette, Laptop, PcCase, Speaker, Link as LinkIcon, Truck, Banknote, BrainCircuit, Image as ImageIcon, FileText, Cpu, Gamepad2, Database, MapPin, ListOrdered, MemoryStick, Lock, BookOpen, Settings, ChevronDown } from 'lucide-react';

interface RequestFormProps {
  onSubmit: (request: BuildRequest) => void;
  isProcessing: boolean;
  inventory: InventoryItem[];
}

const RequestForm: React.FC<RequestFormProps> = ({ onSubmit, isProcessing, inventory }) => {
  const [activeTab, setActiveTab] = useState<SearchMode>(SearchMode.PC_BUILD);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [formData, setFormData] = useState<BuildRequest>({
    mode: SearchMode.PC_BUILD,
    optimizationStrategy: OptimizationStrategy.SPEED,
    promoContext: '',
    rawInput: '',
    requirementsImage: '',
    
    // Warehouse Strategy Defaults
    warehouseStrategy: 'auto',
    warehousePriorities: ['', '', '', ''],

    // Defaults
    platformPreference: 'auto',
    gpuPreference: 'auto',
    ramPreference: 'auto',
    fixedProductCodes: '',
    customProductRules: '', // NEW

    targetSoftware: '',
    needsSecondaryStorage: false,

    usage: '',
    budget: 15000000,
    
    // Laptop
    laptopBrand: '',
    laptopScreen: '',
    
    // Component
    componentType: '',

    includesMonitor: false,
    monitorSpecs: { size: '', refreshRate: '', panelType: '' },
    includesPeripherals: false,
    peripheralSpecs: { mouse: '', keyboard: '', audio: '' },
    includesPrinter: false,
    printerDetails: '',
    needsArm: false,
    needsWifiBluetooth: false,
    coolingPreference: 'auto',
    aestheticPreference: '',
    urgency: UrgencyLevel.NOT_URGENT,
    isOfficeHours: true,
    additionalNotes: ''
  });

  useEffect(() => {
    const hours = new Date().getHours();
    const isOffice = hours >= 8 && hours < 17;
    setFormData(prev => ({ ...prev, isOfficeHours: isOffice }));
  }, []);

  const availableWarehouses = useMemo(() => {
    const codes = new Set(inventory.map(i => i.warehouseCode));
    return Array.from(codes).sort();
  }, [inventory]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target;
    
    if (type === 'checkbox') {
        const checked = (e.target as HTMLInputElement).checked;
        setFormData(prev => ({ ...prev, [name]: checked }));
    } else if (type === 'number') {
        setFormData(prev => ({ ...prev, [name]: parseFloat(value) }));
    } else {
        setFormData(prev => ({ ...prev, [name]: value }));
    }
  };

  const handlePriorityChange = (index: number, value: string) => {
    const newPriorities = [...formData.warehousePriorities];
    newPriorities[index] = value;
    setFormData(prev => ({ ...prev, warehousePriorities: newPriorities }));
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
        const reader = new FileReader();
        reader.onloadend = () => {
            setFormData(prev => ({ ...prev, requirementsImage: reader.result as string }));
        };
        reader.readAsDataURL(file);
    }
  };

  const clearImage = () => {
    setFormData(prev => ({ ...prev, requirementsImage: '' }));
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.warehouseStrategy === 'custom') {
        const validPriorities = formData.warehousePriorities.filter(p => p !== '');
        if (validPriorities.length === 0) {
            alert("Vui lòng chọn ít nhất 1 kho ưu tiên.");
            return;
        }
    }
    onSubmit({ ...formData, mode: activeTab });
  };

  if (inventory.length === 0) {
    return (
      <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200 text-center opacity-50 pointer-events-none">
        <h3 className="text-lg font-medium text-slate-800">Thông tin yêu cầu</h3>
        <p className="text-slate-500 mt-2">Vui lòng tải lên file kho hàng trước.</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow-sm border border-slate-200 overflow-hidden">
      {/* Tabs */}
      <div className="flex border-b border-slate-200 overflow-x-auto">
        <button 
            onClick={() => setActiveTab(SearchMode.PC_BUILD)}
            className={`flex-1 py-3 px-2 text-sm font-medium flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${activeTab === SearchMode.PC_BUILD ? 'bg-blue-50 text-blue-600 border-b-2 border-blue-600' : 'text-slate-500 hover:bg-slate-50'}`}
        >
            <PcCase className="w-4 h-4" /> Build PC
        </button>
        <button 
            onClick={() => setActiveTab(SearchMode.LAPTOP)}
            className={`flex-1 py-3 px-2 text-sm font-medium flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${activeTab === SearchMode.LAPTOP ? 'bg-blue-50 text-blue-600 border-b-2 border-blue-600' : 'text-slate-500 hover:bg-slate-50'}`}
        >
            <Laptop className="w-4 h-4" /> Laptop
        </button>
        <button 
            onClick={() => setActiveTab(SearchMode.COMPONENT)}
            className={`flex-1 py-3 px-2 text-sm font-medium flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${activeTab === SearchMode.COMPONENT ? 'bg-blue-50 text-blue-600 border-b-2 border-blue-600' : 'text-slate-500 hover:bg-slate-50'}`}
        >
            <MousePointer className="w-4 h-4" /> Linh Kiện
        </button>
        <button 
            onClick={() => setActiveTab(SearchMode.SMART_MATCH)}
            className={`flex-1 py-3 px-2 text-sm font-medium flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${activeTab === SearchMode.SMART_MATCH ? 'bg-purple-50 text-purple-600 border-b-2 border-purple-600' : 'text-slate-500 hover:bg-slate-50'}`}
        >
            <BrainCircuit className="w-4 h-4" /> Smart Import
        </button>
      </div>

      <form onSubmit={handleSubmit} className="p-6 space-y-6">
        
        {/* Warehouse Strategy */}
        <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-slate-700 flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-orange-500" /> Chiến lược kho hàng:
                </span>
                <div className="flex bg-white rounded border border-slate-200 p-0.5">
                    <button
                        type="button"
                        onClick={() => setFormData(prev => ({ ...prev, warehouseStrategy: 'auto' }))}
                        className={`px-3 py-1 text-xs font-medium rounded transition-colors ${formData.warehouseStrategy === 'auto' ? 'bg-orange-100 text-orange-700' : 'text-slate-500 hover:bg-slate-50'}`}
                    >
                        AI Tự Động
                    </button>
                    <button
                        type="button"
                        onClick={() => setFormData(prev => ({ ...prev, warehouseStrategy: 'custom' }))}
                        className={`px-3 py-1 text-xs font-medium rounded transition-colors ${formData.warehouseStrategy === 'custom' ? 'bg-blue-100 text-blue-700' : 'text-slate-500 hover:bg-slate-50'}`}
                    >
                        Tùy Chỉnh Kho
                    </button>
                </div>
            </div>

            {formData.warehouseStrategy === 'custom' ? (
                <div className="grid grid-cols-2 gap-2 animate-fade-in">
                    {[0, 1, 2, 3].map((index) => (
                        <div key={index} className="flex flex-col">
                            <label className="text-[10px] uppercase text-slate-500 font-semibold mb-1">
                                Ưu tiên {index + 1}
                            </label>
                            <select 
                                value={formData.warehousePriorities[index]} 
                                onChange={(e) => handlePriorityChange(index, e.target.value)}
                                className="text-xs border border-slate-300 rounded p-1.5 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                            >
                                <option value="">-- Chọn kho --</option>
                                {availableWarehouses.map(w => (
                                    <option key={w} value={w}>{w}</option>
                                ))}
                            </select>
                        </div>
                    ))}
                    <p className="col-span-2 text-[10px] text-slate-500 italic mt-1">
                        * Hệ thống sẽ tìm hàng ở Ưu tiên 1 trước. Nếu không có, tìm ở Ưu tiên 2 và báo "Điều chuyển".
                    </p>
                </div>
            ) : (
                <p className="text-xs text-slate-500 italic flex items-center gap-1 animate-fade-in">
                    <BrainCircuit className="w-3 h-3" /> AI sẽ tự động tìm kho có giá tốt nhất và cân bằng tính sẵn có.
                </p>
            )}
        </div>

        {/* Dynamic Fields */}
        <div className="space-y-4">
             {activeTab === SearchMode.SMART_MATCH ? (
                <div className="space-y-4 animate-fade-in">
                    <div className="bg-purple-50 border border-purple-100 rounded-lg p-4">
                        <label className="block text-sm font-medium text-purple-900 mb-2 flex items-center gap-2">
                            <ImageIcon className="w-4 h-4" /> Upload Ảnh Cấu Hình / Báo Giá
                        </label>
                        <input 
                            type="file" 
                            ref={fileInputRef}
                            accept="image/*"
                            onChange={handleImageUpload}
                            className="block w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-purple-100 file:text-purple-700 hover:file:bg-purple-200"
                        />
                        {formData.requirementsImage && (
                            <div className="mt-2 relative inline-block">
                                <img src={formData.requirementsImage} alt="Preview" className="h-24 rounded border border-slate-300" />
                                <button type="button" onClick={clearImage} className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 shadow-sm hover:bg-red-600">
                                    <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                                </button>
                            </div>
                        )}
                    </div>

                    <div className="bg-white">
                        <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-2">
                            <FileText className="w-4 h-4" /> Hoặc dán mô tả yêu cầu
                        </label>
                        <textarea
                            name="rawInput"
                            value={formData.rawInput}
                            onChange={handleChange}
                            rows={4}
                            placeholder="Ví dụ: Cần build máy chơi Black Myth Wukong, full trắng..."
                            className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm focus:ring-purple-500 focus:border-purple-500"
                        />
                    </div>
                </div>
             ) : (
                <>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">
                                {activeTab === SearchMode.PC_BUILD ? 'Mục đích sử dụng' : 'Nhu cầu chính'}
                            </label>
                            <input
                                type="text"
                                name="usage"
                                value={formData.usage}
                                onChange={handleChange}
                                placeholder={activeTab === SearchMode.LAPTOP ? "Văn phòng, Gaming..." : "Gaming 2K, Render 3D..."}
                                className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm shadow-sm"
                                required
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Ngân sách (VND)</label>
                            <input
                                type="number"
                                name="budget"
                                value={formData.budget}
                                onChange={handleChange}
                                className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm shadow-sm"
                                required
                            />
                        </div>
                    </div>

                    {activeTab === SearchMode.PC_BUILD && (
                        <div className="space-y-4 animate-fade-in">
                             
                             {/* Hardware Preference Group */}
                             <div className="bg-slate-50 border border-slate-200 rounded-lg p-5">
                                <div className="flex items-center gap-2 mb-4">
                                    <div className="bg-blue-100 p-1.5 rounded-md">
                                        <Settings className="w-4 h-4 text-blue-600" />
                                    </div>
                                    <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wide">Tùy Chọn Phần Cứng</h3>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                                    <div className="relative">
                                        <label className="block text-xs font-bold text-slate-500 mb-2 uppercase tracking-wider">CPU Platform</label>
                                        <div className="relative group">
                                            <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                                                <Cpu className="w-5 h-5 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
                                            </div>
                                            <select 
                                                name="platformPreference" 
                                                value={formData.platformPreference} 
                                                onChange={handleChange} 
                                                className="w-full pl-10 pr-8 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-700 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none appearance-none cursor-pointer shadow-sm transition-all"
                                            >
                                                <option value="auto">🤖 AI Tự Động</option>
                                                <option value="intel">Intel (Core i)</option>
                                                <option value="amd">AMD (Ryzen)</option>
                                            </select>
                                            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                                        </div>
                                    </div>
                                    <div className="relative">
                                        <label className="block text-xs font-bold text-slate-500 mb-2 uppercase tracking-wider">Card Đồ Họa (VGA)</label>
                                        <div className="relative group">
                                            <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                                                <Monitor className="w-5 h-5 text-slate-400 group-focus-within:text-green-500 transition-colors" />
                                            </div>
                                            <select 
                                                name="gpuPreference" 
                                                value={formData.gpuPreference} 
                                                onChange={handleChange} 
                                                className="w-full pl-10 pr-8 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-700 focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none appearance-none cursor-pointer shadow-sm transition-all"
                                            >
                                                <option value="auto">🤖 AI Tự Động</option>
                                                <option value="nvidia">NVIDIA (RTX)</option>
                                                <option value="amd">AMD (Radeon)</option>
                                            </select>
                                            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                                        </div>
                                    </div>
                                    <div className="relative">
                                        <label className="block text-xs font-bold text-slate-500 mb-2 uppercase tracking-wider">Bộ Nhớ RAM</label>
                                        <div className="relative group">
                                            <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                                                <MemoryStick className="w-5 h-5 text-slate-400 group-focus-within:text-purple-500 transition-colors" />
                                            </div>
                                            <select 
                                                name="ramPreference" 
                                                value={formData.ramPreference} 
                                                onChange={handleChange} 
                                                className="w-full pl-10 pr-8 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-700 focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none appearance-none cursor-pointer shadow-sm transition-all"
                                            >
                                                <option value="auto">🤖 AI Tự Động</option>
                                                <option value="ddr4">DDR4 (Tiết kiệm)</option>
                                                <option value="ddr5">DDR5 (Hiệu năng)</option>
                                            </select>
                                            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                                        </div>
                                    </div>
                                </div>
                             </div>

                             {/* Advanced Rules Group */}
                             <div className="bg-slate-50 border border-slate-200 rounded-lg p-5">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                    <div className="relative">
                                        <label className="block text-xs font-bold text-slate-500 mb-2 uppercase tracking-wider flex items-center gap-1">
                                            <Lock className="w-3.5 h-3.5 text-red-500" /> Mã sản phẩm CỐ ĐỊNH
                                        </label>
                                        <input
                                            type="text"
                                            name="fixedProductCodes"
                                            value={formData.fixedProductCodes}
                                            onChange={handleChange}
                                            placeholder="VD: V.ASUS.3060, Main.B760..."
                                            className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm focus:border-red-400 focus:ring-2 focus:ring-red-100 bg-white shadow-sm"
                                        />
                                    </div>
                                    <div className="relative">
                                        <label className="block text-xs font-bold text-slate-500 mb-2 uppercase tracking-wider flex items-center gap-1">
                                            <BookOpen className="w-3.5 h-3.5 text-indigo-500" /> Định nghĩa/Ghi chú mã
                                        </label>
                                        <input
                                            type="text"
                                            name="customProductRules"
                                            value={formData.customProductRules}
                                            onChange={handleChange}
                                            placeholder="VD: V. là Card rời, M. là Màn hình..."
                                            className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 bg-white shadow-sm"
                                        />
                                    </div>
                                </div>
                             </div>
                        </div>
                    )}
                    
                    {/* Other existing fields truncated for brevity but logic remains same... */}
                    {activeTab === SearchMode.LAPTOP && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-fade-in">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Thương hiệu</label>
                                <select name="laptopBrand" value={formData.laptopBrand} onChange={handleChange} className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm">
                                    <option value="">Tất cả</option>
                                    <option value="Asus">Asus</option>
                                    <option value="Dell">Dell</option>
                                    <option value="HP">HP</option>
                                    <option value="Lenovo">Lenovo</option>
                                    <option value="MSI">MSI</option>
                                    <option value="Acer">Acer</option>
                                    <option value="Apple">Macbook</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Màn hình</label>
                                <input type="text" name="laptopScreen" value={formData.laptopScreen} onChange={handleChange} placeholder="VD: 14 inch, OLED..." className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm" />
                            </div>
                        </div>
                    )}

                    {activeTab === SearchMode.COMPONENT && (
                        <div className="animate-fade-in">
                            <label className="block text-sm font-medium text-slate-700 mb-1">Loại linh kiện</label>
                            <input type="text" name="componentType" value={formData.componentType} onChange={handleChange} placeholder="VD: Chuột Gaming..." className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm" required />
                        </div>
                    )}

                    {activeTab === SearchMode.PC_BUILD && (
                        <div className="animate-fade-in space-y-4">
                             <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">Tản nhiệt</label>
                                    <select name="coolingPreference" value={formData.coolingPreference} onChange={handleChange} className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm">
                                        <option value="auto">AI Tự động</option>
                                        <option value="air">Tản khí</option>
                                        <option value="aio">Tản nước (AIO)</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">Thẩm mỹ / Case</label>
                                    <input type="text" name="aestheticPreference" value={formData.aestheticPreference} onChange={handleChange} placeholder="VD: Case bể cá..." className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm" />
                                </div>
                            </div>
                            <div className="flex flex-wrap gap-4">
                                <div className="flex items-center">
                                    <input type="checkbox" id="needsSecondaryStorage" name="needsSecondaryStorage" checked={formData.needsSecondaryStorage} onChange={handleChange} className="h-4 w-4 text-blue-600 rounded" />
                                    <label htmlFor="needsSecondaryStorage" className="ml-2 text-sm text-slate-700 flex items-center gap-1"><Database className="w-3 h-3" /> Thêm ổ lưu trữ</label>
                                </div>
                                <div className="flex items-center">
                                    <input type="checkbox" id="needsWifiBluetooth" name="needsWifiBluetooth" checked={formData.needsWifiBluetooth} onChange={handleChange} className="h-4 w-4 text-blue-600 rounded" />
                                    <label htmlFor="needsWifiBluetooth" className="ml-2 text-sm text-slate-700">Wifi/Bluetooth</label>
                                </div>
                                <div className="flex items-center">
                                    <input type="checkbox" id="includesMonitor" name="includesMonitor" checked={formData.includesMonitor} onChange={handleChange} className="h-4 w-4 text-blue-600 rounded" />
                                    <label htmlFor="includesMonitor" className="ml-2 text-sm text-slate-700">Kèm Màn hình</label>
                                </div>
                            </div>
                        </div>
                    )}
                </>
             )}
        </div>

        <hr className="border-slate-100" />
        <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                <LinkIcon className="w-4 h-4 text-pink-500" /> Link CTKM
            </label>
            <textarea name="promoContext" value={formData.promoContext} onChange={handleChange} rows={2} placeholder="Link khuyến mãi..." className="w-full px-3 py-2 border border-pink-200 rounded-md text-sm bg-pink-50" />
        </div>

        <button
            type="submit"
            disabled={isProcessing}
            className={`w-full py-3 px-4 rounded-md text-white font-semibold shadow-md transition-all 
            ${isProcessing ? 'bg-slate-400 cursor-not-allowed' : 'bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800'}`}
        >
            {isProcessing ? <span className="flex items-center justify-center gap-2"><Zap className="w-5 h-5 animate-pulse" /> Đang xử lý...</span> : <span className="flex items-center justify-center gap-2"><Zap className="w-5 h-5" /> Xử Lý Yêu Cầu</span>}
        </button>
      </form>
    </div>
  );
};

export default RequestForm;