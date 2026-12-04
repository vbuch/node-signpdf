const {buffer} = require('node:stream/consumers');
const PDFDocument = require('pdfkit');
const {version} = require('pdfkit/package.json');
const {approvalText, colors, footerText, hexagonPath, logoPath, margin} = require('./branding');

/** @param {{title?: string, description?: string[], prepared?: boolean}} [options] */
function createDocument({title = 'Document approval', description = approvalText, prepared = false} = {}) {
    const pdf = new PDFDocument({
        size: 'A4',
        margin,
        pdfVersion: '1.4',
        info: {Title: title, Author: '@signpdf examples'},
    });
    const {height, width} = pdf.page;
    const contentWidth = width - 2 * margin;

    pdf.image(logoPath, margin, 54, {width: 112});
    pdf.font('Helvetica-Bold')
        .fontSize(30)
        .fillColor(colors.ink)
        .text(title, margin, 133, {width: contentWidth});

    pdf.font('Helvetica')
        .fontSize(12)
        .fillColor(colors.muted)
        .text(description.join('\n'), margin, 184, {width: contentWidth, lineGap: 8});

    const ruleY = height - 62;
    pdf.save()
        .lineWidth(0.7)
        .strokeColor(colors.rule)
        .moveTo(margin + 9.2, ruleY)
        .lineTo(width - margin, ruleY)
        .stroke()
        .translate(margin, ruleY - 4)
        .path(hexagonPath)
        .fill(colors.teal)
        .restore();

    const footer = prepared
        ? `This document was generated with PDFKit ${version}. Prepared for signing with @signpdf.`
        : footerText('PDFKit', version);
    pdf.fontSize(9)
        .fillColor(colors.muted)
        .text(footer, margin, height - 48, {lineBreak: false});

    return pdf;
}

/**
 * @param {PDFDocument} pdf
 * @returns {Promise<Buffer>}
 */
function finishDocument(pdf) {
    const bytes = buffer(pdf);
    pdf.end();
    return bytes;
}

module.exports = {createDocument, finishDocument};
