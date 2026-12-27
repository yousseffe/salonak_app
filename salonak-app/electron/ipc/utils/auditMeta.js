export function getAuditMeta(args = []) {
  const last = args[args.length - 1];
  return last && typeof last === 'object' && last.__auditMeta ? last : {};
}

export function withoutAuditMeta(args = []) {
  const last = args[args.length - 1];
  return last && typeof last === 'object' && last.__auditMeta ? args.slice(0, -1) : args;
}
