import grafanaConfig from '@grafana/eslint-config';
import { defineConfig } from 'eslint/config';

export default defineConfig([{ ignores: ['dist/'] }, ...grafanaConfig]);
