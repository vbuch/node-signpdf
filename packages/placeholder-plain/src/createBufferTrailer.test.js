import {readTestResource} from '@signpdf/internal-utils';
import createBufferTrailer from './createBufferTrailer';

describe(createBufferTrailer, () => {
    it('creates expected outputs', () => {
        const pdfBuffer = readTestResource('signed.pdf');

        /** @type {import("./readPdf").ReadPdfReturnType} */
        const info = {
            xref: {
                startingIndex: 0,
                maxIndex: 2,
                offsets: new Map([
                    [1, 4163],
                    [2, 4098],
                ]),
            },
            rootRef: '1 0 R',
            root: '\n/Type /Catalog\n/Pages 1 0 R\n/AcroForm 9 0 R\n',
            infoRef: '2 0 R',
            trailerStart: 4510,
            previousXrefs: [],
            xRefPosition: 4220,
        };
        const addedReferences = new Map();

        expect(createBufferTrailer(pdfBuffer, info, addedReferences).toString()).toMatchSnapshot();

        info.infoRef = undefined;
        expect(createBufferTrailer(pdfBuffer, info, addedReferences).toString()).toMatchSnapshot();

        addedReferences.set(3, 4077);
        addedReferences.set(4, 3812);
        expect(createBufferTrailer(pdfBuffer, info, addedReferences).toString()).toMatchSnapshot();
    });

    it('preserves the first ID from the previous trailer and updates the second ID', () => {
        const pdfBuffer = readTestResource('signed.pdf');
        /** @type {import("./readPdf").ReadPdfReturnType} */
        const info = {
            xref: {
                startingIndex: 0,
                maxIndex: 2,
                offsets: new Map([
                    [1, 4163],
                    [2, 4098],
                ]),
            },
            rootRef: '1 0 R',
            root: '\n/Type /Catalog\n/Pages 1 0 R\n',
            infoRef: '2 0 R',
            id: ['<455364DBB1253DA25540322DEF2A672B>', '<11111111111111111111111111111111>'],
            trailerStart: 4510,
            previousXrefs: [],
            xRefPosition: 4220,
        };

        const output = createBufferTrailer(pdfBuffer, info, new Map()).toString();
        const match = (/\/ID \[([^\]\s]+)\s+([^\]\s]+)\]/).exec(output);
        expect(match).not.toBeNull();
        expect(match[1]).toBe('<455364DBB1253DA25540322DEF2A672B>');
        expect(match[2]).toMatch(/^<[0-9A-F]{32}>$/);
        expect(match[2]).not.toBe('<11111111111111111111111111111111>');
    });

    it('generates both IDs when the previous ID is missing or empty', () => {
        const pdfBuffer = readTestResource('signed.pdf');
        /** @type {import("./readPdf").ReadPdfReturnType} */
        const info = {
            xref: {
                startingIndex: 0,
                maxIndex: 2,
                offsets: new Map(),
            },
            rootRef: '1 0 R',
            root: '',
            infoRef: undefined,
            id: undefined,
            trailerStart: 4510,
            previousXrefs: [],
            xRefPosition: 4220,
        };

        const output = createBufferTrailer(pdfBuffer, info, new Map()).toString();
        const match = (/\/ID \[([^\]\s]+)\s+([^\]\s]+)\]/).exec(output);
        expect(match).not.toBeNull();
        expect(match[1]).toMatch(/^<[0-9A-F]{32}>$/);
        expect(match[2]).toBe(match[1]);
    });

    it('writes an existing literal ID with its original latin1 bytes', () => {
        const info = {
            xref: {startingIndex: 0, maxIndex: 2, offsets: new Map()},
            rootRef: '1 0 R', root: '', infoRef: undefined,
            id: ['(\u00e9)', '(old)'], trailerStart: 0, previousXrefs: [], xRefPosition: 0,
        };
        const output = createBufferTrailer(Buffer.from('pdf'), info, new Map());
        expect(output.includes(Buffer.from('/ID [(\xe9) ', 'latin1'))).toBe(true);
    });
});
