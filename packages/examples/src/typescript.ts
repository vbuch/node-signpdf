import fs from 'fs';
import { plainAddPlaceholder } from '@signpdf/placeholder-plain';
import { P12Signer } from '@signpdf/signer-p12';
import signpdf from '@signpdf/signpdf';
import { writeExamplePdf } from './branding';
import { createDocument, finishDocument } from './pdfkit-document';

async function work() {
    // Generate a PDF to stand in for the existing file you want to sign.
    const pdf = createDocument({
        description: ['This example signs an existing PDF buffer from TypeScript.'],
    });
    const pdfBuffer = await finishDocument(pdf);

    const certificateBuffer = fs.readFileSync(`${__dirname}/../../../resources/certificate.p12`);
    const signer = new P12Signer(certificateBuffer);
    const pdfWithPlaceholder = plainAddPlaceholder({
        pdfBuffer,
        reason: 'Approved this example document.',
        contactInfo: 'signpdf@example.com',
        name: 'John Doe',
        location: 'Free World',
    });

    const signedPdf = await signpdf.sign(pdfWithPlaceholder, signer);
    writeExamplePdf('typescript.pdf', signedPdf);
}

work();
