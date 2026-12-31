/** Whether a file is one of those an `accept` list names: `image/*`, `application/pdf`, `.docx`. */
export function isFileAccepted(file: File, accept: string): boolean {
  const types = accept.split(',').map(type => type.trim().toLowerCase()).filter(Boolean);
  const name = file.name.toLowerCase();
  const mime = file.type.toLowerCase();
  return !types.length || types.some((type) => {
    if (type === '*' || type === '*/*') return true;
    if (type.startsWith('.')) return name.endsWith(type);
    return type.endsWith('/*') ? mime.startsWith(type.slice(0, -1)) : mime === type;
  });
}
