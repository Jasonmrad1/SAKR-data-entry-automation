// SAKR AI - WooCommerce REST API Integration Service
// Syncs approved AI-generated product data directly into WordPress/WooCommerce

export async function testWooCommerceConnection({ siteUrl, consumerKey, consumerSecret }) {
  if (!siteUrl || !consumerKey || !consumerSecret) {
    throw new Error("WooCommerce site URL, Consumer Key, and Consumer Secret are required.");
  }

  const cleanUrl = siteUrl.replace(/\/+$/, "");
  const endpoint = `${cleanUrl}/wp-json/wc/v3/system_status`;

  const authHeader = "Basic " + Buffer.from(`${consumerKey}:${consumerSecret}`).toString("base64");

  const resp = await fetch(endpoint, {
    method: "GET",
    headers: {
      "Authorization": authHeader,
      "User-Agent": "SAKR-AI-Product-Entry/1.0"
    }
  });

  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(`WooCommerce connection failed (${resp.status}): ${text.substring(0, 200)}`);
  }

  const data = await resp.json();
  return {
    success: true,
    environment: data.environment?.version ? `WooCommerce ${data.environment.version}` : "Connected",
    siteTitle: data.environment?.site_title || cleanUrl
  };
}

export async function publishProductToWooCommerce({ siteUrl, consumerKey, consumerSecret, productData, status = "draft" }) {
  if (!siteUrl || !consumerKey || !consumerSecret) {
    throw new Error("WooCommerce site URL, Consumer Key, and Consumer Secret are required.");
  }

  const cleanUrl = siteUrl.replace(/\/+$/, "");
  const endpoint = `${cleanUrl}/wp-json/wc/v3/products`;
  const authHeader = "Basic " + Buffer.from(`${consumerKey}:${consumerSecret}`).toString("base64");

  // Format Technical Specifications into WooCommerce Attributes
  const attributes = [];
  if (productData.technical_specifications && typeof productData.technical_specifications === "object") {
    Object.entries(productData.technical_specifications).forEach(([name, value], idx) => {
      if (value) {
        attributes.push({
          name: name,
          visible: true,
          variation: false,
          options: [String(value)]
        });
      }
    });
  }

  // Format Images for WooCommerce
  const images = [];
  if (productData.selected_images && Array.isArray(productData.selected_images)) {
    productData.selected_images.forEach(imgUrl => {
      if (imgUrl) {
        images.push({ src: imgUrl });
      }
    });
  }

  // Append specs table to description if provided
  let fullHtmlDescription = productData.full_description_html || "";
  if (productData.specifications_html_table && !fullHtmlDescription.includes("specs-table")) {
    fullHtmlDescription += `\n<div class="product-technical-specs-wrapper" style="margin-top:25px;">
      <h3 style="font-size:1.25rem; font-weight:600; margin-bottom:12px;">Technical Specifications</h3>
      ${productData.specifications_html_table}
    </div>`;
  }

  // Prepare WooCommerce Product Payload with Full SEO metadata
  const metaData = [];
  if (productData.meta_title) {
    metaData.push({ key: "_yoast_wpseo_title", value: productData.meta_title });
    metaData.push({ key: "rank_math_title", value: productData.meta_title });
  }
  if (productData.meta_description) {
    metaData.push({ key: "_yoast_wpseo_metadesc", value: productData.meta_description });
    metaData.push({ key: "rank_math_description", value: productData.meta_description });
  }
  if (productData.focus_keyphrase) {
    metaData.push({ key: "_yoast_wpseo_focuskw", value: productData.focus_keyphrase });
    metaData.push({ key: "rank_math_focus_keyword", value: productData.focus_keyphrase });
  }

  const wcPayload = {
    name: productData.product_name || productData.name || "Untitled Tool",
    slug: productData.slug || undefined,
    type: "simple",
    status: status, // "publish" or "draft"
    sku: productData.sku || undefined,
    regular_price: productData.suggested_regular_price ? String(productData.suggested_regular_price) : undefined,
    sale_price: productData.suggested_sale_price ? String(productData.suggested_sale_price) : undefined,
    short_description: productData.short_description || "",
    description: fullHtmlDescription,
    categories: (productData.categories || []).map(catName => ({ name: catName })),
    tags: (productData.tags || []).map(tagName => ({ name: tagName })),
    images: images.length > 0 ? images : undefined,
    attributes: attributes.length > 0 ? attributes : undefined,
    meta_data: metaData.length > 0 ? metaData : undefined
  };

  const resp = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": authHeader,
      "User-Agent": "SAKR-AI-Product-Entry/1.0"
    },
    body: JSON.stringify(wcPayload)
  });

  if (!resp.ok) {
    const text = await resp.text();
    let errMessage = text;
    try {
      const errJson = JSON.parse(text);
      errMessage = errJson.message || text;
    } catch {}
    throw new Error(`WooCommerce Product Creation Error (${resp.status}): ${errMessage}`);
  }

  const createdProduct = await resp.json();

  return {
    success: true,
    productId: createdProduct.id,
    permalink: createdProduct.permalink,
    status: createdProduct.status,
    name: createdProduct.name,
    sku: createdProduct.sku
  };
}
