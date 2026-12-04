import fs from 'fs';
import { plainAddPlaceholder } from '@signpdf/placeholder-plain';
import { P12Signer } from '@signpdf/signer-p12';
import signpdf from '@signpdf/signpdf';
import { writeExamplePdf } from './branding';
import { createDocument, finishDocument } from './pdfkit-document';

async function work() {
    // Generate a branded PDF buffer to sign.
    const pdf = createDocument({
        description: ['This example signs an existing PDF buffer from TypeScript.'],
    });
    const pdfBuffer = await finishDocument(pdf);

    // certificate.p12 is the certificate that is going to be used to sign
    const certificateBuffer = fs.readFileSync(`${__dirname}/../../../resources/certificate.p12`);
    const signer = new P12Signer(certificateBuffer);

    // The PDF needs to have a placeholder for a signature to be signed.
    const pdfWithPlaceholder = plainAddPlaceholder({
        pdfBuffer,
        reason: 'The user is decalaring consent.',
        contactInfo: 'signpdf@example.com',
        name: 'John Doe',
        location: 'Free Text Str., Free World',
    });

    // pdfWithPlaceholder is now a modified buffer that is ready to be signed.
    const signedPdf = await signpdf.sign(pdfWithPlaceholder, signer);

    // signedPdf is a Buffer of an electronically signed PDF. Store it.
    writeExamplePdf('typescript.pdf', signedPdf);
}

work();