import { HttpContextToken } from '@angular/common/http';

export const SESSION_GUARD_REQUEST = new HttpContextToken(() => false);
