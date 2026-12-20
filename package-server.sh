#!/bin/sh
set -e
node_modules/.bin/esbuild server.js --platform=node --format=esm --bundle --external:pg-native --banner:js="import { createRequire as makeRequire } from 'node:module';const require=makeRequire(import.meta.url);" --outfile=local.mjs
