var fs = require('fs');
var path = require('path');
var signpdf = require('@signpdf/signpdf').default;
var P12Signer = require('@signpdf/signer-p12').P12Signer;
var pdfkitAddPlaceholder = require('@signpdf/placeholder-pdfkit010').pdfkitAddPlaceholder;
var branding = require('./branding');
var pdfkitDocument = require('./pdfkit-document');

function work() {
    // Start a PDFKit document
    var prepareOnly = process.argv.includes('--prepare');
    var pdf = pdfkitDocument.createDocument({
        prepared: prepareOnly,
        description: [
            prepareOnly ? 'This example was prepared for digital signing.' : branding.approvalText[0],
            'Open the signature panel in a compatible PDF reader to view the signature details.',
        ],
    });

    // Here comes the signing. We need to add the placeholder so that we can later sign.
    var signingTime = new Date();
    var refs = pdfkitAddPlaceholder({
        pdf: pdf,
        pdfBuffer: Buffer.alloc(0), // The PDF has no existing AcroForm.
        reason: 'Approves the sample document.',
        contactInfo: 'signpdf@example.com',
        name: 'signpdf',
        location: 'Example office',
        signingTime: signingTime,
    });
    if (prepareOnly) {
        // The CMS signature supplies the signing time when this fixture is used.
        delete refs.signature.data.M;
    }

    // `refs` here contains PDFReference objects to signature, form and widget.
    // PDFKit doesn't know much about them, so it won't .end() them. We need to do that for it.
    Object.keys(refs).forEach(function (key) {
        refs[key].end();
    });

    // Keep a copy with the placeholder for the separate with-placeholder example.
    var pdfReady = pdfkitDocument.finishDocument(pdf).then(function (pdfWithPlaceholder) {
        branding.writeExamplePdf('pdfkit010-with-placeholder.pdf', pdfWithPlaceholder);
        return pdfWithPlaceholder;
    });
    if (prepareOnly) {
        return;
    }

    // certificate.p12 is the certificate that is going to be used to sign
    var certificatePath = path.join(__dirname, '/../../../resources/certificate.p12');
    var certificateBuffer = fs.readFileSync(certificatePath);
    var signer = new P12Signer(certificateBuffer);

    // Once the PDF is ready we need to sign it and eventually store it on disc.
    pdfReady
        .then(function (pdfWithPlaceholder) {
            return signpdf.sign(pdfWithPlaceholder, signer, signingTime);
        })
        .then(function (signedPdf) {
            branding.writeExamplePdf('pdfkit010.pdf', signedPdf);
        });
}

work();