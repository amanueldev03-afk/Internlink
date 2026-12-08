const { createHash } = require('node:crypto');
const { pathToFileURL } = require('node:url');
const ts = require('typescript');

const TRANSFORMER_VERSION = '2';

module.exports = {
  getCacheKey(sourceText, sourcePath, options) {
    return createHash('sha256')
      .update(TRANSFORMER_VERSION)
      .update('\0')
      .update(sourceText)
      .update('\0')
      .update(sourcePath)
      .update('\0')
      .update(options.configString || '')
      .digest('hex');
  },
  process(sourceText, sourcePath) {
    const normalized = sourceText
      .replace(/\bimport\.meta\.url\b/g, JSON.stringify(pathToFileURL(sourcePath).href))
      .replace(/\b(const|let)\s+require\s*=/g, 'var require =');
    const result = ts.transpileModule(normalized, {
      fileName: sourcePath,
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true,
        allowJs: true,
      },
    });
    return { code: result.outputText };
  },
};
