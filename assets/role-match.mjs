// Both search surfaces use the same spelling and phrase rules. Keep terms tied
// to work the portfolio can actually show, even when a title has several words.
const topics = {
  campaigns: [
    'marketing designer', 'marketing design', 'graphic designer', 'graphic design',
    'campaign', 'campaigns', 'brand design', 'social media', 'ad creative', 'ads',
    'email design', 'email marketing', 'email campaigns', 'Klaviyo', 'Photoshop',
    'Illustrator', 'Canva', 'digital marketing', 'creative production',
  ],
  commerce: [
    'Shopify', 'WooCommerce', 'e-commerce', 'storefront', 'storefronts',
    'merchandising', 'product listing', 'product listings', 'product media',
    'product page', 'product pages', 'catalog', 'catalogue', 'online store',
  ],
  ux: [
    'UX', 'UI', 'Figma', 'web design', 'web designer', 'website design', 'website redesign',
    'website redesigns', 'interface design', 'user experience', 'user flow', 'user flows',
    'wireframe', 'wireframes', 'wireframing', 'prototyping', 'landing page', 'landing pages',
    'product designer', 'mobile app',
  ],
  content: [
    'SEO', 'SEM', 'AEO', 'Ahrefs', 'Google Search Console', 'search intent',
    'keyword research', 'buying guides', 'editorial QA', 'content writing', 'content marketing',
    'digital marketing', 'content strategy', 'copywriting', 'content writer', 'freelance writer',
    'content refresh', 'blog', 'metadata', 'alt text', 'organic traffic', 'organic search',
  ],
  production: [
    'AI imagery', 'AI-assisted', 'generative AI', 'product imagery', 'lifestyle imagery',
    'compositing', 'retouching', 'short-form video', 'short-form videos', 'video editing',
    'video editor', 'video production', 'product video', 'product videos', 'CapCut', 'HeyGen',
    'Midjourney', 'creative production',
  ],
};

export function normalize(value) {
  return value.normalize('NFKD').toLowerCase()
    .replace(/\p{M}/gu,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim()
    .replace(/\be commerce\b/g,'ecommerce')
    .replace(/\be mail\b/g,'email')
    .replace(/\bwoo commerce\b/g,'woocommerce')
    .replace(/\bsearch engine optimi[sz]ation\b/g,'seo')
    .replace(/\banswer engine optimi[sz]ation\b/g,'aeo')
    .replace(/\b(content|email|digital) marketers?\b/g,'$1 marketing')
    .replace(/\bcv\b|\bcurriculum vitae\b/g,'resume');
}

export function matchRole(description) {
  const words = ' ' + normalize(description) + ' ';
  const matches = [];
  for (const [id, terms] of Object.entries(topics)) {
    const hits = terms.filter(term => words.includes(' ' + normalize(term) + ' '));
    if (hits.length) matches.push({id, terms:hits});
  }
  return matches;
}

// Prefer an exact title or action. Search by a skill when a common job suffix
// is all that separates the query from relevant evidence.
export function searchEntries(entries, input) {
  const query = normalize(input);
  if (!query) return entries.filter(e => e.initial);
  const tokens = query.split(' ').filter(w => !['and','the','a','for','an','of','in'].includes(w));
  const core = tokens.filter(w => !['specialist','expert','senior','manager','associate','with'].includes(w));
  const valid = core.length ? core : tokens;
  if (!valid.length) return [];
  return entries.map(item=>{
    const {title,haystack} = item;
    const rank = title === query ? 0 : title.startsWith(query) ? 1 :
      haystack.includes(query) ? 2 : tokens.every(word=>haystack.includes(word)) ? 3 :
      valid.every(word=>haystack.includes(word)) ? 4 : Infinity;
    return {item,rank};
  }).filter(hit=>Number.isFinite(hit.rank)).sort((a,b)=>a.rank-b.rank).map(hit=>hit.item);
}
