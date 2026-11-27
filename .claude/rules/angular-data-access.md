---
paths:
  - 'apps/client/**'
---

# Client data access: services that make HTTP requests

Every client service method that talks to the API follows one of two shapes, chosen by the HTTP method. Services never return Promises and never call `firstValueFrom` / `subscribe` themselves.

## GET → `httpResource`, returns a signal-based resource

- Every GET request is made with `httpResource` (from `@angular/common/http`), never `HttpClient.get`. This applies to one-off loads too, not only reactive ones, so all reads look the same.
- The method returns the `HttpResourceRef<T>`, a signal-based resource with `value()`, `hasValue()`, `isLoading()`, `error()`, `status()`, `reload()` and `set()`. Don't unwrap it into a Promise or Observable.
- `httpResource` needs an injection context. Call the service method from a field initializer (or constructor) of the component or service that owns the data, so the resource is destroyed with its owner:

  ```ts
  // profile.service.ts
  getProfile(): HttpResourceRef<Profile | undefined> {
    return httpResource<Profile>(() => '/api/profile');
  }

  // profile.ts (component)
  protected readonly profile = inject(ProfileService).getProfile();
  ```

- Reactive params go in the URL/request function: `httpResource<T>(() => id() ? `/api/things/${id()}` : undefined)`. `undefined` means "don't fetch yet".
- State that a service keeps for the whole app (e.g. the signed-in user from `GET /api/auth/me`) is an `httpResource` field on that service. It's created in the service's own injection context and exposed through `computed()` signals.
- After a mutation returns fresh data, write it into the resource with `resource.set(value)` instead of refetching. Use `resource.reload()` when a refetch is really needed.
- Read `value()` only after checking `hasValue()`, because reading the value of a resource in the error state throws.

## POST / PUT / PATCH / DELETE → `HttpClient`, returns an Observable

- Mutations use `HttpClient` (`post`, `put`, `patch`, `delete`) and return the Observable unchanged: `return this.http.post<User>(url, body);`
- Side effects that belong to the service (e.g. updating cached state after login) go in `tap()` inside the returned Observable. They then run only when the caller subscribes.
- Shared in-flight requests (e.g. one token refresh for many concurrent 401s) are Observables with `shareReplay`, still returned as Observables.

## Call sites decide how to consume

- The caller decides whether to convert. Use `firstValueFrom(service.save(body))` where a Promise is needed (e.g. signal-form `submission.action`, guards written with `async`), and `.subscribe()` for fire-and-forget actions such as logout from a menu.
- To make a mutation-style endpoint drive UI state reactively (e.g. a POST that verifies a token on page load), wrap it at the call site with `rxResource({ params, stream: ({ params }) => service.verify(params) })`. Don't change the service's return type.
- Guards that wait on a service resource convert at the guard: `toObservable(signal).pipe(filter(...), take(1), map(...))`.
