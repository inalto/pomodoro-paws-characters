// Small helpers shared by the commands.

const BACKSLASH = String.fromCharCode(92);

/**
 * Makes untrusted text safe to print: messages quote attribute values and file names that come
 * from a contributed character, and a terminal or a CI log must show them, not obey them
 * (escape sequences, workflow commands on a new line).
 * @param {string} value
 */
export function printable(value) {
  let clean = '';
  for (const char of String(value)) {
    const code = char.codePointAt(0);
    // C0 and C1 controls, DEL, and the Unicode line and paragraph separators.
    const control = code <= 0x1f || (code >= 0x7f && code <= 0x9f) || code === 0x2028 || code === 0x2029;
    clean += control ? `${BACKSLASH}u${code.toString(16).padStart(4, '0')}` : char;
  }
  return clean.length > 600 ? `${clean.slice(0, 600)}...` : clean;
}

/** True inside GitHub Actions, where problems are also reported as annotations. */
export const IN_GITHUB_ACTIONS = process.env.GITHUB_ACTIONS === 'true';

/** A GitHub Actions error annotation. */
export function annotation(file, message) {
  const data = printable(message).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
  const property = printable(file).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A').replace(/:/g, '%3A').replace(/,/g, '%2C');
  return `::error file=${property}::${data}`;
}

/** Prints the problems of one character. */
export function reportCheck(check, relativeDir) {
  if (check.errors.length === 0) {
    console.log(`ok    ${printable(check.folder)}`);
    return;
  }
  console.log(`FAIL  ${printable(check.folder)}  (${check.errors.length} problem${check.errors.length === 1 ? '' : 's'})`);
  for (const error of check.errors) {
    console.log(`      - ${printable(error)}`);
    if (IN_GITHUB_ACTIONS) {
      const file = error.startsWith('manifest') ? 'manifest.json' : 'character.svg';
      console.log(annotation(`${relativeDir}/${file}`, error));
    }
  }
}
