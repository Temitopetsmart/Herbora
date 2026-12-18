/* Demonstration data. Later this comes from MySQL. */
const HERBORA = {
  config: {
    name: "Herbora",
    locale: "en-NG",
    currency: "NGN",
    announcement:
      "Demo store: sample products and prices. No real orders or payments.",
    address: "Store address to be supplied",
  },

  categories: [
    { id: "blends", name: "Herbal Blends", icon: "fa-bottle-droplet" },
    { id: "teas", name: "Herbal Teas", icon: "fa-mug-hot" },
    { id: "dried", name: "Dried Botanicals", icon: "fa-seedling" },
    { id: "care", name: "Body Care", icon: "fa-spa" },
  ],

  // To use a real photo, set image: "assets/images/your-file.jpg"
  products: [
    {
      id: 1,
      slug: "classic-herbal-bitters",
      name: "Classic Herbal Bitters",
      category: "blends",
      price: 4500,
      size: "500 ml",
      inStock: true,
      featured: true,
      best: true,
      tone: "#5B3A1E",
      image: "",
    },
    {
      id: 2,
      slug: "forest-leaf-blend",
      name: "Forest Leaf Blend",
      category: "blends",
      price: 5000,
      size: "500 ml",
      inStock: true,
      featured: true,
      best: false,
      tone: "#2F5A3A",
      image: "",
    },
    {
      id: 3,
      slug: "root-and-bark-blend",
      name: "Root & Bark Blend",
      category: "blends",
      price: 5500,
      size: "750 ml",
      inStock: false,
      featured: false,
      best: true,
      tone: "#6E2F22",
      image: "",
    },
    {
      id: 4,
      slug: "lemongrass-tea",
      name: "Lemongrass Leaf Tea",
      category: "teas",
      price: 2500,
      size: "20 bags",
      inStock: true,
      featured: true,
      best: false,
      tone: "#8A8A2E",
      image: "",
    },
    {
      id: 5,
      slug: "ginger-clove-tea",
      name: "Ginger & Clove Tea",
      category: "teas",
      price: 2800,
      size: "20 bags",
      inStock: true,
      featured: false,
      best: true,
      tone: "#B0732A",
      image: "",
    },
    {
      id: 6,
      slug: "dried-hibiscus",
      name: "Dried Hibiscus Petals",
      category: "dried",
      price: 2000,
      size: "200 g",
      inStock: true,
      featured: true,
      best: false,
      tone: "#7D1F35",
      image: "",
    },
    {
      id: 7,
      slug: "moringa-leaf-powder",
      name: "Moringa Leaf Powder",
      category: "dried",
      price: 3200,
      size: "150 g",
      inStock: true,
      featured: false,
      best: true,
      tone: "#4C6B2F",
      image: "",
    },
    {
      id: 8,
      slug: "shea-neem-balm",
      name: "Shea & Neem Body Balm",
      category: "care",
      price: 3500,
      size: "100 g",
      inStock: true,
      featured: false,
      best: false,
      tone: "#A98B5D",
      image: "",
    },
  ],

  reviews: [
    {
      name: "Sample Customer A",
      rating: 5,
      date: "Sample date",
      text: "Ordering was easy and the packaging looked neat.",
    },
    {
      name: "Sample Customer B",
      rating: 4,
      date: "Sample date",
      text: "I liked being able to choose store pickup.",
    },
    {
      name: "Sample Customer C",
      rating: 5,
      date: "Sample date",
      text: "The consultation helped me understand the product range.",
    },
  ],
};

const money = (amount) =>
  new Intl.NumberFormat(HERBORA.config.locale, {
    style: "currency",
    currency: HERBORA.config.currency,
    maximumFractionDigits: 0,
  }).format(amount);

const findProduct = (id) => HERBORA.products.find((p) => p.id === Number(id));

/* ===== Phase 2 data ===== */
HERBORA.products.push(
  {
    id: 9,
    slug: "bitter-leaf-blend",
    name: "Bitter Leaf Blend",
    category: "blends",
    price: 4800,
    size: "500 ml",
    inStock: true,
    featured: false,
    best: false,
    tone: "#35532E",
    image: "",
  },
  {
    id: 10,
    slug: "scent-leaf-tea",
    name: "Scent Leaf Tea",
    category: "teas",
    price: 2600,
    size: "20 bags",
    inStock: true,
    featured: false,
    best: false,
    tone: "#5F7A3A",
    image: "",
  },
  {
    id: 11,
    slug: "dried-ginger-slices",
    name: "Dried Ginger Slices",
    category: "dried",
    price: 1800,
    size: "150 g",
    inStock: true,
    featured: false,
    best: false,
    tone: "#A9803F",
    image: "",
  },
  {
    id: 12,
    slug: "herbal-black-soap",
    name: "Herbal Black Soap",
    category: "care",
    price: 1500,
    size: "150 g",
    inStock: true,
    featured: false,
    best: false,
    tone: "#3A2E24",
    image: "",
  },
);

// Neutral placeholder descriptions. No health claims.
const descriptions = {
  1: "A bottled herbal blend with a characteristically bitter taste.",
  2: "A leaf-based herbal blend, bottled and ready to store.",
  3: "A blend prepared from selected roots and barks.",
  4: "Lemongrass leaf tea bags with a light citrus aroma.",
  5: "Tea bags combining ginger and clove for a warm, spicy taste.",
  6: "Dried hibiscus petals, commonly used to make zobo drink.",
  7: "Moringa leaves, dried and milled into a fine powder.",
  8: "A body balm made with shea butter and neem.",
  9: "A bottled blend featuring bitter leaf.",
  10: "Tea bags made with scent leaf, a familiar aromatic herb.",
  11: "Sliced and dried ginger for cooking or infusions.",
  12: "Black soap for everyday washing.",
};
HERBORA.products.forEach((p) => {
  p.description = descriptions[p.id];
});

HERBORA.productReviews = {
  1: [
    {
      name: "Sample Customer A",
      rating: 5,
      date: "Sample date",
      text: "The bottle arrived well sealed.",
    },
    {
      name: "Sample Customer B",
      rating: 4,
      date: "Sample date",
      text: "Clear label and easy to order.",
    },
  ],
  4: [
    {
      name: "Sample Customer C",
      rating: 4,
      date: "Sample date",
      text: "I liked the aroma.",
    },
  ],
};


/* Admin catalogue preview overrides. PHP/MySQL will replace this browser storage layer. */
(() => {
  try {
    const savedCategories = JSON.parse(localStorage.getItem("herbora_categories"));
    const savedProducts = JSON.parse(localStorage.getItem("herbora_products"));

    if (Array.isArray(savedCategories)) {
      HERBORA.categories = savedCategories.filter((category) =>
        category && typeof category.id === "string" && typeof category.name === "string"
      );
    }

    if (Array.isArray(savedProducts)) {
      HERBORA.products = savedProducts.filter((product) =>
        product && Number.isFinite(Number(product.id)) &&
        typeof product.slug === "string" && typeof product.name === "string" &&
        typeof product.category === "string"
      ).map((product) => ({
        ...product,
        id: Number(product.id),
        price: Math.max(0, Number(product.price) || 0),
        inStock: Boolean(product.inStock),
        featured: Boolean(product.featured),
        best: Boolean(product.best),
        size: String(product.size || ""),
        description: String(product.description || ""),
        image: String(product.image || ""),
      }));
    }
  } catch (error) {
    console.warn("Herbora catalogue preview data could not be loaded.", error);
  }
})();


/* Store profile overrides from the Phase 5 browser settings preview. */
(() => {
  try {
    const saved = JSON.parse(localStorage.getItem("herbora_store_settings"));
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) return;
    const fields = {
      storeName: "name",
      email: "email",
      phone: "phone",
      whatsapp: "whatsapp",
      address: "address",
    };
    Object.entries(fields).forEach(([source, target]) => {
      if (typeof saved[source] === "string" && saved[source].trim()) {
        HERBORA.config[target] = saved[source].trim();
      }
    });
  } catch (error) {
    console.warn("Herbora store settings could not be loaded.", error);
  }
})();
