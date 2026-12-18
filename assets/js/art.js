/*
 * Visual assets for the Herbora demo.
 * Temporary photography uses free Unsplash images and is illustrative only.
 * These are not the business's actual products or packaging.
 * Replace them with approved brand/product photography before launch.
 */
const imageUrl = (photoId, width = 1100) =>
  "https://images.unsplash.com/" + photoId +
  "?auto=format&fit=crop&w=" + width + "&q=82";

const categoryPhotos = {
  blends: imageUrl("photo-1608571423902-eed4a5ad8108", 1200),
  teas: imageUrl("photo-1773479089546-49ff98325518", 1000),
  dried: imageUrl("photo-1771128264855-1c032332cbc8", 1000),
  care: imageUrl("photo-1563804449427-422edb22ebda", 1000),
};

const productPhotos = {
  1: imageUrl("photo-1608571423902-eed4a5ad8108"),
  2: imageUrl("photo-1771128264855-1c032332cbc8"),
  3: imageUrl("photo-1771128264855-1c032332cbc8"),
  4: imageUrl("photo-1773479089546-49ff98325518"),
  5: imageUrl("photo-1773479089546-49ff98325518"),
  6: imageUrl("photo-1771128264855-1c032332cbc8"),
  7: imageUrl("photo-1771128264855-1c032332cbc8"),
  8: imageUrl("photo-1563804449427-422edb22ebda"),
  9: imageUrl("photo-1608571423902-eed4a5ad8108"),
  10: imageUrl("photo-1773479089546-49ff98325518"),
  11: imageUrl("photo-1771128264855-1c032332cbc8"),
  12: imageUrl("photo-1563804449427-422edb22ebda"),
};

const productArt = (product) => {
  const src = product.image || productPhotos[product.id] || categoryPhotos[product.category];
  const alt = "Illustrative stock photograph for " + product.name +
    "; actual Herbora packaging may differ.";
  return (
    '<img class="product-photo" src="' + src + '" alt="' + alt +
    '" loading="lazy" decoding="async" referrerpolicy="no-referrer">' +
    '<span class="image-disclaimer">Illustrative image</span>'
  );
};

const heroArt = () =>
  '<div class="hero-visual">' +
    '<img src="' + imageUrl("photo-1608571423902-eed4a5ad8108", 1500) +
    '" alt="Amber glass apothecary bottle on a wooden pedestal with palm-leaf shadows; illustrative stock photography." fetchpriority="high" decoding="async" referrerpolicy="no-referrer">' +
    '<div class="hero-photo-caption"><span>HERBORA</span><span>Herbal wellness collection</span></div>' +
  '</div>';

const aboutArt = () =>
  '<img class="story-photo" src="' + imageUrl("photo-1771128264855-1c032332cbc8", 1200) +
  '" alt="Dried botanicals stored in glass jars; illustrative stock photography." loading="lazy" decoding="async" referrerpolicy="no-referrer">';
