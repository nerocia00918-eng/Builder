import { GoogleGenAI, Type } from "@google/genai";
import { BuildRequest, BuildResult, InventoryItem, Promotion, SearchMode, OptimizationStrategy } from "../types";

// Note: ai instance is now created per request to support dynamic API keys

// --- OPTIMIZATION HELPERS ---

/**
 * Filters inventory to reduce context size sent to AI.
 */
const optimizeInventoryContext = (inventory: InventoryItem[], request: BuildRequest): string => {
  const isPreferredWarehouse = (code: string) => {
    const c = (code || '').toUpperCase();
    return c.includes('01.TT.2B') || c.includes('BT') || c.includes('TBA');
  };

  const keywords: Record<string, string[]> = {
    cpu: ['cpu', 'core', 'ryzen', 'i3', 'i5', 'i7', 'i9'],
    main: ['main', 'b760', 'b660', 'z790', 'h610', 'a520', 'b550', 'b650', 'x670'],
    vga: ['vga', 'rtx', 'gtx', 'rx', 'card'],
    ram: ['ram', 'ddr4', 'ddr5', '8gb', '16gb', '32gb'],
    ssd: ['ssd', 'hdd', 'nvme', 'sata'],
    psu: ['nguon', 'psu', 'w'],
    case: ['case', 'vo may'],
    laptop: ['laptop', 'notebook', 'macbook'],
    screen: ['man hinh', 'monitor', 'lcd'],
    gear: ['chuot', 'phim', 'mouse', 'keyboard', 'tai nghe']
  };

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
    relevantItems = inventory.filter(i => 
      keywords.laptop.some(k => i.productName.toLowerCase().includes(k)) && 
      (request.laptopBrand ? i.productName.toLowerCase().includes(request.laptopBrand.toLowerCase()) : true)
    );
  } else if (request.mode === SearchMode.COMPONENT) {
     const searchStr = (request.componentType || '').toLowerCase();
     relevantItems = inventory.filter(i => i.productName.toLowerCase().includes(searchStr));
  } else {
    // PC_BUILD or SMART_MATCH
    // Optimization: Group by category and take top 30 scored items per category.
    const categories = ['cpu', 'main', 'vga', 'ram', 'ssd', 'psu', 'case', 'screen'];
    const categorizedItems: Record<string, InventoryItem[]> = {};

    categories.forEach(cat => categorizedItems[cat] = []);
    
    // Single pass categorization
    inventory.forEach(item => {
      const name = item.productName.toLowerCase();
      for (const cat of categories) {
        if (keywords[cat].some(k => name.includes(k))) {
          categorizedItems[cat].push(item);
          break; // Assigned to one category
        }
      }
    });

    // Pick top items per category
    Object.keys(categorizedItems).forEach(cat => {
      const sorted = categorizedItems[cat]
        .map(i => ({ item: i, score: scoreItem(i) }))
        .sort((a, b) => b.score - a.score) // High score first
        .slice(0, 30); // Take top 30 candidates per component
      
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
  apiKey: string // Added apiKey parameter
): Promise<BuildResult> => {
  
  if (!apiKey) {
      throw new Error("API Key is missing. Please configure it in settings.");
  }

  // Initialize AI with the provided key
  const ai = new GoogleGenAI({ apiKey: apiKey });

  // 1. Optimize Inventory Context (Crucial for Speed)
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
    ? `ƯU TIÊN TỐC ĐỘ (SPEED): Bằng mọi giá phải lấy hàng ở kho '01.TT.2B', 'BT', 'Tba' nếu có SL > 0. Chỉ lấy kho khác nếu kho ưu tiên HẾT SẠCH.`
    : `ƯU TIÊN GIÁ (PRICE): Nếu kho khác (như 64) rẻ hơn kho ưu tiên đáng kể (>50k), hãy đề xuất kho rẻ hơn và ghi chú "Kéo hàng để tiết kiệm".`;

  let modeInstruction = "";
  if (request.mode === SearchMode.LAPTOP) {
    modeInstruction = `CHẾ ĐỘ TÌM LAPTOP: Tìm laptop phù hợp nhu cầu "${request.usage}" và thương hiệu "${request.laptopBrand || 'Bất kỳ'}".`;
  } else if (request.mode === SearchMode.COMPONENT) {
    modeInstruction = `CHẾ ĐỘ MUA LẺ: Tìm linh kiện "${request.componentType}".`;
  } else if (request.mode === SearchMode.SMART_MATCH) {
    modeInstruction = `CHẾ ĐỘ THÔNG MINH (Smart Match): 
    - Phân tích HÌNH ẢNH hoặc VĂN BẢN người dùng cung cấp (Raw Input).
    - Trích xuất cấu hình/yêu cầu mong muốn.
    - Tìm trong DỮ LIỆU KHO các sản phẩm tương ứng hoặc tương đương (nếu hết hàng).
    - Nhu cầu/Ghi chú thêm: "${request.usage} - ${request.rawInput || ''}"`;
  } else {
    modeInstruction = `CHẾ ĐỘ BUILD PC: Chọn đầy đủ linh kiện (CPU, Main, Ram, SSD, PSU, Case...) để chạy tốt nhu cầu "${request.usage}".`;
  }

  const prompt = `
    Bạn là Chuyên gia Kho Vận & Kỹ Thuật (Inventory Intelligence AI).

    ### 1. NHIỆM VỤ
    ${modeInstruction}
    Ngân sách: ${request.budget.toLocaleString('vi-VN')} VND.
    
    ### 2. CHIẾN LƯỢC KHO & GỢI Ý THAY THẾ
    ${strategyPrompt}

    **YÊU CẦU QUAN TRỌNG:**
    1. **Check Kho Cấp 1 (01.TT.2B, BT)**: Nếu có hàng -> Ưu tiên số 1.
    2. **Phương án thay thế (Alternatives)**: 
       - Nếu sản phẩm tốt nhất HẾT HÀNG ở kho cấp 1 nhưng CÓ ở kho khác -> Gợi ý chính là sản phẩm đó ở kho khác, kèm cảnh báo "Kéo hàng".
       - Nếu sản phẩm HẾT HÀNG TOÀN BỘ -> Tìm sản phẩm tương đương (cùng phân khúc) đang có sẵn.
       - Luôn điền vào trường 'alternatives' các lựa chọn thay thế (Ví dụ: Upgrade lên bản cao hơn, hoặc bản rẻ hơn đang có sẵn).

    ### 3. THÔNG TIN KHUYẾN MÃI
    ${internalPromos}
    ${externalPromoContext}

    ### 4. DỮ LIỆU KHO KHẢ DỤNG (Đã lọc sơ bộ)
    (Format: Kho|Mã|Tên|SL|Giá)
    \`\`\`csv
    ${inventoryCSV} 
    \`\`\`

    **OUTPUT JSON:**
    Trả về cấu trúc JSON hợp lệ. Trường 'alternatives' là bắt buộc nếu có sự lựa chọn khác tốt hơn hoặc cần điều chuyển.
  `;

  // Handle Image Part if exists
  const parts: any[] = [];
  
  if (request.requirementsImage) {
    // Extract base64 data (remove header data:image/png;base64,)
    const base64Data = request.requirementsImage.split(',')[1];
    parts.push({
        inlineData: {
            mimeType: "image/png", // Assuming PNG or JPEG, generic handling
            data: base64Data
        }
    });
  }
  
  parts.push({ text: prompt });

  const tools = request.promoContext && request.promoContext.startsWith('http') 
    ? [{googleSearch: {}}] 
    : [];

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: { parts: parts }, // Use 'parts' for multimodal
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
        appliedPromotions: parsed.appliedPromotions || []
    };
  }
  
  throw new Error("AI Error");
};