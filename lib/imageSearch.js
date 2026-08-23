// SAKR AI - Product Image Sourcing Service
// Searches web for official, high-resolution product studio images

export async function searchProductImages({ query, brand, modelNumber, serperApiKey }) {
  let searchQuery = query;
  if (!searchQuery || !searchQuery.trim()) {
    searchQuery = `${brand || ''} ${modelNumber || ''} white background product photo`.trim();
  }

  const results = [];

  // 1. Google Images via Serper.dev API
  if (serperApiKey && searchQuery) {
    try {
      const resp = await fetch("https://google.serper.dev/images", {
        method: "POST",
        headers: {
          "X-API-KEY": serperApiKey,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          q: searchQuery,
          num: 10
        })
      });

      if (resp.ok) {
        const data = await resp.json();
        if (data.images && Array.isArray(data.images)) {
          data.images.forEach((img, idx) => {
            if (img.imageUrl) {
              results.push({
                id: `serp_${idx}`,
                url: img.imageUrl,
                thumbnail: img.thumbnailUrl || img.imageUrl,
                title: img.title || `${brand || ''} ${modelNumber || ''}`,
                source: img.source || "Google Images",
                width: img.imageWidth || 800,
                height: img.imageHeight || 800
              });
            }
          });
        }
      }
    } catch (e) {
      console.warn("Serper image search failed, falling back:", e.message);
    }
  }

  // 2. DuckDuckGo Image Search Fallback
  if (results.length === 0 && searchQuery) {
    try {
      const ddgUrl = `https://duckduckgo.com/i.js?q=${encodeURIComponent(searchQuery)}&o=json`;
      const ddgResp = await fetch(ddgUrl, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
        }
      });

      if (ddgResp.ok) {
        const ddgData = await ddgResp.json();
        if (ddgData.results && Array.isArray(ddgData.results)) {
          ddgData.results.slice(0, 8).forEach((img, idx) => {
            if (img.image) {
              results.push({
                id: `ddg_${idx}`,
                url: img.image,
                thumbnail: img.thumbnail || img.image,
                title: img.title || searchQuery,
                source: img.url || "DuckDuckGo",
                width: img.width || 800,
                height: img.height || 800
              });
            }
          });
        }
      }
    } catch (e) {
      console.warn("DuckDuckGo image search fallback failed:", e.message);
    }
  }

  return {
    success: true,
    query: searchQuery,
    count: results.length,
    images: results
  };
}
