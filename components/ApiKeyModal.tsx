import React, { useState, useEffect } from 'react';
import { X, Key, Save, Trash2, Eye, EyeOff, CheckCircle2 } from 'lucide-react';

interface ApiKeyModalProps {
  isOpen: boolean;
  onClose: () => void;
  apiKey: string;
  setApiKey: (key: string) => void;
}

const ApiKeyModal: React.FC<ApiKeyModalProps> = ({ isOpen, onClose, apiKey, setApiKey }) => {
  const [inputKey, setInputKey] = useState('');
  const [showKey, setShowKey] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setInputKey(apiKey || '');
    }
  }, [isOpen, apiKey]);

  const handleSave = () => {
    if (!inputKey.trim()) return;
    setApiKey(inputKey.trim());
    localStorage.setItem('gemini_api_key', inputKey.trim());
    onClose();
  };

  const handleClear = () => {
    setApiKey('');
    setInputKey('');
    localStorage.removeItem('gemini_api_key');
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-fade-in">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md flex flex-col overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
          <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <Key className="w-5 h-5 text-indigo-600" /> Cấu hình API Key
          </h2>
          <button onClick={onClose} className="p-1 hover:bg-slate-200 rounded-full transition-colors">
            <X className="w-5 h-5 text-slate-500" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="bg-blue-50 p-3 rounded-lg border border-blue-100 text-xs text-blue-800">
             Để sử dụng App, bạn cần có <strong>Google Gemini API Key</strong>. 
             <br />
             <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer" className="text-blue-600 underline font-bold hover:text-blue-800 mt-1 inline-block">
                Lấy API Key miễn phí tại đây &rarr;
             </a>
             <br />
             Key sẽ được lưu vào trình duyệt của bạn (Local Storage).
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Nhập API Key của bạn</label>
            <div className="relative">
                <input 
                    type={showKey ? "text" : "password"}
                    value={inputKey}
                    onChange={(e) => setInputKey(e.target.value)}
                    placeholder="AIzaSy..."
                    className="w-full pl-10 pr-10 py-2.5 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                />
                <Key className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <button 
                    type="button"
                    onClick={() => setShowKey(!showKey)}
                    className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
                >
                    {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
            </div>
          </div>

          {apiKey && (
             <div className="flex items-center gap-2 text-xs text-green-600 font-medium bg-green-50 p-2 rounded">
                <CheckCircle2 className="w-4 h-4" /> Đã lưu Key trong máy.
             </div>
          )}

          <div className="flex gap-3 pt-2">
            <button 
                onClick={handleSave}
                disabled={!inputKey}
                className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white py-2 rounded-lg text-sm font-medium flex items-center justify-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
                <Save className="w-4 h-4" /> Lưu Cấu Hình
            </button>
            {apiKey && (
                <button 
                    onClick={handleClear}
                    className="px-4 py-2 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg text-sm font-medium flex items-center gap-2 transition-colors border border-red-200"
                >
                    <Trash2 className="w-4 h-4" /> Xóa
                </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ApiKeyModal;