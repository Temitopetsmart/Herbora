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
  teas: imageUrl("photo-1754513346375-174bb9d083f1", 1000),
  dried: imageUrl("photo-1677339453040-9acc9dff1148", 1000),
  care: imageUrl("photo-1772191530787-b9546da02fbc", 1000),
};

const productPhotos = {
  1: imageUrl("photo-1608571423902-eed4a5ad8108"),
  2: imageUrl("photo-1550159793-871f0c58e882"),
  3: imageUrl("photo-1608571423902-eed4a5ad8108"),
  4: imageUrl("photo-1754513346375-174bb9d083f1"),
  5: imageUrl("photo-1677339453040-9acc9dff1148"),
  6: imageUrl("photo-1674141833226-9a28eb5935b4"),
  7: imageUrl("photo-1754513346375-174bb9d083f1"),
  8: imageUrl("photo-1772191530787-b9546da02fbc"),
  9: imageUrl("photo-1608571423902-eed4a5ad8108"),
  10: imageUrl("photo-1677339453040-9acc9dff1148"),
  11: imageUrl("photo-1674141833226-9a28eb5935b4"),
  12: imageUrl("photo-1609097164502-59a1f0f9a66f"),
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
    '" alt="Amber glass apothecary bottle in a botanical still life; illustrative stock photography." fetchpriority="high" decoding="async" referrerpolicy="no-referrer">' +
    '<div class="hero-photo-caption"><span>HERBORA</span><span>Herbal wellness collection</span></div>' +
  '</div>';

const aboutArt = () =>
  '<img class="story-photo" src="' + imageUrl("photo-1550159793-871f0c58e882", 1200) +
  '" alt="Amber glass bottles arranged on a light surface; illustrative stock photography." loading="lazy" decoding="async" referrerpolicy="no-referrer">';
