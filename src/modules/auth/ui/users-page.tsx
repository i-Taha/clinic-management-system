import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ApiError,
  Badge,
  Banner,
  DataTable,
  SelectField,
  Skeleton,
  TextField,
  type DataColumn,
} from '../../../shared/ui-kit';
import { FormatDate, userApi, type RoleInfo, type UserInfo } from './user-api';

const PAGE_SIZE = 25;

function BuildQuery(search: string, role: string, active: string, page: number): string {
  const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
  if (search.trim()) params.set('q', search.trim());
  if (role) params.set('role', role);
  if (active) params.set('active', active);
  return `?${params.toString()}`;
}

const COLUMNS: DataColumn<UserInfo>[] = [
  {
    key: 'username',
    header: 'Username',
    Cell: (user) => <Link to={`/users/${user.id}`}>{user.username}</Link>,
  },
  { key: 'name', header: 'Name', Cell: (user) => user.displayName },
  { key: 'role', header: 'Role', Cell: (user) => user.role },
  {
    key: 'status',
    header: 'Status',
    Cell: (user) => (
      <>
        <Badge kind={user.isActive ? 'success' : 'neutral'}>{user.isActive ? 'Active' : 'Deactivated'}</Badge>{' '}
        {user.isLocked ? <Badge kind="warning">Locked</Badge> : null}
      </>
    ),
  },
  { key: 'last', header: 'Last sign-in', Cell: (user) => FormatDate(user.lastLoginAt) },
];

/** US-AUT-003: users list with search and filters. */
export function UsersPage() {
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [active, setActive] = useState('');
  const [page, setPage] = useState(1);
  const [roles, setRoles] = useState<RoleInfo[]>([]);
  const [users, setUsers] = useState<UserInfo[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const Load = useCallback(async () => {
    setError(null);
    try {
      const result = await userApi.list(BuildQuery(search, role, active, page));
      setUsers(result.data);
      setTotal(result.meta.total ?? result.data.length);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not load users.');
      setUsers([]);
    }
  }, [search, role, active, page]);

  useEffect(() => {
    void Load();
  }, [Load]);

  useEffect(() => {
    userApi
      .roles()
      .then((result) => setRoles(result.data))
      .catch(() => setRoles([]));
  }, []);

  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <section className="aut-page" aria-labelledby="aut-users-title">
      <div className="aut-page__header">
        <h1 id="aut-users-title">Users</h1>
        <div className="aut-actions">
          <Link className="cms-btn cms-btn--secondary" to="/users/break-glass">
            Emergency access review
          </Link>
          <Link className="cms-btn" to="/users/new">
            Add user
          </Link>
        </div>
      </div>
      <div className="aut-filters">
        <TextField
          label="Search"
          hint="Username or name"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
        />
        <SelectField
          label="Role"
          value={role}
          placeholder="All roles"
          options={roles.map((item) => ({ value: item.id, label: item.name }))}
          onChange={(event) => {
            setRole(event.target.value);
            setPage(1);
          }}
        />
        <SelectField
          label="Status"
          value={active}
          placeholder="All"
          options={[
            { value: 'true', label: 'Active' },
            { value: 'false', label: 'Deactivated' },
          ]}
          onChange={(event) => {
            setActive(event.target.value);
            setPage(1);
          }}
        />
      </div>
      {error ? <Banner kind="error">{error}</Banner> : null}
      {users === null ? (
        <Skeleton />
      ) : (
        <DataTable
          caption="Users"
          columns={COLUMNS}
          rows={users}
          RowKey={(user) => user.id}
          emptyTitle="No users found"
          emptyMessage="Try a different search or filter."
        />
      )}
      <nav className="aut-pager" aria-label="Pagination">
        <button className="cms-btn cms-btn--secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>
          Previous
        </button>
        <span>
          Page {page} of {lastPage} ({total} users)
        </span>
        <button
          className="cms-btn cms-btn--secondary"
          disabled={page >= lastPage}
          onClick={() => setPage(page + 1)}
        >
          Next
        </button>
      </nav>
    </section>
  );
}
