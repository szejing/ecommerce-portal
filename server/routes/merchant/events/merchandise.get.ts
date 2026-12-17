import { Routes } from '#root/server/routes.server';
import { signedFetch } from '#root/server/base_api';

export default defineEventHandler(event => signedFetch(event, Routes.Events.Merchandise(), {
	method: 'GET',
	query: getQuery(event),
}));
