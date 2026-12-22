/**
 * MathML → Office Math (`m:oMath`, ECMA-376 Part 1 §7.1.2.77).
 * PowerPoint host (MS-PPTX §2.2.8) must wrap the result in `a14:m`
 * ([MS-ODRAWXML] 2.3.1.11). See STANDARDS.md.
 */
import { exactLines } from './exact.js'
import { parse, stringifyDoc } from './parse-stringify'
import { walker } from './walker.js'

export class MML2OMML {
  constructor(mmlString, options = {}) {
    this.inString = mmlString
    this.inXML = parse(mmlString, options)
    this.outXML = false
    this.outString = false
  }

  run() {
    const outXML = {}
    walker({ children: this.inXML, type: 'root' }, outXML)
    this.outXML = outXML
  }

  getResult() {
    this.outString = stringifyDoc([this.outXML])
    return this.outString
  }
}

/**
 * The formula as one `m:oMath` per line, exact in what it shows. A formula has more than one line
 * when it holds `<mspace linebreak="newline"/>`.
 */
export const mml2ommlLines = (mmlString, options = {}) => exactLines(mmlString, options)

export const mml2omml = (mmlString, options) => {
  if (options?.exact) return exactLines(mmlString, options).join('')
  const converter = new MML2OMML(mmlString, options)
  converter.run()
  return converter.getResult()
}
