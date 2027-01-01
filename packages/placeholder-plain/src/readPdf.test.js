import readPdf, {getId, getValue} from './readPdf';

import {readTestResource} from '@signpdf/internal-utils';

describe(getValue, () => {
    it('matches snapshots', () => {
        const trailer = Buffer.from(`trailer
        <<
        /Size 14
        /Root 2 0 R
        /Info 10 0 R
        /ID [<455364dbb1253da25540322def2a672b> <455364dbb1253da25540322def2a672b>]
        /AtTheEnd 14
        >>
        startxref
        4220
        %%EOF`);

        expect(getValue(trailer, '/Root')).toBe('2 0 R');
        expect(getValue(trailer, '/Info')).toBe('10 0 R');
        expect(getValue(trailer, '/Unknown')).toBe(undefined);
        expect(getValue(trailer, '/AtTheEnd')).toBe('14');
    });
});

describe(getId, () => {
    it('extracts hex string IDs from the trailer', () => {
        const trailer = Buffer.from(`trailer
        <<
        /Size 14
        /Root 2 0 R
        /ID [<455364dbb1253da25540322def2a672b> <11111111111111111111111111111111>]
        >>
        startxref
        4220
        %%EOF`);

        expect(getId(trailer)).toEqual([
            '<455364dbb1253da25540322def2a672b>',
            '<11111111111111111111111111111111>',
        ]);
    });

    it('extracts hex string IDs separated by a newline or no whitespace', () => {
        const newlineTrailer = Buffer.from(
            'trailer\n<</Size 16/Root 14 0 R\n/ID [ <F7D77B3D22B9F92829D49FF5D78B8F28>\n<11223344> ]\n>>',
        );
        expect(getId(newlineTrailer)).toEqual([
            '<F7D77B3D22B9F92829D49FF5D78B8F28>',
            '<11223344>',
        ]);

        const compactTrailer = Buffer.from('trailer\n<</ID [<AABB><CCDD>]>>');
        expect(getId(compactTrailer)).toEqual(['<AABB>', '<CCDD>']);
    });

    it('extracts literal string IDs including escaped parentheses', () => {
        const trailer = Buffer.from('trailer\n<</ID [(abc\\(1\\)) (def)]>>');
        expect(getId(trailer)).toEqual(['(abc\\(1\\))', '(def)']);
    });

    it('extracts balanced literals, line continuations and hex strings with whitespace', () => {
        const trailer = Buffer.from('trailer\n<</ID [(a(b)c) (x\\\r\ny\\(z\\)) <AA BB\nCCDD> <0102>]>>');
        expect(getId(trailer)).toEqual(['(a(b)c)', '(x\\\r\ny\\(z\\))']);
        expect(getId(Buffer.from('trailer\n<</ID [<AA BB\nCCDD><0102>]>>')))
            .toEqual(['<AA BB\nCCDD>', '<0102>']);
        expect(getId(Buffer.from('trailer\n<</Other [/Name 1 0 R]/ID [<AABB><CCDD>]>>')))
            .toEqual(['<AABB>', '<CCDD>']);
    });

    it('reads the permanent ID from an earlier trailer in the /Prev chain', () => {
        for (const file of ['signed-once.pdf', 'signed-twice.pdf', 'incrementally_signed.pdf']) {
            expect(readPdf(readTestResource(file)).id?.[0]).toBe('<F7D77B3D22B9F92829D49FF5D78B8F28>');
        }
    });

    it('returns undefined when /ID is missing or the first ID is empty', () => {
        expect(getId(Buffer.from('trailer\n<</Size 14/Root 2 0 R>>'))).toBeUndefined();
        expect(getId(Buffer.from('trailer\n<</ID [<> <>]>>'))).toBeUndefined();
        expect(getId(Buffer.from('trailer\n<</ID [< \n > <00>]>>'))).toBeUndefined();
        expect(getId(Buffer.from('trailer\n<</ID [() ()]>>'))).toBeUndefined();
    });
});
