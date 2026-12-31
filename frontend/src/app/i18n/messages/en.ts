import { mergeMessages } from '../merge-messages';
import auth from './auth/en-US.json';
import breadcrumb from './breadcrumb/en-US.json';
import checkout from './checkout/en-US.json';
import cookies from './cookies/en-US.json';
import texts from './en-US.json';
import validation from './validation/en-US.json';

export const MESSAGES = mergeMessages(texts, auth, breadcrumb, checkout, cookies, validation);
