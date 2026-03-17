const Rule = require('../models/Rule');

function readFieldValue(context, path) {
  return path.split('.').reduce((value, key) => {
    if (value === undefined || value === null) {
      return undefined;
    }

    return value[key];
  }, context);
}

function tokenize(expression) {
  const tokenPattern =
    /\s*(>=|<=|==|!=|&&|\|\||>|<|\(|\)|,|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\d+(?:\.\d+)?|[A-Za-z_][A-Za-z0-9_\.]*)\s*/g;
  const tokens = [];
  let match;

  while ((match = tokenPattern.exec(expression)) !== null) {
    tokens.push(match[1]);
  }

  const normalized = expression.replace(/\s+/g, '');
  const rebuilt = tokens.join('').replace(/\s+/g, '');
  if (normalized !== rebuilt) {
    throw new Error(`Invalid rule syntax: ${expression}`);
  }

  return tokens;
}

function parseLiteral(token) {
  if (token === undefined) {
    throw new Error('Unexpected end of rule');
  }

  if (
    (token.startsWith("'") && token.endsWith("'")) ||
    (token.startsWith('"') && token.endsWith('"'))
  ) {
    return token.slice(1, -1);
  }

  if (!Number.isNaN(Number(token))) {
    return Number(token);
  }

  if (token === 'true') {
    return true;
  }

  if (token === 'false') {
    return false;
  }

  if (token === 'null') {
    return null;
  }

  return { field: token };
}

function resolveValue(value, input) {
  if (value && typeof value === 'object' && value.field) {
    return readFieldValue(input, value.field);
  }

  return value;
}

function applyFunction(name, args, input) {
  if (args.length !== 2) {
    throw new Error(`${name} expects exactly 2 arguments`);
  }

  const fieldValue = resolveValue(args[0], input);
  const compareValue = resolveValue(args[1], input);
  const base = fieldValue == null ? '' : String(fieldValue);
  const compare = compareValue == null ? '' : String(compareValue);

  switch (name) {
    case 'contains':
      return base.includes(compare);
    case 'startsWith':
      return base.startsWith(compare);
    case 'endsWith':
      return base.endsWith(compare);
    default:
      throw new Error(`Unsupported function: ${name}`);
  }
}

function applyComparison(left, operator, right) {
  switch (operator) {
    case '==':
      return left == right;
    case '!=':
      return left != right;
    case '>':
      return left > right;
    case '<':
      return left < right;
    case '>=':
      return left >= right;
    case '<=':
      return left <= right;
    default:
      throw new Error(`Unsupported operator: ${operator}`);
  }
}

function createParser(tokens, input) {
  let index = 0;

  function peek() {
    return tokens[index];
  }

  function consume(expected) {
    const token = tokens[index];
    if (expected && token !== expected) {
      throw new Error(`Expected ${expected} but found ${token || 'end of rule'}`);
    }

    index += 1;
    return token;
  }

  function parseExpression() {
    return parseOr();
  }

  function parseOr() {
    let value = parseAnd();

    while (peek() === '||') {
      consume('||');
      value = Boolean(value) || Boolean(parseAnd());
    }

    return value;
  }

  function parseAnd() {
    let value = parseComparison();

    while (peek() === '&&') {
      consume('&&');
      value = Boolean(value) && Boolean(parseComparison());
    }

    return value;
  }

  function parseComparison() {
    let left = parsePrimary();
    const operator = peek();

    if (['==', '!=', '>', '<', '>=', '<='].includes(operator)) {
      consume();
      const right = parsePrimary();
      left = applyComparison(resolveValue(left, input), operator, resolveValue(right, input));
    }

    return left;
  }

  function parsePrimary() {
    const token = peek();

    if (token === '(') {
      consume('(');
      const value = parseExpression();
      consume(')');
      return value;
    }

    if (!token) {
      throw new Error('Unexpected end of rule');
    }

    if (/^[A-Za-z_][A-Za-z0-9_\.]*$/.test(token) && tokens[index + 1] === '(') {
      const functionName = consume();
      consume('(');
      const args = [];

      if (peek() !== ')') {
        args.push(parsePrimary());
        while (peek() === ',') {
          consume(',');
          args.push(parsePrimary());
        }
      }

      consume(')');
      return applyFunction(functionName, args, input);
    }

    return parseLiteral(consume());
  }

  return {
    parse() {
      const result = parseExpression();

      if (index < tokens.length) {
        throw new Error(`Unexpected token: ${tokens[index]}`);
      }

      return Boolean(result);
    }
  };
}

function evaluateRuleCondition(condition, input) {
  const tokens = tokenize(String(condition || ''));
  const parser = createParser(tokens, input);
  return parser.parse();
}

function sortRulesByPriority(rules) {
  return [...rules].sort((a, b) => {
    if (b.priority !== a.priority) {
      return b.priority - a.priority;
    }

    return new Date(a.createdAt || 0) - new Date(b.createdAt || 0);
  });
}

function getNextStepIdFromRules(rules, input) {
  const sortedRules = sortRulesByPriority(rules);

  for (const rule of sortedRules) {
    if (evaluateRuleCondition(rule.condition, input)) {
      return rule.next_step_id;
    }
  }

  return null;
}

async function resolveNextStep(stepId, input) {
  const rules = await Rule.find({ step_id: stepId }).lean();
  if (!rules.length) {
    return null;
  }

  return getNextStepIdFromRules(rules, input);
}

module.exports = {
  evaluateRuleCondition,
  sortRulesByPriority,
  getNextStepIdFromRules,
  resolveNextStep
};
