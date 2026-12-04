var fs = require('fs');
var path = require('path');
var streamToBuffer = require('stream/consumers').buffer;
var PDFDocument = require('pdfkit');
var pdfkitVersion = require('pdfkit/package.json').version;
var signpdf = require('@signpdf/signpdf').default;
var P12Signer = require('@signpdf/signer-p12').P12Signer;
var pdfkitAddPlaceholder = require('@signpdf/placeholder-pdfkit010').pdfkitAddPlaceholder;

var colors = {
    ink: '#173136',
    muted: '#4F656A',
    teal: '#008B93',
    rule: '#ADCACC',
    tint: '#EFF8F8',
};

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

function addVisual(pdf, widget, card, text) {
    var markPath = path.join(__dirname, '../assets/mark.png');
    var mark = pdf.openImage(markPath);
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
        'This example records approval with a digital signature.',
        'Select the signature field to view its details in a compatible PDF reader.',
    ];
    var logoPath = path.join(__dirname, '../assets/logo.png');
    pdf.image(logoPath, margin, 54, {width: 112});
    pdf.font('Helvetica-Bold')
        .fontSize(30)
        .fillColor(colors.ink)
        .text(title, margin, 133, {width: contentWidth});
    pdf.font('Helvetica')
        .fontSize(12)
        .fillColor(colors.muted)
        .text(description.join('\n'), margin, 184, {width: contentWidth, lineGap: 8});

    // Draw a footer rule with a hexagon at the left.
    var ruleY = pdf.page.height - 62;
    pdf.save()
        .lineWidth(0.7)
        .strokeColor(colors.rule)
        .moveTo(margin + 9.2, ruleY)
        .lineTo(pdf.page.width - margin, ruleY)
        .stroke()
        .translate(margin, ruleY - 4)
        .path('M 0 4 L 2.3 0 L 6.9 0 L 9.2 4 L 6.9 8 L 2.3 8 Z')
        .fill(colors.teal)
        .restore();
    var footer = `This document was generated with PDFKit ${pdfkitVersion}. Signed with @signpdf.`;
    pdf.fontSize(9)
        .fillColor(colors.muted)
        .text(footer, margin, pdf.page.height - 48, {lineBreak: false});

    // PDFKit draws from the top left. Widget rectangles are measured from the bottom left.
    var card = {
        top: 266,
        width: 216,
        height: 58,
        markX: 14,
        markWidth: 30,
        textX: 56,
        heading: {y: 33, size: 11.5},
        detail: {y: 17, size: 10},
    };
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
    var utcTime = signingTime.toISOString().slice(0, 19).replace('T', ' ');
    addVisual(pdf, refs.widget, card, {
        signedBy: `Digitally signed by ${name}`,
        date: `Date: ${utcTime} UTC`,
    });

    // `refs` here contains PDFReference objects to signature, form and widget.
    // PDFKit doesn't know much about them, so it won't .end() them. We need to do that for it.
    Object.keys(refs).forEach(function (key) {
        refs[key].end();
    });
    var pdfReady = streamToBuffer(pdf);
    pdf.end();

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
            var output = path.join(__dirname, '../output');
            fs.mkdirSync(output, {recursive: true});
            fs.writeFileSync(path.join(output, 'pdfkit010-with-visual.pdf'), signedPdf);
        });
}

work();