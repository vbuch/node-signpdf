const fs = require('fs');
const path = require('path');
const {
    PDFDocument,
    PageSizes,
    StandardFonts,
    degrees,
    drawImage,
    drawRectangle,
    drawText,
    rgb,
} = require('pdf-lib');
const {version} = require('pdf-lib/package.json');
const {pdflibAddPlaceholder} = require('@signpdf/placeholder-pdf-lib');
const signpdf = require('@signpdf/signpdf').default;
const {P12Signer} = require('@signpdf/signer-p12');
const {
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
    const {width, height} = page.getSize();
    const logoSize = logo.scale(112 / logo.width);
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
    page.drawText(footerText('pdf-lib', version), {
        x: margin,
        y: 42,
        size: 8,
        font: regular,
        color: pdfColor(colors.muted),
    });
}

function setSignatureAppearance(pdfDoc, mark, regular, bold, {signedBy, date}) {
    // The placeholder helper adds a field named Signature1.
    const [widget] = pdfDoc.getForm().getSignature('Signature1').acroField.getWidgets();
    const {width, height, markX, markWidth, textX, heading, detail} = approvalSignature;
    const rotation = {rotate: degrees(0), xSkew: degrees(0), ySkew: degrees(0)};
    const markSize = mark.scale(markWidth / mark.width);
    const appearance = pdfDoc.context.formXObject([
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

async function work() {
    const pdfDoc = await PDFDocument.create();
    pdfDoc.setTitle('Document approval');
    pdfDoc.setAuthor('@signpdf examples');
    const page = pdfDoc.addPage(PageSizes.A4);
    const logo = await pdfDoc.embedPng(fs.readFileSync(logoPath));
    const mark = await pdfDoc.embedPng(fs.readFileSync(markPath));
    const regular = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    drawDocument(page, logo, regular, bold);

    const {top, width, height} = approvalSignature;
    const signatureTop = page.getHeight() - top;
    const signingTime = new Date();
    // Match the common name in the sample certificate.
    const signerName = 'signpdf';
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

    const certificatePath = path.join(__dirname, '../../../resources/certificate.p12');
    const signer = new P12Signer(fs.readFileSync(certificatePath));
    const pdfWithPlaceholder = await pdfDoc.save();
    const signedPdf = await signpdf.sign(pdfWithPlaceholder, signer, signingTime);
    writeExamplePdf('pdf-lib.pdf', signedPdf);
}

work().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
