const fs = require('fs');
const path = require('path');

const logoPath = path.join(__dirname, '../assets/logo.png');
const markPath = path.join(__dirname, '../assets/mark.png');
const margin = 54;
const colors = {
    ink: '#173136',
    muted: '#4F656A',
    teal: '#008B93',
    rule: '#ADCACC',
    tint: '#EFF8F8',
};
const hexagonPath = 'M 0 4 L 2.3 0 L 6.9 0 L 9.2 4 L 6.9 8 L 2.3 8 Z';
const approvalText = [
    'This example records approval with a digital signature.',
    'Select the signature field to view its details in a compatible PDF reader.',
];
const approvalSignature = {
    top: 266,
    width: 216,
    height: 58,
    markX: 14,
    markWidth: 30,
    textX: 56,
    heading: {y: 33, size: 11.5},
    detail: {y: 17, size: 10},
};

function signatureText(signerName, signingTime) {
    const utcTime = signingTime.toISOString().slice(0, 19).replace('T', ' ');
    return {
        signedBy: `Digitally signed by ${signerName}`,
        date: `Date: ${utcTime} UTC`,
    };
}

function footerText(generator, version) {
    return `This document was generated with ${generator} ${version}. Signed with @signpdf.`;
}

/**
 * @param {string} filename
 * @param {Buffer} pdf
 */
function writeExamplePdf(filename, pdf) {
    const output = path.join(__dirname, '../output');
    fs.mkdirSync(output, { recursive: true });
    fs.writeFileSync(path.join(output, filename), pdf);
}

module.exports = {
    approvalSignature,
    approvalText,
    colors,
    footerText,
    hexagonPath,
    logoPath,
    margin,
    markPath,
    signatureText,
    writeExamplePdf,
};
