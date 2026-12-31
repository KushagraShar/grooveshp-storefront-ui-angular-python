import { bootstrapApplication } from '@angular/platform-browser';
import type { BootstrapContext } from '@angular/platform-browser';
import { Root } from '@app/root';
import { serverConfig } from '@app/app.config.server';

/** Starts the storefront for one request. */
const bootstrap = (context: BootstrapContext) => bootstrapApplication(Root, serverConfig, context);

export default bootstrap;
