const fs = require('fs');
const path = require('path');
const signpdf = require('@signpdf/signpdf').default;
const { P12Signer } = require('@signpdf/signer-p12');
const { writeExamplePdf } = require('./branding');

async function work() {
    // This input already contains a signature placeholder.
    const sourcePath = process.argv[2] || path.join(__dirname, '../../../resources/with-placeholder.pdf');
    const pdfWithPlaceholder = fs.readFileSync(sourcePath);
    const certificate = fs.readFileSync(path.join(__dirname, '../../../resources/certificate.p12'));

    const signedPdf = await signpdf.sign(pdfWithPlaceholder, new P12Signer(certificate));
    writeExamplePdf('with-placeholder.pdf', signedPdf);
}

work();
