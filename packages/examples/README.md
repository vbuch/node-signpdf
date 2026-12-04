# Usage examples

[![@signpdf](../../resources/logo-horizontal.svg)](https://github.com/vbuch/node-signpdf/)

## Visible signatures

The signature field shows the logo mark, the name from the sample certificate, and the signing date and time in UTC. Each example adds this artwork as the signature widget's normal appearance (`/AP /N`) before signing the PDF. Select the field in a PDF reader that supports digital signatures to see the certificate and other signature details.

| Generator | Source | Signed PDF |
| --- | --- | --- |
| pdf-lib | [pdf-lib.js](src/pdf-lib.js) | [Open signed PDF](previews/pdf-lib.pdf) |
| PDFKit 0.10 | [pdfkit010-with-visual.js](src/pdfkit010-with-visual.js) | [Open signed PDF](previews/pdfkit010-with-visual.pdf) |

## Run the examples

Install and build from the repository root with Node.js 22 or later and Yarn Classic. On Windows, run these commands in Git Bash.

```bash
git clone git@github.com:vbuch/node-signpdf.git
cd node-signpdf
yarn install --frozen-lockfile
yarn build
cd packages/examples
```

Generate the two PDFs with visible signatures.

```bash
node src/pdf-lib.js
node src/pdfkit010-with-visual.js
```

Each script shows the complete signing flow and reads its sample inputs from disk. The JavaScript and TypeScript examples add a placeholder to an unsigned PDF and sign it. The multiple-signature example signs two copies of that PDF, with the buyer and seller signing in a different order on each copy. [JavaScript source](src/javascript.js) | [TypeScript source](src/typescript.ts) | [Multiple signatures source](src/multiple-signatures.js) | [Unsigned purchase agreement](../../resources/purchase-agreement.pdf)

```bash
yarn js
yarn ts
node src/multiple-signatures.js
```

The standalone example signs a branded PDF that already contains a placeholder. [Source](src/with-placeholder.js)

```bash
node src/with-placeholder.js
```

The PDFKit example with an invisible signature also saves a copy with the placeholder. To sign that copy, pass its path to the standalone example. [Source](src/pdfkit010.js)

```bash
node src/pdfkit010.js
node src/with-placeholder.js output/pdfkit010-with-placeholder.pdf
```

The scripts write to `packages/examples/output/`. The templates use the project logo and a hexagon footer showing the PDF generator and its installed version.

The PNGs in `assets/` come from the [project logo](../../resources/logo-horizontal.svg). `mark.png` is a crop of the hexagon at the left of the logo.
