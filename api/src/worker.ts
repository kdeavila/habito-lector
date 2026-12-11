import { env } from 'cloudflare:workers';
import { CloudflareAdapter } from 'elysia/adapter/cloudflare-worker';
import { createApp } from './app';
import { readConfig } from './config';

export default createApp(readConfig(env), CloudflareAdapter).compile();
