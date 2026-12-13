import { signedFetch } from '#root/server/base_api';
import { Routes } from '#root/server/routes.server';

export default defineEventHandler((event) =>
	signedFetch(event, Routes.Affiliates.CustomerOptions(), {
		method: 'GET',
		query: { search: getQuery(event).search },
	}),
);
