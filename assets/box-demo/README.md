# Create Your Own Box demo assets

The site serves the prebuilt widget JavaScript and CSS directly. Regenerate both assets from the app checkout after an upstream widget change.

```sh
node assets/box-demo/build-widget.mjs "/path/to/create-your-own-bundle"
```

The storefront component and pricing and selection rules come from the app. `widget.tsx` supplies the sample catalog, two offer definitions and a local cart.

## Catalog image source

The six WebP files in `catalog/` are tiles from a single generated product sheet. The built-in ImageGen tool used this prompt.

> Create one single high-end product photography contact sheet for the fictional North Batch bakery's demo catalog. Landscape 3:2 canvas, exactly six equal square cells in a tidy 3 columns by 2 rows grid, each cell one separate studio photograph. All cells completely fill their exact equal square with flat warm neutral white or light beige backdrop. No dividing lines, no text, no lettering, no logos, no labels, no people. Each object centered exactly within its own cell, generously inset from all edges so no object crosses into another cell. Soft natural top-left daylight, top-down / 3-quarter e-commerce angle, real edible texture. Row 1 left to right: a single rustic chocolate chip cookie with dark chunks; a single deeply dark double chocolate cookie; a single golden salted caramel cookie topped with caramel chunks and flakes. Row 2 left to right: neatly folded warm ivory gift-wrapping paper and a slate blue ribbon spool; a blank unprinted cream gift note card angled over an envelope; an open compact clean kraft bakery gift box containing neatly arranged mixed cookies. Minimal modern indie bakery art direction, black-neutral warmth without a colorful background. This is an image atlas, so follow the exact regular grid and leave no borders or gutters.

The app icon and both merchant images come from the app's listing assets.
