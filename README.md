<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

[circleci-image]: https://img.shields.io/circleci/build/github/nestjs/nest/master?token=abc123def456
[circleci-url]: https://circleci.com/gh/nestjs/nest

  <p align="center">A progressive <a href="http://nodejs.org" target="_blank">Node.js</a> framework for building efficient and scalable server-side applications.</p>
    <p align="center">
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/v/@nestjs/core.svg" alt="NPM Version" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
<a href="https://opencollective.com/nest#sponsor" target="_blank"><img src="https://opencollective.com/nest/sponsors/badge.svg" alt="Sponsors on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->

## Description

[Nest](https://github.com/nestjs/nest) framework TypeScript starter repository.

## Project setup

```bash
$ pnpm install
```

## Compile and run the project

```bash
# development
$ pnpm run start

# watch mode
$ pnpm run start:dev

# production mode
$ pnpm run start:prod
```

## Run tests

```bash
# unit tests
$ pnpm run test

# e2e tests
$ pnpm run test:e2e

# test coverage
$ pnpm run test:cov
```

## Browser-session authentication

The API exposes `POST /api/auth/login`, `POST /api/auth/register`,
`POST /api/auth/refresh`, and `POST /api/auth/logout`. Login, registration,
and refresh return only an `accessToken`. Refresh tokens are stored as hashes
server-side and sent only in the HttpOnly `apulse_refresh` browser-session
cookie. The cookie is scoped to `/api/auth`; production uses
`SameSite=None; Secure` because the configured Vercel frontend and API are
cross-site. It has no `Expires` or `Max-Age`, so browsers share the session
cookie across tabs until the browser session ends. The frontend should keep
the access token in `sessionStorage` only and must never store the refresh
token in web storage.

Set `CORS_ORIGINS` to a comma-separated allowlist of exact frontend origins.
For production, set it to `https://apulse-web.vercel.app`; local development
typically uses `http://localhost:3000`.
Browser clients must use credentialed requests (for example Axios
`withCredentials: true`); the backend only enables credentials for the
configured origins. Refresh and logout also validate the `Origin` header.
Apply pending database migrations before deploying this version; migrations
are not run automatically in production.

Some browsers block third-party cookies between separate `vercel.app` domains,
even with these cookie attributes. A shared custom registrable domain or a
same-origin API proxy is the recommended long-term deployment configuration.

## Role-based route authorization

Use `@Roles(...)` to declare which role codes may access a controller or route,
and `RolesGuard` to enforce that metadata. `RolesGuard` reads the authenticated
user from `request.user`, so run `AccessTokenGuard` first to validate the Bearer
access token and populate that property.

```ts
import { Controller, Get, UseGuards } from '@nestjs/common';
import { Roles } from '../../decorators/roles.decorator';
import { RoleCode } from '../../types';
import { AccessTokenGuard } from './guards/access-token.guard';
import { RolesGuard } from './guards/roles.guard';

@Controller('reports')
export class ReportsController {
  @Get()
  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles(RoleCode.ADMIN, RoleCode.SALES_MANAGER)
  getReports() {
    return [];
  }
}
```

Register both guards as providers in the module that owns the controller so
NestJS can inject their dependencies:

```ts
@Module({
  controllers: [ReportsController],
  providers: [AccessTokenGuard, RolesGuard],
})
export class ReportsModule {}
```

`@Roles(...)` accepts one or more values from `RoleCode`. If placed on a
controller class, it applies to all its routes; route-level `@Roles(...)`
metadata overrides the class metadata. A request without a valid access token
gets `401 Unauthorized`; an authenticated user with a role outside the allowed
list gets `403 Forbidden`. Routes without `@Roles(...)` have no role
restriction from `RolesGuard`, so include an authentication guard whenever the
route must require a signed-in user.

### Default roles and permissions

The `SeedDefaultRolesAndPermissions` migration inserts the default roles and
permissions declared in `src/types/role/role.ts` and
`src/types/permission/permission.ts`. It skips codes that already exist, so it
can run safely on databases that already contain some defaults. Production
deployments must run pending migrations before starting the new API version:

```bash
pnpm migration:run:prod
```

This seeds the role and permission records; it does not assign permissions to
roles. Add role-permission associations separately when defining the access
policy for the application.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).
