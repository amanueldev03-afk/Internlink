const { pathToFileURL } = require('node:url');
const ts = require('typescript');

module.exports = {
  process(sourceText, sourcePath) {
    const normalized = sourceText.replace(
      /\bimport\.meta\.url\b/g,
      JSON.stringify(pathToFileURL(sourcePath).href),
    );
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

