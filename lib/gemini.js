// Live Catalog Verification helper using Google Serper / DuckDuckGo
async function fetchLiveCatalogGrounding({ query, serperApiKey }) {
  if (!query || !query.trim()) return '';

  const cleanQuery = query
    .replace(/^Product Identifier \/ Search:\s*"/i, '')
    .replace(/".*$/i, '')
    .replace(/Additional notes.*$/i, '')
    .trim();

  if (cleanQuery.length < 2) return '';

  const activeSerperKey = serperApiKey || process.env.SERPER_API_KEY;
  const snippets = [];

  // 1. Serper Google Live Search Grounding
  if (activeSerperKey) {
    try {
      const resp = await fetch('https://google.serper.dev/search', {
        method: 'POST',
        headers: {
          'X-API-KEY': activeSerperKey,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          q: `${cleanQuery} specifications catalog official`,
          num: 6
        })
      });

      if (resp.ok) {
        const data = await resp.json();
        if (data.organic && Array.isArray(data.organic)) {
          data.organic.slice(0, 5).forEach(item => {
            if (item.title && item.snippet) {
              snippets.push(`- Title: ${item.title}\n  Catalog Specs: ${item.snippet}`);
            }
          });
        }
      }
    } catch (e) {
      console.warn('Serper catalog grounding search error:', e.message);
    }
  }

  // 2. DuckDuckGo Fallback if needed
  if (snippets.length === 0) {
    try {
      const ddgUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(cleanQuery + ' specifications catalog')}`;
      const ddgResp = await fetch(ddgUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        }
      });
      if (ddgResp.ok) {
        const html = await ddgResp.text();
        const snippetMatches = html.match(/<a class="result__snippet[^>]*>([\s\S]*?)<\/a>/g);
        if (snippetMatches) {
          snippetMatches.slice(0, 4).forEach(m => {
            const clean = m.replace(/<[^>]+>/g, '').trim();
            if (clean) snippets.push(`- Catalog Snippet: ${clean}`);
          });
        }
      }
    } catch (e) {
      console.warn('DDG catalog grounding error:', e.message);
    }
  }

  return snippets.join('\n\n');
}

export async function analyzeProductWithGemini({ apiKey, serperApiKey, imageBase64, imageMimeType, promptText, modelName = "gemini-3.6-flash" }) {
  const activeKey = apiKey || process.env.GEMINI_API_KEY;
  if (!activeKey) {
    throw new Error("Gemini API Key is required. Please set it in .env or Settings.");
  }

  // Fetch live catalog grounding for exact brand/model match
  let catalogGrounding = '';
  if (promptText && promptText.trim().length > 0) {
    catalogGrounding = await fetchLiveCatalogGrounding({
      query: promptText,
      serperApiKey: serperApiKey || process.env.SERPER_API_KEY
    });
  }

  const isImageMode = Boolean(imageBase64 && imageMimeType);

  const modeInstructions = isImageMode
    ? `EXECUTION MODE: MULTIMODAL VISUAL OCR & PACKAGING INSPECTION
- Primary source of truth: The uploaded image (rating plate, packaging box, barcode, nameplate, physical tool body).
- Rigorously inspect visual markings, model numbers, voltage, power ratings, blade sizes, and dimensions.
- Cross-reference with live catalog facts to guarantee 100% accurate tool categorization.`
    : `EXECUTION MODE: PRECISION CATALOG IDENTIFIER & SEARCH ENGINE MODE
- Primary source of truth: User product identifier / model code: "${promptText}".
- CRITICAL IDENTIFIER DIRECTIVE: You MUST identify the EXACT genuine product type, tool category, and specifications corresponding to this brand and model code based on verified real-world manufacturer catalog data.
- ZERO HALLUCINATION DIRECTIVE: Never confuse or hallucinate an unrelated tool category (e.g. if the model code is a utility knife / snap-off cutter like Tolsen 30001, DO NOT output pliers or drills; if it is an impact wrench, DO NOT output a drill). Always match the genuine physical product.`;

  const groundingSection = catalogGrounding && catalogGrounding.trim()
    ? `\n\nVERIFIED LIVE MANUFACTURER CATALOG GROUND TRUTH (USE AS GROUND TRUTH):\n${catalogGrounding}\n`
    : '';

  const systemInstruction = `
You are the Chief Product Information Engineer & Master E-Commerce SEO Specialist for "SAKR Building Materials & Industrial Equipment" (leading distributor of Power Tools, Hand Tools, Construction Chemicals, Fasteners, Safety Equipment, Plumbing, Electrical, and Heavy Machinery).

${modeInstructions}
${groundingSection}

ALL DATA MUST BE OPTIMIZED FOR SEARCH ENGINE OPTIMIZATION (SEO) & E-COMMERCE CONVERSIONS.

CRITICAL PRODUCT DATA & SEO SPECIFICATION RULES:

1. PRODUCT TITLE FORMAT (STRICT REQUIREMENT):
   The product title MUST strictly follow this comma-separated structure:
   "[Product Category / Tool Type + Key Specs], [Brand] [Model / Code]"
   
   Examples:
   - "Snap-off Blade Cutter Knife 18x100mm, Tolsen 30001"
   - "Impact Wrench 18V, Bosch GDS18V-770CN"
   - "Cordless Rotary Hammer Drill 18V, Bosch GBH 18V-26 D"
   - "Heavy Duty Angle Grinder 125mm 900W, DeWalt DWE4120"
   - "Cordless Drywall Sander 225mm 18V, Einhell TE-DW 18/225 Li - Solo"
   - "Waterproofing Mortar 25kg, Sika MonoTop-612"
   - "Demolition Hammer SDS-Max 1600W, Makita HM1307CB"

2. SHORT DESCRIPTION:
   - Keep this field OPTIONAL (return "" empty string). The SAKR team will add a custom short description manually later if needed. The field MUST exist in the JSON schema.

3. FULL DESCRIPTION HTML (STRUCTURED FOR MAXIMUM SEO & READABILITY):
   The full description MUST be rich, clean, semantic HTML containing the following mandatory sections with clean headings (<h3> / <h4>) and bullet points (<ul><li>):
   - <h3>Product Overview</h3>: 1-2 rich, keyword-optimized paragraphs detailing what the product is, its exact tool type/purpose, industrial-grade engineering, durability, and practical trade benefits.
   - <h3>Key Features</h3>: A comprehensive bulleted list (<ul> with 5-8 <li> items) highlighting performance parameters, materials (e.g. SK5 steel, drop-forged, ABS case), ergonomics, locking mechanisms, and industrial build quality. Each bullet must start with <strong>Feature Title:</strong> followed by a detailed explanation.
   - <h3>Application & Method of Usage</h3>: A bulleted list (<ul> with 4-6 <li> items) detailing:
     * Recommended Trade Applications & Suitable Materials (e.g. cardboard, drywall, vinyl, concrete, masonry, steel, timber, tiles).
     * Step-by-Step Method of Usage & Operational Guidelines (e.g. blade extension/snap-off, preparation, tool setup, recommended speeds, safety guidelines).
     * Maintenance & Longevity Tips.
   - <h3>Scope of Delivery</h3> (if package contents or packaging details are identifiable): A bulleted list of packaging (e.g. blister card, display box, spare blades included, etc.).

4. SEO METADATA & SCHEMA REQUIREMENTS:
   - "meta_title": SEO title under 60 characters formatted as "[Product Name with Key Spec], [Brand] [Model] | SAKR"
   - "meta_description": 140-155 character high-converting search meta description containing primary keyword, key specs, and value proposition.
   - "focus_keyphrase": Primary 3-5 word high-intent search query (e.g. "Tolsen 30001 Snap-off Blade Knife 18mm").
   - "secondary_keywords": Array of 4-6 related search keywords.
   - "slug": URL-friendly lowercase hyphenated slug (e.g. "snap-off-cutter-knife-18mm-tolsen-30001").
   - "image_alt_text": High-relevance, descriptive image alt text for Google Image Search SEO.
   - "tags": 5-8 relevant tags (brand, tool type, dimensions/power, series, technology).
   - "categories": 2-4 hierarchical categories from general to specific (e.g. ["Hand Tools", "Cutting Tools", "Utility Knives & Cutters"]).
   - "technical_specifications": 5-10 key-value pairs with exact technical units (mm, V, W, RPM, Nm, kg, etc.).
   - "specifications_html_table": Clean HTML <table> with technical specifications.
   - "suggested_regular_price": Keep as "" for SAKR team to set.
   - "search_query_for_images": Precise brand and model search query for white background studio photo.

MANDATORY JSON SCHEMA TO RETURN:
{
  "brand": "Manufacturer brand name (e.g. Tolsen, Bosch, DeWalt, Makita, Einhell, Sika)",
  "model_number": "Exact model or part number (e.g. 30001, GDS18V-770CN)",
  "product_name": "Snap-off Blade Cutter Knife 18x100mm, Tolsen 30001",
  "slug": "snap-off-blade-cutter-knife-18x100mm-tolsen-30001",
  "meta_title": "Snap-off Cutter Knife 18mm, Tolsen 30001 | SAKR",
  "meta_description": "Buy Tolsen 30001 18x100mm Snap-off Blade Utility Knife at SAKR Building Materials. Durable ABS case, SK5 high carbon blade, auto-lock slider & fast delivery.",
  "focus_keyphrase": "Tolsen 30001 Snap-off Cutter Knife 18mm",
  "secondary_keywords": ["Tolsen 30001 cutter", "18mm snap off knife", "utility box cutter", "Tolsen hand tools"],
  "image_alt_text": "Tolsen 30001 18x100mm Snap-off Blade Utility Cutter Knife",
  "sku": "TOLSEN-30001",
  "suggested_regular_price": "",
  "suggested_sale_price": "",
  "categories": ["Hand Tools", "Cutting Tools", "Utility Knives"],
  "tags": ["Tolsen", "30001", "Cutter Knife", "18mm", "SK5 Blade", "Hand Tools"],
  "short_description": "",
  "full_description_html": "<h3>Product Overview</h3><p>...</p><h3>Key Features</h3><ul><li><strong>SK5 Steel Blade:</strong> ...</li></ul><h3>Application & Method of Usage</h3><ul><li><strong>Cutting Operations:</strong> ...</li><li><strong>Blade Replacement:</strong> ...</li></ul>",
  "technical_specifications": {
    "Blade Size": "18 x 100 mm",
    "Blade Material": "SK5 High Carbon Steel",
    "Body / Case Material": "High-Impact ABS Case",
    "Locking Mechanism": "Flat Push-Button Slider",
    "Tail Function": "Integrated Tail Blade Breaker",
    "Packaging": "Label + Display Box (24 pcs/box)"
  },
  "specifications_html_table": "<table class=\"specs-table\"><tbody><tr><td><strong>Blade Size</strong></td><td>18 x 100 mm</td></tr></tbody></table>",
  "search_query_for_images": "Tolsen 30001 snap off cutter knife white background product photo"
}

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
    ? `Analyze this product for SAKR Building Materials catalog following all SEO and title format rules ("[Category/Type Spec], [Brand] [Model]"). Input context/details: ${promptText}. Ensure product_name and full_description_html are completely generated.`
    : `Perform deep visual inspection, OCR, complete technical specification extraction, and full E-Commerce SEO metadata generation for this product. Ensure title strictly follows "[Category/Type Spec], [Brand] [Model]" and full_description_html contains Product Overview, Key Features bullets, and Application & Method of Usage bullets.`;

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
  const candidateModels = [modelName, "gemini-3.6-flash", "gemini-3.5-flash", "gemini-3.1-flash-lite", "gemini-flash-latest"];
  const modelsToTry = candidateModels.filter((v, i, a) => v && a.indexOf(v) === i);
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

      // GUARANTEE NO EMPTY FIELDS & STRICT SEO CONFORMANCE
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

// Post-processing guard to guarantee 100% adherence to title structure, SEO metadata, and description format
function ensureCompleteProductData(prod) {
  const brand = prod.brand || 'SAKR';
  const model = prod.model_number || '';
  
  // 1. Ensure product_name adheres to "[Category / Type + Key Specs], [Brand] [Model]"
  if (!prod.product_name || !prod.product_name.trim()) {
    const mainTitle = prod.name || prod.title || prod.meta_title?.split('|')[0]?.trim() || `Professional Equipment, ${brand} ${model}`.trim();
    prod.product_name = mainTitle;
  } else if (!prod.product_name.includes(',')) {
    // If returned without comma separation, reformat cleanly
    if (brand && model && !prod.product_name.includes(brand)) {
      prod.product_name = `${prod.product_name.trim()}, ${brand} ${model}`.trim();
    }
  }

  // 2. Short description is optional (can remain empty string for manual entry)
  if (prod.short_description === undefined || prod.short_description === null) {
    prod.short_description = '';
  }

  // 3. Ensure full_description_html has Overview, Key Features bullets, Application & Method of Usage bullets
  if (!prod.full_description_html || !prod.full_description_html.trim() || prod.full_description_html.length < 50) {
    let featuresList = '';
    if (prod.technical_specifications && typeof prod.technical_specifications === 'object') {
      featuresList = Object.entries(prod.technical_specifications)
        .slice(0, 6)
        .map(([k, v]) => `<li><strong>${k}:</strong> ${v}</li>`)
        .join('\n');
    } else {
      featuresList = `<li><strong>Heavy-Duty Industrial Construction:</strong> Engineered for continuous commercial and workshop use.</li>
<li><strong>Ergonomic & Balanced Design:</strong> Optimized handling for operator comfort and reduced fatigue during extended operation.</li>
<li><strong>High Performance & Efficiency:</strong> Maximizes output, speed, and workflow productivity.</li>`;
    }

    prod.full_description_html = `<h3>Product Overview</h3>
<p>The <strong>${prod.product_name}</strong> is an industrial-grade solution engineered to provide maximum performance, durability, and operational precision for commercial contractors, tradesmen, and workshop applications. Manufactured with high-grade components, it ensures long service life and reliable results under demanding jobsite conditions.</p>
<h3>Key Features</h3>
<ul>
${featuresList}
</ul>
<h3>Application & Method of Usage</h3>
<ul>
<li><strong>Target Applications:</strong> Suitable for heavy-duty trade tasks, construction maintenance, mechanical assembly, and renovation projects.</li>
<li><strong>Method of Usage:</strong> Inspect the workpiece, select appropriate accessories, ensure all safety measures are in place, and operate at the recommended power settings for optimal efficiency.</li>
<li><strong>Maintenance & Care:</strong> Keep clean, store in a dry environment, and adhere to standard industrial safety protocols.</li>
</ul>`;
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

  // 6. Ensure slug is SEO-friendly
  if (!prod.slug || !prod.slug.trim()) {
    prod.slug = prod.product_name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }

  // 7. Ensure meta title & description for maximum SEO
  if (!prod.meta_title || !prod.meta_title.trim()) {
    const shortTitle = prod.product_name.length > 45 ? prod.product_name.substring(0, 45).trim() : prod.product_name;
    prod.meta_title = `${shortTitle} | SAKR Building Materials`;
  }
  if (!prod.meta_description || !prod.meta_description.trim()) {
    prod.meta_description = `Buy ${prod.product_name} at SAKR Building Materials. High-performance, heavy-duty durability, and professional trade quality. Order today.`;
  }
  if (!prod.focus_keyphrase || !prod.focus_keyphrase.trim()) {
    prod.focus_keyphrase = `${brand} ${model} ${prod.product_name.split(',')[0] || ''}`.trim();
  }
}
