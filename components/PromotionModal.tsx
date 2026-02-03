import React, { useState, useEffect } from 'react';
import { X, Plus, Trash2, Calendar, Save, Gift } from 'lucide-react';
import { Promotion } from '../types';

interface PromotionModalProps {
  isOpen: boolean;
  onClose: () => void;
  promotions: Promotion[];
  setPromotions: (promos: Promotion[]) => void;
}

const PromotionModal: React.FC<PromotionModalProps> = ({ isOpen, onClose, promotions, setPromotions }) => {
  const [newContent, setNewContent] = useState('');
  const [newStart, setNewStart] = useState('');
  const [newEnd, setNewEnd] = useState('');

  const handleAdd = () => {
    if (!newContent || !newStart || !newEnd) return;
    
    const newPromo: Promotion = {
      id: Date.now().toString(),
      content: newContent,
      startDate: newStart,
      endDate: newEnd,
      isActive: true
    };
    
    const updated = [...promotions, newPromo];
    setPromotions(updated);
    // Save to local storage
    localStorage.setItem('pc_builder_promotions', JSON.stringify(updated));
    
    setNewContent('');
    setNewStart('');
    setNewEnd('');
  };

  const handleDelete = (id: string) => {
    const updated = promotions.filter(p => p.id !== id);
    setPromotions(updated);
    localStorage.setItem('pc_builder_promotions', JSON.stringify(updated));
  };

  const checkStatus = (start: string, end: string) => {
    const now = new Date().toISOString().split('T')[0];
    if (now < start) return <span className="text-amber-500 text-xs">Sắp diễn ra</span>;
    if (now > end) return <span className="text-red-500 text-xs">Đã kết thúc</span>;
    return <span className="text-green-600 text-xs font-bold">Đang chạy</span>;
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50 rounded-t-xl">
          <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <Gift className="w-5 h-5 text-pink-500" /> Quản Lý Chương Trình Khuyến Mãi (CTKM)
          </h2>
          <button onClick={onClose} className="p-1 hover:bg-slate-200 rounded-full transition-colors">
            <X className="w-5 h-5 text-slate-500" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          
          {/* Add New Section */}
          <div className="bg-blue-50 p-4 rounded-lg border border-blue-100 space-y-3">
            <h3 className="text-sm font-semibold text-blue-800">Thêm CTKM Mới</h3>
            <div>
                <input 
                    type="text" 
                    placeholder="Nội dung khuyến mãi (VD: Mua Main B760 tặng tản nhiệt...)" 
                    className="w-full px-3 py-2 border border-blue-200 rounded text-sm mb-2 focus:ring-2 focus:ring-blue-400 outline-none"
                    value={newContent}
                    onChange={(e) => setNewContent(e.target.value)}
                />
                <div className="flex gap-2">
                    <div className="flex-1">
                        <label className="text-xs text-slate-500 block mb-1">Ngày bắt đầu</label>
                        <input 
                            type="date" 
                            className="w-full px-3 py-2 border border-blue-200 rounded text-sm"
                            value={newStart}
                            onChange={(e) => setNewStart(e.target.value)}
                        />
                    </div>
                    <div className="flex-1">
                        <label className="text-xs text-slate-500 block mb-1">Ngày kết thúc</label>
                        <input 
                            type="date" 
                            className="w-full px-3 py-2 border border-blue-200 rounded text-sm"
                            value={newEnd}
                            onChange={(e) => setNewEnd(e.target.value)}
                        />
                    </div>
                    <div className="flex items-end">
                        <button 
                            onClick={handleAdd}
                            disabled={!newContent || !newStart || !newEnd}
                            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded text-sm font-medium flex items-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            <Plus className="w-4 h-4" /> Thêm
                        </button>
                    </div>
                </div>
            </div>
          </div>

          {/* List Section */}
          <div>
            <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                <Calendar className="w-4 h-4" /> Danh sách CTKM đã lưu
            </h3>
            {promotions.length === 0 ? (
                <p className="text-slate-400 text-sm text-center py-4 italic">Chưa có chương trình nào.</p>
            ) : (
                <div className="space-y-2">
                    {promotions.map((p) => (
                        <div key={p.id} className="bg-white border border-slate-200 p-3 rounded hover:shadow-sm transition-shadow flex justify-between items-start group">
                            <div className="flex-1">
                                <p className="text-sm font-medium text-slate-800">{p.content}</p>
                                <div className="flex items-center gap-3 mt-1">
                                    <span className="text-xs text-slate-500">
                                        {p.startDate.split('-').reverse().join('/')} - {p.endDate.split('-').reverse().join('/')}
                                    </span>
                                    {checkStatus(p.startDate, p.endDate)}
                                </div>
                            </div>
                            <button 
                                onClick={() => handleDelete(p.id)}
                                className="text-slate-300 hover:text-red-500 p-1 transition-colors"
                            >
                                <Trash2 className="w-4 h-4" />
                            </button>
                        </div>
                    ))}
                </div>
            )}
          </div>
        </div>

        <div className="p-4 bg-slate-50 border-t border-slate-200 text-right rounded-b-xl">
            <button onClick={onClose} className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded text-sm font-medium transition-colors">
                Đóng
            </button>
        </div>
      </div>
    </div>
  );
};

export default PromotionModal;