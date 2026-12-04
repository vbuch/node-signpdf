var fs = require('fs');
var path = require('path');
var {
    PDFDocument,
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
var {
    logoPath,
    markPath,
    colors,
    margin,
    hexagonPath,
    approvalSignature,
    approvalText,
    footerText,
    signatureText,
    writeExamplePdf,
} = require('./branding');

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
    page.drawImage(logo, {x: margin, y: height - 54 - logoSize.height, ...logoSize});
    page.drawText('Document approval', {
        x: margin,
        y: height - 155,
        size: 30,
        font: bold,
        color: pdfColor(colors.ink),
    });
    page.drawText(approvalText.join('\n'), {
        x: margin,
        y: height - 193,
        size: 12,
        lineHeight: 20,
        font: regular,
        color: pdfColor(colors.muted),
    });

    page.drawLine({
        start: {x: margin + 4.6, y: 62},
        end: {x: width - margin, y: 62},
        thickness: 0.75,
        color: pdfColor(colors.rule),
    });
    page.drawSvgPath(hexagonPath, {x: margin, y: 66, color: pdfColor(colors.teal)});
    page.drawText(footerText('pdf-lib', pdfLibVersion), {
        x: margin,
        y: 42,
        size: 8,
        font: regular,
        color: pdfColor(colors.muted),
    });
}

function setSignatureAppearance(pdfDoc, mark, regular, bold, {signedBy, date}) {
    // The placeholder helper adds a field named Signature1.
    var [widget] = pdfDoc.getForm().getSignature('Signature1').acroField.getWidgets();
    var {width, height, markX, markWidth, textX, heading, detail} = approvalSignature;
    var rotation = {rotate: degrees(0), xSkew: degrees(0), ySkew: degrees(0)};
    var markSize = mark.scale(markWidth / mark.width);
    var appearance = pdfDoc.context.formXObject([
        ...drawRectangle({
            x: 0.5,
            y: 0.5,
            width: width - 1,
            height: height - 1,
            borderWidth: 1,
            borderColor: pdfColor(colors.rule),
            color: pdfColor(colors.tint),
            ...rotation,
        }),
        ...drawImage('BrandMark', {x: markX, y: (height - markSize.height) / 2, ...markSize, ...rotation}),
        ...drawText(bold.encodeText(signedBy), {
            x: textX,
            y: heading.y,
            size: heading.size,
            font: 'Bold',
            color: pdfColor(colors.ink),
            ...rotation,
        }),
        ...drawText(regular.encodeText(date), {
            x: textX,
            y: detail.y,
            size: detail.size,
            font: 'Regular',
            color: pdfColor(colors.muted),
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
    widget.setNormalAppearance(pdfDoc.context.register(appearance));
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
            var {top, width, height} = approvalSignature;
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
            setSignatureAppearance(pdfDoc, mark, regular, bold, signatureText(signerName, signingTime));

            // Get the modified PDFDocument bytes
            return pdfDoc.save();
        });
    }).then(function (pdfWithPlaceholderBytes) {
        // And finally sign the document.
        return signpdf.sign(pdfWithPlaceholderBytes, signer, signingTime);
    }).then(function (signedPdf) {
        writeExamplePdf('pdf-lib.pdf', signedPdf);
    }).catch(function (error) {
        console.error(error);
        process.exitCode = 1;
    });
}

work();
