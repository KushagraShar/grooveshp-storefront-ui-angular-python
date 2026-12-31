/** A file imported `with { loader: 'file' }`: its address, which changes with its bytes. */
declare module '*.svg' {
  const address: string;
  export default address;
}

declare module '*.css' {
  const address: string;
  export default address;
}
