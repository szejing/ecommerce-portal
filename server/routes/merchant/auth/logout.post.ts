import { portalAuth } from '#root/server/utils/portal-session';

export default defineEventHandler((event) => portalAuth(event, false, 'Logout'));
