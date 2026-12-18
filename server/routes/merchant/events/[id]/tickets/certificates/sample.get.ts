import { certificateRequest } from '#root/server/utils/certificate-request';

export default defineEventHandler(event => certificateRequest(event, 'sample'));
