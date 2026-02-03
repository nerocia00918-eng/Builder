import React, { useState, useEffect, useRef } from 'react';
import { BuildRequest, UrgencyLevel, SearchMode, OptimizationStrategy } from '../types';
import { Clock, Zap, Monitor, Wifi, Printer, MousePointer, Info, Fan, Layers, Palette, Laptop, PcCase, Speaker, Link as LinkIcon, Truck, Banknote, BrainCircuit, Image as ImageIcon, FileText, Cpu, Gamepad2, Database } from 'lucide-react';

interface RequestFormProps {
  onSubmit: (request: BuildRequest) => void;
  isProcessing: boolean;
  inventoryCount: number;
}

const RequestForm: React.FC<RequestFormProps> = ({ onSubmit, isProcessing, inventoryCount }) => {
  const [activeTab, setActiveTab] = useState<SearchMode>(SearchMode.PC_BUILD);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [formData, setFormData] = useState<BuildRequest>({
    mode: SearchMode.PC_BUILD,
    optimizationStrategy: OptimizationStrategy.SPEED,
    promoContext: '',
    rawInput: '',
    requirementsImage: '',
    
    // New defaults
    platformPreference: 'auto',
    gpuPreference: 'auto',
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
    onSubmit({ ...formData, mode: activeTab });
  };

  if (inventoryCount === 0) {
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
        
        {/* Strategy Selection */}
        <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
            <span className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                <Layers className="w-4 h-4" /> Ưu tiên:
            </span>
            <div className="flex gap-2 bg-white p-1 rounded border border-slate-200">
                <button
                    type="button"
                    onClick={() => setFormData(prev => ({...prev, optimizationStrategy: OptimizationStrategy.SPEED}))}
                    className={`px-3 py-1.5 rounded text-xs font-medium flex items-center gap-1 transition-all ${formData.optimizationStrategy === OptimizationStrategy.SPEED ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-100'}`}
                >
                    <Truck className="w-3.5 h-3.5" /> Có hàng ngay
                </button>
                <button
                    type="button"
                    onClick={() => setFormData(prev => ({...prev, optimizationStrategy: OptimizationStrategy.PRICE}))}
                    className={`px-3 py-1.5 rounded text-xs font-medium flex items-center gap-1 transition-all ${formData.optimizationStrategy === OptimizationStrategy.PRICE ? 'bg-green-600 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-100'}`}
                >
                    <Banknote className="w-3.5 h-3.5" /> Giá tốt
                </button>
            </div>
        </div>

        {/* Dynamic Fields based on Tab */}
        <div className="space-y-4">
             
             {/* SMART MATCH MODE */}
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
                            className="block w-full text-sm text-slate-500
                                file:mr-4 file:py-2 file:px-4
                                file:rounded-full file:border-0
                                file:text-sm file:font-semibold
                                file:bg-purple-100 file:text-purple-700
                                hover:file:bg-purple-200"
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
                            <FileText className="w-4 h-4" /> Hoặc dán mô tả yêu cầu / Cấu hình mong muốn
                        </label>
                        <textarea
                            name="rawInput"
                            value={formData.rawInput}
                            onChange={handleChange}
                            rows={4}
                            placeholder="Ví dụ: Cần build máy chơi Black Myth Wukong, full trắng, tài chính 30tr..."
                            className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm focus:ring-purple-500 focus:border-purple-500"
                        />
                    </div>
                </div>
             ) : (
                /* STANDARD MODES */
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
                                className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm"
                                required
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Ngân sách tối đa (VND)</label>
                            <input
                                type="number"
                                name="budget"
                                value={formData.budget}
                                onChange={handleChange}
                                className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm"
                                required
                            />
                        </div>
                    </div>

                    {/* Platform & GPU Preferences (Only for PC Build) */}
                    {activeTab === SearchMode.PC_BUILD && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-fade-in bg-slate-50 p-3 rounded-md border border-slate-200">
                             <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1 flex items-center gap-1">
                                    <Cpu className="w-4 h-4 text-blue-500" /> Ưu tiên CPU
                                </label>
                                <select 
                                    name="platformPreference" 
                                    value={formData.platformPreference} 
                                    onChange={handleChange} 
                                    className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm"
                                >
                                    <option value="auto">AI Tự Động (Tối ưu nhất)</option>
                                    <option value="intel">Intel (Core i3, i5, i7...)</option>
                                    <option value="amd">AMD (Ryzen 5, 7, 9...)</option>
                                </select>
                             </div>
                             <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1 flex items-center gap-1">
                                    <Monitor className="w-4 h-4 text-green-500" /> Ưu tiên VGA
                                </label>
                                <select 
                                    name="gpuPreference" 
                                    value={formData.gpuPreference} 
                                    onChange={handleChange} 
                                    className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm"
                                >
                                    <option value="auto">AI Tự Động (Tối ưu nhất)</option>
                                    <option value="nvidia">NVIDIA (RTX 30xx, 40xx...)</option>
                                    <option value="amd">AMD (Radeon RX...)</option>
                                </select>
                             </div>
                             
                             <div className="md:col-span-2">
                                <label className="block text-sm font-medium text-slate-700 mb-1 flex items-center gap-1">
                                    <Gamepad2 className="w-4 h-4 text-purple-500" /> Game / Phần mềm cụ thể (Để check FPS)
                                </label>
                                <input
                                    type="text"
                                    name="targetSoftware"
                                    value={formData.targetSoftware}
                                    onChange={handleChange}
                                    placeholder="VD: Valorant, CS2, GTA V, Adobe Premiere..."
                                    className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm"
                                />
                             </div>
                        </div>
                    )}

                    {/* Laptop Specific */}
                    {activeTab === SearchMode.LAPTOP && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-fade-in">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Thương hiệu ưu tiên</label>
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
                                <input
                                    type="text"
                                    name="laptopScreen"
                                    value={formData.laptopScreen}
                                    onChange={handleChange}
                                    placeholder="VD: 14 inch, 15.6 inch, OLED..."
                                    className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm"
                                />
                            </div>
                        </div>
                    )}

                    {/* Component Specific */}
                    {activeTab === SearchMode.COMPONENT && (
                        <div className="animate-fade-in">
                            <label className="block text-sm font-medium text-slate-700 mb-1">Loại linh kiện cần tìm</label>
                            <input
                                type="text"
                                name="componentType"
                                value={formData.componentType}
                                onChange={handleChange}
                                placeholder="VD: Chuột Gaming không dây, Màn hình 27 inch 2K..."
                                className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm"
                                required
                            />
                        </div>
                    )}

                    {/* PC Build Specifics */}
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
                                    <input type="text" name="aestheticPreference" value={formData.aestheticPreference} onChange={handleChange} placeholder="VD: Case bể cá, Fan LED..." className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm" />
                                </div>
                            </div>
                            
                            <div className="flex flex-wrap gap-4">
                                <div className="flex items-center">
                                    <input type="checkbox" id="needsSecondaryStorage" name="needsSecondaryStorage" checked={formData.needsSecondaryStorage} onChange={handleChange} className="h-4 w-4 text-blue-600 rounded" />
                                    <label htmlFor="needsSecondaryStorage" className="ml-2 text-sm text-slate-700 font-medium flex items-center gap-1">
                                        <Database className="w-3 h-3 text-slate-500" /> Lắp thêm ổ cứng thứ 2 (Lưu dữ liệu)
                                    </label>
                                </div>
                                <div className="flex items-center">
                                    <input type="checkbox" id="needsWifiBluetooth" name="needsWifiBluetooth" checked={formData.needsWifiBluetooth} onChange={handleChange} className="h-4 w-4 text-blue-600 rounded" />
                                    <label htmlFor="needsWifiBluetooth" className="ml-2 text-sm text-slate-700">Wifi/Bluetooth</label>
                                </div>
                                <div className="flex items-center">
                                    <input type="checkbox" id="includesMonitor" name="includesMonitor" checked={formData.includesMonitor} onChange={handleChange} className="h-4 w-4 text-blue-600 rounded" />
                                    <label htmlFor="includesMonitor" className="ml-2 text-sm text-slate-700">Kèm Màn hình</label>
                                </div>
                                <div className="flex items-center">
                                    <input type="checkbox" id="includesPeripherals" name="includesPeripherals" checked={formData.includesPeripherals} onChange={handleChange} className="h-4 w-4 text-blue-600 rounded" />
                                    <label htmlFor="includesPeripherals" className="ml-2 text-sm text-slate-700">Kèm Gear</label>
                                </div>
                            </div>
                        </div>
                    )}
                </>
             )}
        </div>

        <hr className="border-slate-100" />

        {/* Promo Link Section (Common to all) */}
        <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                <LinkIcon className="w-4 h-4 text-pink-500" /> Link/Nội dung CTKM (Tùy chọn)
            </label>
            <textarea
                name="promoContext"
                value={formData.promoContext}
                onChange={handleChange}
                rows={2}
                placeholder="Link khuyến mãi hoặc quy tắc combo..."
                className="w-full px-3 py-2 border border-pink-200 rounded-md text-sm focus:ring-pink-500 focus:border-pink-500 bg-pink-50"
            />
        </div>

        <button
            type="submit"
            disabled={isProcessing}
            className={`w-full py-3 px-4 rounded-md text-white font-semibold shadow-md transition-all 
            ${isProcessing 
                ? 'bg-slate-400 cursor-not-allowed' 
                : activeTab === SearchMode.SMART_MATCH ? 'bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700' : 'bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800'}`}
        >
            {isProcessing ? (
            <span className="flex items-center justify-center gap-2">
                <Zap className="w-5 h-5 animate-pulse" /> Đang phân tích...
            </span>
            ) : (
            <span className="flex items-center justify-center gap-2">
                <Zap className="w-5 h-5" /> 
                {activeTab === SearchMode.SMART_MATCH ? 'Phân Tích & Tìm Hàng' : 'Xử Lý Yêu Cầu'}
            </span>
            )}
        </button>
      </form>
    </div>
  );
};

export default RequestForm;