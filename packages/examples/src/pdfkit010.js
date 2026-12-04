var fs = require('fs');
var path = require('path');
var streamToBuffer = require('stream/consumers').buffer;
var PDFDocument = require('pdfkit');
var pdfkitVersion = require('pdfkit/package.json').version;
var signpdf = require('@signpdf/signpdf').default;
var P12Signer = require('@signpdf/signer-p12').P12Signer;
var pdfkitAddPlaceholder = require('@signpdf/placeholder-pdfkit010').pdfkitAddPlaceholder;

function work() {
    // Start a PDFKit document
    var prepareOnly = process.argv.includes('--prepare');
    var title = 'Document approval';
    var margin = 54;
    var pdf = new PDFDocument({
        size: 'A4',
        margin: margin,
        pdfVersion: '1.4',
        info: {Title: title, Author: '@signpdf examples'},
    });

    // Add the logo, title, and instructions to the page.
    var contentWidth = pdf.page.width - 2 * margin;
    var description = [
        prepareOnly ? 'This example was prepared for digital signing.' : 'This example records approval with a digital signature.',
        'Open the signature panel in a compatible PDF reader to view the signature details.',
    ];
    var logoPath = path.join(__dirname, '../assets/logo.png');
    pdf.image(logoPath, margin, 54, {width: 112});
    pdf.font('Helvetica-Bold')
        .fontSize(30)
        .fillColor('#173136')
        .text(title, margin, 133, {width: contentWidth});
    pdf.font('Helvetica')
        .fontSize(12)
        .fillColor('#4F656A')
        .text(description.join('\n'), margin, 184, {width: contentWidth, lineGap: 8});

    // Draw a footer rule with a hexagon at the left.
    var ruleY = pdf.page.height - 62;
    pdf.save()
        .lineWidth(0.7)
        .strokeColor('#ADCACC')
        .moveTo(margin + 9.2, ruleY)
        .lineTo(pdf.page.width - margin, ruleY)
        .stroke()
        .translate(margin, ruleY - 4)
        .path('M 0 4 L 2.3 0 L 6.9 0 L 9.2 4 L 6.9 8 L 2.3 8 Z')
        .fill('#008B93')
        .restore();
    var status = prepareOnly ? 'Prepared for signing with @signpdf.' : 'Signed with @signpdf.';
    var footer = `This document was generated with PDFKit ${pdfkitVersion}. ${status}`;
    pdf.fontSize(9)
        .fillColor('#4F656A')
        .text(footer, margin, pdf.page.height - 48, {lineBreak: false});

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
    var output = path.join(__dirname, '../output');
    fs.mkdirSync(output, {recursive: true});
    var pdfReady = streamToBuffer(pdf).then(function (pdfWithPlaceholder) {
        fs.writeFileSync(path.join(output, 'pdfkit010-with-placeholder.pdf'), pdfWithPlaceholder);
        return pdfWithPlaceholder;
    });
    pdf.end();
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
            fs.writeFileSync(path.join(output, 'pdfkit010.pdf'), signedPdf);
        });
}

work();