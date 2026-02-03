import { GoogleGenAI, Type } from "@google/genai";
import { BuildRequest, BuildResult, InventoryItem, Promotion, SearchMode, OptimizationStrategy, BuildComponent } from "../types";

// Note: ai instance is now created per request to support dynamic API keys

// --- OPTIMIZATION HELPERS ---

/**
 * Filters inventory to reduce context size sent to AI.
 * Uses specific product code prefixes provided by user logic.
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

    // 1. PSU (Nguồn): Code starts with 'p.'
    if (code.startsWith('p.') || name.includes('nguon') || name.includes('psu')) return 'psu';

    // 2. VGA: Code starts with 'v.'
    if (code.startsWith('v.') || name.includes('vga') || name.includes('card man hinh')) return 'vga';

    // 3. CPU: Intel ('i.'), AMD ('a.r')
    if (code.startsWith('i.') || code.startsWith('a.r') || name.includes('cpu') || name.includes('vi xu ly')) return 'cpu';

    // 4. Mainboard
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

    // 10. Cooling (Tản nhiệt): Code starts with 'f.cp'
    if (code.startsWith('f.cp') || name.includes('tan nhiet') || name.includes('cooler')) return 'cooling';

    // 11. Fan Case: Code starts with 'f.ca'
    if (code.startsWith('f.ca') || name.includes('fan case') || name.includes('quat case')) return 'fan';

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
    cooling: ['aio', '240', '360', 'cr-1000', 't400', 'id', 'thermalright'],
    fan: ['fan', 'prism', 'galaxy', 'kit', 'pack', 'rv', 'reverse'],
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
    const categories = ['cpu', 'main', 'vga', 'ram', 'ssd', 'psu', 'case', 'cooling', 'fan', 'screen'];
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
      // Limit context to prevent token overflow but ensure variety
      // Increased limits for cooling and fans to ensure variety (AIO vs Air, RGB vs Non-RGB)
      const limit = (cat === 'vga' || cat === 'main' || cat === 'cpu') ? 100 : 60; 
      
      const sorted = categorizedItems[cat]
        .map(i => ({ item: i, score: scoreItem(i) }))
        .sort((a, b) => b.score - a.score)
        .slice(0, limit); 
      
      relevantItems.push(...sorted.map(x => x.item));
    });
  }

  // Final Format for AI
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

  const ai = new GoogleGenAI({ apiKey: apiKey });
  const inventoryCSV = optimizeInventoryContext(inventory, request);

  // Strategy Text
  const strategyPrompt = request.optimizationStrategy === OptimizationStrategy.SPEED 
    ? `ƯU TIÊN TỐC ĐỘ: Ưu tiên lấy hàng ở kho '01.TT.2B', 'BT', 'Tba'.`
    : `ƯU TIÊN GIÁ: Tìm kho có giá rẻ nhất.`;

  let modeInstruction = "";
  if (request.mode === SearchMode.LAPTOP) {
    modeInstruction = `CHẾ ĐỘ TÌM LAPTOP: Tìm laptop phù hợp nhu cầu "${request.usage}" và thương hiệu "${request.laptopBrand || 'Bất kỳ'}".`;
  } else if (request.mode === SearchMode.COMPONENT) {
    modeInstruction = `CHẾ ĐỘ MUA LẺ: Tìm linh kiện "${request.componentType}".`;
  } else if (request.mode === SearchMode.SMART_MATCH) {
    modeInstruction = `CHẾ ĐỘ SMART MATCH: Phân tích input người dùng và tìm linh kiện tương ứng.`;
  } else {
    modeInstruction = `CHẾ ĐỘ BUILD PC: Chọn đủ các linh kiện cần thiết: CPU, MAIN, RAM, SSD, VGA, PSU, CASE, TẢN NHIỆT (Nếu cần), FAN CASE (Nếu cần).`;
  }

  const secondaryStorageInstruction = request.needsSecondaryStorage 
    ? `YÊU CẦU: Khách cần ổ cứng thứ 2 (HDD/SSD). Hãy chọn thêm.`
    : "";

  const coolingRequest = request.coolingPreference === 'aio' ? "BẮT BUỘC CHỌN TẢN NƯỚC (AIO)" : (request.coolingPreference === 'air' ? "ƯU TIÊN TẢN KHÍ" : "Tự động chọn tản nhiệt phù hợp CPU");

  // SYSTEM INSTRUCTION: Define the Persona and Strict Output Rules
  const systemInstruction = `
    Bạn là một API Engine chuyên nghiệp, KHÔNG PHẢI chatbot.
    Nhiệm vụ của bạn là nhận dữ liệu kho hàng (CSV) và trả về đối tượng JSON cấu hình máy tính.

    QUY TẮC CỐT LÕI (VI PHẠM LÀ THẤT BẠI):
    1. **Output phải là JSON thuần túy**, tuân thủ nghiêm ngặt Schema.
    2. **Mảng 'components' LÀ QUAN TRỌNG NHẤT**: Bạn PHẢI điền danh sách linh kiện vào mảng này.
    3. **KHÔNG liệt kê linh kiện trong trường 'analysis' hay 'compatibilityAnalysis'**: Các trường này chỉ chứa văn bản nhận xét ngắn gọn.
    4. **Dữ liệu linh kiện phải lấy chính xác từ CSV**:
       - CSV Format: Kho|Mã|Tên|SL|Giá
       - Mapping sang JSON:
         + warehouseName <- Kho
         + productCode   <- Mã (Giữ nguyên từng ký tự)
         + productName   <- Tên
         + quantity      <- 1 (hoặc số lượng cần)
         + price         <- Giá (Số nguyên)
    5. **Không ảo giác**: Nếu không tìm thấy linh kiện, không được bịa mã. Nếu thiếu thông tin quan trọng, hãy thêm câu hỏi vào mảng 'questions'.
  `;

  const userPrompt = `
    YÊU CẦU NGƯỜI DÙNG:
    - Loại: ${modeInstruction}
    - Ngân sách: ${request.budget.toLocaleString('vi-VN')} VND
    - Nhu cầu: ${request.usage} ${request.targetSoftware ? `(Phần mềm: ${request.targetSoftware})` : ""}
    - Yêu cầu tản nhiệt: ${coolingRequest}
    - ${strategyPrompt}
    - ${secondaryStorageInstruction}

    QUY TẮC CHỌN LINH KIỆN (DỰA TRÊN TIỀN TỐ MÃ - RẤT QUAN TRỌNG):
    
    1. **NGUỒN (PSU)**: Mã bắt đầu **'P.'**. Số trong mã = Công suất (VD: P.Acer.AC550 = 550W).

    2. **VGA**: Mã bắt đầu **'V.'**. Gaming bắt buộc có VGA rời mã V.

    3. **TẢN NHIỆT (Mã bắt đầu 'F.CP')**:
       - **Tản Nước (AIO)**: Mã thường chứa '240', '360', 'AIO', 'W'. (VD: F.Cp.ID.FX240..., F.CP.TR.AE-V3.360...).
       - **Tản Khí**: Mã thường chứa 'CR-1000', 'A410', 'Air'. (VD: F.Cp.ID.FROZN.A410..., F.CP.JB.Cr-1000EVO...).
       - **LƯU Ý**: Nếu khách chọn Tản Nước (AIO), TUYỆT ĐỐI KHÔNG chọn Tản Khí.

    4. **FAN CASE (Mã bắt đầu 'F.Ca')**:
       - **Kit/Bộ**: Ưu tiên chọn Bộ (3pcs, 5pcs) nếu giá tốt hơn mua lẻ (VD: F.Ca.LP.Galaxy.3pcs...).
       - **Gió ngược/Đảo**: Mã có chữ **'RV'** hoặc **'Reverse'**. Thường dùng cho đáy case bể cá hoặc hông.
       - **Sync LED**: Kiểm tra Mainboard có hỗ trợ 5v ARGB không. Nếu Main dòng thấp (H610...) thường không có ARGB -> Chọn Fan RGB (Auto) hoặc Fan thường.

    5. **CPU**: Intel ('i.'), AMD ('a.r').
    
    DỮ LIỆU KHO HÀNG (CSV):
    \`\`\`csv
    ${inventoryCSV}
    \`\`\`

    HÃY TRẢ VỀ JSON:
    Điền đầy đủ các linh kiện đã chọn vào mảng "components".
  `;

  const parts: any[] = [];
  if (request.requirementsImage) {
    const base64Data = request.requirementsImage.split(',')[1];
    parts.push({
        inlineData: { mimeType: "image/png", data: base64Data }
    });
    parts.push({ text: "Phân tích ảnh cấu hình và tìm linh kiện tương đương trong kho." });
  }
  parts.push({ text: userPrompt });

  const tools = request.promoContext && request.promoContext.startsWith('http') 
    ? [{googleSearch: {}}] 
    : [];

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: { parts: parts }, 
    config: {
      systemInstruction: systemInstruction, // Moved to config
      tools: tools,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          mode: { type: Type.STRING },
          components: {
            type: Type.ARRAY,
            description: "Danh sách các linh kiện được chọn. BẮT BUỘC PHẢI CÓ DỮ LIỆU.",
            items: {
              type: Type.OBJECT,
              properties: {
                componentType: { type: Type.STRING, description: "Loại: CPU, MAIN, VGA, RAM, SSD, PSU, CASE, COOLING (Tản nhiệt), FAN (Fan Case)" },
                productName: { type: Type.STRING },
                productCode: { type: Type.STRING, description: "Mã sản phẩm chính xác từ kho (VD: P.Acer..., V.3050..., F.CP..., F.Ca...)" },
                warehouseCode: { type: Type.STRING },
                warehouseName: { type: Type.STRING },
                quantity: { type: Type.NUMBER },
                price: { type: Type.NUMBER },
                reason: { type: Type.STRING, description: "Lý do chọn ngắn gọn" },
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
          analysis: { type: Type.STRING, description: "Chiến lược tổng quan (Văn bản ngắn)" },
          compatibilityAnalysis: { type: Type.STRING, description: "Đánh giá tương thích (Văn bản ngắn). KHÔNG LIỆT KÊ LẠI LINH KIỆN Ở ĐÂY." },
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
          questions: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Các câu hỏi cần xác nhận lại với khách hàng nếu thông tin sản phẩm chưa rõ ràng." },
          appliedPromotions: { type: Type.ARRAY, items: { type: Type.STRING } }
        },
        required: ["mode", "components", "totalPrice"]
      }
    }
  });

  if (response.text) {
    let jsonText = response.text.trim();
    // Clean markdown
    if (jsonText.startsWith('```json')) {
        jsonText = jsonText.replace(/^```json\s*/, "").replace(/\s*```$/, "");
    } else if (jsonText.startsWith('```')) {
        jsonText = jsonText.replace(/^```\s*/, "").replace(/\s*```$/, "");
    }

    try {
        const parsed = JSON.parse(jsonText) as BuildResult;
        return {
            ...parsed,
            components: parsed.components || [],
            warnings: parsed.warnings || [],
            questions: parsed.questions || [],
            appliedPromotions: parsed.appliedPromotions || [],
            performanceAnalysis: parsed.performanceAnalysis || []
        };
    } catch (e) {
        console.error("Failed to parse JSON", e, jsonText);
        throw new Error("Lỗi xử lý dữ liệu AI. Vui lòng thử lại.");
    }
  }
  
  throw new Error("Không nhận được phản hồi từ AI.");
};

export const validateComponentSwap = async (
  currentComponents: BuildComponent[],
  newProductCode: string,
  inventory: InventoryItem[],
  apiKey: string
): Promise<{ updatedComponent: BuildComponent, validationNote: string, isCompatible: boolean }> => {
  
  if (!apiKey) throw new Error("Missing API Key");

  // 1. Find the new item in inventory
  // Find ALL occurrences to show best stock option, but just pick one for metadata
  const matchingItems = inventory.filter(i => i.productCode.toLowerCase() === newProductCode.toLowerCase().trim());
  
  if (matchingItems.length === 0) {
    throw new Error(`Không tìm thấy mã sản phẩm "${newProductCode}" trong kho.`);
  }

  // Prioritize preferred warehouses
  const sortedItems = matchingItems.sort((a, b) => {
    const isPrefA = a.warehouseCode.includes('01.TT') || a.warehouseCode.includes('BT');
    const isPrefB = b.warehouseCode.includes('01.TT') || b.warehouseCode.includes('BT');
    if (isPrefA && !isPrefB) return -1;
    if (!isPrefA && isPrefB) return 1;
    return b.quantity - a.quantity;
  });

  const newItem = sortedItems[0];
  const ai = new GoogleGenAI({ apiKey: apiKey });

  // 2. Build Context of Current Build (excluding the item being replaced if we knew which one it was, but passing full list is fine, AI figures it out)
  const currentBuildDesc = currentComponents.map(c => 
    `- ${c.componentType}: ${c.productName} (${c.productCode})`
  ).join('\n');

  const prompt = `
    Bạn là chuyên gia phần cứng PC. Người dùng muốn thay thế/thêm linh kiện này vào cấu hình hiện tại.
    
    LINH KIỆN MỚI: 
    - Tên: ${newItem.productName}
    - Mã: ${newItem.productCode}
    - Giá: ${newItem.price}
    
    CẤU HÌNH HIỆN TẠI:
    ${currentBuildDesc}

    NHIỆM VỤ: Hãy kiểm tra kỹ lưỡng các vấn đề sau:
    1. Tương thích vật lý: (Case có lắp vừa Main/VGA/Tản nhiệt này không? Main có khe cắm không?)
    2. Nguồn điện (PSU): (Nguồn hiện tại có đủ cân VGA/CPU mới không?)
    3. Cổ chai (Bottleneck): (CPU và VGA có lệch pha quá nhiều không? Có nghẽn cổ chai không?)
    4. Băng thông/Thông số: (Màn hình Hz cao nhưng VGA yếu? PCIe gen mấy?)
    
    OUTPUT JSON:
    {
      "isCompatible": boolean,
      "warning": string (Ngắn gọn, < 20 từ. Nếu tốt ghi "Tương thích tốt"),
      "analysis": string (Phân tích chi tiết lỗi nếu có, hoặc khen ngợi nếu tối ưu. VD: "VGA này mạnh nhưng CPU i3 sẽ gây nghẽn nhẹ", "Nguồn 550W không đủ cho 4070, cần lên 750W")
    }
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
          analysis: { type: Type.STRING }
        }
      }
    }
  });

  const result = JSON.parse(response.text || '{}');

  // Determine component type based on product code/name logic (reuse helper if possible or simple check)
  let type = "OTHER";
  const lowCode = newItem.productCode.toLowerCase();
  if(lowCode.startsWith('v.')) type = "VGA";
  else if(lowCode.startsWith('i.') || lowCode.startsWith('a.r')) type = "CPU";
  else if(lowCode.startsWith('p.')) type = "PSU";
  else if(lowCode.startsWith('f.cp')) type = "COOLING";
  else if(lowCode.startsWith('f.ca')) type = "FAN";
  else if(newItem.productName.toLowerCase().includes('main')) type = "MAINBOARD";
  else if(newItem.productName.toLowerCase().includes('ram')) type = "RAM";
  else if(newItem.productName.toLowerCase().includes('ssd')) type = "SSD";
  else if(newItem.productName.toLowerCase().includes('case')) type = "CASE";

  return {
    updatedComponent: {
      componentType: type,
      productName: newItem.productName,
      productCode: newItem.productCode,
      warehouseCode: newItem.warehouseCode,
      warehouseName: newItem.warehouseName,
      quantity: 1, // Default to 1
      price: newItem.price,
      reason: result.analysis || "Người dùng chọn thủ công",
      transferInfo: "",
      alternatives: []
    },
    validationNote: result.warning,
    isCompatible: result.isCompatible
  };
};
