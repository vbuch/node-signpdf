# Usage examples

[![@signpdf](../../resources/logo-horizontal.svg)](https://github.com/vbuch/node-signpdf/)

## Visible signatures

The signature field shows the logo mark, the name from the sample certificate, and the signing date and time in UTC. Each example adds this artwork as the signature widget's normal appearance (`/AP /N`) before signing the PDF. Select the field in a PDF reader that supports digital signatures to see the certificate and other signature details.

| Generator | Source | Signed PDF |
| --- | --- | --- |
| pdf-lib | [pdf-lib-with-visual.js](src/pdf-lib-with-visual.js) | [Open signed PDF](previews/pdf-lib.pdf) |
| PDFKit 0.10 | [pdfkit010-with-visual.js](src/pdfkit010-with-visual.js) | [Open signed PDF](previews/pdfkit010-with-visual.pdf) |

## Run the examples

Install and build from the repository root with Node.js 22 or later and Yarn Classic. On Windows, run these commands in Git Bash.

```bash
git clone https://github.com/vbuch/node-signpdf.git
cd node-signpdf
yarn install --frozen-lockfile
yarn build
cd packages/examples
```

Generate the two PDFs with visible signatures.

```bash
node src/pdf-lib-with-visual.js
node src/pdfkit010-with-visual.js
```

| Other examples | Command |
| --- | --- |
| [JavaScript](src/javascript.js) | `yarn js` |
| [TypeScript](src/typescript.ts) | `yarn ts` |
| [Sign an existing PDF with pdf-lib](src/pdf-lib.js) | `node src/pdf-lib.js` |
| [Generate and sign a PDF with PDFKit 0.10](src/pdfkit010.js) | `node src/pdfkit010.js` |
| [Sign a PDF with a placeholder](src/with-placeholder.js) | `node src/with-placeholder.js` |
| [Add multiple signatures](src/multiple-signatures.js) | `node src/multiple-signatures.js` |

The standalone signing example uses the [bundled branded PDF with an empty signature placeholder](../../resources/with-placeholder.pdf). The scripts write to `packages/examples/output/`.

The PNGs in `assets/` come from the [project logo](../../resources/logo-horizontal.svg). `mark.png` is a crop of the hexagon at the left of the logo.
