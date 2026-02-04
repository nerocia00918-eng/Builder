import React, { useState, useMemo, useEffect } from 'react';
import { BuildResult, InventoryItem, SearchMode, BuildComponent, ComponentAlternative } from '../types';
import { MapPin, Package, Copy, ClipboardCheck, AlertTriangle, Gift, ListChecks, Filter, Truck, RefreshCw, Check, CheckCircle2, ShieldCheck, Gauge, TrendingUp, Pencil, X, Save, Search, AlertCircle, Lock } from 'lucide-react';
import { validateComponentSwap } from '../services/geminiService';

interface ResultDisplayProps {
  result: BuildResult | null;
  fullInventory: InventoryItem[];
}

const ResultDisplay: React.FC<ResultDisplayProps> = ({ result, fullInventory }) => {
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);
  const [warehouseFilter, setWarehouseFilter] = useState<string>('all');
  
  const [displayedComponents, setDisplayedComponents] = useState<BuildComponent[]>([]);

  // Edit Mode States
  const [editingRowIndex, setEditingRowIndex] = useState<number | null>(null);
  const [manualCode, setManualCode] = useState<string>('');
  const [isValidating, setIsValidating] = useState<boolean>(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [swapSuggestion, setSwapSuggestion] = useState<string | null>(null);

  useEffect(() => {
    if (result?.components) {
        setDisplayedComponents(result.components);
    }
  }, [result]);

  const currentTotalPrice = useMemo(() => {
    return displayedComponents.reduce((sum, comp) => sum + (comp.price * comp.quantity), 0);
  }, [displayedComponents]);

  const usedWarehouses = useMemo(() => {
    const warehouses = new Set(displayedComponents.map(c => c.warehouseCode));
    return Array.from(warehouses);
  }, [displayedComponents]);

  if (!result) return null;

  const filteredComponents = displayedComponents.filter(c => 
    warehouseFilter === 'all' || c.warehouseCode === warehouseFilter
  );

  const startEditing = (index: number, currentCode: string) => {
    setEditingRowIndex(index);
    setManualCode(currentCode);
    setValidationError(null);
    setSwapSuggestion(null);
  };

  const cancelEditing = () => {
    setEditingRowIndex(null);
    setManualCode('');
    setValidationError(null);
    setSwapSuggestion(null);
  };

  const handleManualSave = async (index: number) => {
    if (!manualCode.trim()) return;
    
    const apiKey = localStorage.getItem('gemini_api_key') || process.env.API_KEY || '';
    if (!apiKey) {
        alert("Cần API Key để kiểm tra tương thích.");
        return;
    }

    setIsValidating(true);
    setValidationError(null);
    setSwapSuggestion(null);

    try {
        const swapResult = await validateComponentSwap(
            displayedComponents,
            manualCode,
            fullInventory,
            apiKey
        );

        const newComponents = [...displayedComponents];
        const originalType = newComponents[index].componentType;
        
        // Construct reason with warning
        let reasonText = swapResult.updatedComponent.reason;
        if (!swapResult.isCompatible) {
            reasonText = `⚠️ KHÔNG TƯƠNG THÍCH: ${swapResult.validationNote}`;
        } else if (swapResult.validationNote && swapResult.validationNote.toLowerCase() !== 'tương thích tốt') {
            reasonText = `Lưu ý: ${swapResult.validationNote}`;
        } else {
             reasonText = "Người dùng chọn (OK)";
        }

        newComponents[index] = {
            ...swapResult.updatedComponent,
            componentType: swapResult.updatedComponent.componentType === 'OTHER' ? originalType : swapResult.updatedComponent.componentType,
            reason: reasonText,
            isFixed: true // Manually swapped items become fixed
        };

        setDisplayedComponents(newComponents);
        
        // Only close if compatible. If not, keep open to show suggestion? 
        // Better UX: Close but show warning on the row.
        setEditingRowIndex(null); 

    } catch (error: any) {
        console.error("Swap validation error", error);
        setValidationError(error.message || "Lỗi kiểm tra sản phẩm");
    } finally {
        setIsValidating(false);
    }
  };

  const handleSwap = (index: number, alternative: ComponentAlternative) => {
    const newComponents = [...displayedComponents];
    const original = newComponents[index];
    
    const swappedComponent: BuildComponent = {
        ...original,
        productName: alternative.productName,
        productCode: alternative.productCode,
        warehouseCode: alternative.warehouseCode,
        quantity: alternative.quantity,
        price: alternative.price,
        reason: alternative.reason, 
        transferInfo: alternative.transferInfo,
        alternatives: [
            ...(original.alternatives || []).filter(a => a.productCode !== alternative.productCode),
            {
                productName: original.productName,
                productCode: original.productCode,
                warehouseCode: original.warehouseCode,
                quantity: original.quantity,
                price: original.price,
                reason: "Quay lại lựa chọn ban đầu",
                transferInfo: original.transferInfo || ''
            }
        ]
    };
    
    newComponents[index] = swappedComponent;
    setDisplayedComponents(newComponents);
  };

  const getWarehouseColor = (name: string) => {
    const upper = (name || '').toUpperCase();
    if (upper.includes('01.TT') || upper.includes('BT') || upper.includes('TBA')) return 'bg-green-100 text-green-800 border-green-200 ring-1 ring-green-300';
    if (upper === '64' || upper.includes('01.02')) return 'bg-blue-50 text-blue-700 border-blue-200';
    return 'bg-amber-50 text-amber-700 border-amber-200'; 
  };

  const handleCopy = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const handleCopyAll = () => {
    const allCodes = displayedComponents.map(c => c.productCode).join('\n');
    navigator.clipboard.writeText(allCodes);
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 2000);
  };

  const getOtherStock = (productCode: string, currentWarehouse: string) => {
    return fullInventory
        .filter(item => item.productCode === productCode && item.warehouseCode !== currentWarehouse && item.quantity > 0)
        .sort((a, b) => b.quantity - a.quantity)
        .slice(0, 3); 
  };

  const getTitle = () => {
    switch(result.mode) {
        case SearchMode.LAPTOP: return "Danh Sách Laptop Đề Xuất";
        case SearchMode.COMPONENT: return "Danh Sách Linh Kiện";
        default: return "Cấu Hình PC Đề Xuất";
    }
  }

  return (
    <div className="bg-white rounded-lg shadow-lg border border-slate-200 overflow-hidden mt-6 animate-fade-in">
      <div className="bg-slate-800 text-white p-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
            <h2 className="text-xl font-bold flex items-center gap-2">
                <Package className="w-6 h-6" /> {getTitle()}
            </h2>
            <p className="text-slate-400 text-xs mt-1">
                {displayedComponents.length} sản phẩm - Có thể tùy chỉnh
            </p>
        </div>
        
        <div className="flex items-center gap-3">
            <button 
                onClick={handleCopyAll}
                className="text-xs flex items-center gap-1 bg-slate-700 hover:bg-slate-600 px-3 py-2 rounded transition-colors border border-slate-600 shadow-sm whitespace-nowrap"
            >
                {copiedAll ? <ClipboardCheck className="w-4 h-4 text-green-400" /> : <ListChecks className="w-4 h-4" />}
                Copy Mã
            </button>
            <div className="bg-slate-700 rounded px-3 py-1 text-right min-w-[120px]">
                <p className="text-[10px] text-slate-400 uppercase">Tổng tiền</p>
                <p className="text-lg font-bold text-green-400">{currentTotalPrice.toLocaleString('vi-VN')} đ</p>
            </div>
        </div>
      </div>

      <div className="p-0">
         {(result.warnings?.length > 0 || result.appliedPromotions?.length > 0) && (
            <div className="p-4 bg-slate-50 border-b border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                {result.appliedPromotions?.length > 0 && (
                     <div className="bg-pink-50 text-pink-900 p-2 rounded border border-pink-100">
                        <strong className="flex items-center gap-1 text-pink-700"><Gift className="w-3 h-3" /> Khuyến mãi:</strong>
                        <ul className="list-disc list-inside text-xs mt-1 ml-1">{result.appliedPromotions.map((p, i) => <li key={i}>{p}</li>)}</ul>
                    </div>
                )}
                {result.warnings?.length > 0 && (
                     <div className="bg-amber-50 text-amber-900 p-2 rounded border border-amber-100">
                        <strong className="flex items-center gap-1 text-amber-700"><AlertTriangle className="w-3 h-3" /> Lưu ý:</strong>
                        <ul className="list-disc list-inside text-xs mt-1 ml-1">{result.warnings.map((w, i) => <li key={i}>{w}</li>)}</ul>
                    </div>
                )}
            </div>
        )}

        {/* Compatibility & Performance Analysis Section */}
        <div className="p-4 bg-slate-50/50 border-b border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-4">
            {result.compatibilityAnalysis && (
                <div className="bg-white p-3 rounded border border-slate-200 shadow-sm">
                    <h4 className="text-sm font-bold text-slate-700 flex items-center gap-2 mb-2">
                        <ShieldCheck className="w-4 h-4 text-green-600" /> Kiểm tra tương thích
                    </h4>
                    <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">{result.compatibilityAnalysis}</p>
                </div>
            )}
            
            {result.performanceAnalysis && result.performanceAnalysis.length > 0 && (
                <div className="bg-white p-3 rounded border border-slate-200 shadow-sm">
                    <h4 className="text-sm font-bold text-slate-700 flex items-center gap-2 mb-2">
                        <Gauge className="w-4 h-4 text-purple-600" /> Hiệu năng dự kiến
                    </h4>
                    <div className="space-y-2">
                        {result.performanceAnalysis.map((item, idx) => (
                            <div key={idx} className="border-b border-slate-100 last:border-0 pb-1 mb-1">
                                <div className="flex justify-between items-start">
                                    <span className="text-xs font-bold text-slate-800">{item.softwareName}</span>
                                    <span className="text-xs font-medium text-green-600 bg-green-50 px-1.5 rounded">{item.estimatedPerformance}</span>
                                </div>
                                {item.upgradeSuggestion && (
                                    <div className="text-[10px] text-amber-600 flex items-start gap-1 mt-1">
                                        <TrendingUp className="w-3 h-3 shrink-0" /> {item.upgradeSuggestion}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>

        <div className="p-3 bg-white border-b border-slate-100 flex items-center gap-2">
            <Filter className="w-4 h-4 text-slate-400" />
            <span className="text-xs font-semibold text-slate-600">Lọc theo kho:</span>
            <select 
                className="text-xs border border-slate-300 rounded px-2 py-1 focus:outline-none focus:border-blue-500 bg-white"
                value={warehouseFilter}
                onChange={(e) => setWarehouseFilter(e.target.value)}
            >
                <option value="all">Tất cả kho ({displayedComponents.length})</option>
                {usedWarehouses.map(w => (
                    <option key={w} value={w}>Kho {w}</option>
                ))}
            </select>
        </div>

        <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
                <thead className="bg-slate-100 text-slate-600 font-semibold uppercase text-xs">
                    <tr>
                        <th className="px-4 py-3 w-[45%]">Sản Phẩm & Mã</th>
                        <th className="px-2 py-3 w-[30%]">Kho Hàng & Điều Chuyển</th>
                        <th className="px-2 py-3 w-[15%] text-right">Giá / SL</th>
                        <th className="px-2 py-3 w-[10%] text-center">Tùy chỉnh</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                    {filteredComponents.map((comp, idx) => {
                        const otherStock = getOtherStock(comp.productCode, comp.warehouseCode);
                        const originalIndex = displayedComponents.findIndex(c => c.productCode === comp.productCode);
                        const isEditing = editingRowIndex === originalIndex;
                        const isFixed = comp.isFixed;
                        const reason = comp.reason || '';

                        return (
                        <React.Fragment key={idx}>
                            <tr className={`transition-colors relative z-10 ${isEditing ? 'bg-blue-50' : isFixed ? 'bg-blue-50/30' : 'hover:bg-slate-50'}`}>
                                {/* Product Info */}
                                <td className="px-4 py-3 align-top">
                                    {isEditing ? (
                                        <div className="space-y-2">
                                            <div className="flex items-center gap-2">
                                                <Search className="w-4 h-4 text-blue-500 animate-pulse" />
                                                <span className="text-xs font-bold text-blue-700">Nhập mã sản phẩm mới</span>
                                            </div>
                                            <div className="flex gap-2">
                                                <input 
                                                    type="text" 
                                                    value={manualCode}
                                                    onChange={(e) => setManualCode(e.target.value)}
                                                    className="border border-blue-300 rounded px-2 py-1.5 text-sm w-full focus:ring-2 focus:ring-blue-500 focus:outline-none"
                                                    placeholder="VD: V.ASUS.RTX4060..."
                                                    autoFocus
                                                />
                                            </div>
                                            {validationError && (
                                                <div className="text-xs text-red-600 flex items-center gap-1 bg-red-50 p-1.5 rounded border border-red-200">
                                                    <AlertCircle className="w-3 h-3" /> {validationError}
                                                </div>
                                            )}
                                        </div>
                                    ) : (
                                        <div className="flex flex-col gap-1">
                                            <div className="flex items-center justify-between">
                                                <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">{comp.componentType}</span>
                                                {isFixed && <span className="text-[10px] text-blue-600 flex items-center gap-0.5 bg-blue-100 px-1 rounded"><Lock className="w-3 h-3" /> Cố định</span>}
                                            </div>
                                            
                                            <span className="font-medium text-slate-800 text-sm leading-snug">{comp.productName}</span>
                                            <div 
                                                className="flex items-center gap-1 text-xs font-mono text-slate-500 bg-slate-100 w-fit px-1.5 py-0.5 rounded cursor-pointer hover:bg-blue-100 hover:text-blue-700 transition-colors mt-1"
                                                onClick={() => handleCopy(comp.productCode)}
                                            >
                                                {comp.productCode}
                                                {copiedCode === comp.productCode ? <CheckCircle2 className="w-3 h-3 text-green-500" /> : <Copy className="w-3 h-3 opacity-50" />}
                                            </div>
                                            
                                            {/* WARNING & REASON */}
                                            {reason.includes('KHÔNG TƯƠNG THÍCH') || reason.includes('CẢNH BÁO') || reason.includes('nghẽn') ? (
                                                <div className="mt-1 text-xs text-red-600 flex items-start gap-1 bg-red-50 p-1 rounded border border-red-100">
                                                    <AlertTriangle className="w-3 h-3 shrink-0 mt-0.5" />
                                                    {reason}
                                                </div>
                                            ) : null}
                                        </div>
                                    )}
                                </td>

                                {/* Warehouse Info */}
                                <td className="px-2 py-3 align-top">
                                    {isEditing ? (
                                        <div className="text-xs text-slate-500 italic pt-2">
                                            Quét kho & Kiểm tra tương thích...
                                        </div>
                                    ) : (
                                        <div className="flex flex-col gap-2">
                                            <div className={`flex items-start gap-2 p-1.5 rounded-md border ${getWarehouseColor(comp.warehouseCode)}`}>
                                                <MapPin className="w-4 h-4 mt-0.5 shrink-0" />
                                                <div className="leading-tight">
                                                    <span className="font-bold text-xs block">{comp.warehouseCode}</span>
                                                    {!reason.includes('CẢNH BÁO') && !reason.includes('TƯƠNG THÍCH') && (
                                                        <span className="text-[10px] opacity-80 italic">{reason}</span>
                                                    )}
                                                </div>
                                            </div>
                                            {comp.transferInfo && (
                                                <div className="flex items-center gap-2 text-xs bg-amber-50 text-amber-800 p-1.5 rounded border border-amber-200 mt-1">
                                                    <Truck className="w-3 h-3 shrink-0" />
                                                    <span className="font-bold">{comp.transferInfo}</span>
                                                </div>
                                            )}
                                            {otherStock.length > 0 && (
                                                <div className="text-[10px] text-slate-500 pl-1">
                                                    <span className="font-semibold text-slate-400">Có tại kho khác:</span>
                                                    <div className="flex flex-wrap gap-1 mt-0.5">
                                                        {otherStock.map((s, i) => (
                                                            <span key={i} className="bg-slate-100 border border-slate-200 px-1.5 rounded text-slate-600 whitespace-nowrap">
                                                                {s.warehouseCode} (SL:{s.quantity})
                                                            </span>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </td>

                                <td className="px-2 py-3 align-top text-right">
                                    {isEditing ? (
                                        <div className="text-xs text-slate-400">---</div>
                                    ) : (
                                        <>
                                            <div className="font-medium text-slate-800">{comp.price.toLocaleString('vi-VN')}</div>
                                            <div className="text-xs text-slate-400 mt-1">x{comp.quantity}</div>
                                        </>
                                    )}
                                </td>

                                <td className="px-2 py-3 align-top text-center">
                                    {isEditing ? (
                                        <div className="flex flex-col gap-2">
                                            <button 
                                                onClick={() => handleManualSave(originalIndex)}
                                                disabled={isValidating}
                                                className="bg-blue-600 hover:bg-blue-700 text-white p-1.5 rounded shadow flex items-center justify-center disabled:opacity-50"
                                                title="Lưu thay đổi"
                                            >
                                                {isValidating ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                                            </button>
                                            <button 
                                                onClick={cancelEditing}
                                                disabled={isValidating}
                                                className="bg-slate-200 hover:bg-slate-300 text-slate-600 p-1.5 rounded flex items-center justify-center"
                                                title="Hủy"
                                            >
                                                <X className="w-4 h-4" />
                                            </button>
                                        </div>
                                    ) : (
                                        <button 
                                            onClick={() => startEditing(originalIndex, comp.productCode)}
                                            className="text-slate-400 hover:text-blue-600 p-1.5 rounded hover:bg-blue-50 transition-colors mx-auto block"
                                            title="Đổi linh kiện khác"
                                        >
                                            <Pencil className="w-4 h-4" />
                                        </button>
                                    )}
                                </td>
                            </tr>
                            
                            {/* Alternative Suggestion Row (Only show if not editing) */}
                            {!isEditing && comp.alternatives && comp.alternatives.length > 0 && (
                                <tr className="bg-slate-50/50">
                                    <td colSpan={4} className="px-4 py-2 border-b border-slate-100 pl-8">
                                        <div className="relative border-l-2 border-blue-400 pl-4 py-1">
                                            <div className="text-xs font-semibold text-blue-600 flex items-center gap-1 mb-2">
                                                <RefreshCw className="w-3 h-3" /> Gợi ý thay thế / Nâng cấp:
                                            </div>
                                            <div className="space-y-2">
                                                {comp.alternatives.map((alt, altIdx) => (
                                                    <div key={altIdx} className="flex items-center justify-between bg-white border border-blue-100 p-2 rounded shadow-sm hover:shadow-md transition-shadow">
                                                        <div className="flex-1">
                                                            <div className="flex items-center gap-2">
                                                                <span className="font-medium text-sm text-slate-800">{alt.productName}</span>
                                                                <span className="text-[10px] bg-slate-100 px-1 rounded text-slate-500">{alt.productCode}</span>
                                                            </div>
                                                            <div className="text-xs text-slate-500 mt-1 flex items-center gap-2">
                                                                <span className="text-blue-600 font-medium">{alt.warehouseCode}</span>
                                                                {alt.transferInfo && <span className="text-amber-600 flex items-center gap-0.5"><Truck className="w-3 h-3" /> {alt.transferInfo}</span>}
                                                                <span className="text-slate-400 italic">- {alt.reason}</span>
                                                            </div>
                                                        </div>
                                                        <div className="flex items-center gap-3">
                                                            <div className="text-right">
                                                                <div className="text-sm font-bold text-slate-700">{alt.price.toLocaleString('vi-VN')}</div>
                                                                {alt.price !== comp.price && (
                                                                    <div className={`text-[10px] ${alt.price > comp.price ? 'text-red-500' : 'text-green-500'}`}>
                                                                        {alt.price > comp.price ? '+' : ''}{(alt.price - comp.price).toLocaleString('vi-VN')}
                                                                    </div>
                                                                )}
                                                            </div>
                                                            <button 
                                                                onClick={() => handleSwap(originalIndex, alt)}
                                                                className="bg-blue-600 hover:bg-blue-700 text-white text-xs px-2 py-1.5 rounded flex items-center gap-1 transition-colors"
                                                            >
                                                                Chọn <Check className="w-3 h-3" />
                                                            </button>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    </td>
                                </tr>
                            )}
                        </React.Fragment>
                    )})}
                </tbody>
            </table>
        </div>
        
        <div className="p-4 bg-slate-50 border-t border-slate-200 text-xs text-slate-600 leading-relaxed">
             <strong className="text-slate-700 block mb-1">Chiến lược AI:</strong>
             {result.analysis}
        </div>
      </div>
    </div>
  );
};

export default ResultDisplay;