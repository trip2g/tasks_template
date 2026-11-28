import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig } from '@playwright/test'

const state = process.env.DEMO_STATE ?? join(__dirname, '.state')
const passwordFile = process.env.DEMO_PASSWORD_FILE ?? join(state, 'password')

export default defineConfig({
	testDir: __dirname,
	testMatch: '*.spec.ts',
	workers: 1,
	fullyParallel: false,
	retries: 0,
	timeout: 60_000,
	reporter: [['list']],
	use: {
		baseURL: `http://127.0.0.1:${process.env.DEMO_PORT ?? '18087'}`,
		httpCredentials: {
			username: process.env.DEMO_USER ?? 'demo',
			password: readFileSync(passwordFile, 'utf8').trim(),
		},
		viewport: { width: 1440, height: 900 },
		trace: 'retain-on-failure',
	},
})
