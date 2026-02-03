import React, { useState, useEffect } from 'react';
import FileUpload from './components/FileUpload';
import RequestForm from './components/RequestForm';
import ResultDisplay from './components/ResultDisplay';
import PromotionModal from './components/PromotionModal';
import { InventoryItem, BuildRequest, BuildResult, Promotion } from './types';
import { generatePCBuild } from './services/geminiService';
import { Cpu, Database, Gift } from 'lucide-react';

const App: React.FC = () => {
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [result, setResult] = useState<BuildResult | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  
  // Promotions State
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [isPromoModalOpen, setIsPromoModalOpen] = useState(false);

  // Load promotions from localStorage on mount
  useEffect(() => {
    const savedPromos = localStorage.getItem('pc_builder_promotions');
    if (savedPromos) {
      try {
        setPromotions(JSON.parse(savedPromos));
      } catch (e) {
        console.error("Failed to load promotions", e);
      }
    }
  }, []);

  const handleDataLoaded = (data: InventoryItem[]) => {
    setInventory(data);
    setResult(null); 
  };

  const handleBuildRequest = async (request: BuildRequest) => {
    setIsProcessing(true);
    setResult(null);
    try {
      if (!process.env.API_KEY) {
         alert("Chưa cấu hình API Key cho Google Gemini.");
         setIsProcessing(false);
         return;
      }
      // Pass promotions to service
      const buildResult = await generatePCBuild(request, inventory, promotions);
      setResult(buildResult);
    } catch (error) {
      console.error("Error building PC config:", error);
      alert("Đã xảy ra lỗi khi tạo cấu hình. Vui lòng thử lại.");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 pb-12">
      <PromotionModal 
        isOpen={isPromoModalOpen} 
        onClose={() => setIsPromoModalOpen(false)} 
        promotions={promotions}
        setPromotions={setPromotions}
      />

      {/* Header */}
      <header className="bg-white shadow-sm border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="bg-blue-600 p-2 rounded-lg">
                <Cpu className="w-6 h-6 text-white" />
            </div>
            <h1 className="text-xl font-bold text-slate-800">Smart PC Builder <span className="text-blue-600 text-sm font-normal bg-blue-50 px-2 py-0.5 rounded-full ml-2 border border-blue-100">AI Assistant</span></h1>
          </div>
          <div className="flex items-center gap-4">
             <button 
                onClick={() => setIsPromoModalOpen(true)}
                className="flex items-center gap-2 text-sm font-medium text-pink-600 hover:text-pink-700 bg-pink-50 hover:bg-pink-100 px-3 py-1.5 rounded transition-colors"
             >
                <Gift className="w-4 h-4" />
                CT Khuyến Mãi ({promotions.length})
             </button>
             <div className="w-px h-6 bg-slate-300"></div>
             <div className="text-sm text-slate-500 flex items-center gap-2">
                <Database className="w-4 h-4" />
                {inventory.length > 0 ? (
                    <span className="text-green-600 font-medium">Đã tải {inventory.length} SP</span>
                ) : (
                    <span>Chưa có dữ liệu</span>
                )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            
            {/* Left Column: Input */}
            <div className="lg:col-span-4 space-y-6">
                <FileUpload onDataLoaded={handleDataLoaded} isLoading={isLoading} />
                <RequestForm 
                    onSubmit={handleBuildRequest} 
                    isProcessing={isProcessing} 
                    inventoryCount={inventory.length} 
                />
            </div>

            {/* Right Column: Output */}
            <div className="lg:col-span-8">
                {result ? (
                    <ResultDisplay result={result} fullInventory={inventory} />
                ) : (
                    <div className="h-full min-h-[400px] flex flex-col items-center justify-center bg-white rounded-lg border border-slate-200 border-dashed text-slate-400">
                        {isProcessing ? (
                             <div className="text-center">
                                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
                                <p className="text-slate-600 font-medium">AI đang phân tích kho hàng...</p>
                                <p className="text-sm">Đang quét kho 01.TT.2B và so sánh giá...</p>
                             </div>
                        ) : (
                            <>
                                <Cpu className="w-16 h-16 mb-4 opacity-20" />
                                <p>Nhập thông tin bên trái để bắt đầu build PC</p>
                            </>
                        )}
                    </div>
                )}
            </div>
        </div>
      </main>
    </div>
  );
};

export default App;