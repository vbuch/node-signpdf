# SOURCES

Sources for the PDF fixtures and artwork.

## contributing.pdf

Exported/Printed from Chrome viewing an altered version of CONTRIBUTING.md on GitHub.

## formexample.pdf

[foersom.com](http://foersom.com/net/HowTo/data/OoPdfFormExample.pdf)

## incrementally_signed.pdf

w3dummy.pdf signed by tests with plainAddPlaceholder().

## purchase-agreement.pdf

Generated with PDFKit 0.10 as an unsigned A4 purchase agreement with the signpdf logo and footer. The JavaScript, TypeScript, and multiple-signature examples use it as their input.

## signed.pdf

Generated with PDFKit and signed by tests.

## social-preview.png

The signpdf wordmark and a crop of the [signed pdf-lib sample](../packages/examples/previews/pdf-lib.pdf).

## w3dummy.pdf

[w3.org](https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf)

## with-placeholder.pdf

The branded PDFKit template with an empty signature placeholder. Run these commands from the repository root after building the packages.

```bash
node packages/examples/src/pdfkit010.js --prepare
cp packages/examples/output/pdfkit010-with-placeholder.pdf resources/with-placeholder.pdf
```
