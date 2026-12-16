var fs = require('fs');
var path = require('path');
var {
    PDFDict,
    PDFDocument,
    PDFWidgetAnnotation,
    PageSizes,
    StandardFonts,
    degrees,
    drawImage,
    drawRectangle,
    drawText,
    rgb,
} = require('pdf-lib');
var pdfLibVersion = require('pdf-lib/package.json').version;
var pdflibAddPlaceholder = require('@signpdf/placeholder-pdf-lib').pdflibAddPlaceholder;
var signpdf = require('@signpdf/signpdf').default;
var P12Signer = require('@signpdf/signer-p12').P12Signer;

var logoPath = path.join(__dirname, '../assets/logo.png');
var markPath = path.join(__dirname, '../assets/mark.png');
var margin = 54;
var signatureBox = {top: 266, width: 216, height: 58};
var colors = {
    ink: pdfColor('#173136'),
    muted: pdfColor('#4F656A'),
    teal: pdfColor('#008B93'),
    rule: pdfColor('#ADCACC'),
    tint: pdfColor('#EFF8F8'),
};

function pdfColor(hex) {
    return rgb(
        Number.parseInt(hex.slice(1, 3), 16) / 255,
        Number.parseInt(hex.slice(3, 5), 16) / 255,
        Number.parseInt(hex.slice(5, 7), 16) / 255,
    );
}

function drawDocument(page, logo, regular, bold) {
    var {width, height} = page.getSize();
    var logoSize = logo.scale(112 / logo.width);
    page.drawImage(logo, {x: margin, y: height - margin - logoSize.height, ...logoSize});
    page.drawText('Document approval', {
        x: margin,
        y: height - 155,
        size: 30,
        font: bold,
        color: colors.ink,
    });
    page.drawText(
        'This example records approval with a digital signature.\n'
        + 'Select the signature field to view its details in a compatible PDF reader.',
        {
            x: margin,
            y: height - 193,
            size: 12,
            lineHeight: 20,
            font: regular,
            color: colors.muted,
        },
    );

    page.drawLine({
        start: {x: margin + 4.6, y: 62},
        end: {x: width - margin, y: 62},
        thickness: 0.75,
        color: colors.rule,
    });
    page.drawSvgPath('M 0 4 L 2.3 0 L 6.9 0 L 9.2 4 L 6.9 8 L 2.3 8 Z', {
        x: margin,
        y: 66,
        color: colors.teal,
    });
    page.drawText(`This document was generated with pdf-lib ${pdfLibVersion}. Signed with @signpdf.`, {
        x: margin,
        y: 42,
        size: 8,
        font: regular,
        color: colors.muted,
    });
}

function setSignatureAppearance(page, mark, regular, bold, signerName, signingTime) {
    // The placeholder helper appends its widget to the page's annotations.
    var annotations = page.node.Annots();
    var widget = PDFWidgetAnnotation.fromDict(annotations.lookup(annotations.size() - 1, PDFDict));
    var context = page.doc.context;
    var {width, height} = signatureBox;
    var rotation = {rotate: degrees(0), xSkew: degrees(0), ySkew: degrees(0)};
    var markSize = mark.scale(30 / mark.width);
    var utcTime = signingTime.toISOString().slice(0, 19).replace('T', ' ');
    var appearance = context.formXObject([
        ...drawRectangle({
            x: 0.5,
            y: 0.5,
            width: width - 1,
            height: height - 1,
            borderWidth: 1,
            borderColor: colors.rule,
            color: colors.tint,
            ...rotation,
        }),
        ...drawImage('BrandMark', {x: 14, y: (height - markSize.height) / 2, ...markSize, ...rotation}),
        ...drawText(bold.encodeText(`Digitally signed by ${signerName}`), {
            x: 56,
            y: 33,
            size: 11.5,
            font: 'Bold',
            color: colors.ink,
            ...rotation,
        }),
        ...drawText(regular.encodeText(`Date: ${utcTime} UTC`), {
            x: 56,
            y: 17,
            size: 10,
            font: 'Regular',
            color: colors.muted,
            ...rotation,
        }),
    ], {
        // The appearance has its own coordinates and resources inside the widget.
        BBox: [0, 0, width, height],
        Resources: {
            XObject: {BrandMark: mark.ref},
            Font: {Bold: bold.ref, Regular: regular.ref},
        },
    });
    widget.setNormalAppearance(context.register(appearance));
}

function work() {
    // certificate.p12 is the certificate that is going to be used to sign
    var certificatePath = path.join(__dirname, '/../../../resources/certificate.p12');
    var certificateBuffer = fs.readFileSync(certificatePath);
    var signer = new P12Signer(certificateBuffer);
    var signingTime = new Date();

    PDFDocument.create().then(function (pdfDoc) {
        pdfDoc.setTitle('Document approval');
        pdfDoc.setAuthor('@signpdf examples');
        var page = pdfDoc.addPage(PageSizes.A4);
        return Promise.all([
            pdfDoc.embedPng(fs.readFileSync(logoPath)),
            pdfDoc.embedPng(fs.readFileSync(markPath)),
            pdfDoc.embedFont(StandardFonts.Helvetica),
            pdfDoc.embedFont(StandardFonts.HelveticaBold),
        ]).then(function ([logo, mark, regular, bold]) {
            drawDocument(page, logo, regular, bold);
            var {top, width, height} = signatureBox;
            var signatureTop = page.getHeight() - top;
            // Match the common name in the sample certificate.
            var signerName = 'signpdf';

            // Add a placeholder for a signature.
            pdflibAddPlaceholder({
                pdfPage: page,
                reason: 'Approves the sample document.',
                contactInfo: 'signpdf@example.com',
                name: signerName,
                location: 'Example office',
                signingTime,
                widgetRect: [
                    margin,
                    signatureTop - height,
                    margin + width,
                    signatureTop,
                ],
            });
            setSignatureAppearance(page, mark, regular, bold, signerName, signingTime);

            // Get the modified PDFDocument bytes
            return pdfDoc.save();
        });
    }).then(function (pdfWithPlaceholderBytes) {
        // And finally sign the document.
        return signpdf.sign(pdfWithPlaceholderBytes, signer, signingTime);
    }).then(function (signedPdf) {
        var output = path.join(__dirname, '../output');
        fs.mkdirSync(output, {recursive: true});
        fs.writeFileSync(path.join(output, 'pdf-lib-with-visual.pdf'), signedPdf);
    }).catch(function (error) {
        console.error(error);
        process.exitCode = 1;
    });
}

work();
