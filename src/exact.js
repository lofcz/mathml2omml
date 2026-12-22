/**
 * Exact conversion: Presentation MathML (as KaTeX and MathLive write it) to Word formulas that
 * keep what the formula shows. Letter styles and alphabets, spaces, function names, phantoms,
 * strikes, accents, stretched arrows, ruled tables and column alignment each have a rule
 * (ECMA-376 Part 1, 22.1).
 */
import { parse } from './parse-stringify/index.js'
const PLACEHOLDER = '\u200b'
const escapeXml = (text) =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll('\u200b', '&#x200B;')
const attribute = (node, name) => node.attribs?.[name]
const isTag = (node) => node.type === 'tag' && !/^annotation/.test(node.name)
const elements = (node) => node.children.filter(isTag)
/** Function application: KaTeX marks it after a function's name, even inside a script's argument. */
const isApplication = (node) => node?.name === 'mo' && /^\s*\u2061\s*$/.test(textOf(node))
const operands = (node) => elements(node).filter((child) => !isApplication(child))
/** `\sin`, `\sin^2`, `\lim_{x \to 0}`: Word leaves a thin space before what they apply to. */
function namesFunction(node) {
  const children = elements(node)
  if (node.name === 'mrow') return isApplication(children.at(-1))
  return (
    /^m(sub|sup|subsup|under|over|underover)$/.test(node.name) &&
    !!children[0] &&
    namesFunction(children[0])
  )
}
const textOf = (node) =>
  node.type === 'text' ? node.data : (node.children ?? []).map(textOf).join('')
/** What stands first in a group: MathLive keeps a parenthesis and its content in an `mrow`. */
const firstToken = (node) => (node?.name === 'mrow' ? firstToken(operands(node)[0]) : node)
/** A token's text; MathML collapses its white space, a no-break space stays. */
const token = (node) => textOf(node).replace(/[ \t\r\n]+/g, ' ')
/** Letters Word writes as their own characters. Exceptions sit outside the Unicode block. */
const ALPHABETS = {
  'double-struck': { upper: 0x1d538, lower: 0x1d552, digit: 0x1d7d8, own: 'CℂHℍNℕPℙQℚRℝZℤ' },
  script: { upper: 0x1d49c, lower: 0x1d4b6, own: 'BℬEℰFℱHℋIℐLℒMℳRℛeℯgℊoℴ' },
  'bold-script': { upper: 0x1d4d0, lower: 0x1d4ea, own: '' },
  fraktur: { upper: 0x1d504, lower: 0x1d51e, own: 'CℭHℌIℑRℜZℨ' },
  'bold-fraktur': { upper: 0x1d56c, lower: 0x1d586, own: '' },
  'sans-serif': { upper: 0x1d5a0, lower: 0x1d5ba, digit: 0x1d7e2, own: '' },
  'bold-sans-serif': { upper: 0x1d5d4, lower: 0x1d5ee, digit: 0x1d7ec, own: '' },
  'sans-serif-italic': { upper: 0x1d608, lower: 0x1d622, own: '' },
  'sans-serif-bold-italic': { upper: 0x1d63c, lower: 0x1d656, own: '' },
  monospace: { upper: 0x1d670, lower: 0x1d68a, digit: 0x1d7f6, own: '' }
}
function inAlphabet(text, name) {
  const alphabet = ALPHABETS[name]
  if (!alphabet) return text
  const own = Array.from(alphabet.own)
  return Array.from(text, (letter) => {
    const known = own.findIndex((value, index) => index % 2 === 0 && value === letter)
    if (known >= 0) return own[known + 1]
    const code = letter.codePointAt(0)
    if (code >= 65 && code <= 90) return String.fromCodePoint(alphabet.upper + code - 65)
    if (code >= 97 && code <= 122) return String.fromCodePoint(alphabet.lower + code - 97)
    if (alphabet.digit && code >= 48 && code <= 57)
      return String.fromCodePoint(alphabet.digit + code - 48)
    return letter
  }).join('')
}
const NARY = new Set('∑∏∐∫∬∭∮∯∰⋀⋁⋂⋃⨀⨁⨂⨄⨆')
/** Accents MathML writes as spacing characters and Word as combining marks. */
const ACCENTS = {
  '^': '\u0302',
  ˆ: '\u0302',
  '\u0302': '\u0302',
  '~': '\u0303',
  '˜': '\u0303',
  '\u0303': '\u0303',
  '˙': '\u0307',
  '\u0307': '\u0307',
  '¨': '\u0308',
  '\u0308': '\u0308',
  '\u20db': '\u20db',
  '\u20dc': '\u20dc',
  '´': '\u0301',
  ˊ: '\u0301',
  '\u0301': '\u0301',
  '`': '\u0300',
  ˋ: '\u0300',
  '\u0300': '\u0300',
  ˇ: '\u030c',
  '\u030c': '\u030c',
  '˝': '\u030b',
  '\u030b': '\u030b',
  '˘': '\u0306',
  '\u0306': '\u0306',
  '˚': '\u030a',
  '\u030a': '\u030a',
  '\u20d7': '\u20d7',
  '→': '\u20d7',
  '←': '\u20d6',
  '\u20d6': '\u20d6',
  '↔': '\u20e1',
  '\u20e1': '\u20e1',
  '⇀': '\u20d1',
  '\u20d1': '\u20d1',
  ˉ: '\u0304',
  '\u0304': '\u0304'
}
/** Letters of Czech, Slovak and Polish words that KaTeX splits when a word stands in a formula. */
const WORD_LETTERS = new Set('áäčćďéěíĺľńňóôŕřśšťúůýžźÁÄČĆĎÉĚÍĹĽŃŇÓÔŔŘŚŠŤÚŮÝŽŹ')
/** `\bar` is a mark of its own width, `\overline` covers what is under it. */
const BARS = new Set(['¯', '‾', '_', '―', '\u0305'])
const GROUPS = new Set(['⏞', '⏟', '⏠', '⏡', '⎴', '⎵', '⏜', '⏝'])
/** Arrows Word stretches to the text above or below them. */
const ARROWS = new Set('←→↔⇐⇒⇔↼↽⇀⇁⇄⇆⇋⇌')
/** An operator with nothing to draw: function application and its invisible relatives. */
const INVISIBLE = /[\u2061-\u2064]/g
const argument = (name, inner) => `<m:${name}>${inner}</m:${name}>`
const value = (name, text) => `<m:${name} m:val="${escapeXml(text)}"/>`
function serialize(pieces) {
  let xml = ''
  for (let index = 0; index < pieces.length; ) {
    const piece = pieces[index]
    if ('xml' in piece) {
      xml += piece.xml
      index++
      continue
    }
    let text = ''
    while (index < pieces.length) {
      const next = pieces[index]
      if ('xml' in next || next.properties !== piece.properties) break
      text += next.text
      index++
    }
    if (text)
      xml += `<m:r>${piece.properties}<m:t xml:space="preserve">${escapeXml(text)}</m:t></m:r>`
  }
  return xml
}
function run(text, math, style) {
  return {
    text,
    properties:
      (math && `<m:rPr>${math}</m:rPr>`) +
      (style.color ? `<w:rPr><w:color w:val="${style.color}"/></w:rPr>` : '')
  }
}
function hexColor(color) {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color?.trim() ?? '')?.[1]
  if (!hex) return
  return (hex.length === 3 ? hex.replace(/./g, '$&$&') : hex).toUpperCase()
}
/** A gap in em as the widest fixed spaces that fit it. A negative or hairline gap draws nothing. */
function gap(em) {
  let text = ''
  for (let rest = Math.min(em, 40); rest > 0.1; ) {
    const [character, width] =
      rest >= 0.95
        ? ['\u2003', 1]
        : rest >= 0.45
          ? ['\u2002', 0.5]
          : rest >= 0.26
            ? ['\u2004', 1 / 3]
            : rest >= 0.2
              ? ['\u2005', 0.25]
              : ['\u2009', 1 / 6]
    text += character
    rest -= width
  }
  return text
}
const lengthInEm = (raw) => {
  const match = /^\s*([+-]?[\d.]+)(em|ex|px|pt|mu)?/.exec(raw ?? '')
  if (!match) return 0
  const unit = { em: 1, ex: 0.43, px: 1 / 16, pt: 0.1, mu: 1 / 18 }[match[2] ?? 'em']
  return Number(match[1]) * unit
}
const isFence = (node) => !!node && node.name === 'mo' && attribute(node, 'fence') === 'true'
/** A fence as Word names it. KaTeX writes `|` as the sign of divisibility. */
const fence = (node) => token(node).trim().replace('∣', '|')
/** The operator an element draws with limits or scripts, when it is one of Word's large operators. */
function naryOf(node) {
  if (!node) return null
  if (node.name === 'mo') {
    const operator = token(node).trim()
    return NARY.has(operator) ? { operator, stacked: false } : null
  }
  if (!/^m(sub|sup|subsup|under|over|underover)$/.test(node.name)) return null
  const [base, first, second] = operands(node)
  if (base?.name !== 'mo' || !NARY.has(token(base).trim())) return null
  const upperOnly = node.name === 'msup' || node.name === 'mover'
  return {
    operator: token(base).trim(),
    lower: upperOnly ? undefined : first,
    upper: upperOnly ? first : second,
    stacked: node.name.startsWith('mu') || node.name.startsWith('mo')
  }
}
function row(nodes, style) {
  // \left( … \right): the fences grow with their content, as Word's delimiter does.
  const last = nodes.length - 1
  const opens = isFence(nodes[0])
  // `cases` opens a brace and closes nothing.
  const lone = nodes.filter(isFence).length === 1
  if (last >= 1 && (isFence(nodes[last]) ? opens || lone : opens && lone)) {
    const closes = isFence(nodes[last])
    const parts = [[]]
    const middles = []
    for (const node of nodes.slice(opens ? 1 : 0, closes ? last : undefined)) {
      if (isFence(node)) {
        middles.push(fence(node))
        parts.push([])
      } else parts.at(-1).push(node)
    }
    if (new Set(middles).size <= 1)
      return [
        {
          xml: `<m:d>${argument(
            'dPr',
            value('begChr', opens ? fence(nodes[0]) : '') +
              (middles.length ? value('sepChr', middles[0]) : '') +
              value('endChr', closes ? fence(nodes[last]) : '')
          )}${parts.map((part) => argument('e', filled(row(part, style)))).join('')}</m:d>`
        }
      ]
  }
  const pieces = []
  for (let index = 0; index < nodes.length; index++) {
    const node = nodes[index]
    const nary = naryOf(node)
    const operand = nodes[index + 1]
    if (nary && operand) {
      index++
      pieces.push({
        xml: `<m:nary>${argument(
          'naryPr',
          value('chr', nary.operator) +
            value('limLoc', nary.stacked ? 'undOvr' : 'subSup') +
            (nary.lower ? '' : value('subHide', 'on')) +
            (nary.upper ? '' : value('supHide', 'on'))
        )}${argument('sub', nary.lower ? serialize(convert(nary.lower, style)) : '')}${argument('sup', nary.upper ? serialize(convert(nary.upper, style)) : '')}${argument(
          'e',
          filled(naryOf(operand) ? row(nodes.slice(index), style) : convert(operand, style))
        )}</m:nary>`
      })
      if (naryOf(operand)) break
      continue
    }
    const word = wordLetter(nodes, index, style)
    pieces.push(...(word ? [word] : convert(node, style)))
    // `(48, 72)` is a list. Without its space it reads as the number 48,72.
    if (
      node.name === 'mo' &&
      token(node).trim() === ',' &&
      nodes[index - 1]?.name === 'mn' &&
      operand?.name === 'mn'
    )
      pieces.push(run('\u2009', '', style))
    // Word separates a named function from its argument; MathML marks the place invisibly.
    const applied = isApplication(nodes[index + 1])
    if (applied) index++
    if (applied || namesFunction(node)) {
      const after = firstToken(nodes[index + 1])
      if (after && !(after.name === 'mo' && /^[([{|⟨)\]},]/.test(token(after).trim())))
        pieces.push(run('\u2009', value('sty', 'p'), style))
    }
  }
  return pieces
}
/** Word draws an empty argument as a dashed box. */
function filled(pieces) {
  return serialize(pieces) || serialize([run(PLACEHOLDER, '', {})])
}
function letters(node, style) {
  const name = node.name
  // KaTeX writes a typed `|` as an identifier with the sign of divisibility.
  const text = token(node)
    .replace(INVISIBLE, '')
    .trim()
    .replace(name === 'mi' ? '∣' : '\0', '|')
  const variant = attribute(node, 'mathvariant')
  if (variant && ALPHABETS[variant]) return run(inAlphabet(text, variant), value('sty', 'p'), style)
  const upright = name === 'mi' ? Array.from(text).length > 1 : name === 'mn'
  switch (variant) {
    case undefined:
      return run(text, name === 'mi' && upright ? value('sty', 'p') : '', style)
    case 'normal':
      // Word already sets digits and operators upright.
      return run(text, /\p{L}/u.test(text) ? value('sty', 'p') : '', style)
    case 'italic':
      return run(text, value('sty', 'i'), style)
    case 'bold':
      return run(text, value('sty', 'b'), style)
    case 'bold-italic':
      return run(text, value('sty', 'bi'), style)
    default:
      style.report?.(`mathvariant=${variant}`)
      return run(text, '', style)
  }
}
function plainText(node, style) {
  const variant = attribute(node, 'mathvariant') ?? ''
  const text = token(node).replaceAll('\u00a0', ' ')
  if (variant.includes('mono') || variant === 'sans-serif' || variant === 'double-struck')
    return run(inAlphabet(text, variant), value('sty', 'p'), style)
  const words =
    (variant.includes('bold') ? '<w:b/>' : '') +
    (variant.includes('italic') ? '<w:i/>' : '') +
    (style.color ? `<w:color w:val="${style.color}"/>` : '')
  return { text, properties: `<m:rPr><m:nor/></m:rPr>${words && `<w:rPr>${words}</w:rPr>`}` }
}
function scripts(node, style) {
  const [base, first, second] = operands(node)
  if (!base || !first) return unsupported(node, style)
  const kind = { msub: 'sSub', msup: 'sSup', msubsup: 'sSubSup' }[node.name]
  const sub = node.name === 'msup' ? undefined : first
  const sup = node.name === 'msup' ? first : second
  return [
    {
      xml: `<m:${kind}>${argument('e', filled(convert(base, style)))}${sub ? argument('sub', filled(convert(sub, style))) : ''}${sup ? argument('sup', filled(convert(sup, style))) : ''}</m:${kind}>`
    }
  ]
}
/** One script above or below: a bar, a brace, an accent, or a limit. */
function limit(base, script, above, accent, style) {
  const mark = script.name === 'mo' ? token(script).trim() : ''
  if (BARS.has(mark))
    return `<m:bar>${argument('barPr', value('pos', above ? 'top' : 'bot'))}${argument('e', base)}</m:bar>`
  if (GROUPS.has(mark))
    return `<m:groupChr>${argument('groupChrPr', value('chr', mark) + value('pos', above ? 'top' : 'bot') + value('vertJc', above ? 'bot' : 'top'))}${argument('e', base)}</m:groupChr>`
  if (above && accent && ACCENTS[mark])
    return `<m:acc>${argument('accPr', value('chr', ACCENTS[mark]))}${argument('e', base)}</m:acc>`
  const kind = above ? 'limUpp' : 'limLow'
  return `<m:${kind}>${argument('e', base)}${argument('lim', filled(convert(script, style)))}</m:${kind}>`
}
/** KaTeX splits a letter of `\text{Kč}` into its base and its mark. Word types the letter. */
function accentedLetter(base, mark) {
  if (!/^m(text|i|row)$/.test(base.name) || mark.name !== 'mo') return null
  // The accented i and j are built on their dotless forms.
  const plain = token(base).replace('ı', 'i').replace('ȷ', 'j')
  const letter = (plain + (ACCENTS[token(mark).trim()] ?? '')).normalize('NFC')
  if (Array.from(plain).length !== 1 || Array.from(letter).length !== 1 || letter === plain)
    return null
  return letter
}
/**
 * A letter of a word in math: `příklad` has neighbours, the accent of `\check{c}` stands
 * alone. Accented letters can follow each other, so the first plain neighbour decides; a letter
 * of `\text{…}` has text beside it and stays text.
 */
function wordLetter(nodes, index, style) {
  const split = (node) => {
    const [base, mark] = node?.name === 'mover' ? operands(node) : []
    const letter = base && mark && accentedLetter(base, mark)
    return letter && WORD_LETTERS.has(letter) ? { base, letter } : null
  }
  const own = split(nodes[index])
  if (!own) return null
  const inMath = [-1, 1].some((step) => {
    let at = index + step
    while (split(nodes[at])) at += step
    const node = nodes[at]
    return node?.name === 'mi' && /^\p{L}$/u.test(token(node).trim())
  })
  if (!inMath) return null
  // KaTeX marks the dotless ı as upright; the letter it stands for is not.
  const plain = own.base.name === 'mi' && !/[ıȷ]/.test(token(own.base))
  const properties = plain ? letters(own.base, style) : run('', '', style)
  return { ...properties, text: own.letter }
}
/** `\xrightarrow[below]{above}`: the arrow stands on the line and covers its text. */
function textOnArrow(node, style) {
  const [base, first, second] = operands(node)
  const stretched =
    base?.name === 'mo' && (attribute(base, 'minsize') || attribute(base, 'stretchy') === 'true')
  const arrow = stretched ? token(base).trim() : ''
  if (!base || !first || !ARROWS.has(arrow)) return null
  const text = (part) => (part ? serialize(convert(part, style)) : '')
  const below = node.name === 'mover' ? '' : text(first)
  const above = text(node.name === 'mover' ? first : second)
  const side = above || !below ? 'bot' : 'top'
  const drawn = `<m:groupChr>${argument('groupChrPr', value('chr', arrow) + value('pos', side) + value('vertJc', side))}${argument('e', above || below || filled([]))}</m:groupChr>`
  return [
    {
      xml:
        above && below
          ? `<m:limLow>${argument('e', drawn)}${argument('lim', below)}</m:limLow>`
          : drawn
    }
  ]
}
function limits(node, style) {
  const [base, first, second] = operands(node)
  if (!base || !first) return unsupported(node, style)
  const letter = node.name === 'mover' && accentedLetter(base, first)
  if (letter && base.name === 'mtext') return [{ ...plainText(base, style), text: letter }]
  const arrow = textOnArrow(node, style)
  if (arrow) return arrow
  const accent = attribute(node, 'accent') === 'true'
  let xml = filled(convert(base, style))
  if (node.name !== 'mover') xml = limit(xml, first, false, accent, style)
  const above = node.name === 'mover' ? first : second
  if (above) xml = limit(xml, above, true, accent, style)
  return [{ xml }]
}
function matrix({ rows, align, tight }) {
  const columns = Math.max(...rows.map((cells) => cells.length))
  const justified = Array.from({ length: columns }, (_, index) => {
    const own = align[Math.min(index, align.length - 1)] ?? 'center'
    return own === 'left' || own === 'right' ? own : 'center'
  })
  return `<m:m>${argument(
    'mPr',
    value('plcHide', 'on') +
      (tight ? value('cGpRule', '3') + value('cGp', '0') : '') +
      argument(
        'mcs',
        justified
          .map((side) =>
            argument('mc', argument('mcPr', value('count', '1') + value('mcJc', side)))
          )
          .join('')
      )
  )}${rows
    .map((cells) =>
      argument(
        'mr',
        Array.from({ length: columns }, (_, index) =>
          argument('e', cells[index] || filled([]))
        ).join('')
      )
    )
    .join('')}</m:m>`
}
/** Word's matrix has no rules. A ruled table becomes ruled blocks one under the other. */
function table(node, style) {
  const rows = elements(node).map((line) => {
    if (line.name !== 'mtr' && line.name !== 'mlabeledtr') style.report?.(line.name)
    return elements(line).map((cell) => serialize(row(elements(cell), style)))
  })
  if (!rows.length) return []
  const words = (name) => (attribute(node, name) ?? '').trim().split(/\s+/).filter(Boolean)
  const align = words('columnalign')
  const spacing = words('columnspacing')
  const tight = spacing.length > 0 && spacing.every((value) => lengthInEm(value) === 0)
  const rules = words('rowlines')
  const blocks = [[]]
  rows.forEach((cells, index) => {
    blocks.at(-1).push(cells)
    const rule = rules[Math.min(index, rules.length - 1)]
    if (index < rows.length - 1 && rule && rule !== 'none') blocks.push([])
  })
  if (blocks.length === 1) return [{ xml: matrix({ rows, align, tight }) }]
  return [
    {
      xml: matrix({
        rows: blocks.map((lines, index) => {
          const inner = matrix({ rows: lines, align, tight })
          return [
            index < blocks.length - 1
              ? `<m:bar>${argument('barPr', value('pos', 'bot'))}${argument('e', inner)}</m:bar>`
              : inner
          ]
        }),
        align: [align.at(-1) ?? 'center'],
        tight
      })
    }
  ]
}
const SIDES = ['Top', 'Bot', 'Left', 'Right']
function enclosure(node, style) {
  const kinds = (attribute(node, 'notation') ?? 'longdiv').split(/\s+/).filter(Boolean)
  const inner = filled(row(elements(node), style))
  if (kinds.length === 1 && (kinds[0] === 'bottom' || kinds[0] === 'top'))
    return [
      {
        xml: `<m:bar>${argument('barPr', value('pos', kinds[0] === 'top' ? 'top' : 'bot'))}${argument('e', inner)}</m:bar>`
      }
    ]
  const boxed = kinds.some((kind) => kind === 'box' || kind === 'roundedbox')
  const drawn = { Top: 'top', Bot: 'bottom', Left: 'left', Right: 'right' }
  const strikes = {
    horizontalstrike: 'strikeH',
    verticalstrike: 'strikeV',
    updiagonalstrike: 'strikeBLTR',
    downdiagonalstrike: 'strikeTLBR'
  }
  if (
    !kinds.every(
      (kind) =>
        kind === 'box' ||
        kind === 'roundedbox' ||
        strikes[kind] ||
        Object.values(drawn).includes(kind)
    )
  )
    style.report?.(`notation=${kinds.join(' ')}`)
  const flags =
    SIDES.filter((side) => !boxed && !kinds.includes(drawn[side]))
      .map((side) => value(`hide${side}`, 'on'))
      .join('') +
    ['horizontalstrike', 'verticalstrike', 'updiagonalstrike', 'downdiagonalstrike']
      .filter((kind) => kinds.includes(kind))
      .map((kind) => value(strikes[kind], 'on'))
      .join('')
  return [
    {
      xml: `<m:borderBox>${flags && argument('borderBoxPr', flags)}${argument('e', inner)}</m:borderBox>`
    }
  ]
}
/** `\phantom`, `\hphantom`, `\vphantom` and `\smash`: content without its drawing or its size. */
function phantom(node, style, padding) {
  const zero = (name) => padding && lengthInEm(attribute(padding, name) ?? '1') === 0
  const hidden = node.name === 'mphantom'
  const properties =
    (hidden ? value('show', 'off') : '') +
    (zero('width') ? value('zeroWid', 'on') : '') +
    (zero('height') ? value('zeroAsc', 'on') : '') +
    (zero('depth') ? value('zeroDesc', 'on') : '')
  const inner = row(elements(node), style)
  return properties
    ? [
        {
          xml: `<m:phant>${argument('phantPr', properties)}${argument('e', filled(inner))}</m:phant>`
        }
      ]
    : inner
}
/** An element without a Word counterpart keeps its content, and the caller hears about it. */
function unsupported(node, style) {
  style.report?.(node.name)
  return elements(node).length ? row(elements(node), style) : [plainText(node, style)]
}
/** Scripts on both sides of a base: `m:sPre` around `m:sSubSup`. */
function multiscripts(node, style) {
  const [base, ...parts] = elements(node)
  if (!base) return []
  const split = parts.findIndex((part) => part.name === 'mprescripts')
  const after = split < 0 ? parts : parts.slice(0, split)
  const before = split < 0 ? [] : parts.slice(split + 1)
  const side = (list, index) =>
    serialize(
      convert(
        {
          type: 'tag',
          name: 'mrow',
          attribs: {},
          children: list.filter((part, at) => at % 2 === index && part.name !== 'none')
        },
        style
      )
    )
  let xml = filled(convert(base, style))
  const [sub, sup] = [side(after, 0), side(after, 1)]
  const kind = sub && sup ? 'sSubSup' : sub ? 'sSub' : 'sSup'
  if (sub || sup)
    xml = `<m:${kind}>${argument('e', xml)}${sub && argument('sub', sub)}${sup && argument('sup', sup)}</m:${kind}>`
  if (before.length)
    xml = `<m:sPre>${argument('sub', side(before, 0))}${argument('sup', side(before, 1))}${argument('e', xml)}</m:sPre>`
  return [{ xml }]
}
function convert(node, style) {
  switch (node.name) {
    case 'mi':
    case 'mn':
    case 'mo':
      // `\mathrel{…}` and `\stackrel` put a whole structure into an operator.
      return elements(node).length ? row(elements(node), style) : [letters(node, style)]
    case 'mtext':
    case 'ms':
      return [plainText(node, style)]
    case 'mspace':
      return [run(gap(lengthInEm(attribute(node, 'width'))), '', {})]
    case 'mstyle':
      return row(elements(node), {
        ...style,
        ...(hexColor(attribute(node, 'mathcolor')) && {
          color: hexColor(attribute(node, 'mathcolor'))
        })
      })
    case 'math':
    case 'mrow':
    case 'mtd':
      return row(elements(node), style)
    case 'mpadded': {
      const inner = elements(node)
      return phantom(
        inner.length === 1 && inner[0].name === 'mphantom' ? inner[0] : node,
        style,
        node
      )
    }
    case 'mfrac': {
      const [above, below] = elements(node)
      if (!above || !below) return unsupported(node, style)
      const bare = /^0(\D|$)/.test(attribute(node, 'linethickness') ?? '')
      return [
        {
          xml: `<m:f>${bare ? argument('fPr', value('type', 'noBar')) : ''}${argument('num', filled(convert(above, style)))}${argument('den', filled(convert(below, style)))}</m:f>`
        }
      ]
    }
    case 'msqrt':
      return [
        {
          xml: `<m:rad>${argument('radPr', value('degHide', 'on'))}<m:deg/>${argument('e', filled(row(elements(node), style)))}</m:rad>`
        }
      ]
    case 'mroot': {
      const [radicand, degree] = elements(node)
      if (!radicand || !degree) return unsupported(node, style)
      return [
        {
          xml: `<m:rad>${argument('deg', filled(convert(degree, style)))}${argument('e', filled(convert(radicand, style)))}</m:rad>`
        }
      ]
    }
    case 'msub':
    case 'msup':
    case 'msubsup':
      return scripts(node, style)
    case 'munder':
    case 'mover':
    case 'munderover':
      return limits(node, style)
    case 'mtable':
      return table(node, style)
    case 'menclose':
      return enclosure(node, style)
    case 'mphantom':
      return phantom(node, style)
    case 'semantics':
      return convert(elements(node)[0] ?? node, style)
    case 'none':
    case 'mprescripts':
      return []
    case 'mmultiscripts':
      return multiscripts(node, style)
    default:
      return unsupported(node, style)
  }
}
const isBreak = (node) => node.name === 'mspace' && attribute(node, 'linebreak') === 'newline'
const NAMESPACES =
  'xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math" ' +
  'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'
/** One `m:oMath` for each line of the formula. A line ends at `<mspace linebreak="newline"/>`. */
export function exactLines(mathml, options = {}) {
  const roots = parse(mathml, { ...options, keepWhitespace: true }).filter(isTag)
  let nodes = roots.flatMap((root) => (root.name === 'math' ? elements(root) : [root]))
  while (nodes.length === 1 && /^(mrow|semantics)$/.test(nodes[0].name))
    nodes = nodes[0].name === 'semantics' ? elements(nodes[0]).slice(0, 1) : elements(nodes[0])
  const lines = [[]]
  for (const node of nodes) {
    if (isBreak(node)) lines.push([])
    else lines.at(-1).push(node)
  }
  return lines
    .map((line) => serialize(row(line, { report: options.onUnsupported })))
    .filter(Boolean)
    .map((line) => `<m:oMath ${NAMESPACES}>${line}</m:oMath>`)
}
