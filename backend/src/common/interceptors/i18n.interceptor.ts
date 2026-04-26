import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

const LANGS = ['en', 'he', 'ar'];

@Injectable()
export class I18nInterceptor implements NestInterceptor {
  intercept(ctx: ExecutionContext, next: CallHandler): Observable<any> {
    const req = ctx.switchToHttp().getRequest();
    const header = req.headers['accept-language'] ?? 'en';
    const lang = LANGS.find((l) => header.startsWith(l)) ?? 'en';
    return next.handle().pipe(map((data) => this.localize(data, lang)));
  }

  private localize(data: any, lang: string): any {
    if (!data || typeof data !== 'object') return data;
    if (Array.isArray(data)) return data.map((i) => this.localize(i, lang));
    if (Array.isArray(data.translations)) {
      const en = data.translations.filter((t: any) => t.lang === 'en');
      const local = data.translations.filter((t: any) => t.lang === lang);
      const merged = [...en, ...local];
      const out: any = { ...data };
      for (const t of merged) out[t.field] = t.value;
      delete out.translations;
      return out;
    }
    const out: any = {};
    for (const [k, v] of Object.entries(data)) out[k] = this.localize(v, lang);
    return out;
  }
}
