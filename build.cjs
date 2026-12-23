// Regenerate index.html from the editable sources. No external dependencies.
const fs = require('node:fs')
const path = require('node:path')
const read = file => fs.readFileSync(path.join(__dirname, file), 'utf8').replace(/\r\n/g, '\n')
const src = name => read('src/' + name)
const inline = src('page.html')
  .replace(/<link rel="stylesheet" href="([\w.-]+\.css)">/g,
    (_, file) => '<style>\n' + src(file) + '\n</style>')
  .replace(/<script src="([\w.-]+\.js)"><\/script>/g,
    (_, file) => '<script>\n' + src(file).replace(/<\/script/gi, '<\\/script') + '\n</script>')
if (/<(?:script|link)\b[^>]*\s(?:src|href)=/i.test(inline)) {
  throw new Error('Unexpected external dependency in page template')
}
const result = inline + '\n<!--\n' + read('THIRD_PARTY_NOTICES.txt').replaceAll('--', '- -') + '\n-->\n'
if (process.argv.includes('--check')) {
  if (read('index.html') !== result) throw new Error('Run node build.cjs before publishing')
} else {
  fs.writeFileSync(path.join(__dirname, 'index.html'), result)
}
