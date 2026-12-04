const fs = require('fs');
const path = require('path');
const { plainAddPlaceholder } = require('@signpdf/placeholder-plain');
const signpdf = require('@signpdf/signpdf').default;
const { P12Signer } = require('@signpdf/signer-p12');
const { writeExamplePdf } = require('./branding');
const { createDocument, finishDocument } = require('./pdfkit-document');

async function work() {
    // Generate a PDF to stand in for the existing file you want to sign.
    const pdf = createDocument({
        description: ['This example signs an existing PDF buffer from JavaScript.'],
    });
    const pdfBuffer = await finishDocument(pdf);

    const certificate = fs.readFileSync(path.join(__dirname, '../../../resources/certificate.p12'));
    const signer = new P12Signer(certificate);
    const pdfWithPlaceholder = plainAddPlaceholder({
        pdfBuffer,
        reason: 'Approved this example document.',
        contactInfo: 'signpdf@example.com',
        name: 'John Doe',
        location: 'Free World',
    });

    const signedPdf = await signpdf.sign(pdfWithPlaceholder, signer);
    writeExamplePdf('javascript.pdf', signedPdf);
}

work();
