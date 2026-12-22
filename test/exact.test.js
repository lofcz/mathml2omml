/**
 * The exact mode: MathML as KaTeX and MathLive write it, to Word formulas that keep what the
 * formula shows. Every output is checked against the ECMA-376 content models.
 */
import { MML2OMML, mml2omml, mml2ommlLines } from '../src/index.js'
import { validateOmml, wrapMathMl } from './ecma-schema-helper.js'

const exact = (mml, options) => {
  const omml = mml2omml(wrapMathMl(mml), { exact: true, ...options })
  validateOmml(omml, mml)
  return omml
}
const mi = (text, variant) => `<mi${variant ? ` mathvariant="${variant}"` : ''}>${text}</mi>`

test.each([
  [
    'text keeps its spaces',
    '<mn>10</mn><mtext>\u00a0cm</mtext>',
    '<m:nor/></m:rPr><m:t xml:space="preserve"> cm</m:t>'
  ],
  ['a letter KaTeX splits', '<mover accent="true"><mtext>c</mtext><mo>ˇ</mo></mover>', '>č</m:t>'],
  ['a word in math', `${mi('K')}<mover accent="true">${mi('c')}<mo>ˇ</mo></mover>`, '>Kč</m:t>'],
  [
    'accented letters in a row stay text',
    '<mover accent="true"><mtext>c</mtext><mo>ˇ</mo></mover><mover accent="true"><mtext>ı</mtext><mo>ˊ</mo></mover><mtext>slo</mtext>',
    '<m:nor/></m:rPr><m:t xml:space="preserve">číslo</m:t>'
  ],
  [
    'an accent alone',
    `<mover accent="true">${mi('c')}<mo>ˇ</mo></mover>`,
    '<m:chr m:val="\u030c"/>'
  ],
  ['a function name', `<mrow>${mi('sin')}<mo>\u2061</mo></mrow>${mi('x')}`, '<m:sty m:val="p"/>'],
  ['a blackboard letter', mi('R', 'double-struck'), 'ℝ'],
  ['a bold letter', mi('v', 'bold'), '<m:sty m:val="b"/>'],
  ['an upright letter', mi('H', 'normal'), '<m:sty m:val="p"/>'],
  ['a list of numbers', '<mn>48</mn><mo separator="true">,</mo><mn>72</mn>', '48,\u200972'],
  ['a typed bar', `${mi('∣', 'normal')}${mi('x')}${mi('∣', 'normal')}`, '>|x|<'],
  [
    'a bar over one letter',
    `<mover accent="true">${mi('x')}<mo>ˉ</mo></mover>`,
    '<m:chr m:val="\u0304"/>'
  ],
  [
    'a bar over everything',
    `<mover accent="true">${mi('x')}<mo stretchy="true">‾</mo></mover>`,
    '<m:bar><m:barPr><m:pos m:val="top"/>'
  ],
  [
    'a brace',
    `<munder>${mi('x')}<mo stretchy="true">⏟</mo></munder>`,
    '<m:chr m:val="⏟"/><m:pos m:val="bot"/><m:vertJc m:val="top"/>'
  ],
  [
    'text over and under an arrow',
    `<munderover><mo stretchy="true" minsize="3.0em">→</mo><mpadded>${mi('p')}</mpadded><mpadded>${mi('t')}</mpadded></munderover>`,
    '<m:limLow><m:e><m:groupChr><m:groupChrPr><m:chr m:val="→"/><m:pos m:val="bot"/><m:vertJc m:val="bot"/>'
  ],
  ['a hidden digit', '<mphantom><mn>0</mn></mphantom>', '<m:show m:val="off"/>'],
  [
    'a phantom without width',
    `<mpadded width="0px"><mphantom>${mi('x')}</mphantom></mpadded>`,
    '<m:show m:val="off"/><m:zeroWid m:val="on"/>'
  ],
  [
    'a structure inside an operator',
    `<mo><mover>${'<mo>=</mo>'}<mo>!</mo></mover></mo>`,
    '<m:limUpp>'
  ],
  [
    'a fence',
    `<mrow><mo fence="true">∣</mo>${mi('x')}<mo fence="true">∣</mo></mrow>`,
    '<m:begChr m:val="|"/><m:endChr m:val="|"/>'
  ],
  [
    'a sum',
    '<munderover><mo>∑</mo><mi>i</mi><mi>n</mi></munderover><mi>i</mi>',
    '<m:limLoc m:val="undOvr"/>'
  ],
  [
    'a stack without a rule',
    `<mfrac linethickness="0px">${mi('n')}${mi('k')}</mfrac>`,
    '<m:type m:val="noBar"/>'
  ],
  [
    'a strike',
    `<menclose notation="updiagonalstrike">${mi('x')}</menclose>`,
    '<m:strikeBLTR m:val="on"/>'
  ],
  [
    'columns with their own alignment',
    `<mtable columnalign="right left" columnspacing="0em"><mtr><mtd>${mi('a')}</mtd><mtd>${mi('b')}</mtd></mtr></mtable>`,
    '<m:cGpRule m:val="3"/><m:cGp m:val="0"/>'
  ],
  ['a color', `<mstyle mathcolor="#c00000">${mi('x')}</mstyle>`, '<w:color w:val="C00000"/>'],
  [
    'scripts before a base',
    `<mmultiscripts>${mi('X')}<none/><none/><mprescripts/><mn>1</mn><mn>2</mn></mmultiscripts>`,
    '<m:sPre>'
  ],
  ['a sign that is markup', '<mo>&lt;</mo>', '&lt;']
])('exact: %s', (_name, mml, part) => {
  expect(exact(mml)).toContain(part)
})

test('exact: a rule under a table row stays a rule', () => {
  const row = (text) => `<mtr><mtd><mn>${text}</mn></mtd></mtr>`
  const omml = exact(`<mtable rowlines="solid none">${row(1)}${row(2)}${row(3)}</mtable>`)
  expect(omml.match(/<m:bar>/g)).toHaveLength(1)
})

test('exact: each line is a formula of its own', () => {
  const lines = mml2ommlLines(wrapMathMl(`${mi('a')}<mspace linebreak="newline"/>${mi('b')}`))
  expect(lines).toHaveLength(2)
  expect(lines.every((line) => /^<m:oMath .*<\/m:oMath>$/.test(line))).toBe(true)
})

test('exact: an element without a Word counterpart keeps its content and is reported', () => {
  const missing = []
  const omml = exact('<maction><mi>x</mi></maction>', {
    onUnsupported: (name) => missing.push(name)
  })
  expect(omml).toContain('>x<')
  expect(missing).toEqual(['maction'])
})

test.each([
  ['ˊ', '\u0301'],
  ['˚', '\u030A'],
  ['ˉ', '\u0304']
])('a modifier letter %s over a base is a combining accent', (mark, combining) => {
  const omml = mml2omml(wrapMathMl(`<mover accent="true"><mi>x</mi><mo>${mark}</mo></mover>`))
  validateOmml(omml, mark)
  expect(omml).toContain(`<m:chr m:val="${combining}"/>`)
})

test('the class that the types declare is exported', () => {
  const converter = new MML2OMML(wrapMathMl('<mi>x</mi>'))
  converter.run()
  expect(converter.getResult()).toBe(mml2omml(wrapMathMl('<mi>x</mi>')))
})

test('MathLive groups the argument of a function and stretches the arrow itself', () => {
  const grouped =
    '<mrow><mi>f</mi><mo>\u2061</mo></mrow><mrow><mo>(</mo><mi>x</mi><mo>)</mo></mrow>'
  expect(exact(grouped)).not.toContain('\u2009')
  expect(exact('<mover><mo stretchy="true">→</mo><mi>t</mi></mover>')).toContain(
    '<m:groupChr><m:groupChrPr><m:chr m:val="→"/>'
  )
  expect(exact('<mover><mi>x</mi><mo>⏜</mo></mover>')).toContain('<m:chr m:val="⏜"/>')
})
