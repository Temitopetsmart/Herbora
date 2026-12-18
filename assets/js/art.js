/*
 * Illustrative photo assets for the Herbora demo.
 * Replace these with approved product photography before a real launch.
 */
const imageUrl = (photoId, width = 1100) =>
  "https://images.unsplash.com/" + photoId + "?auto=format&fit=crop&w=" + width + "&q=82";

const categoryPhotos = {
  blends: imageUrl("photo-1608571423902-eed4a5ad8108", 1200),
  teas: imageUrl("photo-1773479089546-49ff98325518", 1000),
  dried: imageUrl("photo-1771128264855-1c032332cbc8", 1000),
  care: imageUrl("photo-1563804449427-422edb22ebda", 1000),
};

const productPhotos = {
  1: categoryPhotos.blends,
  2: imageUrl("photo-1771128264855-1c032332cbc8"),
  3: imageUrl("photo-1608571423902-eed4a5ad8108"),
  4: categoryPhotos.teas,
  5: imageUrl("photo-1773479089546-49ff98325518"),
  6: categoryPhotos.dried,
  7: imageUrl("photo-1771128264855-1c032332cbc8"),
  8: categoryPhotos.care,
  9: imageUrl("photo-1608571423902-eed4a5ad8108"),
  10: imageUrl("photo-1773479089546-49ff98325518"),
  11: imageUrl("photo-1771128264855-1c032332cbc8"),
  12: imageUrl("photo-1563804449427-422edb22ebda"),
};

const galleryPhotos = {
  blends: [
    imageUrl("photo-1608571423902-eed4a5ad8108"),
    imageUrl("photo-1771128264855-1c032332cbc8"),
    "https://images.pexels.com/photos/6694188/pexels-photo-6694188.jpeg?auto=compress&cs=tinysrgb&w=1100",
  ],
  teas: [
    imageUrl("photo-1773479089546-49ff98325518"),
    imageUrl("photo-1771128264855-1c032332cbc8"),
    imageUrl("photo-1608571423902-eed4a5ad8108"),
  ],
  dried: [
    imageUrl("photo-1771128264855-1c032332cbc8"),
    imageUrl("photo-1773479089546-49ff98325518"),
    "https://images.pexels.com/photos/6694188/pexels-photo-6694188.jpeg?auto=compress&cs=tinysrgb&w=1100",
  ],
  care: [
    imageUrl("photo-1563804449427-422edb22ebda"),
    imageUrl("photo-1608571423902-eed4a5ad8108"),
    imageUrl("photo-1771128264855-1c032332cbc8"),
  ],
};

const categoryNameForArt = (category) => ({
  blends: "herbal blend",
  teas: "herbal tea",
  dried: "dried botanical",
  care: "body care",
}[category] || "herbal product");

const safeImageSource = (value) => {
  if (typeof value !== "string" || !value.trim()) return "";
  try {
    const parsed = new URL(value.trim(), location.href);
    return ["https:", "http:"].includes(parsed.protocol) ? parsed.href : "";
  } catch {
    return "";
  }
};

const productGallery = (product) => {
  const supplied = Array.isArray(product.gallery) && product.gallery.length
    ? product.gallery
    : null;

  if (supplied) {
    const cleaned = supplied.slice(0, 6).map((entry, index) => {
      const item = typeof entry === "string" ? { src: entry } : entry;
      if (!item || typeof item !== "object") return null;
      return {
        src: safeImageSource(item.src),
        alt: typeof item.alt === "string" ? item.alt.slice(0, 180) : product.name + " product photograph, view " + (index + 1),
        label: typeof item.label === "string" ? item.label.slice(0, 60) : "View " + (index + 1),
        illustrative: Boolean(item.illustrative),
      };
    }).filter((item) => item && item.src);
    if (cleaned.length) return cleaned;
  }

  const primary = safeImageSource(product.image) || productPhotos[product.id] || categoryPhotos[product.category] || categoryPhotos.blends;
  const alternatives = (galleryPhotos[product.category] || []).filter((src) => src !== primary);
  return [primary, ...alternatives].slice(0, 3).map((src, index) => ({
    src,
    alt: "Illustrative " + categoryNameForArt(product.category) + " photograph for " +
      product.name + ". Actual Herbora product packaging may differ.",
    label: ["Main preview", "Product inspiration", "Ingredient inspiration"][index] || "Preview",
    illustrative: true,
  }));
};

const productArt = (product) => {
  const item = productGallery(product)[0];
  const attr = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[char]));
  return '<img class="product-photo" src="' + attr(item.src) + '" alt="' + attr(item.alt) +
    '" loading="lazy" decoding="async" referrerpolicy="no-referrer">' +
    (item.illustrative ? '<span class="image-disclaimer">Illustrative image</span>' : "");
};

const heroArt = () =>
  '<div class="hero-visual">' +
    '<img src="' + imageUrl("photo-1608571423902-eed4a5ad8108", 1500) +
    '" alt="Amber apothecary bottle in a botanical still life; illustrative stock photography." fetchpriority="high" decoding="async" referrerpolicy="no-referrer">' +
    '<div class="hero-photo-caption"><span>HERBORA</span><span>Herbal wellness collection</span></div>' +
  '</div>';

const aboutArt = () =>
  '<img class="story-photo" src="' + imageUrl("photo-1771128264855-1c032332cbc8", 1200) +
  '" alt="Dried botanicals stored in glass jars; illustrative stock photography." loading="lazy" decoding="async" referrerpolicy="no-referrer">';
