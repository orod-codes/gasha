# Logo Files

Place your logo files in this folder.

## Supported Formats
- PNG (recommended for logos with transparency)
- SVG (recommended for scalable logos)
- JPG/JPEG (if no transparency needed)

## File Names
The login page is configured to use:
- `logo.png` (primary)
- `logo.svg` (alternative)

## How to Use

1. **Place your logo file here:**
   ```
   /public/logos/logo.png
   ```
   or
   ```
   /public/logos/logo.svg
   ```

2. **The logo will automatically appear in:**
   - Login page (left side - large)
   - Login page (mobile - top)
   - Login form header (small icon)

3. **If logo is not found:**
   - The system will automatically fallback to the Workflow icon
   - No errors will be shown

## Recommended Logo Sizes

- **Large logo (left side):** 200x200px or larger (will be scaled)
- **Small icon (form header):** 40x40px minimum
- **Mobile logo:** 64x64px minimum

## Example File Structure

```
public/
  logos/
    logo.png          ← Your main logo (PNG with transparency)
    logo.svg          ← Alternative SVG version
    logo-dark.png     ← Optional: dark mode version
    logo-light.png    ← Optional: light mode version
```

## Notes

- Files in `/public` folder are served from the root URL
- Access logo as: `/logos/logo.png`
- No import needed, just use the path directly in `src` attribute

