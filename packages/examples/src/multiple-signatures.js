const fs = require('fs');
const path = require('path');
const { plainAddPlaceholder } = require('@signpdf/placeholder-plain');
const signpdf = require('@signpdf/signpdf').default;
const { P12Signer } = require('@signpdf/signer-p12');
const { writeExamplePdf } = require('./branding');
const { createDocument, finishDocument } = require('./pdfkit-document');

const buyer = {
    name: 'John Doe',
    contactInfo: 'john@example.com',
    reason: 'Agrees to buy the trailer.',
    certificate: 'certificate.p12',
};
const seller = {
    name: 'Jane Smith',
    contactInfo: 'jane@example.com',
    reason: 'Agrees to sell the trailer.',
    certificate: 'bundle.p12',
};

async function signCopy(pdfBuffer, { certificate, name, contactInfo, reason }, filename) {
    const pdfWithPlaceholder = plainAddPlaceholder({
        pdfBuffer,
        name,
        contactInfo,
        reason,
        location: 'Free World',
    });
    const certificateBuffer = fs.readFileSync(path.join(__dirname, '../../../resources', certificate));
    const signedPdf = await signpdf.sign(pdfWithPlaceholder, new P12Signer(certificateBuffer));
    writeExamplePdf(filename, signedPdf);
    return signedPdf;
}

async function work() {
    const pdf = createDocument({
        title: 'Trailer purchase agreement',
        description: [
            'John Doe agrees to buy a trailer from Jane Smith.',
            'Both parties sign a copy of the agreement.',
        ],
    });
    const pdfBuffer = await finishDocument(pdf);

    // Each second signature is applied to the bytes from the first signing step.
    const buyerFirst = await signCopy(pdfBuffer, buyer, 'multiple-signatures-buyer-seller-1.pdf');
    await signCopy(buyerFirst, seller, 'multiple-signatures-buyer-seller-2.pdf');

    const sellerFirst = await signCopy(pdfBuffer, seller, 'multiple-signatures-seller-buyer-1.pdf');
    await signCopy(sellerFirst, buyer, 'multiple-signatures-seller-buyer-2.pdf');
}

work();
