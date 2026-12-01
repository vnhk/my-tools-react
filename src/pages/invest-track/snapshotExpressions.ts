export function evaluateSnapshotExpression(expression: string): number {
  const input = expression.trim()
  if (!input) return 0
  let index = 0

  const skipSpaces = () => {
    while (/\s/.test(input[index] ?? '')) index++
  }
  const take = (char: string) => {
    skipSpaces()
    if (input[index] !== char) return false
    index++
    return true
  }
  const parseExpression = (): number => {
    let value = parseTerm()
    while (true) {
      if (take('+')) value += parseTerm()
      else if (take('-')) value -= parseTerm()
      else return value
    }
  }
  const parseTerm = (): number => {
    let value = parseUnary()
    while (true) {
      if (take('*')) value *= parseUnary()
      else if (take('/')) {
        const divisor = parseUnary()
        if (divisor === 0) throw new Error('Division by zero is not allowed.')
        value /= divisor
      } else return value
    }
  }
  const parseUnary = (): number => {
    if (take('+')) return parseUnary()
    if (take('-')) return -parseUnary()
    return parsePrimary()
  }
  const parsePrimary = (): number => {
    if (take('(')) {
      const value = parseExpression()
      if (!take(')')) throw new Error('Missing closing parenthesis.')
      return value
    }
    skipSpaces()
    const start = index
    while (/[0-9.]/.test(input[index] ?? '')) index++
    if (start === index) throw new Error('Enter a valid arithmetic expression.')
    const value = Number(input.slice(start, index))
    if (!Number.isFinite(value)) throw new Error('Enter a finite number.')
    return value
  }

  const result = parseExpression()
  skipSpaces()
  if (index !== input.length) throw new Error(`Unexpected character '${input[index]}'.`)
  if (!Number.isFinite(result)) throw new Error('The result must be a finite number.')
  return result
}
