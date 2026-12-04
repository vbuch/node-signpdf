const fs = require('node:fs');
const path = require('node:path');
const {pdfkitAddPlaceholder} = require('@signpdf/placeholder-pdfkit010');
const {P12Signer} = require('@signpdf/signer-p12');
const {default: signpdf} = require('@signpdf/signpdf');
const {approvalText, writeExamplePdf} = require('./branding');
const {createDocument, finishDocument} = require('./pdfkit-document');

async function work() {
    const pdf = createDocument({
        description: [
            approvalText[0],
            'Open the signature panel in a compatible PDF reader to view the signature details.',
        ],
    });

    const signingTime = new Date();
    const {signature, form, widget} = pdfkitAddPlaceholder({
        pdf,
        pdfBuffer: Buffer.alloc(0), // The PDF has no existing AcroForm.
        reason: 'Approves the sample document.',
        contactInfo: 'signpdf@example.com',
        name: 'signpdf',
        location: 'Example office',
        signingTime,
    });

    // Finalize the signature references before closing the PDFKit document.
    signature.end();
    form.end();
    widget.end();
    const pdfWithPlaceholder = await finishDocument(pdf);

    // Keep a copy with the placeholder for the separate with-placeholder example.
    writeExamplePdf('pdfkit010-with-placeholder.pdf', pdfWithPlaceholder);

    const certificatePath = path.join(__dirname, '../../../resources/certificate.p12');
    const signer = new P12Signer(fs.readFileSync(certificatePath));
    const signedPdf = await signpdf.sign(pdfWithPlaceholder, signer, signingTime);
    writeExamplePdf('pdfkit010.pdf', signedPdf);
}

work();
