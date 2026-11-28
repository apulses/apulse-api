import type { PermissionCode } from '../permission/permission.js';
import { RoleCode } from '../role/role.js';

export interface AuthenticatedUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  roleId: string;
  roleCode: RoleCode;
  permissions?: PermissionCode[];
  name: string;
  avatar: string | null;
}
