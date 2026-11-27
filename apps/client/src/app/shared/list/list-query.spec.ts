import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { injectListQuery, isUuid } from './list-query';

@Component({ template: '' })
class ListHost {
  readonly list = injectListQuery({
    sortColumns: ['name', 'createdAt'] as const,
    defaultSort: 'name',
    filters: { status: ['active', 'disabled'], roleId: isUuid },
  });
}

const ROLE = '0b7e2d4c-1f3a-4c5d-9e8f-123456789abc';

async function setup(url: string) {
  TestBed.configureTestingModule({
    providers: [provideRouter([{ path: 'list', component: ListHost }])],
  });
  const harness = await RouterTestingHarness.create();
  const host = await harness.navigateByUrl(url, ListHost);
  const router = TestBed.inject(Router);
  /** Lets the coalesced navigation run, then returns the URL. */
  const settle = async () => {
    await harness.fixture.whenStable();
    return router.url;
  };
  return { list: host.list, settle };
}

describe('injectListQuery', () => {
  it('reads valid params from the URL', async () => {
    const { list } = await setup(
      `/list?q=%20acme%20&sort=createdAt&order=desc&page=3&status=disabled&roleId=${ROLE}`,
    );
    expect(list.params()).toEqual({
      q: 'acme',
      sort: 'createdAt',
      order: 'desc',
      page: 3,
      pageSize: expect.any(Number),
      status: 'disabled',
      roleId: ROLE,
    });
    expect(list.isFiltered()).toBe(true);
  });

  it('falls back to defaults for invalid params', async () => {
    const { list } = await setup(
      '/list?sort=password&order=up&page=-2&status=deleted&roleId=nope',
    );
    expect(list.sort()).toBe('name');
    expect(list.order()).toBe('asc');
    expect(list.page()).toBe(1);
    expect(list.filters()).toEqual({});
    expect(list.isFiltered()).toBe(false);
  });

  it('rejects non-integer pages', async () => {
    const { list } = await setup('/list?page=1.5');
    expect(list.page()).toBe(1);
  });

  it('search and filter changes go back to page 1 in one navigation', async () => {
    const { list, settle } = await setup('/list?page=4&status=active');
    list.setSearch('  bob ');
    expect(list.page()).toBe(1);
    expect(await settle()).toBe('/list?status=active&q=bob');

    list.setPage(2);
    expect(await settle()).toBe('/list?status=active&q=bob&page=2');

    list.setFilter('status', undefined);
    expect(await settle()).toBe('/list?q=bob');
    expect(list.filters()).toEqual({});
  });

  it('toggles the sort and leaves defaults out of the URL', async () => {
    const { list, settle } = await setup('/list?page=2');
    list.toggleSort('createdAt');
    expect(await settle()).toBe('/list?sort=createdAt');
    expect(list.order()).toBe('asc');

    list.toggleSort('createdAt');
    expect(await settle()).toBe('/list?sort=createdAt&order=desc');

    list.toggleSort('name');
    expect(await settle()).toBe('/list');
  });
});
