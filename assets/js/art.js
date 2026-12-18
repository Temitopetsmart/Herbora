/*
 * Visual assets for the Herbora demo.
 * Temporary photography is sourced from free Unsplash/Pexels image pages.
 * These images are illustrative only and are not the business's actual packaging.
 * Final brand/product photography should replace these URLs when supplied.
 */
const imageUrl = (photoId, width = 1100) =>
  "https://images.unsplash.com/" + photoId + "?auto=format&fit=crop&w=" + width + "&q=82";

const categoryPhotos = {
  blends: imageUrl("photo-1793100123550-1f5d5138df9a", 1200),
  teas: imageUrl("photo-1737976685171-73d29d1e55d9", 1000),
  dried: imageUrl("photo-1771128264855-1c032332cbc8", 1000),
  care: imageUrl("photo-1792071577259-a759c0041099", 1000),
};

const productPhotos = {
  1: imageUrl("photo-1793100123550-1f5d5138df9a"),
  2: imageUrl("photo-1771128264855-1c032332cbc8"),
  3: "https://images.pexels.com/photos/6694188/pexels-photo-6694188.jpeg?auto=compress&cs=tinysrgb&w=1100",
  4: imageUrl("photo-1737976685171-73d29d1e55d9"),
  5: imageUrl("photo-1773479089546-49ff98325518"),
  6: imageUrl("photo-1757802412806-433e4e60eec7"),
  7: imageUrl("photo-1771128264855-1c032332cbc8"),
  8: imageUrl("photo-1792071577259-a759c0041099"),
  9: imageUrl("photo-1793100123550-1f5d5138df9a"),
  10: imageUrl("photo-1732377448751-bb44ea81c5ac"),
  11: imageUrl("photo-1757802412806-433e4e60eec7"),
  12: imageUrl("photo-1739981248829-ac9d4a6fecfa"),
};

const productArt = (product) => {
  const src = product.image || productPhotos[product.id] || categoryPhotos[product.category];
  const alt = "Illustrative stock photograph for " + product.name + "; actual Herbora packaging may differ.";
  return '<img class="product-photo" src="' + src + '" alt="' + alt +
    '" loading="lazy" decoding="async" referrerpolicy="no-referrer">' +
    '<span class="image-disclaimer">Illustrative image</span>';
};

const heroArt = () =>
  '<div class="hero-visual">' +
    '<img src="' + imageUrl("photo-1793100123550-1f5d5138df9a", 1500) +
    '" alt="Amber glass bottle and dried botanicals in a natural product still life; illustrative stock photography." fetchpriority="high" decoding="async" referrerpolicy="no-referrer">' +
    '<div class="hero-photo-caption"><span>HERBORA</span><span>Herbal wellness collection</span></div>' +
  '</div>';

const aboutArt = () =>
  '<img class="story-photo" src="https://images.pexels.com/photos/6694188/pexels-photo-6694188.jpeg?auto=compress&cs=tinysrgb&w=1200" alt="Amber glass bottles arranged with dried herbs on a light surface; illustrative stock photography." loading="lazy" decoding="async" referrerpolicy="no-referrer">';
