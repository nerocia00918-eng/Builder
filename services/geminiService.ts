import { GoogleGenAI, Type } from "@google/genai";
import { BuildRequest, BuildResult, InventoryItem, Promotion, SearchMode, OptimizationStrategy, BuildComponent, SwapValidationResult } from "../types";

const MAX_ITEMS_PER_CATEGORY = 40; // Strict limit to prevent JSON overflow error

/**
 * Filters inventory to reduce context size sent to AI.
 */
const optimizeInventoryContext = (inventory: InventoryItem[], request: BuildRequest): string => {
  // Define preferred warehouses based on request
  const getPreferredWarehouses = (): string[] => {
      if (request.warehouseStrategy === 'custom' && request.warehousePriorities) {
          return request.warehousePriorities.filter(p => p !== '');
      }
      return ['01.TT.2B', 'BT', 'TBA']; 
  };

  const priorityWarehouses = getPreferredWarehouses();
  const fixedCodes = (request.fixedProductCodes || '').split(',').map(c => c.trim().toLowerCase()).filter(c => c);
  const totalBudget = request.budget || 15000000;

  // Helper to categorize items based on User's Specific Coding Rules
  const getItemCategory = (item: InventoryItem): string | null => {
    const code = (item.productCode || '').toLowerCase().trim();
    const name = (item.productName || '').toLowerCase();
    
    // Always include fixed items regardless of category limit logic later
    if (fixedCodes.some(fc => code.includes(fc))) return 'fixed';

    // --- USER DEFINED RULES (STRICT PRIORITY) ---

    // 1. LAPTOP & PRE-BUILT
    if (code.startsWith('lt.')) return 'laptop';       // Lt. -> Laptop
    if (code.startsWith('mb.')) return 'prebuilt_pc';  // MB. -> Máy bộ (PC lắp sẵn)

    // 2. CORE COMPONENTS
    if (code.startsWith('m.')) return 'main';          // M. -> Mainboard
    
    // CPU: Intel (i3, i5, i7, i9, iu) & AMD (A.R)
    if (code.startsWith('i3.') || code.startsWith('i5.') || code.startsWith('i7.') || code.startsWith('i9.') || code.startsWith('iu') || code.startsWith('a.r')) return 'cpu';
    
    // VGA
    if (code.startsWith('v.')) return 'vga';           // V. -> VGA

    // RAM (R3=DDR3, R4=DDR4, R5=DDR5)
    if (code.startsWith('r3.') || code.startsWith('r4.') || code.startsWith('r5.')) return 'ram';

    // STORAGE
    if (code.startsWith('ss.')) return 'ssd';          // SS. -> SSD
    if (code.startsWith('h.')) return 'hdd';           // H. -> HDD

    // POWER & CASE
    if (code.startsWith('p.')) return 'psu';           // P. -> Nguồn
    if (code.startsWith('ca.')) return 'case';         // Ca. -> Case

    // MONITOR (Screen)
    // Note: Must be checked AFTER 'lt.' because 'lt.' starts with 'l.'
    if (code.startsWith('l.')) return 'screen';        // L. -> Màn hình

    // COOLING
    if (code.startsWith('f.cp')) return 'cooling_cpu'; // F.cp -> Tản CPU
    if (code.startsWith('f.ca')) return 'cooling_case';// F.ca -> Fan Case
    if (code.startsWith('ktn.')) return 'thermal_paste'; // ktn. -> Keo tản nhiệt

    // PERIPHERALS & ACCESSORIES
    if (code.startsWith('hp.')) return 'headphone';    // HP. -> Tai nghe
    if (code.startsWith('lo.')) return 'speaker';      // Lo. -> Loa
    if (code.startsWith('mi.')) return 'printer';      // MI. -> Máy in
    if (code.startsWith('mo.')) return 'mouse';        // Mo. -> Chuột
    if (code.startsWith('mp')) return 'mousepad';      // Mp -> Lót chuột
    if (code.startsWith('kb')) return 'keyboard';      // KB -> Bàn phím

    // CONNECTIVITY
    if (code.startsWith('rt')) return 'router';        // RT -> Router
    if (code.startsWith('sw')) return 'switch';        // SW -> Switch
    if (code.startsWith('cap.')) return 'cable';       // cap. -> Cable
    if (code.startsWith('u.')) return 'usb';           // u. -> USB
    if (code.startsWith('tn.')) return 'memory_card';  // TN. -> Thẻ nhớ

    // --- FALLBACK FOR OLD CODES OR MISSING PREFIXES ---
    if (code.startsWith('rtx') || code.startsWith('gtx')) return 'vga';
    if (name.includes('laptop')) return 'laptop';
    if (name.includes('cpu') || name.includes('vi xu ly')) return 'cpu';
    if (name.includes('mainboard') || name.includes('bo mach')) return 'main';
    
    return 'other';
  };

  let relevantItems: InventoryItem[] = [];

  // BUDGET ALLOCATION LOGIC (TARGET PRICES)
  const targetGpuPrice = request.mode === SearchMode.PC_BUILD ? totalBudget * 0.4 : 0;
  const targetCpuPrice = request.mode === SearchMode.PC_BUILD ? totalBudget * 0.2 : 0;

  // Scoring Logic
  const scoreItem = (item: InventoryItem, category: string): number => {
    let score = 0;
    const warehouseCode = (item.warehouseCode || '').toUpperCase();
    
    // 1. Warehouse Priority
    if (request.warehouseStrategy === 'custom') {
        const pIndex = priorityWarehouses.findIndex(p => warehouseCode === p.toUpperCase());
        if (pIndex !== -1) score += 200 - (pIndex * 50); 
        else score += 10;
    } else {
        if (priorityWarehouses.some(p => warehouseCode.includes(p))) score += 100;
        else score += 50;
    }

    // 2. Price Matching Logic
    if (request.mode === SearchMode.PC_BUILD) {
        if (category === 'vga' && targetGpuPrice > 0) {
            const priceDiff = Math.abs(item.price - targetGpuPrice);
            if (priceDiff < targetGpuPrice * 0.6) score += 1000;
            if (totalBudget > 25000000 && item.price < 5000000) score -= 2000;
        }
        if (category === 'cpu' && targetCpuPrice > 0) {
            const priceDiff = Math.abs(item.price - targetCpuPrice);
            if (priceDiff < targetCpuPrice * 0.6) score += 500;
        }
    }

    // 3. Platform/RAM Filtering
    const nameLower = (item.productName || '').toLowerCase();
    const codeLower = (item.productCode || '').toLowerCase();

    if (request.platformPreference === 'intel' && (nameLower.includes('amd') || codeLower.startsWith('a.r'))) score -= 1000;
    if (request.platformPreference === 'amd' && (nameLower.includes('intel') || codeLower.startsWith('i'))) score -= 1000;
    
    // Check RAM DDR4/DDR5 based on user prefix
    if (request.ramPreference === 'ddr4') {
        if (codeLower.startsWith('r5.')) score -= 2000; // Hard penalize DDR5
        if (codeLower.startsWith('r4.')) score += 500;
    }
    if (request.ramPreference === 'ddr5') {
        if (codeLower.startsWith('r4.') || codeLower.startsWith('r3.')) score -= 2000;
        if (codeLower.startsWith('r5.')) score += 500;
    }

    // 4. Quantity Bonus
    if (item.quantity > 0) score += 50;
    
    return score;
  };

  if (request.mode === SearchMode.LAPTOP) {
    relevantItems = inventory.filter(i => getItemCategory(i) === 'laptop');
    if (request.laptopBrand) {
        relevantItems = relevantItems.filter(i => (i.productName || '').toLowerCase().includes(request.laptopBrand!.toLowerCase()));
    }
  } else if (request.mode === SearchMode.COMPONENT) {
     const searchStr = (request.componentType || '').toLowerCase();
     relevantItems = inventory.filter(i => (i.productName || '').toLowerCase().includes(searchStr));
  } else {
    // Categorize
    const categorizedItems: Record<string, InventoryItem[]> = {};
    inventory.forEach(item => {
        const cat = getItemCategory(item);
        if (cat) {
            if (!categorizedItems[cat]) categorizedItems[cat] = [];
            categorizedItems[cat].push(item);
        }
    });

    // Ensure fixed items are always included
    if (categorizedItems['fixed']) {
        relevantItems.push(...categorizedItems['fixed']);
    }

    // Pick top items per category
    Object.keys(categorizedItems).forEach(cat => {
      if (cat === 'fixed') return;
      
      const sorted = categorizedItems[cat]
        .map(i => ({ item: i, score: scoreItem(i, cat) }))
        .sort((a, b) => b.score - a.score)
        .slice(0, MAX_ITEMS_PER_CATEGORY); // Strict Limit
      
      relevantItems.push(...sorted.map(x => x.item));
    });
  }

  // Remove duplicates and format
  return Array.from(new Set(relevantItems)).map(i => 
    `${i.warehouseName}|${i.productCode}|${i.productName}|${i.quantity}|${i.price}`
  ).join('\n');
};

export const generatePCBuild = async (
  request: BuildRequest,
  inventory: InventoryItem[],
  promotions: Promotion[],
  apiKey: string 
): Promise<BuildResult> => {
  
  if (!apiKey) throw new Error("API Key is missing.");

  const ai = new GoogleGenAI({ apiKey: apiKey });
  const inventoryCSV = optimizeInventoryContext(inventory, request);
  const fixedCodes = request.fixedProductCodes ? `CÁC MÃ BẮT BUỘC PHẢI DÙNG (CỐ ĐỊNH): ${request.fixedProductCodes}` : "";
  const ramPref = request.ramPreference !== 'auto' ? `YÊU CẦU RAM: ${request.ramPreference.toUpperCase()}` : "";
  const customRules = request.customProductRules ? `ĐỊNH NGHĨA MÃ SẢN PHẨM CỦA NGƯỜI DÙNG: ${request.customProductRules}` : "";

  // Strategy Text
  let strategyPrompt = "";
  if (request.warehouseStrategy === 'custom') {
      const p = request.warehousePriorities.filter(x => x);
      strategyPrompt = `Ưu tiên kho theo thứ tự: ${p.join(' > ')}. Nếu hết hàng ở kho 1, tìm kho kế tiếp và báo "Điều chuyển".`;
  } else {
      strategyPrompt = `Ưu tiên kho có giá tốt nhất và sẵn hàng.`;
  }

  const systemInstruction = `
    Bạn là API build PC (Chuyên gia phần cứng).
    NHIỆM VỤ: Trả về JSON cấu hình máy tính từ kho hàng, tối ưu hóa hiệu năng trên giá thành.

    QUY TẮC PHÂN BỔ NGÂN SÁCH:
    1. Tổng ngân sách là: ${request.budget.toLocaleString()} VND.
    2. Với PC Gaming/Đồ họa (>20 triệu): VGA chiếm 35-45%, CPU chiếm 15-20%.

    ĐỊNH NGHĨA MÃ SẢN PHẨM (BẮT BUỘC TUÂN THỦ):
    - Lt. = Laptop (Máy tính xách tay)
    - L. = Monitor (Màn hình)
    - M. = Mainboard (Bo mạch chủ)
    - V. = VGA (Card màn hình)
    - I3./I5./I7./I9./iu = CPU Intel
    - A.R = CPU AMD
    - R3. = RAM DDR3 | R4. = RAM DDR4 | R5. = RAM DDR5
    - SS. = SSD | H. = HDD
    - P. = Nguồn (PSU) | Ca. = Vỏ case
    - F.cp = Tản nhiệt CPU | F.ca = Fan Case
    - Mo. = Chuột | KB = Phím | HP. = Tai nghe | Lo. = Loa
    - MB. = Máy bộ (Pre-built PC)

    HƯỚNG DẪN GHÉP LINH KIỆN:
    1. CPU Intel (I...) cần Mainboard hỗ trợ (M...). Chú ý Socket.
    2. CPU AMD (A.R) cần Mainboard AMD.
    3. Mã R4. chỉ lắp được Main DDR4. Mã R5. chỉ lắp được Main DDR5.
    4. Nếu khách cần Laptop, CHỈ tìm mã bắt đầu bằng "Lt.".
    5. ${customRules}

    YÊU CẦU OUTPUT:
    1. Output JSON thuần túy.
    2. Dữ liệu (Mã, Tên, Giá) chính xác 100% từ CSV.
    3. ${fixedCodes ? 'ƯU TIÊN TUYỆT ĐỐI CÁC MÃ CỐ ĐỊNH NGƯỜI DÙNG ĐÃ NHẬP.' : ''}
    4. ${ramPref}
  `;

  const userPrompt = `
    YÊU CẦU:
    - Loại: ${request.mode}
    - Ngân sách: ${request.budget} VND
    - Nhu cầu: ${request.usage}
    - ${fixedCodes}
    - ${strategyPrompt}
    
    KHO HÀNG (CSV):
    \`\`\`csv
    ${inventoryCSV}
    \`\`\`
  `;

  const parts: any[] = [{ text: userPrompt }];
  if (request.requirementsImage) {
    const base64Data = request.requirementsImage.split(',')[1];
    parts.unshift({ inlineData: { mimeType: "image/png", data: base64Data } });
  }

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: { parts: parts }, 
    config: {
      systemInstruction: systemInstruction,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          mode: { type: Type.STRING },
          components: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                componentType: { type: Type.STRING },
                productName: { type: Type.STRING },
                productCode: { type: Type.STRING },
                warehouseCode: { type: Type.STRING },
                quantity: { type: Type.NUMBER },
                price: { type: Type.NUMBER },
                reason: { type: Type.STRING },
                transferInfo: { type: Type.STRING },
                isFixed: { type: Type.BOOLEAN },
                alternatives: {
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT,
                        properties: {
                            productName: { type: Type.STRING },
                            productCode: { type: Type.STRING },
                            warehouseCode: { type: Type.STRING },
                            quantity: { type: Type.NUMBER },
                            price: { type: Type.NUMBER },
                            reason: { type: Type.STRING },
                            transferInfo: { type: Type.STRING }
                        }
                    }
                }
              },
              required: ["componentType", "productName", "productCode", "warehouseCode", "quantity", "price"]
            }
          },
          totalPrice: { type: Type.NUMBER },
          analysis: { type: Type.STRING },
          compatibilityAnalysis: { type: Type.STRING },
          performanceAnalysis: {
             type: Type.ARRAY,
             items: {
                type: Type.OBJECT,
                properties: {
                    softwareName: { type: Type.STRING },
                    estimatedPerformance: { type: Type.STRING },
                    upgradeSuggestion: { type: Type.STRING }
                }
             }
          },
          warnings: { type: Type.ARRAY, items: { type: Type.STRING } },
          questions: { type: Type.ARRAY, items: { type: Type.STRING } },
          appliedPromotions: { type: Type.ARRAY, items: { type: Type.STRING } }
        },
        required: ["components", "totalPrice"]
      }
    }
  });

  if (response.text) {
    let jsonText = response.text.trim();
    if (jsonText.startsWith('```json')) jsonText = jsonText.replace(/^```json\s*/, "").replace(/\s*```$/, "");
    else if (jsonText.startsWith('```')) jsonText = jsonText.replace(/^```\s*/, "").replace(/\s*```$/, "");

    try {
        const parsed = JSON.parse(jsonText) as BuildResult;
        return {
            ...parsed,
            components: (parsed.components || []).map(c => ({
                ...c,
                reason: c.reason || '', 
                warehouseCode: c.warehouseCode || '',
                productCode: c.productCode || '',
                productName: c.productName || '',
                alternatives: c.alternatives || []
            })),
            warnings: parsed.warnings || [],
            questions: parsed.questions || [],
            appliedPromotions: parsed.appliedPromotions || [],
            performanceAnalysis: parsed.performanceAnalysis || []
        };
    } catch (e) {
        console.error("JSON Parse Error", e, jsonText.substring(0, 100) + "...");
        throw new Error("Lỗi xử lý dữ liệu từ AI. Vui lòng thử lại.");
    }
  }
  
  throw new Error("No response from AI");
};

export const validateComponentSwap = async (
  currentComponents: BuildComponent[],
  newProductCode: string,
  inventory: InventoryItem[],
  apiKey: string
): Promise<SwapValidationResult> => {
  
  if (!apiKey) throw new Error("Missing API Key");

  // Find item
  const matchingItems = inventory.filter(i => (i.productCode || '').toLowerCase().includes((newProductCode || '').toLowerCase().trim()));
  
  if (matchingItems.length === 0) {
    throw new Error(`Không tìm thấy mã "${newProductCode}".`);
  }

  // Pick best stock
  const newItem = matchingItems.sort((a, b) => b.quantity - a.quantity)[0];
  const ai = new GoogleGenAI({ apiKey: apiKey });

  // Limited context for swap validation to avoid overflow
  const currentBuildDesc = currentComponents.map(c => 
    `- ${c.componentType}: ${c.productName} (${c.productCode})`
  ).join('\n');

  const prompt = `
    Kiểm tra thay thế linh kiện:
    MỚI: ${newItem.productName} (${newItem.productCode}) - Giá: ${newItem.price}
    CŨ (Đang build):
    ${currentBuildDesc}

    HƯỚNG DẪN MÃ SẢN PHẨM:
    - R4. là Ram DDR4 (chỉ chạy Main DDR4). R5. là Ram DDR5.
    - M. là Mainboard. I... là CPU Intel. A.R là CPU AMD.
    - P. là Nguồn. Ca. là Case. V. là VGA.

    NHIỆM VỤ:
    1. Kiểm tra tương thích (Socket, PSU, Kích thước case, Ram DDR4/5).
    2. Nếu KHÔNG tương thích, hãy gợi ý mã sản phẩm khác (nếu biết) trong trường 'suggestion'.
  `;

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: { parts: [{ text: prompt }] },
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          isCompatible: { type: Type.BOOLEAN },
          warning: { type: Type.STRING },
          suggestion: { type: Type.STRING }
        }
      }
    }
  });

  const result = JSON.parse(response.text || '{}');

  // Strict Type Deduction based on User Rules
  let type = "OTHER";
  const c = (newItem.productCode || '').toLowerCase();
  
  if(c.startsWith('lt.')) type = "LAPTOP";
  else if(c.startsWith('mb.')) type = "PREBUILT_PC";
  else if(c.startsWith('m.')) type = "MAINBOARD";
  else if(c.startsWith('v.')) type = "VGA";
  else if(c.startsWith('i') || c.startsWith('a.r')) type = "CPU";
  else if(c.startsWith('r3.') || c.startsWith('r4.') || c.startsWith('r5.')) type = "RAM";
  else if(c.startsWith('ss.') || c.startsWith('h.')) type = "STORAGE";
  else if(c.startsWith('p.')) type = "PSU";
  else if(c.startsWith('ca.')) type = "CASE";
  else if(c.startsWith('l.')) type = "MONITOR";
  else if(c.startsWith('f.')) type = "COOLING";
  else if(c.startsWith('mi.')) type = "PRINTER";
  else if(c.startsWith('mo.') || c.startsWith('kb') || c.startsWith('hp.') || c.startsWith('mp')) type = "PERIPHERAL";

  return {
    updatedComponent: {
      componentType: type,
      productName: newItem.productName,
      productCode: newItem.productCode,
      warehouseCode: newItem.warehouseCode,
      warehouseName: newItem.warehouseName,
      quantity: 1,
      price: newItem.price,
      reason: "Thay thế thủ công",
      transferInfo: "",
      alternatives: []
    },
    validationNote: result.warning,
    isCompatible: result.isCompatible,
    suggestion: result.suggestion
  };
};
