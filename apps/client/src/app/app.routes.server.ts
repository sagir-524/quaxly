import { RenderMode, ServerRoute } from '@angular/ssr';

/**
 * Render everything in the browser. The pages will depend on the signed-in
 * user and on query strings (accept-invite), which prerendering can't know.
 */
export const serverRoutes: ServerRoute[] = [
  {
    path: '**',
    renderMode: RenderMode.Client,
  },
];
