const fs = require('node:fs');
const path = require('node:path');
const {pdfkitAddPlaceholder} = require('@signpdf/placeholder-pdfkit010');
const {P12Signer} = require('@signpdf/signer-p12');
const {default: signpdf} = require('@signpdf/signpdf');
const {colors, margin, markPath, writeExamplePdf} = require('./branding');
const {createDocument, finishDocument} = require('./pdfkit-document');

function pdfColor(hex) {
    return hex.slice(1).match(/../g).map((component) => (parseInt(component, 16) / 255).toFixed(3)).join(' ');
}

function appearanceFont(pdf, family) {
    const font = pdf.ref({Type: 'Font', Subtype: 'Type1', BaseFont: family, Encoding: 'WinAnsiEncoding'});
    font.end();
    return font;
}

function addSignatureAppearance(pdf, widget, {width, height}, name) {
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

    const markWidth = 38;
    const markHeight = markWidth * mark.height / mark.width;
    const markY = (height - markHeight) / 2;
    const nameHex = Buffer.from(name, 'latin1').toString('hex');
    appearance.end([
        `${pdfColor(colors.tint)} rg ${pdfColor(colors.rule)} RG`,
        `0.5 0.5 ${width - 1} ${height - 1} re B`,
        `q ${markWidth} 0 0 ${markHeight.toFixed(3)} 14 ${markY.toFixed(3)} cm /Mark Do Q`,
        `${pdfColor(colors.ink)} rg BT /Bold 13 Tf 66 45 Td (Digitally signed) Tj ET`,
        `${pdfColor(colors.muted)} rg BT /Regular 11 Tf 66 26 Td <${nameHex}> Tj ET`,
    ].join('\n'));

    widget.data.AP = {N: appearance};
}

async function work() {
    const pdf = createDocument();
    const card = {left: margin, top: 266, width: 264, height: 70};
    // PDFKit draws from the top left. Widget rectangles are measured from the bottom left.
    const widgetRect = [
        card.left,
        pdf.page.height - card.top - card.height,
        card.left + card.width,
        pdf.page.height - card.top,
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
    addSignatureAppearance(pdf, widget, card, name);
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
