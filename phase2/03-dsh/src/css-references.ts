import { isTokenWhiteSpaceOrComment, tokenize, TokenType } from '@csstools/css-tokenizer'

/** Extract same-document fragments from URL tokens, including the quoted function form. */
export function* localCssTargets(css: string): Iterable<string> {
  const tokens = tokenize({ css }).filter(token => !isTokenWhiteSpaceOrComment(token))
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]
    let url: string
    if (token[0] === TokenType.URL) {
      url = token[4].value
    } else if (token[0] === TokenType.Function && token[4].value.toLowerCase() === 'url') {
      // A quoted URL is three tokens: url(, one CSS string, and a closing parenthesis.
      const argument = tokens[i + 1]
      if (argument?.[0] !== TokenType.String || tokens[i + 2]?.[0] !== TokenType.CloseParen) continue
      url = argument[4].value
      i += 2
    } else {
      continue
    }
    if (url.startsWith('#') && url.length > 1) yield url.slice(1)
  }
}
