import { InventoryItem } from '../types';

declare global {
  interface Window {
    XLSX: any;
  }
}

const parseSingleFile = (file: File): Promise<InventoryItem[]> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        const workbook = window.XLSX.read(data, { type: 'binary' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        
        // Read raw data starting from row 0 to detect headers if needed, 
        // but user specified strict columns, so we map directly.
        const jsonData = window.XLSX.utils.sheet_to_json(worksheet, { header: 'A' });

        const inventory: InventoryItem[] = jsonData
          .slice(1) // Skip header
          .map((row: any) => {
            const warehouse = row['A']?.toString().trim() || '';
            const sku = row['B']?.toString().trim() || ''; // Column B is Product Code (SKU)
            const name = row['C']?.toString().trim() || '';
            
            return {
              warehouseName: warehouse, // Column A is Warehouse Name/Code
              warehouseCode: warehouse, // Use Column A as Code for logic checking
              productName: name,
              productCode: sku,         // Use Column B as Product Code
              quantity: parseInt(row['E']) || 0,
              price: parseInt(row['F']) || 0,
            };
          })
          .filter((item: InventoryItem) => item.productName && item.price > 0 && item.quantity > 0);

        resolve(inventory);
      } catch (error) {
        reject(error);
      }
    };

    reader.onerror = (error) => reject(error);
    reader.readAsBinaryString(file);
  });
};

export const parseExcelFiles = async (files: FileList | File[]): Promise<InventoryItem[]> => {
  const fileArray = Array.from(files);
  const promises = fileArray.map(file => parseSingleFile(file));
  
  try {
    const results = await Promise.all(promises);
    return results.flat();
  } catch (error) {
    throw error;
  }
};