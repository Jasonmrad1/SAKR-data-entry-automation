// SAKR Building Materials - Live Gemini Multimodal Extraction & SEO Engine
// Specially engineered for industrial hardware, power tools, sanitary, chemicals & building materials

export async function analyzeProductWithGemini({ apiKey, imageBase64, imageMimeType, promptText, modelName = "gemini-3.6-flash" }) {
  const activeKey = apiKey || process.env.GEMINI_API_KEY;
  if (!activeKey) {
    throw new Error("Gemini API Key is required. Please set it in .env or Settings.");
  }

  const systemInstruction = `
You are the Chief Product Information Engineer & Master E-Commerce SEO Specialist for "SAKR Building Materials & Industrial Equipment" (leading distributor of Power Tools, Construction Chemicals, Fasteners, Safety Equipment, Plumbing, Electrical, and Heavy Machinery).

Your mission is to perform deep OCR, visual inspection, and technical specification synthesis on uploaded product images (which may include physical tools, rating nameplates, technical stickers, packaging boxes, bar codes, data sheets, or user descriptions) to produce 100% accurate, high-conversion, e-commerce-ready WooCommerce product data with MAXIMUM SEARCH ENGINE OPTIMIZATION (SEO).

CRITICAL RULE: NO FIELD MAY BE EMPTY. You MUST populate every field with detailed, commercial-grade e-commerce content.

MANDATORY JSON SCHEMA TO RETURN:
{
  "brand": "Manufacturer brand name (e.g. Einhell, Bosch, Makita, DeWalt, Sika)",
  "model_number": "Exact model or part number (e.g. TE-DW 18/225 Li - Solo, GSB 18V-50)",
  "product_name": "Full professional commercial product title (e.g. Einhell TE-DW 18/225 Li - Solo 18V Cordless Drywall Sander (225mm Pad, Expert Plus)) - MUST NEVER BE EMPTY",
  "slug": "url-friendly-slug-with-hyphens",
  "meta_title": "SEO title under 60 chars | SAKR Building Materials",
  "meta_description": "140-155 character high-converting sales meta description with specs and CTA",
  "focus_keyphrase": "Primary 3-5 word search query",
  "secondary_keywords": ["keyword 1", "keyword 2", "keyword 3", "keyword 4"],
  "image_alt_text": "Descriptive image alt text for SEO",
  "sku": "SAKR-[BRAND]-[MODEL_CLEAN]",
  "suggested_regular_price": "",
  "suggested_sale_price": "",
  "categories": ["Top Category", "Sub Category", "Specific Category"],
  "tags": ["Tag1", "Tag2", "Tag3", "Tag4", "Tag5", "Tag6"],
  "short_description": "A compelling 2-3 sentence overview highlighting core application, power, and trade benefits. MUST NEVER BE EMPTY.",
  "full_description_html": "<h3>Product Overview & Industrial Applications</h3><p>Comprehensive description...</p><h3>Key Features & Technologies</h3><ul><li><strong>Feature 1:</strong> Detail...</li><li><strong>Feature 2:</strong> Detail...</li><li><strong>Feature 3:</strong> Detail...</li></ul><h3>Scope of Delivery / What is in the Box</h3><ul><li>Item 1</li><li>Item 2</li></ul> - MUST NEVER BE EMPTY. MUST BE RICH FORMATTED HTML.",
  "technical_specifications": {
    "Voltage / Power": "e.g. 18 V Li-Ion",
    "Disc / Pad Diameter": "e.g. 225 mm",
    "No-Load Speed": "e.g. 600 - 1,200 rpm",
    "Motor Type": "e.g. High Performance DC Motor",
    "Dust Extraction": "e.g. Integrated Vacuum Adapter & Hose",
    "Weight": "e.g. 3.2 kg"
  },
  "specifications_html_table": "<table class=\"specs-table\"><tbody><tr><td><strong>Voltage</strong></td><td>18V</td></tr></tbody></table>",
  "search_query_for_images": "Exact brand and model search string for white background studio photo"
}

GUIDELINES FOR MANDATORY FIELDS:
1. "product_name": MUST be fully written out with Brand, Model, Tool Type, and Key Spec. NEVER return empty string "".
2. "full_description_html": MUST ALWAYS contain at least 3 detailed sections:
   - <h3>Product Overview & Industrial Applications</h3> (<p> with 2-3 detailed paragraphs explaining what the tool does, how it improves workflow, and where it is used).
   - <h3>Key Features & Technologies</h3> (<ul> with 4-6 detailed bullet points highlighting ergonomics, motor efficiency, dust management, speed control, build quality).
   - <h3>Scope of Delivery & Accessories</h3> (<ul> listing standard box contents, carrying case, abrasives, or battery platform compatibility).
   NEVER return empty string "".
3. "technical_specifications": MUST contain at least 5 to 10 key-value pairs with exact units (V, W, mm, RPM, Nm, kg, etc.).
4. "categories": MUST contain 2 to 4 hierarchical categories from general to specific.
5. "suggested_regular_price": Keep as "" for the SAKR sales team to set manually.

Return ONLY a valid JSON object strictly matching this schema. No markdown fences around the json if possible, or clean standard JSON.
`;

  const contents = [];
  const parts = [];

  if (imageBase64 && imageMimeType) {
    parts.push({
      inline_data: {
        mime_type: imageMimeType,
        data: imageBase64
      }
    });
  }

  const userQuery = promptText && promptText.trim().length > 0 
    ? `Analyze this product for SAKR Building Materials catalog. Input context/details: ${promptText}. Ensure product_name and full_description_html are completely generated and NEVER empty.`
    : `Perform deep visual inspection, OCR, complete technical specification extraction, and full E-Commerce SEO metadata generation for this product. Ensure product_name and full_description_html are fully populated and rich.`;

  parts.push({ text: userQuery });
  contents.push({ role: "user", parts });

  const payload = {
    contents,
    systemInstruction: {
      parts: [{ text: systemInstruction }]
    },
    generationConfig: {
      temperature: 0.15,
      topP: 0.85,
      maxOutputTokens: 4000,
      responseMimeType: "application/json"
    }
  };

  // Try primary model then fallback models if needed
  const modelsToTry = [modelName, "gemini-3.6-flash", "gemini-3.5-flash", "gemini-3.1-flash-lite"];
  let lastError = null;

  for (const currentModel of modelsToTry) {
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${currentModel}:generateContent?key=${activeKey}`;
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Gemini API (${currentModel} - ${response.status}): ${errText}`);
      }

      const data = await response.json();
      const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;

      if (!rawText) {
        throw new Error("No response generated by Gemini model.");
      }

      let cleaned = rawText.trim();
      if (cleaned.startsWith("```json")) {
        cleaned = cleaned.replace(/^```json\s*/i, "").replace(/```$/, "").trim();
      } else if (cleaned.startsWith("```")) {
        cleaned = cleaned.replace(/^```\s*/i, "").replace(/```$/, "").trim();
      }
      const parsedData = JSON.parse(cleaned);

      // GUARANTEE NO EMPTY FIELDS: Post-processing autofill guard
      ensureCompleteProductData(parsedData);

      const usage = data.usageMetadata || {
        promptTokenCount: 1500,
        candidatesTokenCount: 1200,
        totalTokenCount: 2700
      };

      const inputCost = (usage.promptTokenCount / 1000000) * 0.10;
      const outputCost = (usage.candidatesTokenCount / 1000000) * 0.40;
      const totalCost = inputCost + outputCost;

      return {
        success: true,
        product: parsedData,
        modelUsed: currentModel,
        usage: {
          promptTokens: usage.promptTokenCount,
          outputTokens: usage.candidatesTokenCount,
          totalTokens: usage.totalTokenCount,
          estimatedCostUSD: totalCost
        }
      };
    } catch (err) {
      console.warn(`Model ${currentModel} failed, trying fallback:`, err.message);
      lastError = err;
    }
  }

  throw new Error(`Extraction failed: ${lastError ? lastError.message : "Unknown error"}`);
}

// Post-processing guard to guarantee 100% non-empty product_name and full_description_html
function ensureCompleteProductData(prod) {
  const brand = prod.brand || 'SAKR';
  const model = prod.model_number || '';
  
  // 1. Ensure product_name is NEVER empty
  if (!prod.product_name || !prod.product_name.trim()) {
    const mainTitle = prod.name || prod.title || prod.meta_title?.split('|')[0]?.trim() || `${brand} ${model} Professional Tool`.trim();
    prod.product_name = mainTitle;
  }

  // 2. Ensure short_description is NEVER empty
  if (!prod.short_description || !prod.short_description.trim()) {
    prod.short_description = `The ${prod.product_name} provides professional-grade performance and durability for contractors and demanding workshop applications.`;
  }

  // 3. Ensure full_description_html is NEVER empty
  if (!prod.full_description_html || !prod.full_description_html.trim() || prod.full_description_html.length < 50) {
    let featuresList = '';
    if (prod.technical_specifications && typeof prod.technical_specifications === 'object') {
      featuresList = Object.entries(prod.technical_specifications)
        .slice(0, 6)
        .map(([k, v]) => `<li><strong>${k}:</strong> ${v}</li>`)
        .join('\n');
    } else {
      featuresList = `<li><strong>Heavy-Duty Construction:</strong> Built for continuous industrial use.</li>
<li><strong>Ergonomic Grip:</strong> Designed for comfort and reduced operator fatigue.</li>
<li><strong>High Efficiency:</strong> Maximizes performance and workflow speed.</li>`;
    }

    prod.full_description_html = `<h3>Product Overview & Industrial Applications</h3>
<p>The <strong>${prod.product_name}</strong> is engineered to deliver reliable, heavy-duty performance across commercial construction, renovation, and workshop projects. Built with premium-grade components, it ensures long-term operational durability and consistent results.</p>
<h3>Key Features & Advantages</h3>
<ul>
${featuresList}
</ul>
<h3>Trade Applications & Scope of Delivery</h3>
<p>Suitable for professional tradesmen, builders, and maintenance engineers. Refer to technical specifications table for full operational parameters.</p>`;
  }

  // 4. Ensure SKU is formatted
  if (!prod.sku || !prod.sku.trim()) {
    const cleanBrand = brand.toUpperCase().replace(/[^A-Z0-9]/g, '');
    const cleanModel = model.toUpperCase().replace(/[^A-Z0-9]/g, '') || '001';
    prod.sku = `SAKR-${cleanBrand}-${cleanModel}`;
  }

  // 5. Ensure categories is an array
  if (!prod.categories || !Array.isArray(prod.categories) || prod.categories.length === 0) {
    prod.categories = ["Power Tools", "Industrial Equipment"];
  }

  // 6. Ensure slug
  if (!prod.slug || !prod.slug.trim()) {
    prod.slug = prod.product_name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }

  // 7. Ensure meta title & description
  if (!prod.meta_title || !prod.meta_title.trim()) {
    prod.meta_title = `${prod.product_name.substring(0, 45)} | SAKR Building Materials`;
  }
  if (!prod.meta_description || !prod.meta_description.trim()) {
    prod.meta_description = prod.short_description.substring(0, 150);
  }
}
