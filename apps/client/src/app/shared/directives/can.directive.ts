import {
  Directive,
  effect,
  inject,
  input,
  TemplateRef,
  ViewContainerRef,
} from '@angular/core';
import type { Permission } from '@quaxly/shared';
import { AuthService } from '../../core/services/auth.service';

/**
 * Renders its content only when the signed-in user holds the permission(s), and
 * updates live when their permissions change:
 *
 *   <button *appCan="'roles.manage'">Create role</button>
 *   <div *appCan="['users.view', 'roles.view']; else noAccess">…</div>
 *
 * UI only: the API enforces the same permissions.
 */
@Directive({ selector: '[appCan]' })
export class Can {
  private readonly auth = inject(AuthService);
  private readonly template = inject(TemplateRef);
  private readonly viewContainer = inject(ViewContainerRef);

  readonly appCan = input.required<Permission | readonly Permission[]>();
  readonly appCanElse = input<TemplateRef<unknown> | null>(null);

  /** The template currently rendered (undefined: nothing yet). */
  private rendered?: TemplateRef<unknown> | null;

  constructor() {
    effect(() => {
      const required = this.appCan();
      const allowed = this.auth.can(
        ...(typeof required === 'string' ? [required] : required),
      );
      const next = allowed ? this.template : this.appCanElse();
      // Only re-render on an actual change, so content keeps its state.
      if (next === this.rendered) return;
      this.rendered = next;
      this.viewContainer.clear();
      if (next) this.viewContainer.createEmbeddedView(next);
    });
  }
}
