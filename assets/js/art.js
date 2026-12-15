/* Placeholder illustrations. Replace with real photography later. */
const leaf = (x, y, angle, scale, fill) =>
  `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})">
     <path d="M0 0C20-32 70-36 100 0C70 36 20 32 0 0Z" fill="${fill}"/>
     <path d="M4 0H86" stroke="#F5F0E5" stroke-width="1.5" opacity=".5"/>
   </g>`;

const bottle = (x, y, scale, tone, label) =>
  `<g transform="translate(${x} ${y}) scale(${scale})">
     <ellipse cx="60" cy="262" rx="70" ry="9" fill="#000" opacity=".12"/>
     <rect x="39" y="0" width="42" height="32" rx="5" fill="#153D2C"/>
     <path d="M42 32H78V56C78 70 120 76 120 108V244Q120 260 104 260H16Q0 260 0 244V108C0 76 42 70 42 56Z" fill="${tone}"/>
     <rect x="11" y="100" width="9" height="140" rx="4" fill="#fff" opacity=".18"/>
     <rect x="10" y="128" width="100" height="90" rx="4" fill="#F5F0E5"/>
     <text x="60" y="158" text-anchor="middle" font-family="Fraunces,Georgia,serif" font-size="19" fill="#153D2C">Herbora</text>
     <path d="M42 168H78" stroke="#477653"/>
     <text x="60" y="190" text-anchor="middle" font-family="Manrope,sans-serif" font-size="9" fill="#262A27">${label}</text>
     <text x="60" y="206" text-anchor="middle" font-family="Manrope,sans-serif" font-size="8" fill="#5E665F">SAMPLE</text>
   </g>`;

const svg = (w, h, body, alt) =>
  `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${alt}">${body}</svg>`;

const productArt = (p) =>
  p.image
    ? `<img src="${p.image}" alt="${p.name}" loading="lazy">`
    : svg(
        320,
        400,
        leaf(40, 330, -55, 1.3, "#477653") +
          leaf(280, 300, -125, 1.1, "#6B8F6F") +
          bottle(100, 75, 1, p.tone, p.size),
        `Illustration of ${p.name.replace("&", "and")}`,
      );

const heroArt = () =>
  svg(
    520,
    460,
    `<circle cx="270" cy="230" r="205" fill="#E6DECA"/>` +
      leaf(120, 260, -150, 1.6, "#477653") +
      leaf(400, 200, -40, 1.7, "#153D2C") +
      leaf(390, 330, 5, 1.2, "#6B8F6F") +
      bottle(95, 145, 0.95, "#2F5A3A", "Leaf Blend") +
      bottle(310, 160, 0.9, "#6E2F22", "Root &amp; Bark") +
      bottle(195, 90, 1.25, "#5B3A1E", "Classic Bitters") +
      leaf(70, 420, -18, 1.3, "#477653") +
      leaf(455, 425, 200, 1.2, "#477653"),
    "Illustration of Herbora bottles surrounded by leaves",
  );

const aboutArt = () =>
  svg(
    380,
    440,
    `<path d="M190 440C180 320 200 190 190 60" stroke="#153D2C" stroke-width="5" fill="none"/>` +
      [0, 1, 2, 3]
        .map(
          (i) =>
            leaf(190, 130 + i * 80, -145, 1.2 + i * 0.1, "#477653") +
            leaf(190, 100 + i * 80, -35, 1.2 + i * 0.1, "#2F5A3A"),
        )
        .join(""),
    "Illustration of a leafy stem",
  );
