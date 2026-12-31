import { mergeMessages } from '../merge-messages';
import auth from './auth/el-GR.json';
import breadcrumb from './breadcrumb/el-GR.json';
import checkout from './checkout/el-GR.json';
import cookies from './cookies/el-GR.json';
import texts from './el-GR.json';
import validation from './validation/el-GR.json';

export const MESSAGES = mergeMessages(texts, auth, breadcrumb, checkout, cookies, validation);
