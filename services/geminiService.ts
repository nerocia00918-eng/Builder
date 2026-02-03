import { GoogleGenAI, Type } from "@google/genai";
import { BuildRequest, BuildResult, InventoryItem, Promotion, SearchMode, OptimizationStrategy } from "../types";

// Note: ai instance is now created per request to support dynamic API keys

// --- OPTIMIZATION HELPERS ---

/**
 * Filters inventory to reduce context size sent to AI.
 * UPDATED: Uses specific product code prefixes provided by user logic.
 */
const optimizeInventoryContext = (inventory: InventoryItem[], request: BuildRequest): string => {
  const isPreferredWarehouse = (code: string) => {
    const c = (code || '').toUpperCase();
    return c.includes('01.TT.2B') || c.includes('BT') || c.includes('TBA');
  };

  // Helper to categorize items based on strict user rules
  const getItemCategory = (item: InventoryItem): string | null => {
    const code = item.productCode.toLowerCase();
    const name = item.productName.toLowerCase();

    // 1. PSU (Nguồn): Code starts with 'p.' OR name has 'nguon'/'psu'
    if (code.startsWith('p.') || name.includes('nguon') || name.includes('psu')) return 'psu';

    // 2. VGA: Code starts with 'v.' OR name has 'vga'/'card'
    if (code.startsWith('v.') || name.includes('vga') || name.includes('card man hinh')) return 'vga';

    // 3. CPU:
    // Intel: Code starts with 'i.' (i3., i5., i7.)
    // AMD: Code starts with 'a.r'
    if (code.startsWith('i.') || code.startsWith('a.r') || name.includes('cpu') || name.includes('vi xu ly')) return 'cpu';

    // 4. Mainboard: Often has keywords
    if (name.includes('main') || name.includes('bo mach')) return 'main';

    // 5. RAM
    if (name.includes('ram ') || name.includes('ddr4') || name.includes('ddr5')) return 'ram';

    // 6. SSD/HDD
    if (name.includes('ssd') || name.includes('hdd') || name.includes('o cung')) return 'ssd';

    // 7. Case
    if (name.includes('case') || name.includes('vo may')) return 'case';
    
    // 8. Screen
    if (name.includes('man hinh') || name.includes('monitor') || name.includes('lcd')) return 'screen';

    // 9. Laptop
    if (code.startsWith('l.') || name.includes('laptop') || name.includes('macbook')) return 'laptop';

    return 'other';
  };

  // Keywords for fallback filtering within categories
  const keywords: Record<string, string[]> = {
    cpu: ['cpu', 'core', 'ryzen', 'i3', 'i5', 'i7', 'i9', '5600', '12400', '13400', '14400'],
    main: ['main', 'b760', 'b660', 'z790', 'h610', 'a520', 'b550', 'b650', 'x670'],
    vga: ['vga', 'rtx', 'gtx', 'rx', 'card'],
    ram: ['ram', 'ddr4', 'ddr5', '8gb', '16gb', '32gb'],
    ssd: ['ssd', 'hdd', 'nvme', 'sata'],
    psu: ['nguon', 'psu', 'w'],
    case: ['case', 'vo may'],
    laptop: ['laptop', 'notebook', 'macbook'],
    screen: ['man hinh', 'monitor', 'lcd'],
    other: []
  };

  // Adjust detailed filtering based on user preferences
  if (request.platformPreference === 'intel') {
      keywords.cpu = ['i3', 'i5', 'i7', 'i9', 'intel', '12', '13', '14']; // 12th, 13th, 14th gen
  } else if (request.platformPreference === 'amd') {
      keywords.cpu = ['ryzen', 'amd', 'a.r', '5000', '7000', '8000'];
  }

  let relevantItems: InventoryItem[] = [];

  // Helper to score relevance
  const scoreItem = (item: InventoryItem): number => {
    let score = 0;
    // Priority 1: Stock in preferred warehouse
    if (isPreferredWarehouse(item.warehouseCode) && item.quantity > 0) score += 100;
    // Priority 2: In stock elsewhere
    else if (item.quantity > 0) score += 50;
    
    // De-prioritize very expensive items relative to budget (heuristic)
    if (item.price > request.budget * 0.8 && request.mode === SearchMode.PC_BUILD) score -= 50;

    return score;
  };

  if (request.mode === SearchMode.LAPTOP) {
    relevantItems = inventory.filter(i => getItemCategory(i) === 'laptop');
    // Further filter by brand if needed
    if (request.laptopBrand) {
        relevantItems = relevantItems.filter(i => i.productName.toLowerCase().includes(request.laptopBrand!.toLowerCase()));
    }
  } else if (request.mode === SearchMode.COMPONENT) {
     const searchStr = (request.componentType || '').toLowerCase();
     relevantItems = inventory.filter(i => 
         i.productName.toLowerCase().includes(searchStr) || 
         i.productCode.toLowerCase().includes(searchStr)
     );
  } else {
    // PC_BUILD or SMART_MATCH
    const categories = ['cpu', 'main', 'vga', 'ram', 'ssd', 'psu', 'case', 'screen'];
    const categorizedItems: Record<string, InventoryItem[]> = {};
    categories.forEach(cat => categorizedItems[cat] = []);
    
    // Categorize all items
    inventory.forEach(item => {
        const cat = getItemCategory(item);
        if (cat && categorizedItems[cat]) {
            categorizedItems[cat].push(item);
        }
    });

    // Pick top items per category
    Object.keys(categorizedItems).forEach(cat => {
      const limit = (cat === 'vga' || cat === 'main' || cat === 'cpu') ? 80 : 40; // Increase limit for core components to ensure finding compatible parts
      
      const sorted = categorizedItems[cat]
        .map(i => ({ item: i, score: scoreItem(i) }))
        .sort((a, b) => b.score - a.score)
        .slice(0, limit); 
      
      relevantItems.push(...sorted.map(x => x.item));
    });
  }

  // Final Format
  return relevantItems.map(i => 
    `${i.warehouseName}|${i.productCode}|${i.productName}|${i.quantity}|${i.price}`
  ).join('\n');
};


export const generatePCBuild = async (
  request: BuildRequest,
  inventory: InventoryItem[],
  promotions: Promotion[],
  apiKey: string 
): Promise<BuildResult> => {
  
  if (!apiKey) {
      throw new Error("API Key is missing. Please configure it in settings.");
  }

  // Initialize AI with the provided key
  const ai = new GoogleGenAI({ apiKey: apiKey });

  // 1. Optimize Inventory Context
  const inventoryCSV = optimizeInventoryContext(inventory, request);

  // 2. Prepare Promo Context
  const today = new Date().toISOString().split('T')[0];
  const internalPromos = promotions
    .filter(p => p.isActive && p.startDate <= today && p.endDate >= today)
    .map(p => `- ${p.content} (Hết hạn: ${p.endDate})`)
    .join('\n');
  
  const externalPromoContext = request.promoContext ? `
  KHÁCH HÀNG CUNG CẤP THÔNG TIN KHUYẾN MÃI:
  "${request.promoContext}"
  ` : "";

  // 3. Define Strategy Prompt
  const strategyPrompt = request.optimizationStrategy === OptimizationStrategy.SPEED 
    ? `ƯU TIÊN TỐC ĐỘ: Bằng mọi giá phải lấy hàng ở kho '01.TT.2B', 'BT', 'Tba' nếu có SL > 0. Chỉ lấy kho khác nếu kho ưu tiên HẾT SẠCH.`
    : `ƯU TIÊN GIÁ: Nếu kho khác (như 64) rẻ hơn kho ưu tiên đáng kể (>50k), hãy đề xuất kho rẻ hơn và ghi chú "Kéo hàng để tiết kiệm".`;

  let modeInstruction = "";
  if (request.mode === SearchMode.LAPTOP) {
    modeInstruction = `CHẾ ĐỘ TÌM LAPTOP: Tìm laptop phù hợp nhu cầu "${request.usage}" và thương hiệu "${request.laptopBrand || 'Bất kỳ'}".`;
  } else if (request.mode === SearchMode.COMPONENT) {
    modeInstruction = `CHẾ ĐỘ MUA LẺ: Tìm linh kiện "${request.componentType}".`;
  } else if (request.mode === SearchMode.SMART_MATCH) {
    modeInstruction = `CHẾ ĐỘ THÔNG MINH (Smart Match): 
    - Phân tích HÌNH ẢNH hoặc VĂN BẢN người dùng cung cấp.
    - Trích xuất cấu hình mong muốn và tìm sản phẩm tương ứng trong kho.
    - QUAN TRỌNG: Nếu cấu hình người dùng gửi thiếu NGUỒN hoặc VGA RỜI, hãy kiểm tra xem họ có cần không (Gaming cần VGA rời, Văn phòng dùng iGPU ok).`;
  } else {
    modeInstruction = `CHẾ ĐỘ BUILD PC (QUAN TRỌNG): 
    Bạn phải chọn ĐẦY ĐỦ 7 món linh kiện sau (Không được thiếu Nguồn hay VGA nếu nhu cầu cần):
    1. CPU (${request.platformPreference !== 'auto' ? request.platformPreference.toUpperCase() : 'Intel hoặc AMD'})
    2. MAINBOARD (Đúng Socket)
    3. RAM (Đúng chuẩn DDR4/DDR5)
    4. SSD 
    5. VGA (${request.gpuPreference !== 'auto' ? request.gpuPreference.toUpperCase() : 'Tùy nhu cầu'}. Nếu Gaming/Đồ họa BẮT BUỘC có VGA rời mã bắt đầu bằng 'V.').
    6. PSU (Nguồn: BẮT BUỘC CÓ. Mã bắt đầu bằng 'P.'. Phải đủ công suất).
    7. CASE`;
  }

  // Handle Dual Storage
  const secondaryStorageInstruction = request.needsSecondaryStorage 
    ? `YÊU CẦU ĐẶC BIỆT: Khách cần lắp thêm ổ cứng thứ 2. Hãy chọn thêm 1 SSD hoặc HDD.`
    : "";

  const prompt = `
    Bạn là Chuyên gia Kỹ thuật Phần cứng PC.

    ### 1. NHIỆM VỤ
    ${modeInstruction}
    ${secondaryStorageInstruction}
    
    Ngân sách: ${request.budget.toLocaleString('vi-VN')} VND.
    Nhu cầu: ${request.usage}
    Game/App: ${request.targetSoftware || "Không có"}
    
    ### 2. HƯỚNG DẪN GIẢI MÃ MÃ SẢN PHẨM (QUAN TRỌNG ĐỂ CHỌN ĐÚNG)
    Trong danh sách kho hàng, Mã sản phẩm (Cột 2) tuân theo quy tắc sau:
    
    - **NGUỒN (PSU)**: Mã luôn bắt đầu bằng **'P.'**. 
      + Số trong mã thường chỉ công suất.
      + Ví dụ: 'P.Acer.AC550...' -> Nguồn Acer 550W.
      + Ví dụ: 'P.XMT.THOR.T650...' -> Nguồn Xigmatek Thor 650W.
      + Ví dụ: 'P.SF.Zillion.Bronze.DB750' -> Nguồn SuperFlower 750W.
    
    - **VGA (Card màn hình)**: Mã luôn bắt đầu bằng **'V.'**.
      + Ví dụ: 'V.3050.6G.GG...' -> Card RTX 3050 6GB Gigabyte.
      + Ví dụ: 'V.1660...' -> GTX 1660.
    
    - **CPU**:
      + Intel bắt đầu bằng **'i.'** (i3., i5., i7...).
      + AMD bắt đầu bằng **'a.r'**.

    ### 3. QUY TẮC TƯƠNG THÍCH (BẮT BUỘC)
    - **Nguồn (PSU)**: 
       + Phải chọn sản phẩm có mã bắt đầu bằng 'P.'.
       + Dựa vào số trong mã để đoán công suất (550, 650, 750...).
       + RTX 3060/4060 -> Cần nguồn mã có số >= 550 hoặc 600.
       + RTX 3080/4070 -> Cần nguồn mã có số >= 750.
    - **VGA**:
       + Nếu chơi Game/Đồ họa nặng: BẮT BUỘC chọn mã bắt đầu bằng 'V.'.
       + Nếu chỉ văn phòng: Có thể dùng iGPU của CPU (nếu CPU có).
    - **RAM & Main**: Main DDR4 không cắm được RAM DDR5.

    ### 4. CHIẾN LƯỢC KHO
    ${strategyPrompt}

    ### 5. PHÂN TÍCH HIỆU NĂNG
    Ước lượng FPS và khả năng làm việc cho: ${request.targetSoftware || "Nhu cầu chung"}.

    ### 6. DỮ LIỆU KHO KHẢ DỤNG
    (Format: Kho|Mã|Tên|SL|Giá)
    \`\`\`csv
    ${inventoryCSV} 
    \`\`\`

    **OUTPUT JSON FORMAT:**
    {
      "mode": "${request.mode}",
      "components": [ ... ],
      "totalPrice": number,
      "compatibilityAnalysis": "Giải thích rõ tại sao chọn Nguồn này (dựa trên mã P... bao nhiêu W) và VGA này.",
      "performanceAnalysis": [ ... ],
      "analysis": "...",
      "warnings": ["Cảnh báo nếu thiếu linh kiện bắt buộc (VD: Build Gaming mà thiếu VGA rời)"],
      "appliedPromotions": ["..."]
    }
  `;

  const parts: any[] = [];
  
  if (request.requirementsImage) {
    const base64Data = request.requirementsImage.split(',')[1];
    parts.push({
        inlineData: {
            mimeType: "image/png", 
            data: base64Data
        }
    });
    parts.push({ text: "HÃY PHÂN TÍCH ẢNH CẤU HÌNH NGƯỜI DÙNG GỬI. Chú ý các mã sản phẩm trong ảnh để tìm hàng tương đương trong kho." });
  }
  
  parts.push({ text: prompt });

  const tools = request.promoContext && request.promoContext.startsWith('http') 
    ? [{googleSearch: {}}] 
    : [];

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: { parts: parts }, 
    config: {
      tools: tools,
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
                warehouseName: { type: Type.STRING },
                quantity: { type: Type.NUMBER },
                price: { type: Type.NUMBER },
                reason: { type: Type.STRING },
                transferInfo: { type: Type.STRING },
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
              required: ["componentType", "productName", "productCode", "warehouseCode", "quantity", "price", "reason"]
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
        }
      }
    }
  });

  if (response.text) {
    const parsed = JSON.parse(response.text) as BuildResult;
    return {
        ...parsed,
        components: parsed.components || [],
        warnings: parsed.warnings || [],
        questions: parsed.questions || [],
        appliedPromotions: parsed.appliedPromotions || [],
        performanceAnalysis: parsed.performanceAnalysis || []
    };
  }
  
  throw new Error("AI Error");
};
