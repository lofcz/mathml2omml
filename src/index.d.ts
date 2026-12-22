export interface MML2OMMLOptions {
  /**
   * Whether to disable XML decoding of input
   */
  disableDecode?: boolean
  /**
   * Keep everything the formula shows: letter styles and alphabets, spaces, function names,
   * phantoms, strikes, accents, stretched arrows, ruled tables and column alignment. Meant for
   * the MathML of KaTeX and MathLive. Off by default.
   */
  exact?: boolean
  /**
   * With `exact`: called with the name of each element or value that has no Word counterpart.
   * Its content stays in the formula.
   */
  onUnsupported?: (name: string) => void
}

/**
 * Convert MathML to Office Math (`m:oMath`, ECMA-376 Part 1 §7.1.2.77).
 * Does not emit the PowerPoint `a14:m` wrapper (MS-PPTX §2.2.8 /
 * [MS-ODRAWXML] 2.3.1.11) — the host must wrap the fragment.
 *
 * @param mmlString - MathML string to convert
 * @param options - Optional configuration options
 * @returns OMML string
 */
export function mml2omml(mmlString: string, options?: MML2OMMLOptions): string

/**
 * Convert MathML to one exact `m:oMath` per line of the formula (see `exact`). A line ends at
 * `<mspace linebreak="newline"/>`.
 */
export function mml2ommlLines(mmlString: string, options?: Omit<MML2OMMLOptions, 'exact'>): string[]

/**
 * MML2OMML class for converting MathML to OMML
 */
export class MML2OMML {
  /**
   * Construct a new MML2OMML converter
   *
   * @param mmlString - MathML string to convert
   * @param options - Optional configuration options
   */
  constructor(mmlString: string, options?: MML2OMMLOptions)

  /**
   * Run the conversion process
   */
  run(): void

  /**
   * Get the resulting OMML as a string
   *
   * @returns OMML string
   */
  getResult(): string
}
