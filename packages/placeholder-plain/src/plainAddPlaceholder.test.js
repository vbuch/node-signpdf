import {readTestResource} from '@signpdf/internal-utils';
import {plainAddPlaceholder} from './plainAddPlaceholder';
import readPdf from './readPdf';

describe(plainAddPlaceholder, () => {
    it('adds placeholder to a prepared document', () => {
        const input = readTestResource('w3dummy.pdf');
        expect(input.indexOf('/ByteRange')).toBe(-1);
        const output = plainAddPlaceholder({
            pdfBuffer: input,
            reason: 'Because I can',
            location: 'some place',
            name: 'example name',
            contactInfo: 'emailfromp1289@gmail.com',
        });
        expect(output).toBeInstanceOf(Buffer);
        expect(output.indexOf('/ByteRange')).not.toBe(-1);
    });

    it('adds placeholder when there already is one', () => {
        const input = readTestResource('signed-once.pdf');
        expect(input.indexOf('/ByteRange')).toBe(13342);
        expect(input.indexOf('/ByteRange', 13350)).toBe(-1);

        const output = plainAddPlaceholder({
            pdfBuffer: input,
            reason: 'Because I can',
        });
        expect(output).toBeInstanceOf(Buffer);
        expect(output.indexOf('/ByteRange', 13350)).toBe(19489);
    });

    it('sets the widget rectange to invisible by default', () => {
        const input = readTestResource('w3dummy.pdf');
        const output = plainAddPlaceholder({
            pdfBuffer: input,
            reason: 'Because I can',
            location: 'some place',
            name: 'example name',
            contactInfo: 'emailfromp1289@gmail.com',
        });
        expect(output).toBeInstanceOf(Buffer);
        expect(output.indexOf('/Rect [0 0 0 0]')).not.toBe(-1);
    });

    it('allows defining widget rectange', () => {
        const input = readTestResource('w3dummy.pdf');
        const output = plainAddPlaceholder({
            pdfBuffer: input,
            reason: 'Because I can',
            location: 'some place',
            name: 'example name',
            contactInfo: 'emailfromp1289@gmail.com',
            widgetRect: [100, 100, 200, 200],
        });
        expect(output).toBeInstanceOf(Buffer);
        expect(output.indexOf('/Rect [100 100 200 200]')).not.toBe(-1);
    });

    it('sets the Prop_Build dictionary for the signature', async () => {
        const input = readTestResource('w3dummy.pdf');
        const output = plainAddPlaceholder({
            pdfBuffer: input,
            reason: 'Because I can',
            location: 'some place',
            name: 'example name',
            contactInfo: 'emailfromp1289@gmail.com',
            widgetRect: [100, 100, 200, 200],
            appName: 'app-name-signpdf',
        });
        expect(output).toBeInstanceOf(Buffer);
        expect(output.indexOf('/Name /Adobe.PPKLite')).not.toBe(-1);
        expect(output.indexOf('/Name /app-name-signpdf')).not.toBe(-1);
    });

    it('escapes an appName that is not a valid PDF name', async () => {
        const input = readTestResource('w3dummy.pdf');
        const output = plainAddPlaceholder({
            pdfBuffer: input,
            reason: 'Because I can',
            location: 'some place',
            name: 'example name',
            contactInfo: 'emailfromp1289@gmail.com',
            appName: 'My App (v2)',
        });
        expect(output.toString('latin1')).toMatch(/\/App\s*<<\s*\/Name \/My#20App#20#28v2#29\s*>>/);
    });

    it('preserves the permanent trailer /ID from the latest trailer and updates the changing /ID', () => {
        const input = readTestResource('w3dummy.pdf');
        expect(readPdf(input).id?.[0]).toBe('<F7D77B3D22B9F92829D49FF5D78B8F28>');
        const output = plainAddPlaceholder({pdfBuffer: input, reason: 'Because I can'});
        const trailer = output.slice(output.lastIndexOf('trailer')).toString('latin1');
        const match = (/\/ID \[([^\]\s]+)\s+([^\]\s]+)\]/).exec(trailer);
        expect(match).not.toBeNull();
        expect(match[1]).toBe('<F7D77B3D22B9F92829D49FF5D78B8F28>');
        expect(match[2]).toMatch(/^<[0-9A-F]{32}>$/);
        expect(match[2]).not.toBe(match[1]);
    });

    it.each(['signed-once.pdf', 'signed-twice.pdf', 'incrementally_signed.pdf'])('preserves the permanent ID from an earlier trailer for %s', (file) => {
        const input = readTestResource(file);
        const output = plainAddPlaceholder({
            pdfBuffer: input,
            reason: 'Because I can',
            location: 'some place',
            name: 'example name',
            contactInfo: 'emailfromp1289@gmail.com',
        });

        const trailer = output.slice(output.lastIndexOf('trailer')).toString('latin1');
        const match = (/\/ID \[([^\]\s]+)\s+([^\]\s]+)\]/).exec(trailer);
        expect(match).not.toBeNull();
        expect(match[1]).toBe('<F7D77B3D22B9F92829D49FF5D78B8F28>');
        expect(match[2]).toMatch(/^<[0-9A-F]{32}>$/);
        expect(match[2]).not.toBe('<F7D77B3D22B9F92829D49FF5D78B8F28>');
    });

    it('generates a trailer /ID when the input PDF trailer has none', () => {
        const input = readTestResource('contributing.pdf');
        expect(readPdf(input).id).toBeUndefined();
        const output = plainAddPlaceholder({
            pdfBuffer: input,
            reason: 'Because I can',
        });

        const trailer = output.slice(output.lastIndexOf('trailer')).toString('latin1');
        const match = (/\/ID \[([^\]\s]+)\s+([^\]\s]+)\]/).exec(trailer);
        expect(match).not.toBeNull();
        expect(match[1]).toMatch(/^<[0-9A-F]{32}>$/);
        expect(match[2]).toBe(match[1]);
    });
});
