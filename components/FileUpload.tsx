import React, { useRef, useState } from 'react';
import { Upload, FileSpreadsheet, X } from 'lucide-react';
import { parseExcelFiles } from '../services/excelService';
import { InventoryItem } from '../types';

interface FileUploadProps {
  onDataLoaded: (data: InventoryItem[]) => void;
  isLoading: boolean;
}

const FileUpload: React.FC<FileUploadProps> = ({ onDataLoaded, isLoading }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [fileNames, setFileNames] = useState<string[]>([]);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files && files.length > 0) {
      setFileNames(Array.from(files).map((f: File) => f.name));
      try {
        const data = await parseExcelFiles(files);
        onDataLoaded(data);
      } catch (error) {
        console.error("Error parsing excel", error);
        alert("Lỗi đọc file Excel. Vui lòng kiểm tra định dạng.");
        setFileNames([]);
      }
    }
  };

  return (
    <div className="space-y-3">
      <div 
        className="border-2 border-dashed border-slate-300 rounded-lg p-6 flex flex-col items-center justify-center bg-white hover:bg-slate-50 transition-colors cursor-pointer text-center relative group"
        onClick={() => !isLoading && fileInputRef.current?.click()}
      >
        <input 
          type="file" 
          ref={fileInputRef} 
          onChange={handleFileChange} 
          accept=".xlsx, .xls" 
          multiple // Allow multiple files
          className="hidden" 
          disabled={isLoading}
        />
        
        <div className="bg-blue-100 p-3 rounded-full mb-3 group-hover:scale-110 transition-transform">
          {isLoading ? (
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          ) : (
            <FileSpreadsheet className="w-8 h-8 text-blue-600" />
          )}
        </div>
        
        <h3 className="text-md font-semibold text-slate-800">Tải lên dữ liệu kho</h3>
        <p className="text-xs text-slate-500 mt-1">
          Chọn 1 hoặc nhiều file Excel (.xlsx) cùng lúc
        </p>
      </div>

      {/* File List Display */}
      {fileNames.length > 0 && (
        <div className="bg-white rounded-md border border-slate-200 p-3">
          <p className="text-xs font-semibold text-slate-500 mb-2 uppercase">File đã chọn:</p>
          <div className="flex flex-wrap gap-2">
            {fileNames.map((name, idx) => (
              <span key={idx} className="inline-flex items-center px-2 py-1 rounded bg-slate-100 text-xs text-slate-700 border border-slate-200">
                {name}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default FileUpload;