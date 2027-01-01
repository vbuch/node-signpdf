import readRefTable, {getXref} from './readRefTable';
import findObject from './findObject';

/**
 * @param {Buffer} trailer
 * @param {string} key
 * @returns {string}
 */
export const getValue = (trailer, key) => {
    let index = trailer.indexOf(key);

    if (index === -1) {
        return undefined;
    }

    const slice = trailer.slice(index);
    index = slice.indexOf('/', 1);
    if (index === -1) {
        index = slice.indexOf('>', 1);
    }
    return slice.slice(key.length + 1, index).toString().trim(); // key + at least one space
};

/**
 * Extracts the /ID array entries from a trailer dictionary.
 * Matches both hex strings (<...>) and literal strings ((...)).
 *
 * @param {Buffer} trailer
 * @returns {[string, string] | undefined}
 */
export const getId = (trailer) => {
    const source = trailer.toString('latin1');
    const dictionaryStart = source.indexOf('<<');
    if (dictionaryStart === -1) {
        return undefined;
    }

    const skipSpace = (index) => {
        while (index < source.length) {
            if (/\s/.test(source[index])) {
                index += 1;
            } else if (source[index] === '%') {
                while (index < source.length && source[index] !== '\n' && source[index] !== '\r') {
                    index += 1;
                }
            } else {
                break;
            }
        }
        return index;
    };
    const readString = (index) => {
        if (source[index] === '<' && source[index + 1] !== '<') {
            const start = index++;
            while (index < source.length && source[index] !== '>') {
                index += 1;
            }
            return source[index] === '>' ? [source.slice(start, index + 1), index + 1] : undefined;
        }
        if (source[index] !== '(') {
            return undefined;
        }
        const start = index++;
        let depth = 1;
        while (index < source.length && depth > 0) {
            const char = source[index++];
            if (char === '\\') {
                if (source[index] === '\r' && source[index + 1] === '\n') {
                    index += 2;
                } else if (index < source.length) {
                    index += 1;
                }
            } else if (char === '(') {
                depth += 1;
            } else if (char === ')') {
                depth -= 1;
            }
        }
        return depth === 0 ? [source.slice(start, index), index] : undefined;
    };
    const skipValue = (index) => {
        index = skipSpace(index);
        const string = readString(index);
        if (string) {
            return string[1];
        }
        if (source[index] === '[' || source.startsWith('<<', index)) {
            const close = source[index] === '[' ? ']' : '>>';
            const width = close.length;
            index += width;
            while (index < source.length) {
                index = skipSpace(index);
                if (source.startsWith(close, index)) {
                    return index + width;
                }
                const next = skipValue(index);
                if (next <= index) {
                    return source.length;
                }
                index = next;
            }
            return source.length;
        }
        const reference = (/^\d+\s+\d+\s+R\b/).exec(source.slice(index));
        if (reference) {
            return index + reference[0].length;
        }
        if (source[index] === '/') {
            index += 1;
        }
        while (index < source.length && !(/\s/.test(source[index]) || '[]()<>/'.includes(source[index]) || source.startsWith('>>', index))) {
            index += 1;
        }
        return index;
    };
    let index = dictionaryStart + 2;
    while (index < source.length && !source.startsWith('>>', index)) {
        index = skipSpace(index);
        if (source[index] !== '/') {
            break;
        }
        const keyStart = index++;
        while (index < source.length && !(/\s/.test(source[index]) || '[]()<>/'.includes(source[index]))) {
            index += 1;
        }
        const key = source.slice(keyStart, index);
        index = skipSpace(index);
        if (key === '/ID' && source[index] === '[') {
            const first = readString(skipSpace(index + 1));
            if (!first) {
                return undefined;
            }
            const second = readString(skipSpace(first[1]));
            const firstValue = first[0];
            const isEmptyHex = firstValue[0] === '<' && firstValue.slice(1, -1).replace(/\s/g, '') === '';
            const isEmptyLiteral = firstValue[0] === '(' && firstValue.slice(1, -1).replace(/\\(?:\r\n|\r|\n)/g, '') === '';
            if (!second || isEmptyHex || isEmptyLiteral) {
                return undefined;
            }
            return [first[0], second[0]];
        }
        index = skipValue(index);
    }
    return undefined;
};

/**
 * @typedef {object} ReadPdfReturnType
 * @prop {import("./readRefTable").ReadRefTableReturnType} xref
 * @prop {string} rootRef
 * @prop {Buffer} root
 * @prop {string} infoRef
 * @prop {[string, string]} [id]
 * @prop {number} trailerStart
 * @prop {*[]} previousXrefs
 * @prop {number} xRefPosition
 */

/**
 * Simplified parsing of a PDF Buffer.
 * Extracts reference table, root info and trailer start.
 *
 * See section 7.5.5 (File Trailer) of the PDF specs.
 *
 * @param {Buffer} pdfBuffer
 * @returns {ReadPdfReturnType}
 */
const readPdf = (pdfBuffer) => {
    // Extract the trailer dictionary.
    const trailerStart = pdfBuffer.lastIndexOf('trailer');
    // The trailer is followed by xref. Then an EOF. EOF's length is 6 characters.
    const trailer = pdfBuffer.slice(trailerStart, pdfBuffer.length - 6);

    let xRefPosition = trailer.slice(trailer.lastIndexOf('startxref') + 10).toString();

    xRefPosition = parseInt(xRefPosition);
    const refTable = readRefTable(pdfBuffer);

    const rootRef = getValue(trailer, '/Root');
    const root = findObject(pdfBuffer, refTable, rootRef).toString();

    const infoRef = getValue(trailer, '/Info');
    let id = getId(trailer);
    const visitedXrefs = new Set();
    let previousPosition = xRefPosition;
    while (!id && Number.isInteger(previousPosition) && previousPosition >= 0 && previousPosition < pdfBuffer.length && !visitedXrefs.has(previousPosition)) {
        visitedXrefs.add(previousPosition);
        const previousXref = getXref(pdfBuffer, previousPosition);
        if (previousXref.trailer) {
            id = getId(previousXref.trailer);
        }
        if (id || previousXref.prev === undefined) {
            break;
        }
        const nextPosition = Number(previousXref.prev);
        if (!Number.isInteger(nextPosition) || nextPosition < 0 || nextPosition >= previousPosition) {
            break;
        }
        previousPosition = nextPosition;
    }

    return {
        xref: refTable,
        rootRef,
        root,
        infoRef,
        id,
        trailerStart,
        previousXrefs: [],
        xRefPosition,
    };
};

export default readPdf;
