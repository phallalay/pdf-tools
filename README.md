# PDF Tools

Simple static web app for common PDF tasks directly in the browser.

## Features

- Merge multiple PDF files into one PDF
- Split selected PDF pages into separate PDF files
- Light PDF compression by re-saving and cleaning metadata
- Convert PDF pages to PNG or JPEG images
- Convert PNG, JPG, JPEG, and WebP images to one PDF
- Maximum file size: 16MB per file
- Maximum number of files: 10
- Reorder selected files by drag and drop for multi-file tools
- Download button appears after processing
- Shareable URLs for each tool, such as `#split` and `#image-to-pdf`
- No backend, database, or upload storage required

## Tool URLs
https://pdf-tools.phalla.info
Each tool can be opened directly by appending a URL hash:

- `#merge`
- `#split`
- `#compress`
- `#pdf-to-image`
- `#image-to-pdf`

## Deploy on cPanel

Upload these files to your website folder, usually `public_html`:

- `index.html`
- `styles.css`
- `app.js`

The app uses `pdf-lib`, `JSZip`, and `PDF.js` from public CDNs, so users need internet access when opening the page.
