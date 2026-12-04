var fs = require('fs');
var path = require('path');
var signpdf = require('@signpdf/signpdf').default;
var P12Signer = require('@signpdf/signer-p12').P12Signer;
var pdfkitAddPlaceholder = require('@signpdf/placeholder-pdfkit010').pdfkitAddPlaceholder;
var branding = require('./branding');
var pdfkitDocument = require('./pdfkit-document');

/**
 * Transform coordinates from top/left to bottom/left coordinate system
 */
function topLeftToBottomLeft(coords, page) {
    return [
        coords[0], // x1
        page.height - coords[3], // y1
        coords[2], // x2
        page.height - coords[1], // y2
    ];
}

function pdfColor(hex) {
    return hex.slice(1).match(/../g).map(function (component) {
        return (parseInt(component, 16) / 255).toFixed(3);
    }).join(' ');
}

function appearanceFont(pdf, family) {
    var font = pdf.ref({Type: 'Font', Subtype: 'Type1', BaseFont: family, Encoding: 'WinAnsiEncoding'});
    font.end();
    return font;
}

function addVisual(pdf, widget, text) {
    var card = branding.approvalSignature;
    var colors = branding.colors;
    var mark = pdf.openImage(branding.markPath);
    mark.embed(pdf);

    // A widget's normal appearance is a Form XObject with its own coordinate system and resources.
    var appearance = pdf.ref({
        Type: 'XObject',
        Subtype: 'Form',
        BBox: [0, 0, card.width, card.height],
        Resources: {
            XObject: {Mark: mark.obj},
            Font: {
                Bold: appearanceFont(pdf, 'Helvetica-Bold'),
                Regular: appearanceFont(pdf, 'Helvetica'),
            },
        },
    });

    var markHeight = card.markWidth * mark.height / mark.width;
    var markY = (card.height - markHeight) / 2;
    var headingHex = Buffer.from(text.signedBy, 'latin1').toString('hex');
    var detailHex = Buffer.from(text.date, 'latin1').toString('hex');
    appearance.end([
        `${pdfColor(colors.tint)} rg ${pdfColor(colors.rule)} RG`,
        `0.5 0.5 ${card.width - 1} ${card.height - 1} re B`,
        `q ${card.markWidth} 0 0 ${markHeight.toFixed(3)} ${card.markX} ${markY.toFixed(3)} cm /Mark Do Q`,
        `${pdfColor(colors.ink)} rg BT /Bold ${card.heading.size} Tf ${card.textX} ${card.heading.y} Td <${headingHex}> Tj ET`,
        `${pdfColor(colors.muted)} rg BT /Regular ${card.detail.size} Tf ${card.textX} ${card.detail.y} Td <${detailHex}> Tj ET`,
    ].join('\n'));

    widget.data.AP = {N: appearance};
}

function work() {
    // Start a PDFKit document
    var pdf = pdfkitDocument.createDocument();

    // PDFKit draws from the top left. Widget rectangles are measured from the bottom left.
    var card = branding.approvalSignature;
    var margin = branding.margin;
    var visualRect = [margin, card.top, margin + card.width, card.top + card.height];
    var widgetRect = topLeftToBottomLeft(visualRect, pdf.page);

    // Here comes the signing. We need to add the placeholder so that we can later sign.
    var name = 'signpdf';
    var signingTime = new Date();
    var refs = pdfkitAddPlaceholder({
        pdf: pdf,
        pdfBuffer: Buffer.alloc(0), // The PDF has no existing AcroForm.
        reason: 'Approves the sample document.',
        contactInfo: 'signpdf@example.com',
        name: name,
        location: 'Example office',
        signingTime: signingTime,
        widgetRect: widgetRect,
    });

    // Attach the logo and label to the widget before finalizing its reference.
    addVisual(pdf, refs.widget, branding.signatureText(name, signingTime));

    // `refs` here contains PDFReference objects to signature, form and widget.
    // PDFKit doesn't know much about them, so it won't .end() them. We need to do that for it.
    Object.keys(refs).forEach(function (key) {
        refs[key].end();
    });
    var pdfReady = pdfkitDocument.finishDocument(pdf);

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
            branding.writeExamplePdf('pdfkit010-with-visual.pdf', signedPdf);
        });
}

work();