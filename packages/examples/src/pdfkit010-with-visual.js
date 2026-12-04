const fs = require('node:fs');
const path = require('node:path');
const {pdfkitAddPlaceholder} = require('@signpdf/placeholder-pdfkit010');
const {P12Signer} = require('@signpdf/signer-p12');
const {default: signpdf} = require('@signpdf/signpdf');
const {approvalSignature, colors, margin, markPath, signatureText, writeExamplePdf} = require('./branding');
const {createDocument, finishDocument} = require('./pdfkit-document');

function pdfColor(hex) {
    return hex.slice(1).match(/../g).map((component) => (parseInt(component, 16) / 255).toFixed(3)).join(' ');
}

function appearanceFont(pdf, family) {
    const font = pdf.ref({Type: 'Font', Subtype: 'Type1', BaseFont: family, Encoding: 'WinAnsiEncoding'});
    font.end();
    return font;
}

function addSignatureAppearance(pdf, widget, {signedBy, date}) {
    const {width, height, markX, markWidth, textX, heading, detail} = approvalSignature;
    const mark = pdf.openImage(markPath);
    mark.embed(pdf);

    // A widget's normal appearance is a Form XObject with its own coordinate system and resources.
    const appearance = pdf.ref({
        Type: 'XObject',
        Subtype: 'Form',
        BBox: [0, 0, width, height],
        Resources: {
            XObject: {Mark: mark.obj},
            Font: {
                Bold: appearanceFont(pdf, 'Helvetica-Bold'),
                Regular: appearanceFont(pdf, 'Helvetica'),
            },
        },
    });

    const markHeight = markWidth * mark.height / mark.width;
    const markY = (height - markHeight) / 2;
    const headingHex = Buffer.from(signedBy, 'latin1').toString('hex');
    const detailHex = Buffer.from(date, 'latin1').toString('hex');
    appearance.end([
        `${pdfColor(colors.tint)} rg ${pdfColor(colors.rule)} RG`,
        `0.5 0.5 ${width - 1} ${height - 1} re B`,
        `q ${markWidth} 0 0 ${markHeight.toFixed(3)} ${markX} ${markY.toFixed(3)} cm /Mark Do Q`,
        `${pdfColor(colors.ink)} rg BT /Bold ${heading.size} Tf ${textX} ${heading.y} Td <${headingHex}> Tj ET`,
        `${pdfColor(colors.muted)} rg BT /Regular ${detail.size} Tf ${textX} ${detail.y} Td <${detailHex}> Tj ET`,
    ].join('\n'));

    widget.data.AP = {N: appearance};
}

async function work() {
    const pdf = createDocument();
    const {top, width, height} = approvalSignature;
    // PDFKit draws from the top left. Widget rectangles are measured from the bottom left.
    const widgetRect = [
        margin,
        pdf.page.height - top - height,
        margin + width,
        pdf.page.height - top,
    ];

    const name = 'signpdf';
    const signingTime = new Date();
    const {signature, form, widget} = pdfkitAddPlaceholder({
        pdf,
        pdfBuffer: Buffer.alloc(0), // The PDF has no existing AcroForm.
        reason: 'Approves the sample document.',
        contactInfo: 'signpdf@example.com',
        name,
        location: 'Example office',
        signingTime,
        widgetRect,
    });
    // Attach the logo and label to the widget before finalizing its reference.
    addSignatureAppearance(pdf, widget, signatureText(name, signingTime));
    signature.end();
    form.end();
    widget.end();
    const pdfWithPlaceholder = await finishDocument(pdf);

    const certificatePath = path.join(__dirname, '../../../resources/certificate.p12');
    const signer = new P12Signer(fs.readFileSync(certificatePath));
    const signedPdf = await signpdf.sign(pdfWithPlaceholder, signer, signingTime);
    writeExamplePdf('pdfkit010-with-visual.pdf', signedPdf);
}

work();
