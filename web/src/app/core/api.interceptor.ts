import { HttpInterceptorFn } from '@angular/common/http';
import { API_URL } from './config';

export const apiInterceptor: HttpInterceptorFn = (request, next) => {
  const url = new URL(request.url, document.baseURI);
  return next(url.origin === API_URL ? request.clone({ withCredentials: true }) : request);
};
