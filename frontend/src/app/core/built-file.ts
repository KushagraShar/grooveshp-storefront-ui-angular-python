/** The address on the site of a file imported `with { loader: 'file' }`: the build writes it as seen from its own folder (`./media/...`). */
export const builtFile = (address: string): string => new URL(address, 'https://site/').pathname;
