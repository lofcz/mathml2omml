# mathml2omml

Convert MathML to the OOML format used in DOCX files without XSLT.

## Usage

You can use it like this:

```js
import {mml2omml} from "mathml2omml"

const mml = '<math xmlns="http://www.w3.org/1998/Math/MathML">
  <semantics>
    <mrow>
      <mn>2</mn>
      <mo>+</mo>
      <mn>2</mn>
      <mo>=</mo>
      <mn>4</mn>
    </mrow>
  </semantics>
</math>'

const omml = mml2omml(mml)

console.log(omml)

> <m:oMath xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math">
>    <m:r>
>        <m:t xml:space="preserve">2+2=4</m:t>
>    </m:r>
> </m:oMath>
```

### Exact mode

`exact: true` keeps everything the formula shows. It is written for the MathML of KaTeX and
MathLive: letter styles and alphabets, spaces, function names, phantoms, strikes, accents,
stretched arrows, ruled tables and column alignment, and accented letters that KaTeX splits.

```js
mml2omml(mml, {
  exact: true,
  // An element without a Word counterpart keeps its content and is reported here.
  onUnsupported: (name) => console.warn(name)
})

// One `m:oMath` per line of a formula with line breaks.
mml2ommlLines(mml)
```

## TypeScript Support

This library includes TypeScript definitions:

```ts
import { mml2omml } from "mathml2omml";

// Simple usage
const omml = mml2omml(mathmlString);

// With options
const omml = mml2omml(mathmlString, { disableDecode: true });

// Using the class directly
import { MML2OMML } from "mathml2omml";
const converter = new MML2OMML(mathmlString);
converter.run();
const result = converter.getResult();
```

## License

LGPL v.3.0 or later.

The xml parser/stringifier in the `parse-stringify`-folder is based upon [html-parse-stringify](https://github.com/henrikjoreteg/html-parse-stringify) (MIT).

License of test files depends on source of files.

Some test fixtures fall under other licenses/copyrights. See the LICENSE and copyright.txt files in the different test fixture folders.

Remaining test fixtures fall under the same license and copyright as the source code.
